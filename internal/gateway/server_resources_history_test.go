//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/testpython"
)

func srHistoryFacts(optIn bool) siterules.Snapshot {
	v := "false"
	if optIn {
		v = "true"
	}
	return siterules.Snapshot{Revision: 1, Entries: []siterules.Fact{{
		Entry:  siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ServerHistory}, Value: json.RawMessage(v)},
		Source: siterules.FromBrowser,
	}}}
}

func (h *srHarness) historyRequest(now time.Time, rangeName string) *httptest.ResponseRecorder {
	h.t.Helper()
	h.auth.settings.Administrators = []string{"42"}
	h.clock.mu.Lock()
	h.clock.t = now
	h.clock.mu.Unlock()
	return h.request(http.MethodGet, serverResourcesHistoryPath+"?range="+rangeName, nil)
}

func srHistoryTick(at time.Time, avail uint64, busy int, warning serverResourcesWarning) *serverResourcesTick {
	observed := at
	total := uint64(16) << 30
	return &serverResourcesTick{
		sampledAt: at,
		memory:    &serverMemoryReading{observed: observed, total: total, available: avail},
		cpu:       &serverCPUReading{observed: observed, busyBP: busy, logicalCPUs: 4},
		memPSI:    &serverPSIReading{observed: observed, avg10BP: 10},
		cpuPSI:    &serverPSIReading{observed: observed, avg10BP: 20},
		disk:      &serverDiskReading{observed: observed, capacity: 100 << 30, free: 50 << 30},
		warning:   warning,
	}
}

func srHistoryMatchSchema(t *testing.T, body string) {
	t.Helper()
	python := testpython.Validator(t)
	cmd := exec.Command(python, "-c", `import sys,runpy,json
m=runpy.run_path('../../scripts/validate-contracts.py')
schema=m['schemas']['server-resources-history.schema.json']
m['Draft202012Validator'](schema,registry=m['registry'],format_checker=m['format_checker']).validate(json.load(sys.stdin))`)
	cmd.Stdin = strings.NewReader(body)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("server-resources-history schema: %v\n%s\n%s", err, out, body)
	}
}

func TestSRHistoryHour(t *testing.T) {
	h := newSRHarness(t)

	s := h.auth.serverResources()
	base := h.clock.Now()
	onset := base.Add(6 * time.Second)
	clear := base.Add(8 * time.Second)
	warn := serverResourcesWarning{since: onset, reasons: []string{"memory_low"}}
	s.history.record(srHistoryTick(base, 8<<30, 1000, serverResourcesWarning{}), false)
	h.clock.Advance(2 * time.Second)
	s.history.record(srHistoryTick(base.Add(2*time.Second), 7<<30, 2000, serverResourcesWarning{}), false)
	// One missed sample at 10:00:04, then a warning onset at 10:00:06.
	h.clock.Advance(4 * time.Second)
	s.history.record(srHistoryTick(onset, 4<<30, 3000, warn), true)
	h.clock.Advance(2 * time.Second)
	s.history.record(srHistoryTick(clear, 5<<30, 1500, serverResourcesWarning{}), false)
	h.clock.Advance(2 * time.Second)
	now := h.clock.Now()
	s.history.record(srHistoryTick(now, 5<<30, 1200, serverResourcesWarning{}), false)

	w := h.historyRequest(now, "hour")
	if w.Code != 200 {
		t.Fatalf("hour history: %d %s", w.Code, w.Body.String())
	}
	if w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("Content-Type") != "application/json" || w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("reply headers")
	}
	srHistoryMatchSchema(t, w.Body.String())
	var reply serverHistoryHourReply
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	if reply.Range != "hour" || reply.ResolutionSeconds != 2 || reply.Collection != "off" || len(reply.Buckets) != 5 {
		t.Fatalf("hour reply = %s", w.Body.String())
	}
	if reply.Buckets[2].At != formatServerTimestamp(onset) || reply.Buckets[2].Memory == nil || reply.Buckets[2].Memory.AvailableBytes != 4<<30 || reply.Buckets[2].CPU == nil || reply.Buckets[2].CPU.BusyBP != 3000 {
		t.Fatalf("hour bucket = %+v", reply.Buckets[2])
	}
	if len(reply.Gaps) != 2 || reply.Gaps[0].Reason != "stopped" || reply.Gaps[1].From != formatServerTimestamp(base.Add(4*time.Second)) || reply.Gaps[1].To != formatServerTimestamp(onset) || reply.Gaps[1].Reason != "missed" {
		t.Fatalf("hour gaps = %+v", reply.Gaps)
	}
	if len(reply.Warnings) != 2 || reply.Warnings[0].At != formatServerTimestamp(onset) || reply.Warnings[0].Since == nil || *reply.Warnings[0].Since != formatServerTimestamp(onset) || len(reply.Warnings[0].Reasons) != 1 || reply.Warnings[0].Reasons[0] != "memory_low" || reply.Warnings[1].At != formatServerTimestamp(clear) || reply.Warnings[1].Since != nil || len(reply.Warnings[1].Reasons) != 0 {
		t.Fatalf("hour warnings = %+v", reply.Warnings)
	}

	// A stopped sampler run leaves a stopped gap, and a backward clock jump
	// leaves a clock gap rather than drawing over the repeated time.
	s.history.noteRunStart()
	h.clock.Advance(10 * time.Second)
	stoppedAt := h.clock.Now()
	s.history.record(srHistoryTick(stoppedAt, 5<<30, 900, serverResourcesWarning{}), false)
	w = h.historyRequest(stoppedAt, "hour")
	var stopped serverHistoryHourReply
	if err := json.Unmarshal(w.Body.Bytes(), &stopped); err != nil {
		t.Fatal(err)
	}
	foundStopped := false
	for _, g := range stopped.Gaps {
		if g.Reason == "stopped" {
			foundStopped = true
		}
	}
	if !foundStopped {
		t.Fatalf("stopped gap missing: %+v", stopped.Gaps)
	}

	beforeJump := stoppedAt
	h.clock.mu.Lock()
	h.clock.t = beforeJump.Add(-30 * time.Second)
	h.clock.mu.Unlock()
	jumpAt := h.clock.Now()
	s.history.record(srHistoryTick(jumpAt, 6<<30, 700, serverResourcesWarning{}), false)
	w = h.historyRequest(jumpAt, "hour")
	if w.Code != 200 {
		t.Fatalf("after clock jump: %d %s", w.Code, w.Body.String())
	}
	srHistoryMatchSchema(t, w.Body.String())
	var jumped serverHistoryHourReply
	_ = json.Unmarshal(w.Body.Bytes(), &jumped)
	foundClock := false
	for _, g := range jumped.Gaps {
		if g.Reason == "clock" {
			foundClock = true
		}
	}
	if !foundClock {
		t.Fatalf("clock gap missing: %s", w.Body.String())
	}
}

