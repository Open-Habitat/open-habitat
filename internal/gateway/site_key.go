package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/anthropickey"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
	"io"
	"net/http"
	"strings"
)

type siteKeyView = sitekeys.ModelView
type copyView = sitekeys.CopyView

var errModelKeyUnavailable = &OnboardingError{"site_key_unavailable"}

type SiteKeySeed = sitekeys.ModelSeed

// siteKeyReady says whether this gateway can hold a key at all: synthetic
// gateways without the file have no site key.
func (a *Auth) siteKeyReadyLocked() bool {
	return a.keys.Configured() && a.adminFile != "" && a.administrationHealthy()
}

// siteKeySeed is the copy for a binding-creating login, or nil when the site
// offers none.
func (a *Auth) siteKeySeed() *SiteKeySeed {
	limits := a.aiLimits()
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.administrationHealthy() || a.onboardingLocked().AIAccount.Offer != "site_key" {
		return nil
	}
	seed := a.keys.ModelSeedLocked()
	if seed != nil && limits.Off(seed.Provider, false) != "" {
		return nil // site.json excludes the key's route: nothing is given out.
	}
	return seed
}

func (a *Auth) siteKeyView() *siteKeyView {
	return a.keys.ModelView()
}

// CheckStoredSiteKey diagnoses an already installed key without discarding it
// or making gateway startup depend on Anthropic.
func (a *Auth) CheckStoredSiteKey(ctx context.Context) {
	seed := a.siteKeySeed()
	if seed != nil && a.siteKeyNeedsWorkspace(ctx, seed.Provider, seed.Key) {
		a.log.Warn("site_ai_key", "outcome", "refused", "reason", "anthropic_workspace_key_required", "action", anthropickey.OperatorMessage)
	}
}

func (a *Auth) siteKeyNeedsWorkspace(ctx context.Context, provider, key string) bool {
	return provider == "anthropic" && a.siteKeyScopeProbe != nil && a.siteKeyScopeProbe(ctx, key)
}

func (a *Auth) checkSiteKey(ctx context.Context, caller, provider, key string) (onboardingConfig, *siteKeyView, error) {
	next, k, err := a.setSiteKey(caller, provider, key, true)
	if err != nil {
		return next, k, err
	}
	if a.siteKeyNeedsWorkspace(ctx, provider, key) {
		return onboardingConfig{}, nil, onboardingInvalid("anthropic_workspace_key_required")
	}
	return next, k, ctx.Err()
}

// setSiteKey stores the key and makes offer site_key in the same operation.
// caller is the browser
// administrator, or "" for root. dry checks without writing.
func (a *Auth) setSiteKey(caller, provider, key string, dry bool) (onboardingConfig, *siteKeyView, error) {
	a.aiRulesMu.Lock()
	defer a.aiRulesMu.Unlock()
	limits := a.aiLimits()
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.siteKeyReadyLocked() {
		return onboardingConfig{}, nil, ErrAdministrationState
	}
	if caller != "" && !a.isAdministratorLocked(caller) {
		return onboardingConfig{}, nil, errAdminDenied
	}
	if !providerregistry.ValidSiteKey(provider, key) {
		return onboardingConfig{}, nil, onboardingInvalid("invalid_key")
	}
	if !a.settings.aiSettings().allows(provider) {
		return onboardingConfig{}, nil, onboardingInvalid("onboarding_world_conflict")
	}
	if err := checkAIChoice(limits, provider, false); err != nil {
		return onboardingConfig{}, nil, err
	}
	current := a.onboardingLocked()
	next := current
	next.Integrations = append([]onboardingIntegration{}, current.Integrations...)
	next.Repositories.Defaults = append([]string{}, current.Repositories.Defaults...)
	if current.AIAccount.Offer != "site_key" {
		next.Version++
		next.AIAccount.Offer = "site_key"
	}
	if dry {
		return next, &siteKeyView{Provider: provider, Suffix: key[len(key)-4:]}, nil
	}
	view, err := a.keys.SetModelLocked(provider, key, func() error {
		if next.Version == current.Version {
			return nil
		}
		settings := a.settings
		settings.Onboarding = &next
		// A rename commits the offer even when a later directory sync fails.
		if e := a.commitAdministration(settings); e != nil && a.onboardingLocked().AIAccount.Offer != "site_key" {
			return e
		}
		return nil
	})
	if err != nil {
		return onboardingConfig{}, nil, err
	}
	a.log.Info("site_ai_key", "outcome", "accepted", "reason", "set", "provider", provider, "actor", actorFor(caller))
	return next, view, nil
}

