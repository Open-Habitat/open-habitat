//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"slices"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

// Model-provider API keys behind iron (ADR 0044, the second route). Where the
// installation runs an iron-proxy, a person's own key goes from the browser to
// the gateway, which files it where only iron reads it and gives the person's
// daemon the person's proxy token to write as Pi's key. Pi's provider requests
// carry the token and the product's route extension sends them through iron
// (runtime/model-keys), which swaps in the key. The site AI key follows the
// same route: each person is given their token, iron reads the gateway's
// own site key record. The person's home never holds a key that went through
// here, and nothing reads one back; Settings shows its last four characters,
// which the person's daemon keeps with the token.
//
// An installation where no iron has ever run saves keys as it always did.
// Where iron has run but does not answer, a key is not saved at all: handing
// the key itself to a person because iron happens to be restarting would undo
// what iron is for.

// modelKeyDaemonPath is the daemon's KeyPath. The gateway never proxies it
// from a browser.
const modelKeyDaemonPath = "/internal/v1/pi/key"

// errKeyProxyDown: iron has run on this installation but does not answer, so no
// key is handed out.
var errKeyProxyDown = &OnboardingError{"key_proxy_unavailable"}

// The literal key shapes of the daemon's credential rules
// (pi_credentials_linux.go); keep in sync.
var (
	modelKeyShape  = regexp.MustCompile(`^sk-[A-Za-z0-9_-]{20,200}$`)
	googleKeyShape = regexp.MustCompile(`^(AIza[A-Za-z0-9_-]{35}|AQ\.[A-Za-z0-9_-]{20,200})$`)
)

func validModelKey(provider, key string) bool {
	if _, ok := ironproxy.ModelService(provider); !ok {
		return false
	}
	if provider == "google" {
		return googleKeyShape.MatchString(key)
	}
	return modelKeyShape.MatchString(key)
}

// ironSeed is the first-login seed as it is to be delivered: behind iron the
// person's proxy token in place of the site key, which stays in the gateway's
// record. Where iron has run but does not answer there is no seed, so the
// person's account is created without a key and an administrator can give it
// later.
func (a *Auth) ironSeed(ctx context.Context, subject string, seed *SiteKeySeed) *SiteKeySeed {
	if seed == nil {
		return nil
	}
	behind, down := a.ironMode()
	switch {
	case down:
		a.log.Warn("site_ai_key", "outcome", "refused", "reason", "key_proxy_unavailable", "subject", subject)
		return nil
	case !behind:
		return seed
	}
	token, err := a.webSearch.iron.Token(ctx, subject)
	if err != nil {
		a.log.Warn("site_ai_key", "outcome", "refused", "reason", "key_proxy_unavailable", "subject", subject)
		return nil
	}
	given := *seed
	given.Key = token
	return &given
}

// keyForPerson is the key the site gives subject and what their daemon compares
// it with. Where no iron has run it is the site key itself. Behind iron it is
// the person's proxy token (made on a give, only looked up on a check), and
// every real copy of the site key, the current one included, counts as an
// earlier copy, which is how people who joined before iron get their token.
func (a *Auth) keyForPerson(ctx context.Context, subject string, k siteKeyRecord, m siteKeyMaterial, create bool) (string, siteKeyMaterial, error) {
	behind, down := a.ironMode()
	switch {
	case down:
		return "", m, errKeyProxyDown
	case !behind:
		return k.Key, m, nil
	}
	var token string
	var err error
	if create {
		token, err = a.webSearch.iron.Token(ctx, subject)
	} else {
		token, err = a.webSearch.iron.TokenIfAny(subject)
	}
	if err != nil {
		return "", m, errKeyProxyDown
	}
	m.Earlier = append(slices.Clone(m.Earlier), m.Current)
	m.Current = siteKeyFingerprint(m.Salt, token)
	return token, m, nil
}

