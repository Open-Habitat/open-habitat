//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"errors"
	stdmaps "maps"
	"os"
	"strings"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const cloudRuleFailure Failure = "cloud_site_rule"

func cloudProvider(p Provider) bool { return p == Google || p == Dropbox }

func (env Env) cloudCeiling(p Provider) siterules.CloudLevel {
	if env.CloudCeilings != nil && cloudProvider(p) {
		limits := env.CloudCeilings()
		if p == Google {
			return limits.Google
		}
		return limits.Dropbox
	}
	return siterules.CloudFull
}

func cloudLevelOption(limit siterules.CloudLevel, level Level, registered bool) LevelOption {
	if registered && !limit.Allows(siterules.CloudLevel(level)) {
		return LevelOption{ID: level, Reason: LevelSiteRule}
	}
	return appLevel(level, registered)
}

func cloudOffersPaused(limit siterules.CloudLevel, options []LevelOption) bool {
	if limit == siterules.CloudOff {
		return true
	}
	blocked := false
	for _, option := range options {
		if option.Available {
			return false
		}
		blocked = blocked || option.Reason == LevelSiteRule
	}
	return blocked
}

// A read ceiling is an allowlist of actual scopes, including for grants the
// service cards cannot classify. Unknown scopes are not evidence of read-only.
func scopesFit(granted map[string]bool, requested string, identity map[string]bool) bool {
	if len(granted) == 0 {
		return false
	}
	allowed := scopeSet(strings.Fields(requested), func(s string) string { return s })
	for scope := range granted {
		if !allowed[scope] && !identity[scope] {
			return false
		}
	}
	return true
}

func googleRuleGrant(ctx context.Context, env Env, address string, app GoogleApp) (map[string]bool, bool) {
	if !googleGogAppMatches(env, app) {
		return nil, false
	}
	n, err := googleReadNative(env, address)
	// The Drive config is a second native credential store; don't infer its
	// direction or application from gog, or let a stale rclone login upload.
	if err == nil && (n.scope != "drive.readonly" || n.clientID != app.ClientID || n.clientSecret != app.ClientSecret) || err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, false
	}
	grant, known := googleGrant(ctx, env, address)
	return grant, known && scopesFit(grant, googleReadScopes, googleIdentity) && (err == nil) == grant[googleScope+"drive.readonly"]
}

// gog imports all Habitat grants into its default OAuth client. Its native
// credentials file is the only client record for accounts without Drive.
func googleGogAppMatches(env Env, app GoogleApp) bool {
	fd, err := openHomeDir(env.Home, false, splitPath(googleGogHome+"/data")...)
	if err != nil {
		return false
	}
	defer unix.Close(fd)
	data, err := readFileAt(fd, "credentials.json", 64<<10)
	var saved GoogleApp
	return err == nil && json.Unmarshal(data, &saved) == nil && saved == app
}

func dropboxRuleAllows(env Env, limit siterules.CloudLevel, n dropboxNative) bool {
	if limit == siterules.CloudFull {
		return true
	}
	if limit != siterules.CloudRead && limit != siterules.CloudAppFolder || !n.hasGrant {
		return false
	}
	// Reach is the issuing registration's, not what a path or a scope
	// alone suggests. Don't inherit the reach of a replacement application.
	app, ok := env.dropboxApps()[Level(limit)]
	if !ok || n.clientID != app.ClientID || n.clientSecret != app.ClientSecret || n.appFolder() != (limit == siterules.CloudAppFolder) {
		return false
	}
	scopes := dropboxReadScopes
	if n.appFolder() {
		scopes = dropboxScopes
	}
	return scopesFit(scopeSet(n.granted, func(s string) string { return s }), scopes, nil)
}

func cloudRulePauses(ctx context.Context, env Env, p Provider, address string) bool {
	switch limit := env.cloudCeiling(p); limit {
	case siterules.CloudFull:
		return false
	case siterules.CloudOff:
		return true
	default:
		if p == Google {
			app, ok := env.googleApp()
			if !ok || limit != siterules.CloudRead {
				return true
			}
			_, allowed := googleRuleGrant(ctx, env, address, app)
			return !allowed
		}
		n, err := dropboxReadNative(env, address)
		return err != nil || !dropboxRuleAllows(env, limit, n)
	}
}

