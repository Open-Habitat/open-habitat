package diagnostic

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/base64"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// RequestIDHeader carries the gateway's request ID to the mapped daemon so
// both journals can be joined. It is a log key only: the daemon never derives
// identity, routing or authorization from it.
const RequestIDHeader = "X-Agent-Host-Request-Id"

// ErrorCodeHeader carries a daemon error reply's fixed code to the gateway's
// request record. The gateway does not forward it to the browser.
const ErrorCodeHeader = "X-Agent-Host-Error-Code"

// A read faster than SlowRead is routine and not logged; a request at or above
// Slow is logged as a warning with slow=true, whatever its method.
const (
	SlowRead = 250 * time.Millisecond
	Slow     = time.Second
)

var now = time.Now // replaced by tests

// NewRequestID returns 16 URL-safe characters from 96 random bits, or "" if
// the system random source fails; an absent ID is never invented.
func NewRequestID() string {
	var b [12]byte
	if _, err := rand.Read(b[:]); err != nil {
		return ""
	}
	return base64.RawURLEncoding.EncodeToString(b[:])
}

// ValidRequestID accepts only the shape NewRequestID produces, so a forwarded
// header cannot carry other bytes into a record.
func ValidRequestID(id string) bool {
	if len(id) != 16 {
		return false
	}
	for _, c := range id {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-' || c == '_') {
			return false
		}
	}
	return true
}

// routeWords are the fixed path segments of host routes. Any other segment,
// such as a conversation, workspace, agent, process or entry ID, is recorded as
// {id}: IDs can name content, and a URL from the browser is not a fixed field.
var routeWords = map[string]bool{}

func init() {
	for _, w := range strings.Fields(`api v1 auth github google start callback session profile logout
		server administration storage account snapshot workspaces git publish disconnect git-identity
		events conversations onboarding pi status credentials openai models claude-login google-login repos clone
		stream checkout attempt agents healthz readyz send steer follow_up clear_queue
		recap presence question abort eligibility receipt stop continue cancel_held close processes
		clear-finished output spinoffs history entries blocks content integrations accounts login
		terminal terminals editor workspace open file-offers inline download zip
		passkey passkeys sign-in verify begin finish add rename revoke setup describe name
		abort_bash access active-device agent agent-instructions ai-key ai-settings antigravity attachments breakdown
		browser cancel cancel-removal capacity check claude clear client clones commands compact config connect
		context control delete disconnect-all due duration end environment experimental fetch file file_preview
		file_tree files first-route forget gitea github-disconnect gitlab guest handoff icon image internal
		invite invites key key-check keys language limits link list load-failure logins members messaging
		microsoft microsoft-pin move notices oidc output-offers output-versions own-machines
		page-reader-policy people permission play presence preview private prompt recap-settings reconcile
		redeem release reload remove remove-person reply repository request requests restore resume role runs
		schedule-runs schedules search search-key section secrets sentinel set settings shared site
		site-api-keys site-api-usage site-key site-rules site-text slack speech speech-key spinoff-work
		start_page stat state subscription-usage suggestions taskfleet-pi teams tenants test text thumbnail
		title tokens turn undelivered updates view view-addresses view-publications view-shares views
		wake wakes web-search window work workspace-operations
		confirm conversation copies dismiss health join lookup mint pairing preferences quick-choices read report
		workspace-quick-choices
		repositories save seed select sessions signal version whatsapp`) {
		routeWords[w] = true
	}
}

// Route maps a URL path to a template of fixed words and {id} placeholders.
// Paths outside the API, auth, agent, guest and internal namespaces are the
// static UI and become "ui".
func Route(path string) string {
	if path == "/healthz" || path == "/readyz" {
		return path
	}
	if !strings.HasPrefix(path, "/api/") && !strings.HasPrefix(path, "/auth/") &&
		!strings.HasPrefix(path, "/agent/") && !strings.HasPrefix(path, "/guest/") &&
		!strings.HasPrefix(path, "/internal/") {
		return "ui"
	}
	parts := strings.Split(strings.TrimPrefix(path, "/"), "/")
	// A file offer's tail is the offered file's own path: names, not route words.
	if len(parts) > 5 && parts[0] == "api" && parts[1] == "v1" && parts[2] == "file-offers" {
		parts = append(parts[:5], "{path}")
	}
	for i, p := range parts {
		if p != "{path}" && !routeWords[p] {
			parts[i] = "{id}"
		}
	}
	if len(parts) > 10 {
		parts = append(parts[:10], "...")
	}
	return "/" + strings.Join(parts, "/")
}