func TestSRHistoryDayRestartExpiry(t *testing.T) {
	dir := t.TempDir()
	h := newSRHarness(t)

	h.auth.resourcesHistoryPath = filepath.Join(dir, serverHistoryStoreName)
	s := h.auth.serverResources()
	base := h.clock.Now()
	warnAt := base.Add(10 * time.Second)
	for i := 0; i < 31; i++ {
		at := base.Add(time.Duration(i) * 2 * time.Second)
		warning := serverResourcesWarning{}
		if i >= 5 && i < 30 {
			warning = serverResourcesWarning{since: warnAt, reasons: []string{"memory_low"}}
		}
		s.history.record(srHistoryTick(at, uint64(8-i%3)<<30, 1000+i, warning), false)
	}
	h.clock.Advance(62 * time.Second)
	// The tick at 10:01:00 finalized and wrote the 10:00 minute.
	if _, err := os.Stat(s.history.path); err != nil {
		t.Fatalf("day file not written: %v", err)
	}
	info, err := os.Stat(s.history.path)
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("day file permissions: %v %v", info, err)
	}
	data, _ := os.ReadFile(s.history.path)
	if strings.Contains(string(data), "alice") || strings.Contains(string(data), "/run/") || strings.Contains(string(data), "socket") || strings.Contains(string(data), "account") || strings.Contains(string(data), "process") || strings.Contains(string(data), "conversation") {
		t.Fatalf("identifiers leaked to day file: %s", data)
	}

	// A second gateway starts later from the same private state.
	h2 := newSRHarness(t)

	h2.auth.resourcesHistoryPath = filepath.Join(dir, serverHistoryStoreName)
	h2.clock.mu.Lock()
	h2.clock.t = base.Add(6 * time.Minute)
	h2.clock.mu.Unlock()
	s2 := h2.auth.serverResources()
	restartAt := h2.clock.Now()
	s2.history.record(srHistoryTick(restartAt, 5<<30, 1100, serverResourcesWarning{}), false)
	h2.clock.Advance(2 * time.Second)
	afterRestart := h2.clock.Now()
	s2.history.record(srHistoryTick(afterRestart, 5<<30, 1200, serverResourcesWarning{}), false)

	w := h2.historyRequest(h2.clock.Now(), "day")
	if w.Code != 200 {
		t.Fatalf("day history after restart: %d %s", w.Code, w.Body.String())
	}
	srHistoryMatchSchema(t, w.Body.String())
	var reply serverHistoryDayReply
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(w.Body.String(), `{"schema_version":1,"range":"day"`) && reply.Range != "day" {
		t.Fatal("not a day reply")
	}
	if len(reply.Buckets) != 2 {
		t.Fatalf("day buckets = %+v", reply.Buckets)
	}
	if reply.Buckets[0].At != formatServerTimestamp(base.Truncate(time.Minute)) || reply.Buckets[0].Coverage != "complete" || reply.Buckets[0].Samples != 30 || reply.Buckets[0].Memory == nil || reply.Buckets[0].Memory.Min >= reply.Buckets[0].Memory.Max {
		t.Fatalf("first day bucket = %+v", reply.Buckets[0])
	}
	if reply.Buckets[1].At != formatServerTimestamp(restartAt.Truncate(time.Minute)) || reply.Buckets[1].Coverage != "partial" {
		t.Fatalf("restart bucket = %+v", reply.Buckets[1])
	}
	foundStopped := false
	for _, g := range reply.Gaps {
		if g.Reason == "stopped" && g.From == formatServerTimestamp(base.Truncate(time.Minute).Add(time.Minute)) && g.To == formatServerTimestamp(restartAt) {
			foundStopped = true
		}
	}
	if !foundStopped {
		t.Fatalf("restart stopped gap missing: %+v", reply.Gaps)
	}
	if len(reply.Warnings) < 2 || reply.Warnings[0].At != formatServerTimestamp(warnAt) || reply.Warnings[0].Since == nil || *reply.Warnings[0].Since != formatServerTimestamp(warnAt) {
		t.Fatalf("persisted warning edges = %+v", reply.Warnings)
	}

	// With collection off, after a day the old minute expires and the reply
	// carries no old reading; the private file is pruned too.
	later := h2.clock.Now().Add(25 * time.Hour)
	h2.clock.Advance(later.Sub(h2.clock.Now()))
	w = h2.historyRequest(later, "day")
	if w.Code != 200 {
		t.Fatalf("expired day read: %d %s", w.Code, w.Body.String())
	}
	var expired serverHistoryDayReply
	if err := json.Unmarshal(w.Body.Bytes(), &expired); err != nil {
		t.Fatal(err)
	}
	if len(expired.Buckets) != 0 || expired.Collection != "off" {
		t.Fatalf("expired day reply = %s", w.Body.String())
	}
	srWait(t, "expired history compacted", func() bool {
		pruned, _ := os.ReadFile(s2.history.path)
		var disk serverHistoryDisk
		return json.Unmarshal(pruned, &disk) == nil && len(disk.Minutes) == 0
	})
}

