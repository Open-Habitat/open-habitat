//go:build linux

package gateway

import (
	"net/http"
	"strings"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

func (a *Auth) piModels(w http.ResponseWriter, r *http.Request) {
	if (r.Method != http.MethodGet && r.Method != http.MethodPost) || !a.exact(r, "/api/v1/pi/models") {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method == http.MethodPost {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}

// piModelList relays the person's own model list to their daemon; only the
// daemon reads, merges and writes Pi's settings.
func (a *Auth) piModelList(w http.ResponseWriter, r *http.Request) {
	if (r.Method != http.MethodGet && r.Method != http.MethodPut && r.Method != http.MethodPost) || !a.exact(r, "/api/v1/pi/model-list") {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method != http.MethodGet {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}

// recapSettings relays the person's recap settings to their daemon, which
// alone validates them and writes them into Pi's settings.
func (a *Auth) recapSettings(w http.ResponseWriter, r *http.Request) {
	if (r.Method != http.MethodGet && r.Method != http.MethodPut) || !a.exact(r, "/api/v1/pi/recap-settings") {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method == http.MethodPut {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}

const piCredentialsPath = "/api/v1/pi/credentials"

// The gateway only authenticates and routes; credential parsing belongs to the mapped daemon.
func (a *Auth) piCredentials(w http.ResponseWriter, r *http.Request) {
	valid := (r.Method == http.MethodGet || r.Method == http.MethodPost) && a.exact(r, piCredentialsPath)
	if r.Method == http.MethodDelete {
		provider, single := strings.CutPrefix(r.URL.Path, piCredentialsPath+"/")
		_, known := ironproxy.ModelService(provider)
		valid = single && known && a.exact(r, piCredentialsPath+"/"+provider)
	}
	if !valid {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method != http.MethodGet {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
		if a.modelKeyRoute(w, r, s) {
			return
		}
	}
	a.proxy(w, r, s, false)
}

const (
	speechKeyPath     = "/api/v1/speech/key"
	speechSessionPath = "/api/v1/speech/session"
)

// speechRoute forwards the person's Soniox key routes and the temporary-key
// mint to their daemon without parsing either: the key is saved and the
// temporary key minted only there.
func (a *Auth) speechRoute(w http.ResponseWriter, r *http.Request) {
	valid := (r.Method == http.MethodGet || r.Method == http.MethodPost || r.Method == http.MethodDelete) && a.exact(r, speechKeyPath) || r.Method == http.MethodPost && a.exact(r, speechSessionPath)
	if !valid {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method != http.MethodGet {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}

func (a *Auth) claudeLogin(w http.ResponseWriter, r *http.Request) {
	a.piLogin(w, r, "/api/v1/pi/claude-login")
}

// googleLoginPath is the Google AI Ultra plan sign-in, relayed like Claude's.
const googleLoginPath = "/api/v1/pi/google-login"

func (a *Auth) googleLogin(w http.ResponseWriter, r *http.Request) {
	a.piLogin(w, r, googleLoginPath)
}

const agyLoginPath = "/api/v1/conversations/antigravity/account"
const agyLogoutPath = agyLoginPath + "/logout"

func (a *Auth) agyLogin(w http.ResponseWriter, r *http.Request) {
	path := agyLoginPath
	if r.URL.Path == agyLogoutPath {
		if r.Method != http.MethodPost {
			safe(w, 405, "method_not_allowed")
			return
		}
		path = agyLogoutPath
	}
	a.piLogin(w, r, path)
}

func (a *Auth) piLogin(w http.ResponseWriter, r *http.Request, path string) {
	if (r.Method != "GET" && r.Method != "POST" && r.Method != "PUT" && r.Method != "DELETE") || !a.exact(r, path) {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method != "GET" {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}