type record struct {
	mu           sync.Mutex
	id           string
	user         string
	reason       string
	explicit     bool
	excessScopes []string
	phases       []any
}

type recordKey struct{}

// RequestID returns the ID of the logged request in ctx, or "".
func RequestID(ctx context.Context) string {
	if r, ok := ctx.Value(recordKey{}).(*record); ok {
		return r.id
	}
	return ""
}

// SetUser names the verified Unix user once the handler has established it.
func SetUser(ctx context.Context, user string) {
	if r, ok := ctx.Value(recordKey{}).(*record); ok {
		r.mu.Lock()
		r.user = user
		r.mu.Unlock()
	}
}

// Phase adds the elapsed time of one named part of the request, measured from
// start, to the request's record. Names must be fixed strings.
func Phase(ctx context.Context, name string, start time.Time) {
	if r, ok := ctx.Value(recordKey{}).(*record); ok {
		ms := now().Sub(start).Milliseconds()
		r.mu.Lock()
		r.phases = append(r.phases, slog.Int64(name, ms))
		r.mu.Unlock()
	}
}

// RequestOptions configures Requests. ID returns the request ID to use; the
// gateway generates one and the daemon accepts the gateway's.
type RequestOptions struct {
	ID func(*http.Request) string
}

// Requests writes one http_request record for each request that changes
// state, fails with a 5xx, is refused with a fixed Habitat error code, or is
// slow. Other fast reads are routine and omitted.
// Streams are judged by the time to their response header, not their length.
// Records carry the method, route template, status, durations, request ID and
// user; never the query, headers, cookies or bodies.
func Requests(log *slog.Logger, opts RequestOptions, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := now()
		rec := &record{}
		if opts.ID != nil {
			rec.id = opts.ID(r)
		}
		rw := &statusWriter{ResponseWriter: w, start: start, rec: rec}
		next.ServeHTTP(rw, r.WithContext(context.WithValue(r.Context(), recordKey{}, rec)))
		total := now().Sub(start)
		status, header := rw.status, rw.header
		if status == 0 {
			// Nothing written: net/http answers 200 with an empty body.
			status, header = http.StatusOK, total
		}
		judged := total
		if rw.streamed {
			judged = header
		}
		rec.mu.Lock()
		reasoned := rec.reason != ""
		rec.mu.Unlock()
		refusal := status >= 400 && status < 500 && reasoned
		read := r.Method == http.MethodGet || r.Method == http.MethodHead
		if read && judged < SlowRead && !refusal && (status < 500 || r.Context().Err() != nil) {
			return
		}
		level := slog.LevelInfo
		if judged >= Slow || status >= 500 {
			level = slog.LevelWarn
		}
		outcome := "completed"
		switch {
		case r.Context().Err() != nil:
			// The caller went away; a status written afterwards is not a host
			// failure. A slow one stays a warning: on the daemon this is also
			// how the gateway's own timeout looks.
			outcome = "client_canceled"
			if judged < Slow {
				level = slog.LevelInfo
			}
		case status >= 500:
			outcome = "failed"
		}
		attrs := []slog.Attr{
			slog.String("outcome", outcome),
			slog.String("method", method(r.Method)),
			slog.String("route", Route(r.URL.Path)),
			slog.Int("status", status),
			slog.Int64("duration_ms", total.Milliseconds()),
			slog.Int64("header_ms", header.Milliseconds()),
			slog.Bool("slow", judged >= Slow),
		}
		if rw.streamed {
			attrs = append(attrs, slog.Bool("stream", true))
		}
		rec.mu.Lock()
		if rec.id != "" {
			attrs = append(attrs, slog.String("request_id", rec.id))
		}
		if rec.user != "" {
			attrs = append(attrs, slog.String("user", rec.user))
		}
		if rec.reason != "" {
			attrs = append(attrs, slog.String("reason", rec.reason))
		}
		if len(rec.excessScopes) > 0 {
			attrs = append(attrs, slog.Any("excess_scopes", rec.excessScopes))
		}
		if len(rec.phases) > 0 {
			attrs = append(attrs, slog.Group("phases_ms", rec.phases...))
		}
		rec.mu.Unlock()
		log.LogAttrs(context.Background(), level, "http_request", attrs...)
	})
}