// A managed transfer can run for hours. Don't rely on catalog reconciliation,
// which may be waiting for this pass. Recheck on dispatch, then while it runs
// whenever the applied limit or the relevant registration changes. The
// operation's owner serializes replacement of the account itself.
func (env Env) cloudUse(ctx context.Context, p Provider, address string) (context.Context, context.CancelFunc) {
	if env.CloudCeilings == nil || !cloudProvider(p) {
		return ctx, func() {}
	}
	type rule struct {
		limit   siterules.CloudLevel
		google  GoogleApp
		dropbox DropboxApp
	}
	read := func() rule {
		r := rule{limit: env.cloudCeiling(p)}
		if r.limit != siterules.CloudFull && r.limit != siterules.CloudOff {
			if p == Google {
				r.google, _ = env.googleApp()
			} else {
				r.dropbox = env.dropboxApps()[Level(r.limit)]
			}
		}
		return r
	}
	ctx, cancel := context.WithCancelCause(ctx)
	before := read()
	allowed := func(r rule) bool {
		switch r.limit {
		case siterules.CloudFull:
			return true
		case siterules.CloudOff:
			return false
		}
		if p == Google {
			if r.google.ClientID == "" || r.limit != siterules.CloudRead {
				return false
			}
			_, ok := googleRuleGrant(ctx, env, address, r.google)
			return ok
		}
		n, err := dropboxReadNative(env, address)
		return err == nil && dropboxRuleAllows(env, r.limit, n)
	}
	if !allowed(before) || read() != before {
		cancel(cloudRuleFailure)
		return ctx, func() {}
	}
	done := make(chan struct{})
	go func() {
		defer close(done)
		tick := time.NewTicker(2 * time.Second)
		defer tick.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
				if now := read(); now != before {
					if !allowed(now) || read() != now {
						cancel(cloudRuleFailure)
						return
					}
					before = now
				}
			}
		}
	}()
	return ctx, func() { cancel(nil); <-done }
}

func cloudUseError(ctx context.Context, err error) error {
	if errors.Is(context.Cause(ctx), cloudRuleFailure) {
		return cloudRuleFailure
	}
	return err
}

// Use native metadata only. In particular a pause is not a successful
// status probe and does not make a local path a current copy.
func cloudPausedServices(ctx context.Context, env Env, e Entry, address string) ([]Service, *Grant) {
	var services []Service
	for _, id := range e.Services() {
		services = append(services, Service{ID: id, State: StatePaused, Failure: string(cloudRuleFailure)})
	}
	if e.Provider() == Google {
		// Use only local grant information even at Off. A broken or canceled
		// metadata lookup must not advertise a Drive directory that never existed.
		granted, known := googleGrant(ctx, env, address)
		if known {
			applyAccess(googleRules, granted, services)
		}
		if services[0].Access == AccessNone || !known {
			if fd, err := openHomeDir(env.Home, false, "cloud", "google-drive", address); err == nil {
				unix.Close(fd)
				services[0].Access = ""
			} else if !known {
				services[0].Access = AccessNone
			}
		}
		if known {
			return services, grantOf(granted, strings.Fields(googleLevelScopes(googleAskedLevel(granted))), googleIdentity)
		}
	} else if n, err := dropboxReadNative(env, address); err == nil && n.hasGrant {
		granted := scopeSet(n.granted, func(s string) string { return s })
		services[0].Access = n.access()
		requested := dropboxScopes
		if !n.appFolder() && n.access() == AccessRead {
			requested = dropboxReadScopes
		}
		return services, grantOf(granted, strings.Fields(requested), nil)
	}
	return services, nil
}

func (env Env) cloudSyncLoop(passes []syncPass) Command {
	cmd := syncLoop(passes)
	if env.CloudCeilings != nil {
		cmd.checkedPasses = passes
	}
	return cmd
}

func (c *Catalog) cloudPausedAccounts(accounts []listed) map[key]bool {
	out := map[key]bool{}
	for _, a := range accounts {
		if p := a.entry.Provider(); cloudProvider(p) && cloudRulePauses(context.Background(), c.env, p, a.address) {
			out[key{p, a.address}] = true
		}
	}
	return out
}

func (c *Catalog) followCloudRules() {
	if c.env.CloudCeilings == nil || !c.write.TryLock() {
		return
	}
	defer c.write.Unlock()
	if c.stopping {
		return
	}
	limits := c.env.CloudCeilings()
	if limits != c.cloudLimits {
		c.reconcile()
	} else if limits.Google != siterules.CloudFull || limits.Dropbox != siterules.CloudFull {
		accounts, _ := c.accounts()
		if !stdmaps.Equal(c.cloudHeld, c.cloudPausedAccounts(accounts)) {
			c.reconcile()
		}
	}
}
