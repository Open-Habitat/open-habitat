//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/testpython"
)

type arDaemon struct {
	mu            sync.Mutex
	prefOn        bool
	prefStatus    int
	prefHold      chan struct{}
	prefStarted   chan struct{}
	prefCalls     int
	resourceBody  string
	resourceState int
	resourceHold  chan struct{}
	resourceStart chan struct{}
	resourceCalls int
	stop          http.HandlerFunc
}

func newARDaemon() *arDaemon { return &arDaemon{prefOn: true} }

func (d *arDaemon) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == accountResourceStopPath {
		d.mu.Lock()
		stop := d.stop
		d.mu.Unlock()
		if stop != nil {
			stop(w, r)
			return
		}
	}
	if r.URL.Path == accountPreferencesPath && r.Method == http.MethodGet {
		d.mu.Lock()
		d.prefCalls++
		hold, started, status, on := d.prefHold, d.prefStarted, d.prefStatus, d.prefOn
		d.mu.Unlock()
		if started != nil {
			select {
			case started <- struct{}{}:
			default:
			}
		}
		if hold != nil {
			select {
			case <-hold:
			case <-r.Context().Done():
				return
			}
		}
		if status == 0 {
			status = http.StatusOK
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		if on {
			_, _ = io.WriteString(w, `{"schema_version":1,"experimental":{"server-resources":true}}`)
		} else {
			_, _ = io.WriteString(w, `{"schema_version":1,"experimental":{"server-resources":false}}`)
		}
		return
	}
	if r.URL.Path == accountResourcesPath && r.Method == http.MethodGet {
		d.mu.Lock()
		d.resourceCalls++
		hold, started, status, body := d.resourceHold, d.resourceStart, d.resourceState, d.resourceBody
		d.mu.Unlock()
		if started != nil {
			select {
			case started <- struct{}{}:
			default:
			}
		}
		if hold != nil {
			select {
			case <-hold:
			case <-r.Context().Done():
				return
			}
		}
		if status == 0 {
			status = http.StatusOK
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_, _ = io.WriteString(w, body)
		return
	}
	http.NotFound(w, r)
}

func (d *arDaemon) setResource(body string, status int) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.resourceBody, d.resourceState = body, status
}

func (d *arDaemon) setPref(on bool, status int) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.prefOn, d.prefStatus = on, status
}

func (d *arDaemon) counts() (int, int) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.prefCalls, d.resourceCalls
}

func (d *arDaemon) setResourceHold(hold, started chan struct{}) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.resourceHold, d.resourceStart = hold, started
}

type arHarness struct {
	t       *testing.T
	clock   *srClock
	proc    string
	daemon  *arDaemon
	auth    *Auth
	handler http.Handler
	server  *http.Server
	ln      net.Listener
}

func arSetWithheld(t *testing.T, value bool) {
	old := accountResourcesWithheldState.Load()
	if value {
		accountResourcesWithheldState.Store(2)
	} else {
		accountResourcesWithheldState.Store(1)
	}
	t.Cleanup(func() { accountResourcesWithheldState.Store(old) })
}

func newARHarness(t *testing.T) *arHarness {
	t.Helper()
	arSetWithheld(t, false)
	start := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	clock := newSRClock(start)
	procRoot := t.TempDir()
	if err := os.WriteFile(filepath.Join(procRoot, "meminfo"), []byte("MemTotal:       16777216 kB\nMemFree:         8388608 kB\nMemAvailable:    8388608 kB\n"), 0600); err != nil {
		t.Fatal(err)
	}
	d := newARDaemon()
	socket := filepath.Join(t.TempDir(), "daemon.sock")
	ln, err := net.Listen("unix", socket)
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: d}
	go srv.Serve(ln)
	identity := Identity{Provider: "github", Subject: "42", UID: os.Getuid(), Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}
	a := &Auth{
		cfg:               OAuthConfig{Origin: "https://host.test"},
		broker:            &srBroker{facts: siterules.Snapshot{}},
		now:               clock.Now,
		sessions:          map[string]session{},
		resourcesClock:    clock,
		resourcesProcRoot: procRoot,
		snapshotDial: func(ctx context.Context, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, "unix", socket)
		},
		log: slog.New(slog.DiscardHandler),
	}
	a.sessions["browser"] = session{
		identity: identity, csrf: "token", id: "s1",
		idle: start.Add(100 * 24 * time.Hour), absolute: start.Add(200 * 24 * time.Hour),
	}
	h := &arHarness{t: t, clock: clock, proc: procRoot, daemon: d, auth: a, handler: NewWithAuth("", a), server: srv, ln: ln}
	t.Cleanup(func() {
		clock.Close()
		srv.Close()
		ln.Close()
	})
	return h
}