func TestSRHistoryBrokenFileWriteFail(t *testing.T) {
	dir := t.TempDir()
	store := filepath.Join(dir, serverHistoryStoreName)
	if err := os.WriteFile(store, []byte("{not json"), 0600); err != nil {
		t.Fatal(err)
	}
	h := newSRHarness(t)

	h.auth.resourcesHistoryPath = store
	w := h.historyRequest(h.clock.Now(), "day")
	if w.Code != 200 {
		t.Fatalf("broken file stopped the route: %d %s", w.Code, w.Body.String())
	}
	var reply serverHistoryDayReply
	_ = json.Unmarshal(w.Body.Bytes(), &reply)
	if len(reply.Buckets) != 0 {
		t.Fatalf("broken file trusted: %s", w.Body.String())
	}
	if _, err := os.Stat(store + serverHistoryRejectedSuffix); err != nil {
		t.Fatalf("broken file not set aside: %v", err)
	}
	// A foreign-owned mode is also set aside, not trusted.
	if err := os.WriteFile(store, []byte(`{"version":1,"minutes":[]}`), 0644); err != nil {
		t.Fatal(err)
	}
	h2 := newSRHarness(t)
	h2.auth.resourcesHistoryPath = store
	s2 := h2.auth.serverResources()
	if len(s2.history.minutes) != 0 || s2.history.fileOff {
		t.Fatal("foreign-mode file was trusted")
	}
	if _, err := os.Stat(store + serverHistoryRejectedSuffix); err != nil {
		t.Fatalf("foreign-mode file not set aside: %v", err)
	}

	// A write that cannot happen leaves the gateway running and the readings
	// in memory.
	h3 := newSRHarness(t)

	h3.auth.resourcesHistoryPath = filepath.Join(dir, serverHistoryStoreName)
	s3 := h3.auth.serverResources()
	s3.history.path = filepath.Join(t.TempDir(), "missing", serverHistoryStoreName)
	base := h3.clock.Now()
	for i := 0; i < 31; i++ {
		s3.history.record(srHistoryTick(base.Add(time.Duration(i)*2*time.Second), 7<<30, 1000, serverResourcesWarning{}), false)
	}
	h3.clock.Advance(62 * time.Second)
	w = h3.historyRequest(h3.clock.Now(), "day")
	if w.Code != 200 {
		t.Fatalf("write failure stopped the route: %d %s", w.Code, w.Body.String())
	}
	var afterFail serverHistoryDayReply
	_ = json.Unmarshal(w.Body.Bytes(), &afterFail)
	if len(afterFail.Buckets) == 0 {
		t.Fatal("write failure lost in-memory history")
	}
	if !s3.running { // sampler was not started here; check the gateway object still serves
	}
	if s3.history.fileOff {
		t.Fatal("write failure marked state off")
	}
}

func TestSRHistoryNewAuthBrokenFile(t *testing.T) {
	dir := t.TempDir()
	store := filepath.Join(dir, serverHistoryStoreName)
	if err := os.WriteFile(store, []byte("not a history"), 0600); err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	p := &fakeProvider{id: "42", login: "alice", token: "synthetic-token"}
	a, err := NewAuth(OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback"}, AuthOptions{
		Provider: p, Sink: &fakeSink{}, Broker: newFakeBroker(), SessionFile: filepath.Join(dir, "sessions.json"),
		Now: func() time.Time { return now }, Log: slog.New(slog.DiscardHandler),
	})
	if err != nil || a == nil {
		t.Fatalf("NewAuth stopped on broken history: %v", err)
	}
	if _, err := os.Stat(store + serverHistoryRejectedSuffix); err != nil {
		t.Fatalf("broken history not set aside at startup: %v", err)
	}
}

