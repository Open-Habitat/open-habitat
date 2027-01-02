package gateway

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/clientip"
	"github.com/open-habitat/open-habitat/internal/securityaudit"
)

func enableTestAudit(t *testing.T, a *Auth) {
	t.Helper()
	a.startAudit(t.TempDir())
	t.Cleanup(func() {
		// Closing a queue does not wait for writes to the test's TempDir.
		for _, q := range []*auditQueue{&a.audit.security, &a.audit.unattributed, &a.audit.public} {
			drainTestAuditQueue(q)
			close(q.pending)
		}
	})
}

func drainTestAuditQueue(q *auditQueue) {
	done := make(chan struct{})
	q.pending <- func() error { close(done); return nil }
	<-done
}

func auditReport(t *testing.T, a *Auth) securityaudit.Report {
	t.Helper()
	for _, q := range []*auditQueue{&a.audit.security, &a.audit.unattributed, &a.audit.public} {
		drainTestAuditQueue(q)
	}
	r, err := a.audit.store.Read()
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func TestAuditGitHubLifecycleDeviceAndAdmin(t *testing.T) {
	h, a, provider, sink, now := fixture(t)
	enableTestAudit(t, a)
	a.broker = bindingBroker{a.broker.(*fakeBroker)}
	var err error
	a.signInClientIP, err = clientip.New(&clientip.Config{TrustedProxies: []string{"192.0.2.2"}, Header: "X-Forwarded-For"})
	if err != nil {
		t.Fatal(err)
	}
	callback := func(peer, forwarded string) (*httptest.ResponseRecorder, string) {
		t.Helper()
		state, flow := start(t, h)
		r := httptest.NewRequest("GET", "https://host.test/auth/github/callback?state="+url.QueryEscape(state)+"&code=synthetic-code", nil)
		r.AddCookie(flow)
		r.RemoteAddr = peer
		r.Header.Set("X-Forwarded-For", forwarded)
		r.Header.Set("User-Agent", "synthetic browser")
		r.Header.Set("Accept", "text/html")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != 303 {
			t.Fatalf("callback: %d", w.Code)
		}
		return w, state
	}
	provider.id = "44" // the broker has no binding for this provider subject
	refuse, refusedState := callback("198.51.100.11:8080", "203.0.113.1")
	if !strings.Contains(refuse.Header().Get("Location"), "auth_error=") {
		t.Fatal("expected browser recovery redirect")
	}
	provider.id = "42"
	accepted, state := callback("192.0.2.2:8080", "2001:db8:0:1::a")
	cookie := accepted.Result().Cookies()[1]
	info := request(h, "GET", "/auth/session", cookie)
	d := linkDesk{h, a, now, cookie, extractCSRF(t, info.Body.String())}
	if _, err := a.AdminControl(context.Background(), []byte(`{"operation":"role","subject":"42","administrator":true}`)); err != nil {
		t.Fatal(err)
	}
	if w := d.call("PUT", "/api/v1/server/administration", `{"name":"Synthetic host"}`, d.cookie, d.csrf); w.Code != 204 {
		t.Fatalf("admin change: %d %s", w.Code, w.Body.String())
	}
	if w := d.call("PUT", "/api/v1/server/administration", `{"name":"Refused host"}`, d.cookie, "wrong"); w.Code != 403 {
		t.Fatalf("admin refusal: %d", w.Code)
	}
	token := d.mint(t)
	phone, code := d.redeem(token)
	if phone == nil || code != 204 {
		t.Fatalf("redeem: %d", code)
	}
	if w := d.call("POST", "/auth/logout", "", d.cookie, d.csrf); w.Code != 204 {
		t.Fatalf("logout: %d", w.Code)
	}
	if err := a.RevokeSubject(context.Background(), "42"); err != nil {
		t.Fatal(err)
	}
	got := auditReport(t, a)
	var kinds []string
	for _, e := range got.Events {
		kinds = append(kinds, e.Event+":"+e.Outcome+":"+e.Action)
	}
	want := []string{"sign_in:rejected:callback", "session_start:accepted:github", "sign_in:accepted:callback", "administrator:accepted:role_grant", "administrator:accepted:administration/name", "administrator:rejected:administration", "device_link:accepted:mint", "session_start:accepted:link", "device_link:accepted:redeem", "session_end:accepted:github", "session_end:accepted:link", "administrator:accepted:revoke_subject"}
	if !reflect.DeepEqual(kinds, want) {
		t.Fatalf("audit events: %v", kinds)
	}
	denied, ok, root, admin := got.Events[0], got.Events[2], got.Events[3], got.Events[4]
	if denied.Subject != "44" || denied.ClientAddress != "198.51.100.11" || denied.Status >= 500 || ok.Subject != "42" || ok.Provider != "github" || ok.ClientAddress != "2001:db8:0:1::a" || ok.UserAgent == nil || *ok.UserAgent != "synthetic browser" || !ok.Time.Equal(*now) || ok.AttemptID == "" {
		t.Fatalf("sign-in metadata: %+v %+v", denied, ok)
	}
	if root.ClientAddress != "" || root.UserAgent != nil || root.Subject != "root" || root.Target != "github:42" || admin.Subject != "42" || admin.UserAgent == nil || *admin.UserAgent != iphoneUA || admin.ClientAddress == "" {
		t.Fatalf("admin metadata: %+v %+v", root, admin)
	}
	if got.Events[1].SessionID == "" || got.Events[1].SessionID != got.Events[9].SessionID || got.Events[7].SessionID != got.Events[10].SessionID {
		t.Fatal("session lifecycle not correlated")
	}
	raw, err := os.ReadFile(filepath.Join(a.audit.store.Dir, "audit-security.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	for _, secret := range []string{token, cookie.Value, phone.Value, refusedState, state, d.csrf, provider.verifier, sink.token, "synthetic-code", "Synthetic host"} {
		if secret == "" || strings.Contains(string(raw), secret) {
			t.Fatal("audit contained a secret or request body value")
		}
	}
}

func TestAuditLocalPasskeyAndAttemptedSubject(t *testing.T) {
	x := newLocalHarness(t)
	enableTestAudit(t, x.a)
	_, dev, id := x.owner(true)
	if w := x.browser().signIn(dev, tamper{}); w.Code != 204 {
		t.Fatalf("passkey sign-in %d", w.Code)
	}
	// This synthetic authenticator names a different subject from the one
	// that owns its credential; the audit must never present it as verified.
	handle := []byte("0123456789abcdef")
	if w := x.browser().signIn(dev, tamper{handle: handle}); w.Code != 403 {
		t.Fatalf("refusal %d", w.Code)
	}
	var events []securityaudit.Event
	enrolled := false
	for _, e := range auditReport(t, x.a).Events {
		if e.Event == "sign_in" {
			events = append(events, e)
		}
		if e.Event == "passkey_enrolled" && e.Subject == id && e.Action == "setup" {
			enrolled = true
		}
	}
	if !enrolled {
		t.Fatal("passkey enrollment not recorded separately from sign-in")
	}
	if len(events) != 3 || events[0].Action != "setup" || events[0].Subject != id || events[1].Outcome != "accepted" || events[1].Provider != "local" || events[1].Subject != id || events[2].Outcome != "rejected" || events[2].Subject != "" || events[2].AttemptedSubject != localSubjectOf(handle) {
		t.Fatalf("local audit: %+v", events)
	}
}

func TestAuditStoreLossIsNotAttributedToNextLogin(t *testing.T) {
	h, a, p, _, _ := fixture(t)
	enableTestAudit(t, a)
	a.sessionFile = filepath.Join(t.TempDir(), "sessions.json")
	state, flow := start(t, h)
	if w := callback(h, state, flow); w.Code != 303 {
		t.Fatalf("first sign-in %d", w.Code)
	}
	if err := os.Remove(a.sessionFile); err != nil {
		t.Fatal(err)
	}
	p.id, p.login = "43", "bob"
	state, flow = start(t, h)
	if w := callback(h, state, flow); w.Code != 303 {
		t.Fatalf("second sign-in %d", w.Code)
	}
	var ends []securityaudit.Event
	for _, e := range auditReport(t, a).Events {
		if e.Event == "session_end" {
			ends = append(ends, e)
		}
	}
	if len(ends) != 1 || ends[0].Subject != "42" || ends[0].ClientAddress != "" || ends[0].UserAgent != nil || ends[0].Reason != "session_store_unavailable" {
		t.Fatalf("store loss: %+v", ends)
	}
}

func TestAuditLinkManagementBudget(t *testing.T) {
	d := signedInDesk(t)
	enableTestAudit(t, d.a)
	cancel := func() {
		t.Helper()
		if w := d.call("POST", "/auth/link/cancel", "", d.cookie, d.csrf); w.Code != 204 {
			t.Fatalf("cancel: %d", w.Code)
		}
	}
	cancel() // no-op cancellation records nothing
	for range 12 {
		d.mint(t)
		cancel()
	}
	*d.now = d.now.Add(time.Minute)
	d.mint(t)
	got := auditReport(t, d.a).Events
	if len(got) != 9 || got[0].Action != "mint" || got[8].Action != "mint" {
		t.Fatalf("device management: %+v", got)
	}
}

func TestAuditStartupExpiresOnce(t *testing.T) {
	x := newLocalHarness(t)
	enableTestAudit(t, x.a)
	_, _, id := x.owner(true)
	rec := x.a.audit
	_ = auditReport(t, x.a)
	x.advance(sessionAbsolute + time.Minute)
	for range 2 {
		x.start()
		x.a.audit = rec
		if err := x.a.loadSessions(); err != nil {
			t.Fatal(err)
		}
	}
	var ends []securityaudit.Event
	for _, e := range auditReport(t, x.a).Events {
		if e.Event == "session_end" {
			ends = append(ends, e)
		}
	}
	if len(ends) != 1 || ends[0].Subject != id || ends[0].Reason != "expired" || ends[0].ClientAddress != "" || ends[0].UserAgent != nil {
		t.Fatalf("startup expiry: %+v", ends)
	}
}

func TestAuditSaturatedQueueDoesNotWait(t *testing.T) {
	h, a, _, _, _ := fixture(t)
	enableTestAudit(t, a)
	resume := make(chan struct{})
	release := sync.OnceFunc(func() { close(resume) })
	defer release()
	blocked := make(chan struct{})
	q := &a.audit.security
	q.pending <- func() error { close(blocked); <-resume; return nil }
	<-blocked
	for range cap(q.pending) {
		q.enqueue(func() error { return nil })
	}
	state, flow := start(t, h)
	result := make(chan int, 1)
	go func() { result <- callback(h, state, flow).Code }()
	select {
	case code := <-result:
		if code != 303 || !q.dropped.Load() {
			t.Fatalf("callback with unavailable audit queue: %d", code)
		}
	case <-time.After(5 * time.Second):
		release()
		<-result
		t.Fatal("callback waited on the audit writer")
	}
}

func TestAuditPublicReads(t *testing.T) {
	d := newLinkDesk(t)
	enableTestAudit(t, d.a)
	l := d.publish(d.ensure(viewTestA).AddressID, 7)
	u, err := url.Parse(l.ContentURL)
	if err != nil {
		t.Fatal(err)
	}
	tweak := func(r *http.Request) {
		r.Header.Set("User-Agent", "synthetic private reader")
		r.Header.Set("X-Forwarded-For", "198.51.100.9")
	}
	for _, tc := range []struct {
		method, path string
		status       int
	}{
		{"GET", u.Path, 200}, {"GET", strings.TrimSuffix(u.Path, "/"), 200},
		{"GET", u.Path + "site/app.js", 200}, {"GET", u.Path + "site/index.html", 200},
		{"HEAD", u.Path + "site/app.js", 200}, {"GET", u.Path + "missing", 404},
	} {
		if res := d.do(tc.method, u.Host, tc.path, "", tweak); res.StatusCode != tc.status {
			t.Fatalf("public response %d; want %d", res.StatusCode, tc.status)
		}
	}
	got := auditReport(t, d.a)
	if len(got.Events) != 0 || !reflect.DeepEqual(got.PublicReads, []securityaudit.ReadCount{{Day: d.a.now().UTC().Format("2006-01-02"), LinkID: l.AddressID, Count: 2}}) {
		t.Fatalf("counts: %+v", got)
	}
	raw, err := os.ReadFile(filepath.Join(d.a.audit.store.Dir, "audit-public-reads.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	// An exact raw-record check covers the stored shape, not just what the
	// operator command filters out. Neither reader nor owner is recorded.
	want := `{"day":"` + got.PublicReads[0].Day + `","link_id":"` + l.AddressID + `"}` + "\n"
	if string(raw) != want+want {
		t.Fatal("public records contain fields other than UTC day and link ID")
	}
}