// method keeps the record to fixed strings: net/http accepts any token as a
// method, so a client could otherwise write arbitrary bytes into the log.
func method(m string) string {
	switch m {
	case http.MethodGet, http.MethodHead, http.MethodPost, http.MethodPut, http.MethodPatch, http.MethodDelete, http.MethodOptions:
		return m
	}
	return "other"
}

// statusWriter records the status and the time to the response header. It
// keeps Flush and Unwrap so streams and http.ResponseController still work.
type statusWriter struct {
	http.ResponseWriter
	rec      *record
	start    time.Time
	status   int
	header   time.Duration
	streamed bool
}

func (w *statusWriter) WriteHeader(code int) {
	if w.status == 0 {
		w.status, w.header = code, now().Sub(w.start)
	}
	w.ResponseWriter.WriteHeader(code)
}

func (w *statusWriter) Write(b []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(b)
}

func (w *statusWriter) Flush() {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	w.streamed = true
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func (w *statusWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// Hijack hands an upgraded connection to its handler. The record is the
// handshake: its status is 101 and its time is the time to the upgrade, not
// how long the connection then lives.
func (w *statusWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	conn, rw, err := http.NewResponseController(w.ResponseWriter).Hijack()
	if err == nil && w.status == 0 {
		w.status, w.header = http.StatusSwitchingProtocols, now().Sub(w.start)
		w.streamed = true
	}
	return conn, rw, err
}

// Reason names, as a fixed code, why the handler refused the request; the
// record carries it as reason. A wire error code is often shared by several
// checks, and the journal must say which one refused.
func Reason(ctx context.Context, code string) {
	if r, ok := ctx.Value(recordKey{}).(*record); ok && validReason(code) {
		r.mu.Lock()
		r.reason = code
		r.explicit = true
		r.mu.Unlock()
	}
}

// Refusal records the fixed error code, and any safe bounded facts, of the
// error reply a handler is about to write. It follows response writer
// wrappers through Unwrap so the request record receives the code directly
// instead of the logger parsing the reply body. A more specific Reason wins.
func Refusal(w http.ResponseWriter, code string, details map[string]any) string {
	for w != nil {
		if r, ok := w.(interface {
			recordRefusal(string, map[string]any) string
		}); ok {
			return r.recordRefusal(code, details)
		}
		u, ok := w.(interface{ Unwrap() http.ResponseWriter })
		if !ok {
			return ""
		}
		w = u.Unwrap()
	}
	return ""
}

func (w *statusWriter) recordRefusal(code string, details map[string]any) string {
	if w.rec == nil || !validReason(code) {
		return ""
	}
	scopes := safeExcessScopes(details)
	w.rec.mu.Lock()
	defer w.rec.mu.Unlock()
	if !w.rec.explicit {
		w.rec.reason = code
	}
	if len(scopes) > 0 {
		w.rec.excessScopes = scopes
	}
	return w.rec.reason
}

// ValidErrorCode reports whether code has the closed identifier shape allowed
// in a log record.
func ValidErrorCode(code string) bool { return validReason(code) }

// safeExcessScopes keeps only the Slack scope names already bounded for the
// browser's Settings reply; anything else is dropped.
func safeExcessScopes(details map[string]any) []string {
	var raw []string
	switch v := details["excess_scopes"].(type) {
	case []string:
		raw = v
	case []any:
		for _, item := range v {
			if s, ok := item.(string); ok {
				raw = append(raw, s)
			}
		}
	default:
		return nil
	}
	var out []string
	for _, scope := range raw {
		if len(out) == 8 {
			break
		}
		if !validFact(scope) {
			continue
		}
		seen := false
		for _, have := range out {
			if have == scope {
				seen = true
				break
			}
		}
		if !seen {
			out = append(out, scope)
		}
	}
	return out
}

// validFact keeps a logged fact a short lowercase identifier or scope name,
// never a token or a person's text.
func validFact(s string) bool {
	if len(s) < 1 || len(s) > 64 || s[0] < 'a' || s[0] > 'z' || strings.Contains(s, "xoxp-") {
		return false
	}
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '_' || c == '.' || c == ':' || c == '-') {
			return false
		}
	}
	return true
}

// validReason keeps reason a fixed vocabulary word: lowercase letters, digits
// and underscores, never content.
func validReason(code string) bool {
	if len(code) < 1 || len(code) > 64 || code[0] < 'a' || code[0] > 'z' {
		return false
	}
	for _, c := range code {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '_') {
			return false
		}
	}
	return true
}
