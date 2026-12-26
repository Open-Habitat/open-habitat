//go:build linux

package gateway

import (
	"net/http"
	"regexp"
)

const readPositionsPath = "/api/v1/account/read-positions"
const maxReadPositionWrite = 64 << 10

var readPositionConversationPath = regexp.MustCompile(`^/api/v1/account/read-positions/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// readPositions relays the person's own read positions to their daemon, which
// alone reads and writes the file. An account path is deliberate: a reader in
// someone else's shared conversation still writes to their own daemon.
func (a *Auth) readPositions(w http.ResponseWriter, r *http.Request) {
	path := r.URL.EscapedPath()
	if path != r.URL.Path || r.URL.RawQuery != "" || !browserHTTP(r) || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	list := r.URL.Path == readPositionsPath
	put := !list && readPositionConversationPath.MatchString(r.URL.Path)
	if (!list && !put) ||
		(list && r.Method != http.MethodGet) ||
		(put && (r.Method != http.MethodPut || r.ContentLength < 2 || r.ContentLength > maxReadPositionWrite || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1)) ||
		(list && r.ContentLength > 0) {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if put {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}