func TestSRHistoryRouteChecks(t *testing.T) {
	h := newSRHarness(t)

	h.auth.settings.Administrators = []string{"42"}
	base := "https://host.test" + serverResourcesHistoryPath
	// Missing, expired, denied and revoked sessions are 401.
	direct := func(method, target string, mutate func(*http.Request)) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, target, nil)
		req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		if mutate != nil {
			mutate(req)
		}
		w := httptest.NewRecorder()
		h.auth.serverResourcesHistoryHTTP(w, req)
		return w
	}
	noCookie := httptest.NewRequest(http.MethodGet, base+"?range=hour", nil)
	rec := httptest.NewRecorder()
	h.handler.ServeHTTP(rec, noCookie)
	srError(t, rec, 401, "authentication_required")

	h.auth.mu.Lock()
	s := h.auth.sessions["browser"]
	s.idle = h.clock.Now().Add(-time.Second)
	h.auth.sessions["expired"] = s
	h.auth.mu.Unlock()
	req := httptest.NewRequest(http.MethodGet, base+"?range=hour", nil)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "expired"})
	rec = httptest.NewRecorder()
	h.handler.ServeHTTP(rec, req)
	srError(t, rec, 401, "authentication_required")

	// Non-admin is refused before readings are returned.
	h.auth.settings.Administrators = nil
	w := h.request(http.MethodGet, serverResourcesHistoryPath+"?range=hour", nil)
	srError(t, w, 403, "admin_required")
	h.auth.settings.Administrators = []string{"42"}

	// Query, path and method are strict.
	for name, bad := range map[string]*httptest.ResponseRecorder{
		"missing range": direct(http.MethodGet, base, nil),
		"empty query":   direct(http.MethodGet, base+"?", nil),
		"bad range":     direct(http.MethodGet, base+"?range=week", nil),
		"extra key":     direct(http.MethodGet, base+"?range=hour&x=1", nil),
		"duplicate":     direct(http.MethodGet, base+"?range=hour&range=day", nil),
		"encoded":       direct(http.MethodGet, base+"?range=%68our", nil),
		"trailing":      direct(http.MethodGet, base+"/?range=hour", nil),
		"wrong host":    direct(http.MethodGet, base+"?range=hour", func(r *http.Request) { r.Host = "other.test" }),
		"no tls":        direct(http.MethodGet, base+"?range=hour", func(r *http.Request) { r.TLS = nil }),
		"body":          direct(http.MethodGet, base+"?range=hour", func(r *http.Request) { r.ContentLength = 1; r.Body = io.NopCloser(strings.NewReader("x")) }),
		"transfer":      direct(http.MethodGet, base+"?range=hour", func(r *http.Request) { r.TransferEncoding = []string{"chunked"} }),
		"upgrade":       direct(http.MethodGet, base+"?range=hour", func(r *http.Request) { r.Header.Set("Upgrade", "websocket") }),
	} {
		if bad.Code != 400 {
			t.Errorf("%s: %d %s", name, bad.Code, bad.Body.String())
			continue
		}
		srError(t, bad, 400, "invalid_request")
	}
	for _, method := range []string{http.MethodPost, http.MethodPut, http.MethodDelete, http.MethodHead} {
		w := direct(method, base+"?range=hour", nil)
		srError(t, w, 405, "method_not_allowed")
		if w.Header().Get("Allow") != "GET" {
			t.Errorf("%s: Allow = %q", method, w.Header().Get("Allow"))
		}
	}
	// Revocation or role loss while the reply is being built refuses it.
	valid := []byte(`{"schema_version":1,"range":"hour","resolution_seconds":2,"from":"2026-01-01T09:00:00.000Z","to":"2026-01-01T10:00:00.000Z","collection":"off","buckets":[],"gaps":[],"warnings":[]}`)
	h.auth.historyFixture = srHistoryFixtureFunc(func(time.Time, string) ServerResourcesFixtureReply {
		h.auth.mu.Lock()
		delete(h.auth.sessions, "browser")
		h.auth.mu.Unlock()
		return ServerResourcesFixtureReply{Body: valid}
	})
	w = h.historyRequest(h.clock.Now(), "hour")
	srError(t, w, 401, "authentication_required")
	h.auth.mu.Lock()
	h.auth.sessions["browser"] = session{
		identity: Identity{Provider: "github", Subject: "42", UID: os.Getuid(), Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"},
		csrf:     "token", id: "s1", idle: h.clock.Now().Add(time.Hour), absolute: h.clock.Now().Add(time.Hour),
	}
	h.auth.mu.Unlock()
	h.auth.settings.Administrators = []string{"42"}
	h.auth.historyFixture = srHistoryFixtureFunc(func(time.Time, string) ServerResourcesFixtureReply {
		h.auth.mu.Lock()
		h.auth.settings.Administrators = nil
		h.auth.mu.Unlock()
		return ServerResourcesFixtureReply{Body: valid}
	})
	w = h.historyRequest(h.clock.Now(), "hour")
	srError(t, w, 403, "admin_required")
	h.auth.mu.Lock()
	h.auth.settings.Administrators = []string{"42"}
	h.auth.mu.Unlock()
	// Fixture 503, oversized and silence behave like the live route.
	h.auth.historyFixture = srHistoryFixtureFunc(func(time.Time, string) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Status: http.StatusServiceUnavailable}
	})
	w = h.historyRequest(h.clock.Now(), "hour")
	srError(t, w, 503, "resources_unavailable")
	h.auth.historyFixture = srHistoryFixtureFunc(func(time.Time, string) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Body: []byte(strings.Repeat("x", serverHistoryMaxReply+1))}
	})
	w = h.historyRequest(h.clock.Now(), "hour")
	srError(t, w, 503, "resources_unavailable")
	h.auth.historyFixture = srHistoryFixtureFunc(func(time.Time, string) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Silence: true}
	})
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Millisecond)
	defer cancel()
	req = httptest.NewRequest(http.MethodGet, base+"?range=hour", nil).WithContext(ctx)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	rec = httptest.NewRecorder()
	h.handler.ServeHTTP(rec, req)
	if rec.Body.Len() != 0 {
		t.Fatalf("silence replied: %d %q", rec.Code, rec.Body.String())
	}
}

type srHistoryFixtureFunc func(time.Time, string) ServerResourcesFixtureReply

func (f srHistoryFixtureFunc) ServerResourcesHistoryReply(now time.Time, rangeName string) ServerResourcesFixtureReply {
	return f(now, rangeName)
}

type srHistoryFilesystemBroker struct {
	*srBroker
	fsCalls int
	fs      QuotaFilesystem
}

func (b *srHistoryFilesystemBroker) ReadFilesystem(context.Context) (QuotaFilesystem, error) {
	b.mu.Lock()
	b.fsCalls++
	fs := b.fs
	b.mu.Unlock()
	return fs, nil
}