// modelKeyRoute is the person's provider key routes while iron serves keys:
// a save is filed with iron and the daemon is given the token; a removal
// removes iron's side after the daemon removed Pi's. It reports whether it
// answered; everything else goes to the daemon as ever.
func (a *Auth) modelKeyRoute(w http.ResponseWriter, r *http.Request, s session) bool {
	if a.webSearch.iron == nil || !a.webSearch.iron.Present() {
		return false
	}
	switch r.Method {
	case http.MethodPost:
		behind, _ := a.ironMode()
		if !behind {
			a.log.Warn("pi_key", "outcome", "refused", "reason", "key_proxy_unavailable", "subject", s.identity.Subject)
			safe(w, 503, "native_unavailable")
			return true
		}
		a.modelKeySave(w, r, s)
		return true
	case http.MethodDelete:
		provider := r.URL.Path[len("/api/v1/pi/credentials/"):]
		svc, ok := ironproxy.ModelService(provider)
		if !ok {
			return false
		}
		rec := &statusWriter{ResponseWriter: w}
		a.proxy(rec, r, s, false)
		if rec.status == http.StatusOK {
			a.removeIronKey(s.identity.Subject, svc)
		}
		return true
	}
	return false
}

// modelKeySave is POST {provider, key} while iron runs.
func (a *Auth) modelKeySave(w http.ResponseWriter, r *http.Request, s session) {
	if r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 512 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	var body struct {
		Provider string `json:"provider"`
		Key      string `json:"key"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 513))
	dec.DisallowUnknownFields()
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || !validModelKey(body.Provider, body.Key) {
		safe(w, 400, "invalid_request")
		return
	}
	svc, _ := ironproxy.ModelService(body.Provider)
	// A person's save outlives a browser that leaves.
	ctx := context.WithoutCancel(r.Context())
	target := s.identity
	token, err := a.webSearch.iron.Token(ctx, target.Subject)
	if err == nil {
		err = a.webSearch.iron.SetOwn(ctx, target.Subject, svc, body.Key)
	}
	if err != nil {
		a.log.Warn("pi_key", "outcome", "failed", "reason", "iron_unavailable", "subject", target.Subject)
		safe(w, 503, "native_unavailable")
		return
	}
	outcome, err := a.saveProxyToken(ctx, target, body.Provider, token, body.Key[len(body.Key)-4:], "")
	if err != nil || outcome != "saved" {
		a.log.Warn("pi_key", "outcome", "failed", "reason", "daemon_unavailable", "subject", target.Subject)
		safe(w, 503, "native_unavailable")
		return
	}
	a.log.Info("pi_key", "outcome", "saved", "provider", body.Provider, "subject", target.Subject)
	// The person's other keys that Pi still holds as they are move behind iron
	// with this one. A move that fails is reported as such and tried again at
	// the next save; it does not undo this one.
	if _, err := a.moveOwnKeys(ctx, target, false); err != nil {
		a.log.Warn("pi_key", "outcome", "degraded", "reason", "move_failed", "subject", target.Subject)
	}
	// The reply is the person's key state, as their daemon gives it.
	state := r.Clone(ctx)
	state.Method, state.Body, state.ContentLength = http.MethodGet, http.NoBody, 0
	state.Header = state.Header.Clone()
	state.Header.Del("Content-Type")
	a.proxy(w, state, s, false)
}

// saveProxyToken has target's daemon make token Pi's key of provider and
// answers its one word: saved, or changed (with expect, the key was no longer
// that one and was left alone).
func (a *Auth) saveProxyToken(ctx context.Context, target Identity, provider, token, suffix, expect string) (string, error) {
	req := map[string]any{"schema_version": 1, "action": "save", "provider": provider, "token": token, "suffix": suffix}
	if expect != "" {
		req["expect"] = expect
	}
	body, _ := json.Marshal(req)
	b, err := a.postDaemon(ctx, target, modelKeyDaemonPath, body)
	if err != nil {
		return "", err
	}
	var reply struct {
		SchemaVersion int    `json:"schema_version"`
		Outcome       string `json:"outcome"`
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&reply) != nil || reply.SchemaVersion != 1 || reply.Outcome != "saved" && reply.Outcome != "changed" {
		return "", errors.New("key reply invalid")
	}
	return reply.Outcome, nil
}

// exportKey asks target's daemon for the literal key Pi holds for provider,
// "" if none.
func (a *Auth) exportKey(ctx context.Context, target Identity, provider string) (string, error) {
	body, _ := json.Marshal(map[string]any{"schema_version": 1, "action": "export", "provider": provider})
	b, err := a.postDaemon(ctx, target, modelKeyDaemonPath, body)
	if err != nil {
		return "", err
	}
	var reply struct {
		SchemaVersion int    `json:"schema_version"`
		Key           string `json:"key"`
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&reply) != nil || reply.SchemaVersion != 1 || reply.Key != "" && !validModelKey(provider, reply.Key) {
		return "", errors.New("key reply invalid")
	}
	return reply.Key, nil
}

// moveOwnKeys moves the person's literal provider keys out of their Pi behind
// iron: each key is filed with iron first and then replaced in Pi by the
// token, only where Pi still holds that very key, so a key that failed half
// way is in both places and one the person changed meanwhile is left alone.
// A copy of the site key is not the person's own: it is replaced by their
// token as the site key's give does. It returns the providers moved; a dry
// run names the providers it would move and writes nothing.
func (a *Auth) moveOwnKeys(ctx context.Context, target Identity, dry bool) ([]string, error) {
	if behind, down := a.ironMode(); down {
		return nil, errKeyProxyDown
	} else if !behind {
		return nil, nil
	}
	moved := []string{}
	var failed error
	for _, svc := range ironproxy.Services {
		if svc == ironproxy.Search {
			continue
		}
		if a.siteKeyProvider() == svc.Name {
			state, err := a.checkSiteKeyFor(ctx, "", target.Subject)
			if err == nil && (state == "current" || state == "earlier") {
				if dry {
					moved = append(moved, svc.Name)
					continue
				}
				if outcome, err := a.giveSiteKeyTo(ctx, "", target.Subject, nil); err != nil || outcome != "seeded" && outcome != "replaced" && outcome != "already_current" {
					failed = errors.New("site key not replaced")
				}
				continue
			}
		}
		key, err := a.exportKey(ctx, target, svc.Name)
		if err != nil {
			failed = err
			continue
		}
		if key == "" {
			continue
		}
		if dry {
			moved = append(moved, svc.Name)
			continue
		}
		token, err := a.webSearch.iron.Token(ctx, target.Subject)
		if err == nil {
			err = a.webSearch.iron.SetOwn(ctx, target.Subject, svc, key)
		}
		if err == nil {
			var outcome string
			if outcome, err = a.saveProxyToken(ctx, target, svc.Name, token, key[len(key)-4:], key); err == nil && outcome == "saved" {
				moved = append(moved, svc.Name)
			}
		}
		if err != nil {
			failed = err
		}
	}
	return moved, failed
}

// siteKeyProvider is the provider of the stored site AI key, "" if none.
func (a *Auth) siteKeyProvider() string {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.siteKey == nil {
		return ""
	}
	return a.siteKey.Provider
}

// moveKeysControl is root's admin ai-key move: one joined person's keys
// behind iron, the explicit form of what a save does. A dry run reads, as the
// person's daemon is asked for each key, and writes nothing.
func (a *Auth) moveKeysControl(ctx context.Context, subject string, dry bool) ([]byte, error) {
	if behind, down := a.ironMode(); down {
		return nil, errKeyProxyDown
	} else if !behind {
		return nil, errKeyProxyNone
	}
	target, definite, err := a.personRoute(ctx, subject)
	if err != nil {
		if definite {
			return nil, err
		}
		return json.Marshal(map[string]any{"subject": subject, "outcome": "not_reached", "moved": []string{}})
	}
	moved, err := a.moveOwnKeys(ctx, target, dry)
	outcome := "moved"
	if err != nil {
		outcome = "incomplete"
	}
	if dry {
		outcome = "checked"
	} else {
		a.log.Info("pi_key_move", "outcome", outcome, "subject", subject, "moved", len(moved))
	}
	return json.Marshal(map[string]any{"subject": subject, "outcome": outcome, "moved": moved})
}

// errKeyProxyNone: there is no iron on this installation to move keys to.
var errKeyProxyNone = &OnboardingError{"key_proxy_none"}
