package gateway

import (
	"context"
	"math"
	"net/http"
	"strings"
	"sync/atomic"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/securityaudit"
)

type auditRecorder struct {
	store                          securityaudit.Store
	security, unattributed, public auditQueue
}

type auditQueue struct {
	pending chan func() error
	dropped atomic.Bool
}

// A reader or a stalled filesystem must not hold the authentication lock.
// Independent bounded queues also keep public traffic out of the security
// event backlog. Only the worker touches storage or the diagnostic log.
func (a *Auth) startAudit(dir string) {
	if dir == "" {
		return
	}
	rec := &auditRecorder{store: securityaudit.Store{Dir: dir}}
	for _, q := range []*auditQueue{&rec.security, &rec.unattributed, &rec.public} {
		q.pending = make(chan func() error, 1024)
		go a.writeAudit(q)
	}
	a.audit = rec
}

func (q *auditQueue) enqueue(job func() error) {
	select {
	case q.pending <- job:
	default:
		q.dropped.Store(true)
	}
}

func (a *Auth) writeAudit(q *auditQueue) {
	var last time.Time
	for job := range q.pending {
		reason := ""
		if q.dropped.Swap(false) {
			reason = "audit_queue_saturated"
		}
		if job() != nil {
			reason = "audit_storage_unavailable"
		}
		if reason != "" && time.Since(last) >= time.Minute {
			a.log.Error("security_audit_write_failed", "reason", reason)
			last = time.Now()
		}
	}
}

func (a *Auth) auditEvent(r *http.Request, e securityaudit.Event) {
	if a.audit == nil {
		return
	}
	e.Time = a.now().UTC()
	if r != nil {
		e.RequestID = diagnostic.RequestID(r.Context())
		if ip := a.signInClientIP.Addr(r); ip.IsValid() {
			e.ClientAddress = ip.String()
		}
		ua := r.UserAgent()
		if len(ua) > 512 {
			ua = ua[:512]
		}
		ua = strings.ToValidUTF8(ua, "�")
		e.UserAgent = &ua
	}
	rec := a.audit
	q := &rec.security
	if !e.Attributed() {
		q = &rec.unattributed
	}
	q.enqueue(func() error { return rec.store.Append(e) })
}

// Only these bounded HTTP handlers use a status observer. Unwrap preserves
// ResponseController operations on public file and view relays.
type auditResponse struct {
	http.ResponseWriter
	status int
}

func (w *auditResponse) Unwrap() http.ResponseWriter { return w.ResponseWriter }
func (w *auditResponse) WriteHeader(code int) {
	if w.status == 0 && code >= 200 {
		w.status = code
	}
	w.ResponseWriter.WriteHeader(code)
}
func (w *auditResponse) Write(p []byte) (int, error) {
	if w.status == 0 {
		w.status = http.StatusOK
	}
	return w.ResponseWriter.Write(p)
}
func (w *auditResponse) result() string {
	if w.status >= 400 {
		return "rejected"
	}
	return "accepted"
}

type auditRequestKey struct{}
type auditRequest struct {
	request          *http.Request
	actor            string
	administrator    bool
	target           string
	subject          string
	attemptedSubject string
	attempt          string
	reason           string
	action           string
	status           int  // a sign-in may convert its failure into a UI redirect or recovery page
	skip             bool // the request was a no-op, not an audit event
}

func requestAudit(ctx context.Context) *auditRequest {
	ar, _ := ctx.Value(auditRequestKey{}).(*auditRequest)
	return ar
}

func auditTarget(r *http.Request, target string) {
	if ar := requestAudit(r.Context()); ar != nil {
		ar.target = target
	}
}

func (a *Auth) auditedHTTP(event, action, provider string, handler http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if a.audit == nil {
			handler(w, r)
			return
		}
		ar := &auditRequest{request: r, action: action}
		w2 := &auditResponse{ResponseWriter: w}
		handler(w2, r.WithContext(context.WithValue(r.Context(), auditRequestKey{}, ar)))
		if ar.skip {
			return
		}
		if ar.status != 0 {
			w2.status = ar.status
		}
		if w2.status == 0 {
			w2.status = http.StatusOK
		}
		if event == "sign_in" && (action == "start" || action == "begin") && w2.status < 400 {
			return
		}
		id := ar.subject
		if event == "administrator" || event == "device_link" && id == "" {
			id = ar.actor
		}
		// Unprivileged accounts cannot churn the security stream merely by
		// repeatedly calling an admin route. Record actions of actual admins.
		if event == "administrator" && !ar.administrator && (id == "" || w2.status >= 400) {
			return
		}
		// A matched flow or verified session is always recorded. Spend the
		// audit-only anonymous log budget on otherwise unidentified failures.
		if id == "" && ar.attempt == "" && (w2.status < 400 || !a.auditAnonymous()) {
			return
		}
		if id != "" && event == "device_link" && (action == "mint" || action == "cancel") && !a.auditLinkManagement(id) {
			return
		}
		source := provider
		if id != "" && source == "" {
			source = subjectProvider(id)
		}
		a.auditEvent(r, securityaudit.Event{Event: event, Action: ar.action, Provider: source, Subject: id, AttemptedSubject: ar.attemptedSubject, Target: ar.target, Status: w2.status, Outcome: w2.result(), AttemptID: ar.attempt, Reason: ar.reason})
	}
}

