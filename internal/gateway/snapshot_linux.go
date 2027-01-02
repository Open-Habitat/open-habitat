//go:build linux

package gateway

import (
	"net/http"
	"net/url"
	"regexp"
	"strings"
)

func (a *Auth) snapshot(w http.ResponseWriter, r *http.Request) {
	a.snapshotOrPiStatus(w, r, "/api/v1/snapshot")
}
func (a *Auth) piStatus(w http.ResponseWriter, r *http.Request) {
	a.snapshotOrPiStatus(w, r, "/api/v1/onboarding/pi/status")
}

const archiveAfterTurnHeader = "X-Open-Habitat-Archive-After-Turn"
const messageWithdrawnHeader = "X-Open-Habitat-Withdrawn-Messages"

const replyLineHeader = "X-Open-Habitat-Reply-Line"
const questionBeforeTurnHeader = "X-Open-Habitat-Question-Before-Turn"
const questionAnswerPendingHeader = "X-Open-Habitat-Question-Answer-Pending"
const workerAttentionHeader = "X-Open-Habitat-Worker-Attention"
const wireAdditionsHeader = "X-Open-Habitat-Wire-Additions"
const workspaceBirthHeader = "X-Open-Habitat-Workspace-Birth"
const claudeEndHeader = "X-Open-Habitat-Claude-End"

func (a *Auth) snapshotOrPiStatus(w http.ResponseWriter, r *http.Request, path string) {
	if r.Method != http.MethodGet || !a.exact(r, path) {
		safe(w, 400, "invalid_request")
		return
	}
	if path == "/api/v1/snapshot" {
		w.Header().Add("Vary", replyLineHeader)
		w.Header().Add("Vary", archiveAfterTurnHeader)
		w.Header().Add("Vary", messageWithdrawnHeader)
		w.Header().Add("Vary", questionBeforeTurnHeader)
		w.Header().Add("Vary", questionAnswerPendingHeader)
		w.Header().Add("Vary", workerAttentionHeader)
		w.Header().Add("Vary", wireAdditionsHeader)
		w.Header().Add("Vary", workspaceBirthHeader)
		w.Header().Add("Vary", claudeEndHeader)
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	a.proxy(w, r, s, false)
}

// The gateway accepts only canonical, bounded read paths. It never chooses a UID
// or copies browser headers to the daemon.
func historyGatewayPath(path string, q url.Values) bool {
	if spinoffPath.MatchString(path) {
		return len(q) == 0 || len(q) == 1 && len(q["run"]) == 1 && spinoffRunID.MatchString(q.Get("run"))
	}
	if recapPath.MatchString(path) || contextPath.MatchString(path) || spinoffWorkPath.MatchString(path) {
		return len(q) == 0
	}
	if m := historyPath.FindStringSubmatch(path); m != nil {
		if len(q) > 3 || (q.Has("after") && (q.Has("before") || q.Has("messages"))) {
			return false
		}
		// if_revision (a tail read's held native_revision) takes the place
		// of before, so a page read still has at most three parameters.
		if q.Has("if_revision") && (q.Has("before") || q.Has("after") || !nativeRevision.MatchString(q.Get("if_revision"))) {
			return false
		}
		for k, v := range q {
			if (k != "after" && k != "before" && k != "limit" && k != "messages" && k != "if_revision") || len(v) != 1 {
				return false
			}
		}
		return true
	}
	if blockReadPath.MatchString(path) {
		expected := 3
		if q.Has("part") {
			if len(q["part"]) != 1 || q.Get("part") != "skill_arguments" {
				return false
			}
			expected++
		}
		return len(q) == expected && len(q["revision"]) == 1 && len(q["offset"]) == 1 && len(q["limit_bytes"]) == 1
	}
	return false
}

var spinoffPath = regexp.MustCompile(`^/api/v1/agents/pi:[0-9a-fA-F-]{36}/spinoffs$`)
var spinoffWorkPath = regexp.MustCompile(`^/api/v1/agents/pi:[0-9a-fA-F-]{36}/spinoff-work$`)
var spinoffRunID = regexp.MustCompile(`^[0-9a-hjkmnp-tv-z]{26}$`)
var recapPath = regexp.MustCompile(`^/api/v1/agents/pi:[0-9a-fA-F-]{36}/recap$`)
var contextPath = regexp.MustCompile(`^/api/v1/agents/pi:[0-9a-fA-F-]{36}/context$`)
var nativeRevision = regexp.MustCompile(`^[A-Za-z0-9_-]{24}$`)
var historyPath = regexp.MustCompile(`^/api/v1/agents/pi:[0-9a-fA-F-]{36}/history$`)
var blockReadPath = regexp.MustCompile(`^/api/v1/agents/pi:[0-9a-fA-F-]{36}/entries/[A-Za-z0-9_-]{1,128}/blocks/[0-9]{1,3}$`)

func (a *Auth) history(w http.ResponseWriter, r *http.Request) {
	path := r.URL.EscapedPath()
	if r.Method != http.MethodGet || !historyGatewayPath(path, r.URL.Query()) || path != r.URL.Path || r.Host != strings.TrimPrefix(a.cfg.Origin, "https://") || r.TLS == nil || r.URL.Fragment != "" {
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