// deleteSiteKey removes the key and sets the replacement offer. Seeded people
// keep their copies; only revoking the key at the provider stops them.
func (a *Auth) deleteSiteKey(caller, offer string, dry bool) (onboardingConfig, *siteKeyView, error) {
	a.aiRulesMu.Lock()
	defer a.aiRulesMu.Unlock()
	limits := a.aiLimits()
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.siteKeyReadyLocked() {
		return onboardingConfig{}, nil, ErrAdministrationState
	}
	if caller != "" && !a.isAdministratorLocked(caller) {
		return onboardingConfig{}, nil, errAdminDenied
	}
	offer = canonicalOffer(offer)
	if offer == "site_key" || !(serverAISettings{World: "both"}).allowsOffer(offer) {
		return onboardingConfig{}, nil, onboardingInvalid("invalid_offer")
	}
	if !a.settings.aiSettings().allowsOffer(offer) {
		return onboardingConfig{}, nil, onboardingInvalid("onboarding_world_conflict")
	}
	// Removing the key stays possible whatever the rules say: "all" always fits.
	if offer != "all" {
		if err := checkAIChoice(limits, offer, true); err != nil {
			return onboardingConfig{}, nil, err
		}
	}
	current := a.onboardingLocked()
	// An offer whose key file is gone (removed by hand) is left the same way,
	// so the administrator is never stuck on a key the site does not hold.
	if a.keys.ModelViewLocked() == nil && current.AIAccount.Offer != "site_key" {
		return onboardingConfig{}, nil, sitekeys.ErrUnavailable
	}
	next := current
	next.Integrations = append([]onboardingIntegration{}, current.Integrations...)
	next.Repositories.Defaults = append([]string{}, current.Repositories.Defaults...)
	next.Version++
	next.AIAccount.Offer = offer
	if dry {
		return next, nil, nil
	}
	settings := a.settings
	settings.Onboarding = &next
	if e := a.commitAdministration(settings); e != nil && a.onboardingLocked().AIAccount.Offer == "site_key" {
		return onboardingConfig{}, nil, e
	}
	a.keys.DeleteModelLocked()
	a.log.Info("site_ai_key", "outcome", "accepted", "reason", "delete", "actor", actorFor(caller))
	return next, nil, nil
}

const siteKeyPath = "/api/v1/server/onboarding/ai-key"

