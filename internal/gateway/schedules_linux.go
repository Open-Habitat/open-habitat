//go:build linux

package gateway

import (
	"net/http"
	"regexp"
)

const schedulesPath = "/api/v1/schedules"
const scheduleAttentionHeader = "X-Open-Habitat-Schedule-Attention"
const scheduleThinkingHeader = "X-Open-Habitat-Schedule-Thinking"
const scheduleContinuationHeader = "X-Open-Habitat-Schedule-Continuation"

var scheduleActionPath = regexp.MustCompile(`^/api/v1/schedules/sch_[0-9a-f]{16}$`)

// schedules relays the person's Ajastukset place to their daemon: the list
// of their own schedules and runs, and one action on one schedule (run now,
// pause, resume, delete, seen, acknowledge a run, set model) or a model
// default preview. The daemon alone reads and writes the schedules as the
// person; the gateway checks the request's shape, the
// session and, for an action, CSRF, and keeps nothing.
func (a *Auth) schedules(w http.ResponseWriter, r *http.Request) {
	list := r.URL.Path == schedulesPath
	post := r.Method == http.MethodPost
	if (!list && !scheduleActionPath.MatchString(r.URL.Path)) || r.URL.EscapedPath() != r.URL.Path || r.URL.RawQuery != "" || !browserHTTP(r) || len(r.TransferEncoding) != 0 ||
		(!post && (r.Method != http.MethodGet || r.ContentLength != 0)) ||
		(post && (list || r.ContentLength < 2 || r.ContentLength > 512 || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1)) {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if post {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	if list {
		w.Header().Add("Vary", scheduleAttentionHeader)
		w.Header().Add("Vary", scheduleThinkingHeader)
		if r.Header.Get(scheduleContinuationHeader) == "1" {
			w.Header().Add("Vary", scheduleContinuationHeader)
		}
	}
	a.proxy(w, r, s, false)
}