func TestSRHistoryUnattended(t *testing.T) {
	h := newSRHarness(t)

	h.healthyProc()
	fb := &srHistoryFilesystemBroker{srBroker: h.broker, fs: QuotaFilesystem{CapacityBytes: 100 << 30, FreeBytes: 40 << 30}}
	h.auth.broker = fb
	fb.setFacts(srHistoryFacts(true), nil)
	s := h.auth.serverResources()
	s.syncHistoryCollection()
	if !h.samplerRunning() {
		t.Fatal("site collection opt-in did not start the unattended sampler")
	}
	h.clock.Advance(2 * time.Second)
	h.waitTicks(1)
	if !h.auth.serverHistoryCollectionEnabled() {
		t.Fatal("collection should be on")
	}
	// The unattended disk probe uses the fixed filesystem read, never a
	// person's quota identity.
	srWait(t, "unattended filesystem read", func() bool {
		fb.mu.Lock()
		defer fb.mu.Unlock()
		return fb.fsCalls > 0
	})
	if fb.quotaCount() != 0 {
		t.Fatalf("unattended sampling replayed a person's identity: %v", fb.quotaCalls)
	}
	fb.mu.Lock()
	fb.mu.Unlock()
	if len(s.history.ring) == 0 {
		t.Fatal("unattended tick was not recorded")
	}
	// Disabling the site collection rule stops the sampler on the next tick.
	fb.setFacts(srHistoryFacts(false), nil)
	h.clock.Advance(2 * time.Second)
	srWait(t, "sampler stopped on collection disable", func() bool { return !h.samplerRunning() })
	ticks := h.tickCount()
	h.clock.Advance(10 * time.Second)
	if h.tickCount() != ticks {
		t.Fatal("disabled sampler resumed")
	}
}

func TestSRHistoryIgnoresRetiredExperimentMask(t *testing.T) {
	h := newSRHarness(t)
	facts := without("server-resources")
	facts.Revision = 1
	h.broker.setFacts(facts, nil)
	if !h.auth.serverHistoryCollectionEnabled() {
		t.Fatal("old experiment ceiling masked the default collection")
	}
	h.broker.setFacts(srHistoryFacts(false), nil)
	if h.auth.serverHistoryCollectionEnabled() {
		t.Fatal("explicit off choice did not stop collection")
	}
}

func TestSRHistoryWarningNoIdentifiers(t *testing.T) {
	h := newSRHarness(t)

	h.auth.sessionFile = ""
	s := h.auth.serverResources()
	base := h.clock.Now()
	s.history.record(srHistoryTick(base, 8<<30, 1000, serverResourcesWarning{since: base, reasons: []string{"memory_low"}}), false)
	h.clock.Advance(2 * time.Second)
	s.history.record(srHistoryTick(base.Add(2*time.Second), 8<<30, 1100, serverResourcesWarning{since: base, reasons: []string{"memory_low"}}), false)
	w := h.historyRequest(h.clock.Now(), "day")
	if w.Code != 200 {
		t.Fatalf("day read: %d %s", w.Code, w.Body.String())
	}
	srHistoryMatchSchema(t, w.Body.String())
	for _, bad := range []string{"alice", "42", "socket", "process", "conversation", "account", "/home"} {
		if strings.Contains(w.Body.String(), bad) {
			t.Fatalf("history reply leaked %q: %s", bad, w.Body.String())
		}
	}
	var reply serverHistoryDayReply
	_ = json.Unmarshal(w.Body.Bytes(), &reply)
	if len(reply.Warnings) != 1 || reply.Warnings[0].At != formatServerTimestamp(base) || reply.Warnings[0].Since == nil || *reply.Warnings[0].Since != formatServerTimestamp(base) || len(reply.Warnings[0].Reasons) != 1 || reply.Warnings[0].Reasons[0] != "memory_low" {
		t.Fatalf("warning edge = %+v", reply.Warnings)
	}
}

func BenchmarkSRHistoryTick(b *testing.B) {
	root := b.TempDir()
	write := func(name, body string) {
		p := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(p), 0700); err != nil {
			b.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0600); err != nil {
			b.Fatal(err)
		}
	}
	write("meminfo", "MemTotal:       16777216 kB\nMemFree:         2097152 kB\nMemAvailable:    8388608 kB\n")
	write("stat", "cpu  100 0 100 800 0 0 0 0 0 0\ncpu0 50 0 50 400 0 0 0 0 0 0\ncpu1 50 0 50 400 0 0 0 0 0 0\n")
	write("pressure/memory", "some avg10=0.10 avg60=0.10 avg300=0.10 total=1\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n")
	write("pressure/cpu", "some avg10=0.20 avg60=0.20 avg300=0.20 total=1\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n")
	start := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	clock := newSRClock(start)
	defer clock.Close()
	a := &Auth{
		cfg:               OAuthConfig{Origin: "https://host.test"},
		broker:            &srBroker{facts: srHistoryFacts(true), fs: QuotaFilesystem{CapacityBytes: 100 << 30, FreeBytes: 50 << 30}},
		now:               clock.Now,
		sessions:          map[string]session{},
		resourcesClock:    clock,
		resourcesProcRoot: root,
		log:               slog.New(slog.DiscardHandler),
	}
	s := newServerResourcesSampler(a)
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		clock.mu.Lock()
		clock.t = start.Add(time.Duration(i) * 2 * time.Second)
		clock.mu.Unlock()
		s.tick(false)
	}
}

