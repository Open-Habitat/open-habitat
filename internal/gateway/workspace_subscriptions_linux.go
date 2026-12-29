//go:build linux

package gateway

import (
	"net/http"
	"regexp"
	"strings"
)

const workspaceSubscriptionsPath = "/api/v1/account/workspace-subscriptions"

var subscriptionLoginID = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)

func (a *Auth) workspaceSubscriptions(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !browserHTTP(r) || r.URL.Path != r.URL.EscapedPath() || r.URL.ForceQuery || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	login := workspaceSubscriptionsPath + "/login"
	method, path := r.Method, r.URL.Path
	body := (path == workspaceSubscriptionsPath && method == http.MethodPut) || (path == login && method == http.MethodPost)
	empty := (path == workspaceSubscriptionsPath && method == http.MethodGet) || (strings.HasPrefix(path, login+"/") && subscriptionLoginID.MatchString(strings.TrimPrefix(path, login+"/")) && (method == http.MethodGet || method == http.MethodDelete))
	if (!body || r.ContentLength < 2 || r.ContentLength > 512 || len(r.Header.Values("Content-Type")) != 1 || r.Header.Get("Content-Type") != "application/json") && (!empty || r.ContentLength != 0) {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if method != http.MethodGet {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}