func (h *arHarness) request(method, path string, body io.Reader) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "https://host.test"+path, body)
	r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	w := httptest.NewRecorder()
	h.handler.ServeHTTP(w, r)
	return w
}

func (h *arHarness) daemonReply(coverage string, pssComplete bool, ownPSS uint64, groups []map[string]any) string {
	stamp := formatServerTimestamp(h.clock.Now())
	if groups == nil {
		groups = []map[string]any{}
	}
	body, _ := json.Marshal(map[string]any{
		"schema_version": 1, "sampled_at": stamp, "coverage": coverage,
		"truncated": false, "groups": groups, "own_pss_bytes": ownPSS, "pss_complete": pssComplete,
	})
	return string(body)
}

func arGroup(kind string, agentID, runID *string, processes ...map[string]any) map[string]any {
	if processes == nil {
		processes = []map[string]any{}
	}
	return map[string]any{"kind": kind, "agent_id": agentID, "run_id": runID, "processes": processes}
}

func arProcess(pid int, program string, age uint64, memory any, cpu any, disk any) map[string]any {
	return map[string]any{"pid": pid, "program": program, "age_seconds": age, "memory_bytes": memory, "cpu_bp": cpu, "disk_bytes_per_second": disk}
}

func arStr(s string) *string { return &s }

func arMatchSchema(t *testing.T, body string) {
	t.Helper()
	python := testpython.Validator(t)
	cmd := exec.Command(python, "-c", `import sys,runpy,json
m=runpy.run_path('../../scripts/validate-contracts.py')
schema=m['schemas']['account-resources.schema.json']
m['Draft202012Validator'](schema,registry=m['registry'],format_checker=m['format_checker']).validate(json.load(sys.stdin))`)
	cmd.Stdin = strings.NewReader(body)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("account-resources schema: %v\n%s\n%s", err, out, body)
	}
}

