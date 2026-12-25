//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
)

// The gateway checks the browser session and CSRF; only the per-user daemon
// resolves workspace IDs against native filesystem entries.
func (a *Auth) workspaces(w http.ResponseWriter, r *http.Request) {
	const path = "/api/v1/workspaces"
	if r.Method != http.MethodPost || !a.exact(r, path) || r.RequestURI != path || r.URL.EscapedPath() != path || !browserHTTP(r) || r.ContentLength < 2 || r.ContentLength > 16384 || len(r.TransferEncoding) != 0 || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if denied := a.authorizeWrite(r, s); denied != "" {
		safe(w, 403, denied)
		return
	}
	// Read the small request so a successful conversation archive can also
	// clear the conversation's shares from the participation index; the
	// daemon still validates the same bytes.
	raw, err := io.ReadAll(io.LimitReader(r.Body, 16385))
	if err != nil || int64(len(raw)) != r.ContentLength {
		safe(w, 400, "invalid_request")
		return
	}
	r.Body = io.NopCloser(bytes.NewReader(raw))
	var in struct {
		Action   string `json:"action"`
		AgentID  string `json:"agent_id"`
		Archived bool   `json:"archived"`
	}
	_ = json.Unmarshal(raw, &in)
	if in.Action == "conversation_archive" && in.Archived {
		if id, ok := strings.CutPrefix(in.AgentID, "pi:"); ok && conversationUUID.MatchString(id) {
			rec := &statusWriter{ResponseWriter: w}
			// The daemon commits a started archive even if the browser
			// leaves; stay for its bounded answer so the index follows.
			a.proxy(rec, r.WithContext(context.WithoutCancel(r.Context())), s, false)
			if rec.status == http.StatusOK {
				if err := a.forgetConversationShares(s.identity.Subject, id); err != nil && a.log != nil {
					a.log.Warn("participation_index", "outcome", "failed", "reason", "archive_not_recorded")
				}
			}
			return
		}
	}
	a.proxy(w, r, s, false)
}