func (a *Auth) auditAnonymous() bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	now := a.now()
	b := &a.unmatchedAudit
	if b.at.IsZero() {
		b.tokens = 32
	} else {
		b.tokens = math.Min(32, b.tokens+now.Sub(b.at).Seconds())
	}
	b.at = now
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

// People can mint and cancel freely, but one account doing that repeatedly
// must not crowd other people's sign-ins out of the audit. Redeems keep their
// own audit event and are already checked at the sign-in admission boundary.
func (a *Auth) auditLinkManagement(id string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	minute := a.now().Unix() / 60
	if a.auditLinkCounts == nil || minute != a.auditLinkMinute {
		a.auditLinkMinute = minute
		a.auditLinkCounts = make(map[string]uint8)
	}
	n := a.auditLinkCounts[id]
	if n >= 8 || n == 0 && len(a.auditLinkCounts) >= 4096 {
		return false
	}
	a.auditLinkCounts[id] = n + 1
	return true
}

func (a *Auth) auditAdmin(path string, handler http.HandlerFunc) http.HandlerFunc {
	audited := a.auditedHTTP("administrator", strings.TrimPrefix(path, "/api/v1/server/"), "", handler)
	if path == adminSiteRulesPath {
		set := a.auditedHTTP("administrator", "site-rule-set", "", handler)
		reset := a.auditedHTTP("administrator", "site-rule-reset", "", handler)
		return func(w http.ResponseWriter, r *http.Request) {
			switch r.Method {
			case http.MethodPut:
				set(w, r)
			case http.MethodDelete:
				reset(w, r)
			default:
				handler(w, r)
			}
		}
	}
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost || r.Method == http.MethodPut || r.Method == http.MethodPatch || r.Method == http.MethodDelete {
			audited(w, r)
			return
		}
		handler(w, r)
	}
}

func (a *Auth) auditPublicRead(r *http.Request, w http.ResponseWriter, id string, serve func(http.ResponseWriter)) {
	if r.Method != http.MethodGet || a.audit == nil {
		serve(w)
		return
	}
	day := a.now()
	counted := &auditResponse{ResponseWriter: w}
	serve(counted)
	if counted.status >= 200 && counted.status < 300 {
		rec := a.audit
		rec.public.enqueue(func() error { return rec.store.PublicRead(day, id) })
	}
}

// Audit the published lifecycle diff, even when directory sync returns an
// error after publication. Renewals and profile edits are not lifecycle events.
// Like changedSessions, called with mu held.
func (a *Auth) changeAuditedSessions(r *http.Request, reason string, change func(map[string]session)) error {
	a.dropUnhealthySessions()
	before := a.sessions
	err := a.changeSessionMap(change)
	a.auditSessionDiff(r, reason, before)
	return err
}

func (a *Auth) auditSession(r *http.Request, s session, event, reason string) {
	e := securityaudit.Event{Event: event, Outcome: "accepted", Provider: s.identity.Provider, Subject: s.identity.Subject, SessionID: s.id, Action: s.method, Reason: reason}
	if r != nil {
		if ar := requestAudit(r.Context()); ar != nil {
			e.AttemptID = ar.attempt
		}
	}
	a.auditEvent(r, e)
}

func (a *Auth) auditSessionDiff(r *http.Request, reason string, before map[string]session) {
	if a.audit == nil {
		return
	}
	now := a.now()
	for key, s := range before {
		if _, ok := a.sessions[key]; ok {
			continue
		}
		if !now.Before(s.idle) || !now.Before(s.absolute) {
			// An unrelated request may happen to prune an expired session.
			a.auditSession(nil, s, "session_end", "expired")
		} else {
			why := reason
			if reason == "sign_in" || reason == "device_link" {
				why = "replaced"
			}
			a.auditSession(r, s, "session_end", why)
		}
	}
	for key, s := range a.sessions {
		if _, ok := before[key]; !ok {
			a.auditSession(r, s, "session_start", reason)
		}
	}
}

func sessionAuditRequest(ctx context.Context) *http.Request {
	if ar := requestAudit(ctx); ar != nil {
		return ar.request
	}
	return nil
}