func BenchmarkSRHistoryAppendDay(b *testing.B) {
	dir := b.TempDir()
	start := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	h := &serverResourcesHistory{path: filepath.Join(dir, serverHistoryStoreName), log: slog.New(slog.DiscardHandler)}
	for i := 0; i < 2880; i++ {
		h.minutes = append(h.minutes, serverHistoryMinute{
			start: start.Add(time.Duration(i) * time.Minute), samples: 30,
			memTotal: 16 << 30, hasMemTotal: true,
			memory:       serverHistorySummary{valid: true, last: int64(8<<30 + i), min: int64(8<<30 + i - 100), max: int64(8<<30 + i + 100), observedAt: start.Add(time.Duration(i)*time.Minute + 58*time.Second), samples: 30},
			cpu:          serverHistorySummary{valid: true, last: 1500, min: 1000, max: 2000, observedAt: start.Add(time.Duration(i)*time.Minute + 58*time.Second), samples: 30},
			memPressure:  serverHistorySummary{valid: true, last: 10, min: 0, max: 20, observedAt: start.Add(time.Duration(i)*time.Minute + 58*time.Second), samples: 30},
			cpuPressure:  serverHistorySummary{valid: true, last: 20, min: 0, max: 40, observedAt: start.Add(time.Duration(i)*time.Minute + 58*time.Second), samples: 30},
			diskCapacity: 100 << 30, hasDiskCapcity: true,
			disk: serverHistorySummary{valid: true, last: int64(50<<30 + i), min: int64(50<<30 + i - 10), max: int64(50<<30 + i + 10), observedAt: start.Add(time.Duration(i)*time.Minute + 5*time.Second), samples: 1},
		})
	}
	rows := h.minutes
	b.ResetTimer()
	var dayBytes int64
	for run := 0; run < b.N; run++ {
		written := int64(0)
		h.writeLine = func(f *os.File, data []byte) (int, error) {
			n, err := f.Write(data)
			written += int64(n)
			return n, err
		}
		for i := 1439; i < len(rows); i++ {
			h.minutes = rows[i-1439 : i+1]
			h.dirty = i == 1439 // initial rolling day; count only the next day
			h.lastWriteAttempt = time.Time{}
			h.persistLocked(rows[i].start.Add(time.Minute))
			if h.dirty {
				b.Fatal("could not write history")
			}
			if i == 1439 {
				written = 0
			}
		}
		dayBytes += written
	}
	b.ReportMetric(float64(dayBytes)/float64(b.N), "bytes/day")
}

func TestSRHistoryImportsLegacyFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), serverHistoryStoreName)
	base := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	old, err := json.Marshal(serverHistoryDisk{Version: 1, Minutes: []serverHistoryDiskMinute{
		{Start: base.UnixMilli(), Samples: 30},
	}})
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, old, 0600); err != nil {
		t.Fatal(err)
	}
	h := &serverResourcesHistory{path: path, log: slog.New(slog.DiscardHandler)}
	h.load(base.Add(time.Minute))
	if len(h.minutes) != 1 || !h.minutes[0].start.Equal(base) {
		t.Fatal("legacy minute was not imported")
	}
	data, err := os.ReadFile(path)
	if err != nil || !bytes.Equal(data, append(old, '\n')) {
		t.Fatalf("legacy history did not become a checkpoint: %s (%v)", data, err)
	}
}

func TestSRHistoryReadsV050ProcessorWait(t *testing.T) {
	path := filepath.Join(t.TempDir(), serverHistoryStoreName)
	base := time.UnixMilli(1767261600000).UTC()
	// A v0.5.0 checkpoint with a complete CPU minute and a CPU-only edge.
	const old = `{"version":1,"minutes":[{"s":1767261600000,"n":30,"c":[8500,8500,8500,1767261658000,30],"cp":[2800,2800,2800,1767261658000,30]}],"warnings":[{"a":1767261600000,"s":1767261600000,"r":["cpu_wait"]}]}` + "\n"
	if err := os.WriteFile(path, []byte(old), 0600); err != nil {
		t.Fatal(err)
	}
	now := base.Add(2 * time.Minute)
	h := &serverResourcesHistory{path: path, log: slog.New(slog.DiscardHandler)}
	h.load(now)
	h.record(srHistoryTick(now, 7<<30, 8500, serverResourcesWarning{}), false)
	reply := h.dayReply(now, true)
	if len(reply.Warnings) != 2 || len(reply.Warnings[0].Reasons) != 1 || reply.Warnings[0].Reasons[0] != "cpu_wait" || len(reply.Warnings[1].Reasons) != 0 {
		t.Fatalf("old processor wait and its clear edge = %+v", reply.Warnings)
	}
	if len(reply.Buckets) == 0 || reply.Buckets[0].CPUPressure == nil || reply.Buckets[0].CPUPressure.Last != 2800 {
		t.Fatalf("old processor wait reading was lost: %+v", reply.Buckets)
	}
}

func TestSRHistoryAppendTornWriteAndRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), serverHistoryStoreName)
	base := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	open := func(now time.Time) *serverResourcesHistory {
		h := &serverResourcesHistory{path: path, log: slog.New(slog.DiscardHandler)}
		h.load(now)
		return h
	}
	h := open(base)
	for i := 0; i < 2; i++ {
		h.record(srHistoryTick(base.Add(time.Duration(i)*time.Minute), 7<<30, 1000, serverResourcesWarning{}), false)
	}
	first, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	h.record(srHistoryTick(base.Add(2*time.Minute), 7<<30, 1000, serverResourcesWarning{}), false)
	second, err := os.ReadFile(path)
	if err != nil || !bytes.HasPrefix(second, first) || bytes.Count(second, []byte{'\n'}) != 2 {
		t.Fatalf("second minute rewrote the first: %s (%v)", second, err)
	}
	h.writeLine = func(f *os.File, data []byte) (int, error) {
		n, err := f.Write(data[:len(data)/2])
		if err != nil {
			return n, err
		}
		return n, syscall.ENOSPC
	}
	h.record(srHistoryTick(base.Add(3*time.Minute), 7<<30, 1000, serverResourcesWarning{}), false)
	if !h.dirty || len(h.minutes) != 3 || len(h.ring) != 4 {
		t.Fatal("short write lost live data")
	}
	torn, err := os.ReadFile(path)
	if err != nil || !bytes.HasPrefix(torn, second) || bytes.HasSuffix(torn, []byte{'\n'}) {
		t.Fatal("fixture did not make a torn tail", err)
	}
	restarted := open(base.Add(4 * time.Minute))
	if len(restarted.minutes) != 2 || !restarted.minutes[1].start.Equal(base.Add(time.Minute)) {
		t.Fatalf("restart did not recover the complete prefix: %+v", restarted.minutes)
	}
	restarted.record(srHistoryTick(base.Add(4*time.Minute), 7<<30, 1000, serverResourcesWarning{}), false)
	restarted.record(srHistoryTick(base.Add(5*time.Minute), 7<<30, 1000, serverResourcesWarning{}), false)
	if again := open(base.Add(6 * time.Minute)); len(again.minutes) != 3 || !again.minutes[2].start.Equal(base.Add(4*time.Minute)) {
		t.Fatal("could not append after repair")
	}
}

func TestSRHistoryMaintenanceExpiresWithoutReadsOrSampling(t *testing.T) {
	dir := t.TempDir()
	h := newSRHarness(t)

	h.auth.resourcesHistoryPath = filepath.Join(dir, serverHistoryStoreName)
	s := h.auth.serverResources()
	base := h.clock.Now()
	for i := 0; i < 31; i++ {
		s.history.record(srHistoryTick(base.Add(time.Duration(i)*2*time.Second), 7<<30, 1000, serverResourcesWarning{}), false)
	}
	data, err := os.ReadFile(s.history.path)
	if err != nil {
		t.Fatalf("minute not written: %v", err)
	}
	var disk serverHistoryDisk
	if err := json.Unmarshal(data, &disk); err != nil || len(disk.Minutes) != 1 {
		t.Fatalf("minute before expiry: %s %v", data, err)
	}
	// Arm the timer before jumping the fake clock. Otherwise the jump can
	// land between Now and NewTimer and schedule the old delay after expiry.
	// The first deadline can be for the run marker rather than the minute.
	const jump = 25 * time.Hour
	srWait(t, "maintenance expiry timer", func() bool {
		h.clock.mu.Lock()
		defer h.clock.mu.Unlock()
		for _, ft := range h.clock.timers {
			if !ft.stopped && !ft.fired && ft.at.After(base) && ft.at.Sub(base) <= jump {
				return true
			}
		}
		return false
	})
	// Collection is off and no reply or restart happens; the independent
	// retention timer must still prune the file.
	h.clock.Advance(jump)
	srWait(t, "day file expired without a read", func() bool {
		data, err := os.ReadFile(s.history.path)
		if err != nil {
			return false
		}
		var disk serverHistoryDisk
		return json.Unmarshal(data, &disk) == nil && len(disk.Minutes) == 0
	})
}

func TestSRHistoryDirtyWriteRetriesWhenSpaceReturns(t *testing.T) {
	dir := t.TempDir()
	stateDir := filepath.Join(dir, "state")
	h := newSRHarness(t)

	h.auth.resourcesHistoryPath = filepath.Join(stateDir, serverHistoryStoreName)
	s := h.auth.serverResources()
	base := h.clock.Now()
	for i := 0; i < 31; i++ {
		s.history.record(srHistoryTick(base.Add(time.Duration(i)*2*time.Second), 7<<30, 1000, serverResourcesWarning{}), false)
	}
	h.clock.Advance(2 * time.Second)
	if _, err := os.Stat(s.history.path); err == nil {
		t.Fatal("write unexpectedly succeeded without state directory")
	}
	s.history.mu.Lock()
	dirty := s.history.dirty
	s.history.mu.Unlock()
	if !dirty {
		t.Fatal("failed write did not keep a dirty trigger")
	}
	// Wait until the short retry timer exists before advancing the synthetic clock.
	srWait(t, "maintenance retry timer", func() bool {
		h.clock.mu.Lock()
		defer h.clock.mu.Unlock()
		for _, ft := range h.clock.timers {
			if !ft.stopped && !ft.fired && ft.at.Sub(h.clock.t).Abs() <= 2*serverHistoryWriteRetry {
				return true
			}
		}
		return false
	})
	if err := os.MkdirAll(stateDir, 0700); err != nil {
		t.Fatal(err)
	}
	h.clock.Advance(2 * serverHistoryWriteRetry)
	deadline := time.Now().Add(10 * time.Second)
	for {
		s.history.mu.Lock()
		dirty = s.history.dirty
		s.history.mu.Unlock()
		_, statErr := os.Stat(s.history.path)
		if !dirty && statErr == nil {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("dirty day file was not written after space returned")
		}
		time.Sleep(time.Millisecond)
	}
}

func TestSRHistoryNormalizesMonotonicWallTime(t *testing.T) {
	// F3 regression: a production time.Now carries a monotonic reading, which
	// would hide a wall-clock step from Before/Sub unless stripped.
	a := &Auth{log: slog.New(slog.DiscardHandler)}
	clock := realServerResourcesClock{now: func() time.Time { return time.Now() }}
	h := newServerResourcesHistory(a, clock)
	if h.path != "" {
		t.Fatal("unexpected history path in synthetic test")
	}
	h.record(srHistoryTick(time.Now(), 8<<30, 1000, serverResourcesWarning{}), false)
	if strings.Contains(h.lastTick.String(), " m=") || len(h.ring) != 1 || strings.Contains(h.ring[0].at.String(), " m=") {
		t.Fatalf("monotonic component kept: last=%q ring=%q", h.lastTick, h.ring[0].at)
	}
}

