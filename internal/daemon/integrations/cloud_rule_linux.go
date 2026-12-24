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

func googleRuleAllows(ctx context.Context, env Env, address string, app GoogleApp) bool {
	client, known := googleGogClient(env, address)
	if !known || client != "default" && client != googleAppClient(app) || !googleGogAppMatches(env, app, client) {
		return false
	}
	n, err := googleReadNative(env, address)
	// The legacy shared client is not an account binding. It is only
	// usable when the same sign-in also saved the app on its Drive remote.
	if client == "default" && err != nil {
		return false
	}
	// The Drive config is a second native credential store; don't infer its
	// direction or application from gog, or let a stale rclone login upload.
	if err == nil && (n.scope != "drive.readonly" || n.clientID != app.ClientID || n.clientSecret != app.ClientSecret) || err != nil && !errors.Is(err, os.ErrNotExist) {
		return false
	}
	grant, known := googleGrant(ctx, env, address)
	return known && scopesFit(grant, googleReadScopes, googleIdentity) && (err == nil) == grant[googleScope+"drive.readonly"]
}

// Look up the credentials of the token's own native gog client.
func googleGogAppMatches(env Env, app GoogleApp, client string) bool {
	fd, err := openHomeDir(env.Home, false, splitPath(googleGogHome+"/data")...)
	if err != nil {
		return false
	}
	defer unix.Close(fd)
	name := "credentials.json"
	if client != "default" {
		name = "credentials-" + client + ".json"
	}
	data, err := readFileAt(fd, name, 64<<10)
	var saved GoogleApp
	return err == nil && json.Unmarshal(data, &saved) == nil && saved == app
}

func dropboxRuleAllows(limit siterules.CloudLevel, n dropboxNative, app DropboxApp) bool {
	if limit == siterules.CloudFull {
		return true
	}
	if limit != siterules.CloudRead && limit != siterules.CloudAppFolder || !n.hasGrant {
		return false
	}
	// Reach is the issuing registration's, not what a path or a scope
	// alone suggests. Don't inherit the reach of a replacement application.
	if app.ClientID == "" || n.clientID != app.ClientID || n.clientSecret != app.ClientSecret || n.appFolder() != (limit == siterules.CloudAppFolder) {
		return false
	}
	scopes := dropboxReadScopes
	if n.appFolder() {
		scopes = dropboxScopes
	}
	return scopesFit(scopeSet(n.granted, func(s string) string { return s }), scopes, nil)
}

type cloudRule struct {
	limit   siterules.CloudLevel
	google  GoogleApp
	dropbox DropboxApp
}

func (env Env) cloudRule(p Provider) cloudRule {
	r := cloudRule{limit: env.cloudCeiling(p)}
	if r.limit != siterules.CloudFull && r.limit != siterules.CloudOff {
		if p == Google {
			if app, ok := env.googleApp(); ok {
				r.google = app
			}
		} else {
			r.dropbox = env.dropboxRuleApps(r.limit)[Level(r.limit)]
		}
	}
	return r
}

func (r cloudRule) allows(ctx context.Context, env Env, p Provider, address string) bool {
	switch r.limit {
	case siterules.CloudFull:
		return true
	case siterules.CloudOff:
		return false
	}
	if p == Google {
		return r.google.ClientID != "" && r.limit == siterules.CloudRead && googleRuleAllows(ctx, env, address, r.google)
	}
	n, err := dropboxReadNative(env, address)
	return err == nil && dropboxRuleAllows(r.limit, n, r.dropbox)
}

func cloudRulePauses(ctx context.Context, env Env, p Provider, address string) bool {
	return !env.cloudRule(p).allows(ctx, env, p, address)
}

// A managed transfer can run for hours. Don't rely on catalog reconciliation,
// which may be waiting for this pass. Recheck on dispatch, then while it runs
// whenever the applied limit or the relevant registration changes. The
// operation's owner serializes replacement of the account itself.
func (env Env) cloudUse(ctx context.Context, p Provider, address string) (context.Context, context.CancelFunc) {
	if env.CloudCeilings == nil || !cloudProvider(p) {
		return ctx, func() {}
	}
	ctx, cancel := context.WithCancelCause(ctx)
	read := func() cloudRule { return env.cloudRule(p) }
	allowed := func(r cloudRule) bool { return r.allows(ctx, env, p, address) }
	before := read()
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
		if granted, known := googleGrant(ctx, env, address); known {
			applyAccess(googleRules, granted, services)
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
