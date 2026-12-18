package gateway

import (
	"encoding/json"
	"net/http"
)

const serverReleasePath = "/api/v1/server/release"

func (a *Auth) serverReleaseHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodGet || r.RequestURI != serverReleasePath || !a.exact(r, serverReleasePath) || !browserHTTP(r) || r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	reply := a.serverReleases.Compare(r.Context(), a.version, a.now)
	// The role or session may have been withdrawn during the network read.
	current, ok := a.authenticated(r)
	if !ok || current.identity.Subject != s.identity.Subject {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(reply)
}