func TestAccountResourcesRouteRefusalsShapeAndExperiment(t *testing.T) {
	h := newARHarness(t)
	// Missing, expired, denied and revoked sessions are 401.
	w := httptest.NewRecorder()
	h.handler.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "https://host.test"+accountResourcesPath, nil))
	srError(t, w, 401, "authentication_required")
	h.auth.mu.Lock()
	h.auth.sessions["expired"] = session{
		identity: h.auth.sessions["browser"].identity, csrf: "t", id: "s2",
		idle: h.clock.Now().Add(-time.Second), absolute: h.clock.Now().Add(time.Hour),
	}
	h.auth.mu.Unlock()
	req := httptest.NewRequest(http.MethodGet, "https://host.test"+accountResourcesPath, nil)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "expired"})
	w = httptest.NewRecorder()
	h.handler.ServeHTTP(w, req)
	srError(t, w, 401, "authentication_required")
	h.auth.mu.Lock()
	h.auth.settings.Denied = []string{"42"}
	h.auth.mu.Unlock()
	if w := h.request(http.MethodGet, accountResourcesPath, nil); w.Code != 401 {
		t.Fatal("denied subject", w.Code)
	}
	h.auth.mu.Lock()
	h.auth.settings.Denied = nil
	h.auth.mu.Unlock()

	// Withheld: 403 without asking preferences or waking the daemon route.
	arSetWithheld(t, true)
	w = h.request(http.MethodGet, accountResourcesPath, nil)
	srError(t, w, 403, "experiment_disabled")
	if prefs, resources := h.daemon.counts(); prefs != 0 || resources != 0 {
		t.Fatalf("withheld read reached daemon: %d %d", prefs, resources)
	}
	arSetWithheld(t, false)

	// A site mask is checked without asking the person's daemon.
	h.auth.broker.(*srBroker).setFacts(without("server-resources"), nil)
	w = h.request(http.MethodGet, accountResourcesPath, nil)
	srError(t, w, 403, "experiment_disabled")
	if prefs, resources := h.daemon.counts(); prefs != 0 || resources != 0 {
		t.Fatalf("masked experiment reached daemon: %d %d", prefs, resources)
	}
	h.auth.broker.(*srBroker).setFacts(siterules.Snapshot{}, nil)

	// Turning it off in preferences is refused, even for an administrator.
	h.auth.mu.Lock()
	h.auth.settings.Administrators = []string{"42"}
	h.auth.mu.Unlock()
	h.daemon.setPref(false, http.StatusOK)
	w = h.request(http.MethodGet, accountResourcesPath, nil)
	srError(t, w, 403, "experiment_disabled")
	if _, resources := h.daemon.counts(); resources != 0 {
		t.Fatal("off experiment read daemon resources")
	}
	h.auth.mu.Lock()
	h.auth.settings.Administrators = nil
	h.auth.mu.Unlock()
	h.daemon.setPref(true, http.StatusOK)

	// Noncanonical requests and forbidden input are 400. Call the handler
	// directly so the mux cannot hide path aliases.
	direct := func(method, target string, mutate func(*http.Request)) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, target, nil)
		req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		if mutate != nil {
			mutate(req)
		}
		w := httptest.NewRecorder()
		h.auth.accountResourcesHTTP(w, req)
		return w
	}
	base := "https://host.test" + accountResourcesPath
	for name, bad := range map[string]*httptest.ResponseRecorder{
		"empty query":    direct(http.MethodGet, base+"?", nil),
		"query":          direct(http.MethodGet, base+"?x=1", nil),
		"trailing slash": direct(http.MethodGet, base+"/", nil),
		"encoded path":   direct(http.MethodGet, base, func(r *http.Request) { r.URL.RawPath = "/api/v1/account/%72esources" }),
		"encoded slash":  direct(http.MethodGet, base, func(r *http.Request) { r.URL.Path = base; r.URL.RawPath = "/api/v1/account%2fresources" }),
		"fragment":       direct(http.MethodGet, base, func(r *http.Request) { r.URL.Fragment = "x" }),
		"wrong host":     direct(http.MethodGet, base, func(r *http.Request) { r.Host = "other.test" }),
		"no tls":         direct(http.MethodGet, base, func(r *http.Request) { r.TLS = nil }),
		"body":           direct(http.MethodGet, base, func(r *http.Request) { r.ContentLength = 1; r.Body = io.NopCloser(strings.NewReader("x")) }),
		"transfer":       direct(http.MethodGet, base, func(r *http.Request) { r.TransferEncoding = []string{"chunked"} }),
		"upgrade":        direct(http.MethodGet, base, func(r *http.Request) { r.Header.Set("Upgrade", "websocket") }),
	} {
		if bad.Code != 400 {
			t.Errorf("%s: status %d body=%s", name, bad.Code, bad.Body.String())
			continue
		}
		srError(t, bad, 400, "invalid_request")
	}
	for _, method := range []string{http.MethodPost, http.MethodPut, http.MethodDelete, http.MethodHead} {
		w := direct(method, base, nil)
		srError(t, w, 405, "method_not_allowed")
		if w.Header().Get("Allow") != "GET" {
			t.Errorf("%s: Allow = %q", method, w.Header().Get("Allow"))
		}
	}
	if prefs, resources := h.daemon.counts(); prefs != 1 || resources != 0 {
		t.Fatalf("refused requests reached daemon: %d %d", prefs, resources)
	}
}