func TestSRHistoryDayResponseCapsCombinedBuckets(t *testing.T) {
	base := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	now := base.Add(24*time.Hour + 2*time.Second)
	h := &serverResourcesHistory{}
	for i := 0; i < 1440; i++ {
		start := base.Add(time.Duration(i) * time.Minute)
		h.minutes = append(h.minutes, serverHistoryMinute{
			start: start, samples: 30,
			memory: serverHistorySummary{valid: true, last: 1, min: 1, max: 1, observedAt: start.Add(58 * time.Second), samples: 30},
		})
	}
	h.current = &serverHistoryMinute{
		start: now.Truncate(time.Minute), samples: 1,
		memory: serverHistorySummary{valid: true, last: 1, min: 1, max: 1, observedAt: now, samples: 1},
	}
	reply := h.dayReply(now, false)
	if len(reply.Buckets) != serverHistoryMaxDayBuckets {
		t.Fatalf("day reply buckets = %d", len(reply.Buckets))
	}
	if reply.Buckets[0].At != formatServerTimestamp(base.Add(time.Minute)) || reply.Buckets[len(reply.Buckets)-1].At != formatServerTimestamp(now.Truncate(time.Minute)) {
		t.Fatalf("day cap kept wrong buckets: first=%s last=%s", reply.Buckets[0].At, reply.Buckets[len(reply.Buckets)-1].At)
	}
	body, err := json.Marshal(reply)
	if err != nil {
		t.Fatal(err)
	}
	srHistoryMatchSchema(t, string(body))
}

func TestSRHistoryIdleSession(t *testing.T) {
	h := newSRHarness(t)
	h.auth.historyFixture = srHistoryFixtureFunc(func(time.Time, string) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Body: []byte(`{}`)}
	})
	sess := h.auth.sessions["browser"]
	sess.idleDays = 1
	sess.idle = h.clock.Now().Add(20 * time.Minute)
	h.auth.sessions["browser"] = sess
	h.clock.Advance(19 * time.Minute)
	if w := h.historyRequest(h.clock.Now(), "hour"); w.Code != 200 {
		t.Fatalf("before idle deadline: %d %s", w.Code, w.Body)
	}
	h.clock.Advance(time.Minute)
	srError(t, h.historyRequest(h.clock.Now(), "hour"), 401, "authentication_required")
}

func TestSRHistoryActiveWarningAcrossClockRollback(t *testing.T) {
	path := filepath.Join(t.TempDir(), serverHistoryStoreName)
	h := &serverResourcesHistory{path: path, log: slog.New(slog.DiscardHandler)}
	base := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	warnAt := base.Add(2 * time.Minute)
	warning := serverResourcesWarning{since: warnAt, reasons: []string{"memory_low"}}
	h.record(srHistoryTick(base, 7<<30, 1000, serverResourcesWarning{}), false)
	h.record(srHistoryTick(base.Add(time.Minute), 7<<30, 1000, serverResourcesWarning{}), false)
	h.record(srHistoryTick(warnAt, 1<<30, 1000, warning), false)
	now := base.Add(time.Minute + 5*time.Second)
	h.record(srHistoryTick(now, 1<<30, 1000, warning), false)
	loaded := &serverResourcesHistory{path: path, log: h.log}
	loaded.load(now)
	if len(loaded.minutes) != 1 || len(loaded.warnings) == 0 {
		t.Fatal("rollback made the checkpoint unreadable")
	}
	last := loaded.warnings[len(loaded.warnings)-1]
	if !last.hasSince || !last.since.Equal(now) || len(last.reasons) != 1 || last.reasons[0] != "memory_low" {
		t.Fatalf("rollback warning = %+v", last)
	}
}

func TestSRHistoryRecoveryKeepsAlreadyTimestampedWarning(t *testing.T) {
	path := filepath.Join(t.TempDir(), serverHistoryStoreName)
	h := &serverResourcesHistory{path: path, log: slog.New(slog.DiscardHandler)}
	base := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	for i := 0; i < 4; i++ {
		h.record(srHistoryTick(base.Add(time.Duration(i)*time.Minute), 7<<30, 1000, serverResourcesWarning{}), false)
	}
	now := base.Add(4*time.Minute - time.Second)
	warning := serverResourcesWarning{since: now, reasons: []string{"memory_low"}}
	tick := srHistoryTick(now, 1<<30, 1000, warning)

	// The sampler assigned the timestamp, but maintenance gets the lock
	// first and repairs a failed write with a checkpoint.
	h.dirty = true
	h.pruneLocked(now.Add(2 * time.Second))
	h.persistLocked(now.Add(2 * time.Second))
	h.record(tick, false)
	h.record(srHistoryTick(now.Add(time.Minute), 1<<30, 1000, warning), false)

	loaded := &serverResourcesHistory{path: path, log: h.log}
	loaded.load(now.Add(2 * time.Minute))
	if len(loaded.minutes) != 4 || loaded.minutes[3].samples != 2 {
		t.Fatalf("maintenance closed a minute before its delayed tick: %+v", loaded.minutes)
	}
	if len(loaded.warnings) != 1 || !loaded.warnings[0].at.Equal(now) {
		t.Fatalf("warning was skipped by the recovery checkpoint: %+v", loaded.warnings)
	}
}
