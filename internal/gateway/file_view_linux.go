//go:build linux

package gateway

import (
	"net/http"
	"net/url"
	"strings"
)

const fileViewPrefix = "/api/v1/files/"

// The mapped daemon reads as the person, so the kernel decides which file
// it may show. The gateway checks only framing and the session: it never
// interprets the path, and it never reads a file itself.
func (a *Auth) fileView(w http.ResponseWriter, r *http.Request) {
	op := strings.TrimPrefix(r.URL.Path, fileViewPrefix)
	q, e := url.ParseQuery(r.URL.RawQuery)
	shape := r.URL.Path == fileViewPrefix+op && r.URL.EscapedPath() == r.URL.Path && (op == "view" || op == "image" || op == "list") && browserHTTP(r) && len(r.TransferEncoding) == 0 &&
		e == nil && r.Method == http.MethodGet && r.ContentLength <= 0 && len(q) == 1 && len(q["path"]) == 1
	if !shape {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	a.proxy(w, r, s, false)
}