func TestAccountResourcesRemainderShapeAndUnknown(t *testing.T) {
	h := newARHarness(t)
	groups := []map[string]any{
		arGroup("conversation", arStr("pi:11111111-1111-4111-8111-111111111111"), nil,
			arProcess(3401, "pi", 2460, uint64(322122547), 120, uint64(0))),
		arGroup("worker", arStr("pi:11111111-1111-4111-8111-111111111111"), arStr("01m00000000000000000000001"),
			arProcess(4230, "cargo", 73, uint64(6012954214), 1300000, uint64(35000000))),
		arGroup("unassociated", nil, nil,
			arProcess(5310, "image-worker", 12340, nil, nil, nil)),
	}
	// 16 GiB total, 8 GiB free -> 8 GiB used; own PSS 1 GiB -> 7 GiB, an
	// exact multiple of 64 MiB.
	h.daemon.setResource(h.daemonReply("complete", true, 1<<30, groups), http.StatusOK)
	w := h.request(http.MethodGet, accountResourcesPath, nil)
	if w.Code != 200 {
		t.Fatalf("success: %d %s", w.Code, w.Body.String())
	}
	if got := w.Header().Get("Cache-Control"); got != "no-store" {
		t.Fatalf("Cache-Control %q", got)
	}
	arMatchSchema(t, w.Body.String())
	var body struct {
		SchemaVersion  int               `json:"schema_version"`
		SampledAt      string            `json:"sampled_at"`
		Coverage       string            `json:"coverage"`
		Truncated      bool              `json:"truncated"`
		RemainderBytes *uint64           `json:"remainder_bytes"`
		Groups         []json.RawMessage `json:"groups"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || body.SchemaVersion != 1 || body.SampledAt != "2026-01-01T10:00:00.000Z" || body.Coverage != "complete" || body.RemainderBytes == nil || *body.RemainderBytes != 7*(1<<30) || len(body.Groups) != 3 {
		t.Fatalf("body: %s", w.Body.String())
	}
	for _, forbidden := range []string{"own_pss_bytes", "pss_complete", "command", "cwd", "environment"} {
		if strings.Contains(w.Body.String(), forbidden) {
			t.Fatalf("private/extra field escaped: %s", forbidden)
		}
	}
	// The per-session bucket rejects the 13th request before any daemon call.
	h.clock.Advance(2 * time.Second)
	before := h.daemon.resourceCalls
	_ = before
	// Use a distinct session so the remaining checks are not rate limited.
	h.auth.mu.Lock()
	h.auth.sessions["other"] = session{
		identity: h.auth.sessions["browser"].identity, csrf: "token2", id: "s2",
		idle: h.clock.Now().Add(time.Hour), absolute: h.clock.Now().Add(time.Hour),
	}
	h.auth.mu.Unlock()
	other := func() *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, "https://host.test"+accountResourcesPath, nil)
		req.AddCookie(&http.Cookie{Name: cookieName, Value: "other"})
		w := httptest.NewRecorder()
		h.handler.ServeHTTP(w, req)
		return w
	}
	// Incomplete coverage, missing PSS, subtraction mismatch, missing MemFree,
	// stale timestamp and oversized/malformed replies all yield no wrong value.
	cases := []struct {
		name  string
		setup func()
	}{
		{"partial coverage", func() { h.daemon.setResource(h.daemonReply("partial", true, 1<<30, groups), http.StatusOK) }},
		{"pss missing", func() { h.daemon.setResource(h.daemonReply("complete", false, 1<<30, groups), http.StatusOK) }},
		{"subtraction mismatch", func() { h.daemon.setResource(h.daemonReply("complete", true, 9*(1<<30), groups), http.StatusOK) }},
		{"stale sample", func() {
			h.daemon.setResource(h.daemonReply("complete", true, 1<<30, groups), http.StatusOK)
			h.clock.Advance(3 * time.Second)
		}},
		{"malformed", func() { h.daemon.setResource(`{"schema_version":1}`, http.StatusOK) }},
		{"daemon error", func() { h.daemon.setResource("", http.StatusServiceUnavailable) }},
		{"oversized", func() { h.daemon.setResource(strings.Repeat("x", accountResourcesMaxReply+1), http.StatusOK) }},
	}
	for _, tc := range cases {
		h.clock.Advance(2 * time.Second)
		tc.setup()
		w := other()
		switch tc.name {
		case "malformed", "daemon error", "oversized":
			if w.Code != 503 {
				t.Fatalf("%s: %d %s", tc.name, w.Code, w.Body.String())
			}
			srError(t, w, 503, "resources_unavailable")
		default:
			if w.Code != 200 {
				t.Fatalf("%s: %d %s", tc.name, w.Code, w.Body.String())
			}
			var reply struct {
				RemainderBytes *uint64 `json:"remainder_bytes"`
			}
			if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.RemainderBytes != nil {
				t.Fatalf("%s: remainder %s", tc.name, w.Body.String())
			}
		}
	}
	// Missing MemFree gives no remainder.
	h.clock.Advance(2 * time.Second)
	if err := os.WriteFile(filepath.Join(h.proc, "meminfo"), []byte("MemTotal: 16777216 kB\nMemAvailable: 8388608 kB\n"), 0600); err != nil {
		t.Fatal(err)
	}
	h.daemon.setResource(h.daemonReply("complete", true, 1<<30, groups), http.StatusOK)
	w = other()
	if w.Code != 200 {
		t.Fatalf("missing MemFree: %d %s", w.Code, w.Body.String())
	}
	var reply struct {
		RemainderBytes *uint64 `json:"remainder_bytes"`
	}
	if json.Unmarshal(w.Body.Bytes(), &reply) != nil || reply.RemainderBytes != nil {
		t.Fatalf("missing MemFree gave remainder: %s", w.Body.String())
	}
	// Rounding is nearest 64 MiB, half up.
	for _, tc := range []struct {
		in   uint64
		want uint64
		ok   bool
	}{
		{0, 0, true}, {32<<20 - 1, 0, true}, {32 << 20, 64 << 20, true},
		{97 << 20, 128 << 20, true}, {accountResourcesMaxJSON, 0, false},
	} {
		got, ok := roundRemainderBytes(tc.in)
		if ok != tc.ok || got != tc.want {
			t.Errorf("roundRemainderBytes(%d) = %d,%v want %d,%v", tc.in, got, ok, tc.want, tc.ok)
		}
	}
}

func TestAccountResourcesRateLimitAndSessionCommitCheck(t *testing.T) {
	h := newARHarness(t)
	groups := []map[string]any{arGroup("unassociated", nil, nil, arProcess(5310, "sleep", 5, uint64(1<<20), nil, nil))}
	h.daemon.setResource(h.daemonReply("complete", true, 1<<20, groups), http.StatusOK)
	for i := 0; i < serverResourcesRateBurst; i++ {
		w := h.request(http.MethodGet, accountResourcesPath, nil)
		if w.Code != 200 {
			t.Fatalf("request %d: %d %s", i, w.Code, w.Body.String())
		}
	}
	w := h.request(http.MethodGet, accountResourcesPath, nil)
	srError(t, w, 429, "rate_limited")
	if w.Header().Get("Retry-After") != "2" {
		t.Fatalf("Retry-After = %q", w.Header().Get("Retry-After"))
	}
	// Another session has its own bucket.
	h.auth.mu.Lock()
	h.auth.sessions["other"] = session{
		identity: h.auth.sessions["browser"].identity, csrf: "token2", id: "s2",
		idle: h.clock.Now().Add(time.Hour), absolute: h.clock.Now().Add(time.Hour),
	}
	h.auth.mu.Unlock()
	req := httptest.NewRequest(http.MethodGet, "https://host.test"+accountResourcesPath, nil)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "other"})
	rec := httptest.NewRecorder()
	h.handler.ServeHTTP(rec, req)
	if rec.Code != 200 {
		t.Fatalf("other session: %d %s", rec.Code, rec.Body.String())
	}

	// Revocation during the daemon sweep refuses the reply with 401.
	h.clock.Advance(2 * time.Second)
	hold := make(chan struct{})
	started := make(chan struct{}, 1)
	h.daemon.setResourceHold(hold, started)
	results := make(chan *httptest.ResponseRecorder, 1)
	req = httptest.NewRequest(http.MethodGet, "https://host.test"+accountResourcesPath, nil)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "other"})
	go func() {
		rec := httptest.NewRecorder()
		h.handler.ServeHTTP(rec, req)
		results <- rec
	}()
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("resource sweep did not start")
	}
	h.auth.mu.Lock()
	delete(h.auth.sessions, "other")
	h.auth.mu.Unlock()
	close(hold)
	h.daemon.setResourceHold(nil, nil)
	rec = <-results
	srError(t, rec, 401, "authentication_required")

	// A site mask during the sweep refuses the reply with 403.
	h.clock.Advance(2 * time.Second)
	h.auth.mu.Lock()
	h.auth.sessions["other"] = session{
		identity: h.auth.sessions["browser"].identity, csrf: "token2", id: "s2",
		idle: h.clock.Now().Add(time.Hour), absolute: h.clock.Now().Add(time.Hour),
	}
	h.auth.mu.Unlock()
	hold = make(chan struct{})
	started = make(chan struct{}, 1)
	h.daemon.setResourceHold(hold, started)
	results = make(chan *httptest.ResponseRecorder, 1)
	req = httptest.NewRequest(http.MethodGet, "https://host.test"+accountResourcesPath, nil)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "other"})
	go func() {
		rec := httptest.NewRecorder()
		h.handler.ServeHTTP(rec, req)
		results <- rec
	}()
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("second resource sweep did not start")
	}
	h.auth.broker.(*srBroker).setFacts(without("server-resources"), nil)
	close(hold)
	h.daemon.setResourceHold(nil, nil)
	rec = <-results
	srError(t, rec, 403, "experiment_disabled")
}

type arFixtureFunc func(time.Time) AccountResourcesFixtureReply

func (f arFixtureFunc) AccountResourcesReply(now time.Time) AccountResourcesFixtureReply {
	return f(now)
}

func TestAccountResourcesFixtureAndSharedPreference(t *testing.T) {
	h := newARHarness(t)
	valid := []byte(`{"schema_version":1,"sampled_at":"2026-01-01T10:00:00.000Z","coverage":"complete","truncated":false,"remainder_bytes":0,"groups":[]}`)
	h.auth.accountResourcesFixture = arFixtureFunc(func(time.Time) AccountResourcesFixtureReply {
		return AccountResourcesFixtureReply{Body: valid}
	})
	w := h.request(http.MethodGet, accountResourcesPath, nil)
	if w.Code != 200 || string(w.Body.Bytes()) != string(valid) {
		t.Fatalf("fixture: %d %s", w.Code, w.Body.String())
	}
	h.auth.accountResourcesFixture = arFixtureFunc(func(time.Time) AccountResourcesFixtureReply {
		return AccountResourcesFixtureReply{Status: http.StatusServiceUnavailable}
	})
	w = h.request(http.MethodGet, accountResourcesPath, nil)
	srError(t, w, 503, "resources_unavailable")
	h.auth.accountResourcesFixture = arFixtureFunc(func(time.Time) AccountResourcesFixtureReply {
		return AccountResourcesFixtureReply{Body: []byte(strings.Repeat("x", accountResourcesMaxReply+1))}
	})
	w = h.request(http.MethodGet, accountResourcesPath, nil)
	srError(t, w, 503, "resources_unavailable")
	h.auth.accountResourcesFixture = nil

	// Concurrent requests share one preference check.
	h.clock.Advance(2 * time.Second)
	h.daemon.setResource(h.daemonReply("complete", true, 1<<20, []map[string]any{arGroup("unassociated", nil, nil, arProcess(5310, "sleep", 5, uint64(1<<20), nil, nil))}), http.StatusOK)
	hold := make(chan struct{})
	started := make(chan struct{}, 1)
	h.daemon.mu.Lock()
	h.daemon.prefHold, h.daemon.prefStarted = hold, started
	h.daemon.mu.Unlock()
	const n = 5
	results := make(chan *httptest.ResponseRecorder, n)
	for i := 0; i < n; i++ {
		go func() { results <- h.request(http.MethodGet, accountResourcesPath, nil) }()
	}
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("preference check did not start")
	}
	time.Sleep(10 * time.Millisecond)
	if prefs, _ := h.daemon.counts(); prefs != 4 { // three fixture calls plus this shared check
		t.Fatalf("concurrent preference checks dialled %d", prefs)
	}
	close(hold)
	h.daemon.mu.Lock()
	h.daemon.prefHold, h.daemon.prefStarted = nil, nil
	h.daemon.mu.Unlock()
	for i := 0; i < n; i++ {
		w := <-results
		if w.Code != 200 {
			t.Fatalf("shared preference %d: %d %s", i, w.Code, w.Body.String())
		}
	}
}
