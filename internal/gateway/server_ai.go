package gateway

import (
	"encoding/json"
	"io"
	"net/http"

	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

const serverAIPath = "/api/v1/server/ai-settings"

type serverAISettings struct {
	Region string `json:"region"`
	World  string `json:"world"`
}

func (s serverSettings) aiSettings() serverAISettings {
	if s.AI != nil {
		return *s.AI
	}
	// Existing installations offered both Chinese and Western routes.
	return serverAISettings{Region: "global", World: "both"}
}

func (s serverAISettings) valid() bool {
	switch s.Region {
	case "global":
		return s.World == "cn" || s.World == "west" || s.World == "both"
	case "mainland_china":
		return s.World == "cn"
	default:
		return false
	}
}

func (s serverAISettings) allows(provider string) bool {
	r, ok := providerregistry.Get(provider)
	return ok && providerregistry.OnboardingRoute(r) &&
		(s.World == "both" || s.World == "cn" && !r.USService || s.World == "west" && r.USService)
}

func (s serverAISettings) allowsOffer(offer string) bool {
	return offer == "all" || offer == "site_key" || s.allows(offer)
}

func canonicalOffer(offer string) string {
	switch offer {
	case "chatgpt":
		return "openai-codex"
	case "claude":
		return "claude-bridge"
	case "openai_key":
		return "openai"
	case "anthropic_key":
		return "anthropic"
	case "deepseek_key":
		return "deepseek"
	}
	return offer
}

func (a *Auth) setServerAI(caller string, ai serverAISettings) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.administrationHealthy() || a.adminFile == "" {
		return ErrAdministrationState
	}
	if !a.isAdministratorLocked(caller) {
		return errAdminDenied
	}
	if !ai.valid() {
		return onboardingInvalid("invalid_ai_settings")
	}
	if key := a.keys.ModelViewLocked(); !ai.allowsOffer(a.onboardingLocked().AIAccount.Offer) || key != nil && !ai.allows(key.Provider) {
		return onboardingInvalid("onboarding_world_conflict")
	}
	next := a.settings
	next.AI = &ai
	return a.commitAdministration(next)
}

type serverAIReply struct {
	SchemaVersion int `json:"schema_version"`
	serverAISettings
	Routes []providerregistry.Route `json:"routes"`
}

func (a *Auth) serverAIHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.exact(r, serverAIPath) {
		safe(w, 400, "invalid_request")
		return
	}
	var ai serverAISettings
	switch r.Method {
	case http.MethodGet:
		a.mu.Lock()
		ok = a.administrationHealthy()
		ai = a.settings.aiSettings()
		a.mu.Unlock()
		if !ok {
			safe(w, 503, "administration_unavailable")
			return
		}
	case http.MethodPut:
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
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 512))
		dec.DisallowUnknownFields()
		if dec.Decode(&ai) != nil || dec.Decode(new(any)) != io.EOF {
			safe(w, 400, "invalid_request")
			return
		}
		if err := a.setServerAI(s.identity.Subject, ai); err != nil {
			status, code := onboardingStatus(err)
			safe(w, status, code)
			return
		}
	default:
		safe(w, 405, "method_not_allowed")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(serverAIReply{1, ai, providerregistry.Routes()})
}