// siteKeyHTTP is POST …/ai-key/set {provider, key} and POST …/ai-key/delete
// {offer} for a current administrator with the session's CSRF proof. Each
// returns the onboarding configuration as GET /api/v1/server/onboarding does.
func (a *Auth) siteKeyHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	path := r.URL.Path
	if !a.exact(r, path) || path != siteKeyPath+"/set" && path != siteKeyPath+"/delete" {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	if reason := a.authorizeWrite(r, s); reason != "" {
		safe(w, 403, reason)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		safe(w, 400, "invalid_request")
		return
	}
	var body struct {
		Provider *string `json:"provider"`
		Key      *string `json:"key"`
		Offer    *string `json:"offer"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 1025))
	dec.DisallowUnknownFields()
	set := path == siteKeyPath+"/set"
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || set != (body.Provider != nil && body.Key != nil) || set == (body.Offer != nil) {
		safe(w, 400, "invalid_request")
		return
	}
	var next onboardingConfig
	var k *siteKeyView
	var rotation []sitekeys.Rotation
	var e error
	if set {
		next, k, rotation, e = a.setSiteKeyAndReplace(r.Context(), s.identity.Subject, *body.Provider, *body.Key)
	} else {
		next, k, e = a.deleteSiteKey(s.identity.Subject, *body.Offer, false)
		if e == nil {
			a.keys.ApplyIron(r.Context(), "site_ai_key_deleted")
		}
	}
	if e != nil {
		status, code := siteKeyGiveStatus(e)
		safe(w, status, code)
		return
	}
	if rotation != nil {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(struct {
			onboardingReply
			Rotation []sitekeys.Rotation `json:"rotation"`
		}{onboardingReply{1, next, k, nil, a.aiConflict()}, rotation})
		return
	}
	a.replyOnboarding(w, next, k, nil)
}

// siteKeyControl serves root's admin ai-key commands. The *_check operations
// are the dry run: the same checks, nothing written.
func (a *Auth) siteKeyControl(ctx context.Context, payload []byte) ([]byte, error) {
	var r struct {
		Operation string  `json:"operation"`
		Provider  *string `json:"provider"`
		Key       *string `json:"key"`
		Offer     *string `json:"offer"`
	}
	dec := json.NewDecoder(strings.NewReader(string(payload)))
	dec.DisallowUnknownFields()
	if dec.Decode(&r) != nil || dec.Decode(new(any)) != io.EOF {
		return nil, errors.New("invalid control request")
	}
	type reply struct {
		Stored   bool         `json:"stored"`
		Offer    string       `json:"offer"`
		Version  int          `json:"version"`
		SiteKey  *siteKeyView `json:"site_key,omitempty"`
		Previous *siteKeyView `json:"previous,omitempty"`
		// Rotation is each earlier copy a set replaced; Replaces is who a
		// dry run's set would give the new key to; Holders is who keeps a
		// copy after a delete.
		Rotation []sitekeys.Rotation `json:"rotation,omitempty"`
		Replaces []string            `json:"replaces,omitempty"`
		Holders  []string            `json:"holders,omitempty"`
	}
	answer := func(c onboardingConfig, k, previous *siteKeyView) ([]byte, error) {
		return json.Marshal(reply{Stored: k != nil, Offer: c.AIAccount.Offer, Version: c.Version, SiteKey: k, Previous: previous})
	}
	switch r.Operation {
	case "ai_key_show":
		if r.Provider != nil || r.Key != nil || r.Offer != nil {
			break
		}
		c, k, ok := a.onboardingWithKey()
		if !ok {
			return nil, ErrAdministrationState
		}
		return answer(c, k, nil)
	case "ai_key_set", "ai_key_set_check":
		if r.Provider == nil || r.Key == nil || r.Offer != nil {
			break
		}
		previous := a.siteKeyView()
		if r.Operation == "ai_key_set_check" {
			next, k, e := a.checkSiteKey(ctx, "", *r.Provider, *r.Key)
			if e != nil {
				return nil, e
			}
			return json.Marshal(reply{Stored: true, Offer: next.AIAccount.Offer, Version: next.Version, SiteKey: k, Previous: previous, Replaces: a.keys.ReplacedBy(*r.Provider, *r.Key)})
		}
		next, k, rotation, e := a.setSiteKeyAndReplace(ctx, "", *r.Provider, *r.Key)
		if e != nil {
			return nil, e
		}
		return json.Marshal(reply{Stored: true, Offer: next.AIAccount.Offer, Version: next.Version, SiteKey: k, Previous: previous, Rotation: rotation})
	case "ai_key_delete", "ai_key_delete_check":
		if r.Provider != nil || r.Key != nil || r.Offer == nil {
			break
		}
		previous := a.siteKeyView()
		next, _, e := a.deleteSiteKey("", *r.Offer, r.Operation == "ai_key_delete_check")
		if e != nil {
			return nil, e
		}
		if r.Operation == "ai_key_delete" {
			a.keys.ApplyIron(ctx, "site_ai_key_deleted")
		}
		return json.Marshal(reply{Offer: next.AIAccount.Offer, Version: next.Version, Previous: previous, Holders: a.keys.CopyHolders()})
	}
	return nil, errors.New("invalid control request")
}
