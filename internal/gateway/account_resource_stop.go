package gateway

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strings"
	"unicode"
)

const (
	accountResourceStopPath = accountResourcesPath + "/stop"
	resourceStopScopeHeader = "X-Habitat-Resource-Stop-Scope"
)

var (
	resourceTargetPattern    = regexp.MustCompile(`^[A-Z2-7]{26}$`)
	resourceOperationPattern = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
)

type resourceStopRequest struct {
	Target    string `json:"target"`
	Operation string `json:"operation_id"`
}

type resourceStopReply struct {
	SchemaVersion int      `json:"schema_version"`
	Operation     string   `json:"operation_id"`
	Result        string   `json:"result"`
	Programs      []string `json:"programs,omitempty"`
}

func (r resourceStopReply) valid() bool {
	switch r.Result {
	case "pending", "stopped", "already_ended", "refused", "unknown":
		return r.Programs == nil
	case "remaining":
		if len(r.Programs) < 1 || len(r.Programs) > 8 {
			return false
		}
		for _, name := range r.Programs {
			if !accountResourceProgram(name) || strings.ContainsFunc(name, unicode.IsControl) {
				return false
			}
		}
		return true
	}
	return false
}

func resourceStopCookie(r *http.Request) string {
	cookie, err := r.Cookie(cookieName)
	if err != nil {
		return ""
	}
	return cookie.Value
}

// The daemon's target binds the native launch. The gateway additionally binds
// the browser-visible target to this HTTP-only login cookie without keeping
// a second inventory or forwarding a cookie to the daemon.
func boundResourceTarget(secret, target string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = io.WriteString(mac, "oh-resource-target-v1\x00"+target)
	return target + "." + hex.EncodeToString(mac.Sum(nil))
}

func (a *Auth) accountResourceStopHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticatedNoRenew(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.URL.Path != accountResourceStopPath || r.URL.EscapedPath() != accountResourceStopPath || r.URL.RawPath != "" ||
		r.URL.ForceQuery || r.URL.Fragment != "" || r.RequestURI != r.URL.RequestURI() || r.TLS == nil ||
		r.Host != strings.TrimPrefix(a.cfg.Origin, "https://") || len(r.TransferEncoding) != 0 || r.Header.Get("Upgrade") != "" {
		safe(w, 400, "invalid_request")
		return
	}
	var q resourceStopRequest
	var body []byte
	path := accountResourceStopPath
	cookie := resourceStopCookie(r)
	if cookie == "" {
		safe(w, 401, "authentication_required")
		return
	}
	switch r.Method {
	case http.MethodPost:
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
		if r.URL.RawQuery != "" || !jsonBody(w, r, &q) || !resourceOperationPattern.MatchString(q.Operation) {
			safe(w, 400, "invalid_request")
			return
		}
		target, _, found := strings.Cut(q.Target, ".")
		if !found || !resourceTargetPattern.MatchString(target) || !hmac.Equal([]byte(q.Target), []byte(boundResourceTarget(cookie, target))) {
			safe(w, 400, "invalid_request")
			return
		}
		q.Target = target
		body, _ = json.Marshal(q)
	case http.MethodGet:
		q.Operation = r.URL.Query().Get("operation_id")
		if r.ContentLength != 0 || !resourceOperationPattern.MatchString(q.Operation) || r.URL.RawQuery != "operation_id="+q.Operation {
			safe(w, 400, "invalid_request")
			return
		}
		path += "?operation_id=" + q.Operation
	default:
		w.Header().Set("Allow", "GET, POST")
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.accountResourcesCommitCheck(w, r, s) {
		return
	}
	if !a.serverResources().allow("resource-stop:" + a.cookieKey(cookie)) {
		w.Header().Set("Retry-After", "2")
		safe(w, 429, "rate_limited")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), accountResourcesMaxRequest)
	defer cancel()
	on, err := a.accountExperimentEnabledShared(ctx, s.identity, accountResourcesExperiment)
	if !a.accountResourcesCommitCheck(w, r, s) {
		return
	}
	if err != nil {
		safe(w, 503, "resources_unavailable")
		return
	}
	if !on {
		safe(w, 403, "experiment_disabled")
		return
	}
	scope := sha256.Sum256([]byte("oh-resource-scope-v1\x00" + cookie))
	b, err := a.accountResourceDaemonRequest(ctx, s, r.Method, path, body, hex.EncodeToString(scope[:]), 4096)
	if !a.accountResourcesCommitCheck(w, r, s) {
		return
	}
	out := resourceStopReply{SchemaVersion: 1, Operation: q.Operation, Result: "unknown"}
	if err == nil {
		var reply resourceStopReply
		dec := json.NewDecoder(bytes.NewReader(b))
		dec.DisallowUnknownFields()
		if dec.Decode(&reply) == nil && dec.Decode(new(any)) == io.EOF && reply.SchemaVersion == 1 && reply.Operation == q.Operation && reply.valid() {
			out = reply
		}
	}
	writeJSON(w, out)
}
