//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	"errors"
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

// srClock is a deterministic wall and timer clock for the sampler.
type srClock struct {
	mu     sync.Mutex
	t      time.Time
	timers []*srTimer
	closed bool
}

type srTimer struct {
	at      time.Time
	ch      chan time.Time
	stopped bool
	fired   bool
}

func newSRClock(t time.Time) *srClock { return &srClock{t: t} }

func (c *srClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.t
}

func (c *srClock) NewTimer(d time.Duration) (<-chan time.Time, func()) {
	c.mu.Lock()
	defer c.mu.Unlock()
	ch := make(chan time.Time, 1)
	if c.closed || d <= 0 {
		ch <- c.t
		return ch, func() {}
	}
	ft := &srTimer{at: c.t.Add(d), ch: ch}
	c.timers = append(c.timers, ft)
	return ch, func() {
		c.mu.Lock()
		ft.stopped = true
		c.mu.Unlock()
	}
}

func (c *srClock) fireLocked(now time.Time) []*srTimer {
	var due []*srTimer
	for _, ft := range c.timers {
		if !ft.stopped && !ft.fired && !ft.at.After(now) {
			ft.fired = true
			due = append(due, ft)
		}
	}
	return due
}

func (c *srClock) Advance(d time.Duration) {
	c.mu.Lock()
	c.t = c.t.Add(d)
	now := c.t
	due := c.fireLocked(now)
	c.mu.Unlock()
	for _, ft := range due {
		ft.ch <- now
	}
}

func (c *srClock) Close() {
	c.mu.Lock()
	c.t = c.t.Add(24 * time.Hour)
	now := c.t
	c.closed = true
	due := c.fireLocked(now)
	c.mu.Unlock()
	for _, ft := range due {
		ft.ch <- now
	}
}

// srDaemon is the synthetic daemon answering account preferences.
type srDaemon struct {
	mu      sync.Mutex
	reply   string
	status  int
	hold    chan struct{}
	started chan struct{}
	calls   int
}

func (d *srDaemon) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	d.mu.Lock()
	d.calls++
	reply, status, hold, started := d.reply, d.status, d.hold, d.started
	if started != nil {
		select {
		case started <- struct{}{}:
		default:
		}
	}
	d.mu.Unlock()
	if r.URL.Path != accountPreferencesPath || r.Method != http.MethodGet {
		http.NotFound(w, r)
		return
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
	if reply == "" {
		reply = `{"schema_version":1,"experimental":{"server-resources":true}}`
	}
	_, _ = io.WriteString(w, reply)
}

func (d *srDaemon) set(reply string, status int) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.reply, d.status = reply, status
}

func (d *srDaemon) setEnabled(on bool) {
	if on {
		d.set(`{"schema_version":1,"experimental":{"server-resources":true}}`, http.StatusOK)
	} else {
		d.set(`{"schema_version":1,"experimental":{"server-resources":false}}`, http.StatusOK)
	}
}

func (d *srDaemon) setHold(hold, started chan struct{}) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.hold, d.started = hold, started
}

func (d *srDaemon) callCount() int {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.calls
}

// srBroker owns both the broker side and the filesystem quota read.
type srBroker struct {
	mu          sync.Mutex
	facts       siterules.Snapshot
	factsErr    error
	quota       Quota
	fs          QuotaFilesystem
	quotaErr    error
	quotaCalls  []string
	block       chan struct{}
	started     chan struct{}
	listCalls   int
	deadline    time.Time
	hasDeadline bool
	deadlineSet bool
}

func (b *srBroker) Exchange(context.Context, BrokerRequest) (BrokerReply, error) {
	return BrokerReply{}, errors.New("not used")
}
func (b *srBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.facts, b.factsErr
}
func (b *srBroker) ReadQuota(ctx context.Context, subject string) (Quota, QuotaFilesystem, error) {
	b.mu.Lock()
	b.quotaCalls = append(b.quotaCalls, subject)
	block, started := b.block, b.started
	q, fs, err := b.quota, b.fs, b.quotaErr
	b.deadline, b.hasDeadline = ctx.Deadline()
	b.deadlineSet = true
	b.mu.Unlock()
	if started != nil {
		select {
		case started <- struct{}{}:
		default:
		}
	}
	if block != nil {
		select {
		case <-block:
		case <-ctx.Done():
			return Quota{}, QuotaFilesystem{}, ctx.Err()
		}
	}
	return q, fs, err
}
func (b *srBroker) SetQuota(context.Context, string, uint64) error { return nil }
func (b *srBroker) ListQuotas(context.Context) ([]QuotaRow, QuotaFilesystem, error) {
	b.mu.Lock()
	b.listCalls++
	b.mu.Unlock()
	return []QuotaRow{}, QuotaFilesystem{CapacityBytes: 40 << 30, FreeBytes: 32 << 30}, nil
}
func (b *srBroker) quotaCount() int {
	b.mu.Lock()
	defer b.mu.Unlock()
	return len(b.quotaCalls)
}
func (b *srBroker) lastQuotaSubject() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	if len(b.quotaCalls) == 0 {
		return ""
	}
	return b.quotaCalls[len(b.quotaCalls)-1]
}
func (b *srBroker) setQuota(q Quota, fs QuotaFilesystem, err error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.quota, b.fs, b.quotaErr = q, fs, err
}
func (b *srBroker) setFacts(facts siterules.Snapshot, err error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.facts, b.factsErr = facts, err
}

type srFixtureFunc func(time.Time) ServerResourcesFixtureReply

func (f srFixtureFunc) ServerResourcesReply(now time.Time) ServerResourcesFixtureReply { return f(now) }

type srHarness struct {
	t        *testing.T
	clock    *srClock
	procRoot string
	broker   *srBroker
	daemon   *srDaemon
	auth     *Auth
	handler  http.Handler
	server   *http.Server
}

func srSetWithheld(t *testing.T, value bool) {
	old := serverResourcesWithheldState.Load()
	if value {
		serverResourcesWithheldState.Store(2)
	} else {
		serverResourcesWithheldState.Store(1)
	}
	t.Cleanup(func() { serverResourcesWithheldState.Store(old) })
}

func newSRHarness(t *testing.T) *srHarness {
	t.Helper()
	srSetWithheld(t, false)
	start := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	clock := newSRClock(start)
	procRoot := t.TempDir()
	for _, dir := range []string{"pressure"} {
		if err := os.MkdirAll(filepath.Join(procRoot, dir), 0o700); err != nil {
			t.Fatal(err)
		}
	}
	broker := &srBroker{fs: QuotaFilesystem{CapacityBytes: 100 << 30, FreeBytes: 50 << 30}, quota: Quota{UsageBytes: 1 << 30, LimitBytes: 8 << 30}}
	d := &srDaemon{}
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
		broker:            broker,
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
	h := &srHarness{t: t, clock: clock, procRoot: procRoot, broker: broker, daemon: d, auth: a, handler: NewWithAuth("", a), server: srv}
	t.Cleanup(func() {
		h.stopSampler()
		if h.auth.resources != nil {
			h.auth.resources.history.closeMaintenance()
		}
		clock.Close()
		if h.auth.resources != nil {
			h.auth.resources.wg.Wait()
			h.auth.resources.diskWg.Wait()
		}
		srv.Close()
		ln.Close()
	})
	return h
}

func (h *srHarness) stopSampler() {
	if h.auth.resources == nil {
		return
	}
	s := h.auth.resources
	s.mu.Lock()
	if !s.running {
		s.mu.Unlock()
		return
	}
	runID := s.runID
	s.mu.Unlock()
	s.finish(runID)
}

func (h *srHarness) writeProc(name, content string) {
	h.t.Helper()
	p := filepath.Join(h.procRoot, name)
	if err := os.MkdirAll(filepath.Dir(p), 0o700); err != nil {
		h.t.Fatal(err)
	}
	if err := os.WriteFile(p, []byte(content), 0o600); err != nil {
		h.t.Fatal(err)
	}
}

func (h *srHarness) healthyProc() {
	// 16 GiB total, 48% available; two CPUs; low PSI; host quota free 50%.
	h.writeProc("meminfo", "MemTotal:       16777216 kB\nMemFree:         2097152 kB\nMemAvailable:    8388608 kB\n")
	h.writeProc("stat", "cpu  100 0 100 800 0 0 0 0 0 0\ncpu0 50 0 50 400 0 0 0 0 0 0\ncpu1 50 0 50 400 0 0 0 0 0 0\n")
	h.writeProc("pressure/memory", "some avg10=0.10 avg60=0.10 avg300=0.10 total=1\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n")
	h.writeProc("pressure/cpu", "some avg10=0.20 avg60=0.20 avg300=0.20 total=1\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n")
}

func (h *srHarness) request(method, path string, body io.Reader) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "https://host.test"+path, body)
	r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	w := httptest.NewRecorder()
	h.handler.ServeHTTP(w, r)
	return w
}

func (h *srHarness) waitTicks(n uint64) {
	h.t.Helper()
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if h.auth.resources != nil {
			s := h.auth.resources
			s.mu.Lock()
			got := s.ticks
			s.mu.Unlock()
			if got >= n {
				return
			}
		}
		time.Sleep(time.Millisecond)
	}
	h.t.Fatalf("timed out waiting for %d ticks", n)
}

func (h *srHarness) tickCount() uint64 {
	if h.auth.resources == nil {
		return 0
	}
	s := h.auth.resources
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.ticks
}

func (h *srHarness) samplerRunning() bool {
	if h.auth.resources == nil {
		return false
	}
	s := h.auth.resources
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.running
}

func (h *srHarness) latest() *serverResourcesTick {
	s := h.auth.resources
	if s == nil {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.latest
}

func srMem(total, available uint64) *serverMemoryReading {
	return &serverMemoryReading{total: total, available: available}
}
func srDisk(capacity, free uint64) *serverDiskReading {
	return &serverDiskReading{capacity: capacity, free: free}
}
func srPSI(bp int) *serverPSIReading { return &serverPSIReading{avg10BP: bp} }

func TestServerResourcesParsersAndLimits(t *testing.T) {
	for _, tc := range []struct {
		in   string
		want int
		ok   bool
	}{
		{"0.00", 0, true}, {"0.30", 30, true}, {"20.00", 2000, true}, {"100.00", 10000, true},
		{"0.005", 1, true}, {"0.0049", 0, true}, {"12.345", 1235, true},
		{"100.01", 0, false}, {"-1.00", 0, false}, {"1.", 0, false}, {".5", 0, false}, {"", 0, false},
	} {
		got, ok := parsePSIBasisPoints(tc.in)
		if ok != tc.ok || got != tc.want {
			t.Errorf("parsePSIBasisPoints(%q) = %d,%v want %d,%v", tc.in, got, ok, tc.want, tc.ok)
		}
	}
	if bp, ok := parsePSI([]byte("some avg10=20.05 avg60=0.00 avg300=0.00 total=10\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n")); !ok || bp != 2005 {
		t.Fatalf("parsePSI = %d,%v", bp, ok)
	}
	for _, bad := range []string{
		"full avg10=1.00 avg60=0.00 avg300=0.00 total=1\n",
		"some avg60=1.00 avg300=0.00 total=1\n",
		"some avg10=1.00 avg60=0.00 avg300=0.00 total=1\nsome avg10=2.00 avg60=0.00 avg300=0.00 total=2\n",
		"some avg10=bad avg60=0.00 avg300=0.00 total=1\n",
	} {
		if _, ok := parsePSI([]byte(bad)); ok {
			t.Errorf("parsePSI accepted %q", bad)
		}
	}
	// Guest fields must not enter the total; per-core numbers sort ascending.
	cpuLine := "cpu  100 0 100 800 0 0 0 0 999999 999999\n"
	stat := []byte(cpuLine + "cpu1 50 0 50 400 0 0 0 0 0 0\ncpu0 50 0 50 400 0 0 0 0 0 0\nintr 1\n")
	agg, nums, cores, ok := parseProcStat(stat)
	if !ok || len(nums) != 2 || nums[0] != 0 || nums[1] != 1 || len(cores) != 2 {
		t.Fatalf("parseProcStat = %+v %v %+v %v", agg, nums, cores, ok)
	}
	var sum uint64
	for _, v := range agg.fields {
		sum += v
	}
	if sum != 1000 { // guest fields excluded
		t.Fatalf("aggregate total = %d", sum)
	}
	for _, bad := range []string{
		"cpu0 1 2 3 4 5 6 7 8\n",
		"cpu 1 2 3 4 5 6 7 8 9 10\ncpu 1 2 3 4 5 6 7 8 9 10\ncpu0 1 2 3 4 5 6 7 8 9 10\n",
		"cpu 1 2 3 4 5 6 7 8 9 10\ncpu0 1 2 3 4 5 6 7\n",
		"cpu 1 2 3 4 5 6 7 8 9 10\ncpu0 1 2 3 4 5 6 7 8 9 10\ncpu0 1 2 3 4 5 6 7 8 9 10\n",
	} {
		if _, _, _, ok := parseProcStat([]byte(bad)); ok {
			t.Errorf("parseProcStat accepted malformed stat %q", bad)
		}
	}
	// Rounding is nearest, half up.
	if got, ok := roundBasisPoints(1, 2); !ok || got != 5000 {
		t.Fatal(got, ok)
	}
	if got, ok := roundBasisPoints(1, 3); !ok || got != 3333 {
		t.Fatal(got, ok)
	}
	if got, ok := roundBasisPoints(2, 3); !ok || got != 6667 {
		t.Fatal(got, ok)
	}
	if _, _, _, ok := counterDelta(cpuCounters{fields: [8]uint64{1, 0, 0, 1}}, cpuCounters{fields: [8]uint64{0, 0, 0, 2}}); ok {
		t.Fatal("counter decrease accepted")
	}
	if _, _, _, ok := counterDelta(cpuCounters{fields: [8]uint64{1}}, cpuCounters{fields: [8]uint64{1}}); ok {
		t.Fatal("zero delta accepted")
	}

	// Every source has a hard cap; a file over it is rejected, not truncated.
	dir := t.TempDir()
	big := filepath.Join(dir, "big")
	if err := os.WriteFile(big, make([]byte, 129), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, ok := readFileBounded(big, 128); ok {
		t.Fatal("oversized read accepted")
	}
	if b, ok := readFileBounded(big, 129); !ok || len(b) != 129 {
		t.Fatal("boundary read rejected")
	}
}

func TestServerResourcesOversizedSourcesAreNull(t *testing.T) {
	h := newSRHarness(t)
	if err := os.WriteFile(filepath.Join(h.procRoot, "meminfo"), make([]byte, 64<<10+1), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(h.procRoot, "pressure"), 0o700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"pressure/memory", "pressure/cpu"} {
		if err := os.WriteFile(filepath.Join(h.procRoot, name), make([]byte, 4<<10+1), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	s := newServerResourcesSampler(h.auth)
	s.tick(false)
	if s.latest.memory != nil || s.latest.memPSI != nil || s.latest.cpuPSI != nil || s.latest.cpu != nil {
		t.Fatalf("oversized sources published: %+v", s.latest)
	}
}

func TestServerResourcesCPUBaselineAndTimestamp(t *testing.T) {
	h := newSRHarness(t)
	a := h.auth
	h.healthyProc()
	s := newServerResourcesSampler(a)
	// Initial tick primes the baseline and has no CPU value.
	h.writeProc("stat", "cpu  100 0 100 800 0 0 0 0 0 0\ncpu0 50 0 50 400 0 0 0 0 0 0\ncpu1 50 0 50 400 0 0 0 0 0 0\n")
	s.tick(false)
	if s.latest.cpu != nil {
		t.Fatal("initial CPU delta emitted")
	}
	// Aggregate busy = (2/9), core0 = 1/3, core1 = 1/6; the mean of rounded
	// cores (2500) differs from the aggregate (2222).
	h.clock.Advance(2 * time.Second)
	h.writeProc("stat", "cpu  102 0 100 807 0 0 0 0 0 0\ncpu0 51 0 50 402 0 0 0 0 0 0\ncpu1 51 0 50 405 0 0 0 0 0 0\n")
	s.tick(false)
	c := s.latest.cpu
	if c == nil || c.busyBP != 2222 || c.logicalCPUs != 2 || len(c.perCPUBP) != 2 || c.perCPUBP[0] != 3333 || c.perCPUBP[1] != 1667 {
		t.Fatalf("cpu reading = %+v", c)
	}
	if c.observed.After(s.latest.sampledAt) {
		t.Fatalf("source timestamp %v after tick %v", c.observed, s.latest.sampledAt)
	}
	if got := formatServerTimestamp(time.Date(2026, 1, 1, 10, 0, 2, 123456789, time.UTC)); got != "2026-01-01T10:00:02.123Z" {
		t.Fatalf("timestamp format = %q", got)
	}
	// Counter decrease re-primes and emits null, then the next tick works.
	h.clock.Advance(2 * time.Second)
	h.writeProc("stat", "cpu  101 0 100 808 0 0 0 0 0 0\ncpu0 50 0 50 403 0 0 0 0 0 0\ncpu1 51 0 50 405 0 0 0 0 0 0\n")
	s.tick(false)
	if s.latest.cpu != nil {
		t.Fatal("CPU after decrease not null")
	}
	h.clock.Advance(2 * time.Second)
	h.writeProc("stat", "cpu  102 0 100 808 0 0 0 0 0 0\ncpu0 51 0 50 403 0 0 0 0 0 0\ncpu1 51 0 50 405 0 0 0 0 0 0\n")
	s.tick(false)
	if s.latest.cpu == nil || s.latest.cpu.busyBP != 10000 {
		t.Fatalf("CPU after re-prime = %+v", s.latest.cpu)
	}
	// A bad per-core delta nulls only the per-core array.
	h.clock.Advance(2 * time.Second)
	h.writeProc("stat", "cpu  103 0 100 808 0 0 0 0 0 0\ncpu0 50 0 50 403 0 0 0 0 0 0\ncpu1 52 0 50 405 0 0 0 0 0 0\n")
	s.tick(false)
	if s.latest.cpu == nil || s.latest.cpu.perCPUBP != nil {
		t.Fatalf("per-core bad delta = %+v", s.latest.cpu)
	}
	// A missed tick invalidates the baseline and re-primes.
	h.clock.Advance(2 * time.Second)
	h.writeProc("stat", "cpu  104 0 100 808 0 0 0 0 0 0\ncpu0 51 0 50 403 0 0 0 0 0 0\ncpu1 53 0 50 405 0 0 0 0 0 0\n")
	s.tick(true)
	if s.latest.cpu != nil {
		t.Fatal("CPU after missed tick not null")
	}
	// Topology change also re-primes.
	h.clock.Advance(2 * time.Second)
	h.writeProc("stat", "cpu  105 0 100 808 0 0 0 0 0 0\ncpu0 52 0 50 403 0 0 0 0 0 0\ncpu1 54 0 50 405 0 0 0 0 0 0\ncpu2 1 0 1 2 0 0 0 0 0 0\n")
	s.tick(false)
	if s.latest.cpu != nil {
		t.Fatal("CPU after topology change not null")
	}
	// Missing and oversized stat files are null, never zero.
	_ = os.Remove(filepath.Join(h.procRoot, "stat"))
	h.clock.Advance(2 * time.Second)
	s.tick(false)
	if s.latest.cpu != nil {
		t.Fatal("missing stat emitted CPU")
	}
	if err := os.WriteFile(filepath.Join(h.procRoot, "stat"), make([]byte, 8<<20+1), 0o600); err != nil {
		t.Fatal(err)
	}
	h.clock.Advance(2 * time.Second)
	s.tick(false)
	if s.latest.cpu != nil {
		t.Fatal("oversized stat emitted CPU")
	}
}

func TestServerResourcesCPUTooManyCoresNullsPerCore(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	s := newServerResourcesSampler(h.auth)
	var b strings.Builder
	b.WriteString("cpu  100 0 0 100 0 0 0 0 0 0\n")
	for i := 0; i < 257; i++ {
		b.WriteString("cpu")
		b.WriteString(strings.TrimSpace(strings.Repeat("", 0)))
		b.WriteString(srItoa(i))
		b.WriteString(" 0 0 0 100 0 0 0 0 0 0\n")
	}
	h.writeProc("stat", b.String())
	s.tick(false)
	h.clock.Advance(2 * time.Second)
	b.Reset()
	b.WriteString("cpu  200 0 0 200 0 0 0 0 0 0\n")
	for i := 0; i < 257; i++ {
		b.WriteString("cpu" + srItoa(i) + " 1 0 0 100 0 0 0 0 0 0\n")
	}
	h.writeProc("stat", b.String())
	s.tick(false)
	if s.latest.cpu == nil || s.latest.cpu.logicalCPUs != 257 || s.latest.cpu.perCPUBP != nil {
		t.Fatalf("257 cores = %+v", s.latest.cpu)
	}
}

func srItoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b [20]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	return string(b[i:])
}

func TestServerResourcesWarningThresholds(t *testing.T) {
	base := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	var w serverWarningEngine
	// Memory: below 15% twice sets; above 20% for 60 s clears; exactly the
	// boundaries do not qualify.
	warn := w.update(base, false, srMem(1000, 149), nil, nil)
	if len(warn.reasons) != 0 {
		t.Fatalf("memory set on first below: %+v", warn)
	}
	warn = w.update(base.Add(2*time.Second), false, srMem(1000, 150), nil, nil)
	if len(warn.reasons) != 0 {
		t.Fatalf("exact 15%% set memory: %+v", warn)
	}
	warn = w.update(base.Add(4*time.Second), false, srMem(1000, 149), nil, nil)
	if len(warn.reasons) != 0 {
		t.Fatalf("non-consecutive below set memory: %+v", warn)
	}
	warn = w.update(base.Add(6*time.Second), false, srMem(1000, 100), nil, nil)
	if len(warn.reasons) != 1 || warn.reasons[0] != "memory_low" || !warn.since.Equal(base.Add(6*time.Second)) {
		t.Fatalf("memory did not latch: %+v", warn)
	}
	since := warn.since
	// Exactly 20% is not above 20; a missing reading does not clear.
	warn = w.update(base.Add(8*time.Second), false, srMem(1000, 200), nil, nil)
	if len(warn.reasons) != 1 {
		t.Fatalf("exact 20%% cleared memory: %+v", warn)
	}
	warn = w.update(base.Add(10*time.Second), false, nil, nil, nil)
	if len(warn.reasons) != 1 || !warn.since.Equal(since) {
		t.Fatalf("missing cleared latch: %+v", warn)
	}
	start := base.Add(12 * time.Second)
	w.update(start, false, srMem(1000, 201), nil, nil)
	w.update(start.Add(58*time.Second), false, srMem(1000, 201), nil, nil)
	warn = w.update(start.Add(60*time.Second), false, srMem(1000, 201), nil, nil)
	if len(warn.reasons) != 0 || !warn.since.IsZero() {
		t.Fatalf("memory did not clear at 60s: %+v", warn)
	}
	// Disk: one below 5% sets, two consecutive above 8% clear; a missing
	// reading between them resets the clear count.
	warn = w.update(base, false, nil, srDisk(1000, 49), nil)
	if len(warn.reasons) != 1 || warn.reasons[0] != "disk_low" {
		t.Fatalf("disk did not set: %+v", warn)
	}
	warn = w.update(base.Add(2*time.Second), false, nil, srDisk(1000, 80), nil)
	if len(warn.reasons) != 1 {
		t.Fatalf("disk cleared on one above 8%%: %+v", warn)
	}
	w.update(base.Add(4*time.Second), false, nil, nil, nil)
	warn = w.update(base.Add(6*time.Second), false, nil, srDisk(1000, 81), nil)
	if len(warn.reasons) != 1 {
		t.Fatalf("non-consecutive disk clear: %+v", warn)
	}
	warn = w.update(base.Add(8*time.Second), false, nil, srDisk(1000, 81), nil)
	if len(warn.reasons) != 0 {
		t.Fatalf("disk did not clear twice: %+v", warn)
	}
	// CPU wait: strictly above 20% for 5 min sets, below 10% for 60 s clears.
	start = base
	for _, bp := range []int{2000, 2001, 2001} {
		warn = w.update(start, false, nil, nil, srPSI(bp))
		if len(warn.reasons) != 0 {
			t.Fatalf("CPU set too early at %v bp=%d", start.Sub(base), bp)
		}
		start = start.Add(2 * time.Second)
	}
	// Restart the qualifying run from a first >20 sample.
	start = base.Add(100 * time.Second)
	w.update(start, false, nil, nil, srPSI(2001))
	w.update(start.Add(298*time.Second), false, nil, nil, srPSI(2001))
	warn = w.update(start.Add(300*time.Second), false, nil, nil, srPSI(2001))
	if len(warn.reasons) != 1 || warn.reasons[0] != "cpu_wait" {
		t.Fatalf("CPU wait did not set at 5min: %+v", warn)
	}
	// 10% exactly is not below 10%, and a gap resets the clear timer.
	clearStart := start.Add(400 * time.Second)
	w.update(clearStart, false, nil, nil, srPSI(999))
	w.update(clearStart.Add(58*time.Second), false, nil, nil, srPSI(999))
	warn = w.update(clearStart.Add(60*time.Second), false, nil, nil, srPSI(999))
	if len(warn.reasons) != 0 {
		t.Fatalf("CPU wait did not clear at 60s: %+v", warn)
	}
	// A gap resets a qualifying set run but not an active warning.
	w.update(base, false, nil, nil, srPSI(2001))
	w.update(base.Add(298*time.Second), true, nil, nil, srPSI(2001))
	warn = w.update(base.Add(300*time.Second), false, nil, nil, srPSI(2001))
	if len(warn.reasons) != 0 {
		t.Fatalf("gap did not reset CPU set run: %+v", warn)
	}
	// Multiple reasons keep order and the episode start until all clear.
	w = serverWarningEngine{}
	t0 := base.Add(1000 * time.Second)
	warn = w.update(t0, false, srMem(1000, 100), srDisk(1000, 100), nil)
	warn = w.update(t0.Add(2*time.Second), false, srMem(1000, 100), srDisk(1000, 40), nil)
	if len(warn.reasons) != 2 || warn.reasons[0] != "memory_low" || warn.reasons[1] != "disk_low" || !warn.since.Equal(t0.Add(2*time.Second)) {
		t.Fatalf("ordered reasons = %+v", warn)
	}
	episode := warn.since
	warn = w.update(t0.Add(4*time.Second), false, nil, srDisk(1000, 40), nil)
	if len(warn.reasons) != 2 || !warn.since.Equal(episode) {
		t.Fatalf("missing memory cleared latch: %+v", warn)
	}
	// A valid tick with every source missing keeps latches and remains a tick.
	warn = w.update(t0.Add(6*time.Second), false, nil, nil, nil)
	if len(warn.reasons) != 2 || !warn.since.Equal(episode) {
		t.Fatalf("all-missing tick cleared latch: %+v", warn)
	}
	// Clear memory while disk remains: order changes, episode start does not.
	clearMem := t0.Add(10 * time.Second)
	w.update(clearMem, false, srMem(1000, 201), srDisk(1000, 40), nil)
	warn = w.update(clearMem.Add(60*time.Second), false, srMem(1000, 201), srDisk(1000, 40), nil)
	if len(warn.reasons) != 1 || warn.reasons[0] != "disk_low" || !warn.since.Equal(episode) {
		t.Fatalf("episode changed while one reason remained: %+v", warn)
	}
	warn = w.update(clearMem.Add(62*time.Second), false, nil, srDisk(1000, 40), nil)
	if len(warn.reasons) != 1 || !warn.since.Equal(episode) {
		t.Fatalf("remaining missing reason did not keep episode: %+v", warn)
	}
}

func srWait(t *testing.T, what string, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if cond() {
			return
		}
		time.Sleep(time.Millisecond)
	}
	t.Fatalf("timed out waiting for %s", what)
}

func (h *srHarness) permit() {
	s := h.auth.serverResources()
	sess := h.auth.sessions["browser"]
	s.permit(serverResourcesCaller{key: "browser", sessionID: sess.id, identity: sess.identity, accessEmail: sess.accessEmail})
}

func srError(t *testing.T, w *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if w.Code != status {
		t.Fatalf("status = %d want %d body=%s", w.Code, status, w.Body.String())
	}
	if got := w.Header().Get("Cache-Control"); got != "no-store" {
		t.Fatalf("Cache-Control = %q", got)
	}
	if got := w.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("Content-Type = %q", got)
	}
	if w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("CORS header present")
	}
	var body struct {
		SchemaVersion int `json:"schema_version"`
		Error         struct {
			Code      string `json:"code"`
			Retryable bool   `json:"retryable"`
			Details   any    `json:"details"`
		} `json:"error"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || body.SchemaVersion != 1 || body.Error.Code != code || body.Error.Retryable || body.Error.Details != nil {
		t.Fatalf("error body = %s", w.Body.String())
	}
}

func srMatchSchema(t *testing.T, body string) {
	t.Helper()
	python := testpython.Validator(t)
	cmd := exec.Command(python, "-c", `import sys,runpy,json
m=runpy.run_path('../../scripts/validate-contracts.py')
schema=m['schemas']['server-resources.schema.json']
m['Draft202012Validator'](schema,registry=m['registry'],format_checker=m['format_checker']).validate(json.load(sys.stdin))`)
	cmd.Stdin = strings.NewReader(body)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("server-resources schema: %v\n%s\n%s", err, out, body)
	}
}

func TestServerResourcesRouteRefusalsShapeAndMethod(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()

	// Missing, expired, denied and revoked sessions are 401.
	r := httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil)
	w := httptest.NewRecorder()
	h.handler.ServeHTTP(w, r)
	srError(t, w, 401, "authentication_required")

	h.auth.sessions["expired"] = session{
		identity: h.auth.sessions["browser"].identity, csrf: "t", id: "s2",
		idle: h.clock.Now().Add(-time.Second), absolute: h.clock.Now().Add(time.Hour),
	}
	req := httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "expired"})
	w = httptest.NewRecorder()
	h.handler.ServeHTTP(w, req)
	srError(t, w, 401, "authentication_required")
	if _, ok := h.auth.sessions["expired"]; ok {
		t.Fatal("expired session was not dropped")
	}

	h.auth.settings.Denied = []string{"42"}
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 401 {
		t.Fatal("denied subject", w.Code)
	}
	h.auth.settings.Denied = nil

	// Withheld: 403 without starting any collector or asking the daemon.
	srSetWithheld(t, true)
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 403, "experiment_disabled")
	if h.auth.resources != nil || h.daemon.callCount() != 0 || h.broker.quotaCount() != 0 {
		t.Fatal("withheld read reached preferences or collector")
	}
	srSetWithheld(t, false)

	// A site mask is checked without asking the person's daemon.
	h.broker.setFacts(without("server-resources"), nil)
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 403, "experiment_disabled")
	if h.daemon.callCount() != 0 {
		t.Fatal("masked experiment asked the daemon")
	}
	h.broker.setFacts(siterules.Snapshot{}, nil)

	// Turning it off in preferences is refused, even for an administrator.
	h.daemon.setEnabled(false)
	h.auth.settings.Administrators = []string{"42"}
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 403, "experiment_disabled")
	if h.samplerRunning() || h.tickCount() != 0 || h.broker.quotaCount() != 0 {
		t.Fatal("off experiment started sampling")
	}
	h.auth.settings.Administrators = nil
	h.daemon.setEnabled(true)

	// Noncanonical requests and forbidden input are 400. Call the handler
	// directly so the mux cannot hide path aliases.
	direct := func(method, target string, mutate func(*http.Request)) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, target, nil)
		req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		if mutate != nil {
			mutate(req)
		}
		w := httptest.NewRecorder()
		h.auth.serverResourcesHTTP(w, req)
		return w
	}
	base := "https://host.test" + serverResourcesPath
	for name, bad := range map[string]*httptest.ResponseRecorder{
		"empty query":    direct(http.MethodGet, base+"?", nil),
		"query":          direct(http.MethodGet, base+"?x=1", nil),
		"trailing slash": direct(http.MethodGet, base+"/", nil),
		"encoded path":   direct(http.MethodGet, base, func(r *http.Request) { r.URL.RawPath = "/api/v1/server/%72esources" }),
		"encoded slash":  direct(http.MethodGet, base, func(r *http.Request) { r.URL.Path = base; r.URL.RawPath = "/api/v1/server%2fresources" }),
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
	// Non-GET, including HEAD, is 405 with Allow: GET.
	for _, method := range []string{http.MethodPost, http.MethodPut, http.MethodDelete, http.MethodHead} {
		w := direct(method, base, nil)
		srError(t, w, 405, "method_not_allowed")
		if w.Header().Get("Allow") != "GET" {
			t.Errorf("%s: Allow = %q", method, w.Header().Get("Allow"))
		}
	}
	if h.samplerRunning() || h.tickCount() != 0 || h.broker.quotaCount() != 0 {
		t.Fatal("refused requests started sampling")
	}
}

func TestServerResourcesRoutePollingSessionIdleAndFreshTick(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	start := h.clock.Now()
	idle := start.Add(30 * time.Minute)
	h.auth.sessions["browser"] = session{
		identity: h.auth.sessions["browser"].identity, csrf: "token", id: "s1",
		idle: idle, absolute: start.Add(100 * 24 * time.Hour),
	}
	w := h.request(http.MethodGet, serverResourcesPath, nil)
	if w.Code != 200 {
		t.Fatalf("first read: %d %s", w.Code, w.Body.String())
	}
	if w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("Content-Type") != "application/json" || w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("reply headers")
	}
	srMatchSchema(t, w.Body.String())
	var first serverResourcesReply
	if err := json.Unmarshal(w.Body.Bytes(), &first); err != nil {
		t.Fatal(err)
	}
	if first.Memory == nil || first.Memory.TotalBytes != 16<<30 || first.Memory.AvailableBytes != 8<<30 {
		t.Fatalf("memory = %+v", first.Memory)
	}
	if first.CPU != nil {
		t.Fatal("initial CPU delta was not null")
	}
	if first.MemoryPressure == nil || first.MemoryPressure.SomeAvg10BP != 10 || first.CPUPressure == nil || first.CPUPressure.SomeAvg10BP != 20 {
		t.Fatalf("pressure = %+v %+v", first.MemoryPressure, first.CPUPressure)
	}
	if first.Disk != nil {
		t.Fatal("first tick awaited or published the disk probe")
	}
	if first.Warning.Since != nil || len(first.Warning.Reasons) != 0 {
		t.Fatalf("warning = %+v", first.Warning)
	}
	// Polling does not renew the idle deadline.
	if got := h.auth.sessions["browser"].idle; !got.Equal(idle) {
		t.Fatalf("poll renewed idle: %v != %v", got, idle)
	}
	h.writeProc("stat", "cpu  150 0 150 900 0 0 0 0 0 0\ncpu0 75 0 75 450 0 0 0 0 0 0\ncpu1 75 0 75 450 0 0 0 0 0 0\n")
	h.clock.Advance(2 * time.Second)
	h.waitTicks(2)
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	if w.Code != 200 {
		t.Fatalf("second read: %d %s", w.Code, w.Body.String())
	}
	var second serverResourcesReply
	_ = json.Unmarshal(w.Body.Bytes(), &second)
	if second.SampledAt != formatServerTimestamp(start.Add(2*time.Second)) {
		t.Fatalf("second sampled_at = %s", second.SampledAt)
	}
	if second.CPU == nil || second.CPU.BusyBP != 5000 {
		t.Fatalf("second CPU = %+v", second.CPU)
	}
	// A cache hit keeps the same sampled_at and source times.
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	var cached serverResourcesReply
	_ = json.Unmarshal(w.Body.Bytes(), &cached)
	if cached.SampledAt != second.SampledAt || cached.Memory.ObservedAt != second.Memory.ObservedAt {
		t.Fatal("cache hit refreshed timestamps")
	}
	if got := h.auth.sessions["browser"].idle; !got.Equal(idle) {
		t.Fatalf("second poll renewed idle: %v", got)
	}
	// A long gap stops the sampler; the later poll still authenticates but
	// does not extend the idle deadline, and after it expires the session ends.
	h.clock.Advance(20 * time.Minute)
	srWait(t, "sampler stopped after idle", func() bool { return !h.samplerRunning() })
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("poll before idle expiry: %d %s", w.Code, w.Body.String())
	}
	if got := h.auth.sessions["browser"].idle; !got.Equal(idle) {
		t.Fatalf("poll after gap renewed idle: %v != %v", got, idle)
	}
	h.clock.Advance(11 * time.Minute)
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 401 {
		t.Fatalf("expired poll: %d %s", w.Code, w.Body.String())
	}
}

func TestServerResourcesRouteRateLimitPerSession(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	h.auth.resourcesFixture = srFixtureFunc(func(time.Time) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Body: []byte(`{"schema_version":1}`)}
	})
	for i := 0; i < 12; i++ {
		if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
			t.Fatalf("request %d: %d %s", i, w.Code, w.Body.String())
		}
	}
	w := h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 429, "rate_limited")
	if w.Header().Get("Retry-After") != "2" {
		t.Fatalf("Retry-After = %q", w.Header().Get("Retry-After"))
	}
	if h.daemon.callCount() != 12 {
		t.Fatalf("rate-limited request reached preferences: %d", h.daemon.callCount())
	}
	h.clock.Advance(100 * time.Millisecond)
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 429 {
		t.Fatalf("under one refill token: %d", w.Code)
	}
	h.clock.Advance(100 * time.Millisecond)
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("after refill: %d %s", w.Code, w.Body.String())
	}
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 429 {
		t.Fatalf("second request after one token: %d", w.Code)
	}
	h.clock.Advance(2 * time.Second)
	for i := 0; i < 12; i++ {
		if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
			t.Fatalf("refilled request %d: %d", i, w.Code)
		}
	}
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 429 {
		t.Fatal("refill exceeded burst")
	}
	// Another session has its own bucket.
	h.auth.mu.Lock()
	h.auth.sessions["other"] = session{
		identity: h.auth.sessions["browser"].identity, csrf: "token2", id: "s2",
		idle: h.clock.Now().Add(time.Hour), absolute: h.clock.Now().Add(time.Hour),
	}
	h.auth.mu.Unlock()
	req := httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "other"})
	rec := httptest.NewRecorder()
	h.handler.ServeHTTP(rec, req)
	if rec.Code != 200 {
		t.Fatalf("other session bucket: %d %s", rec.Code, rec.Body.String())
	}
}

func TestServerResourcesRouteSharedPreferenceAndUnavailable(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	hold := make(chan struct{})
	started := make(chan struct{}, 1)
	h.daemon.setHold(hold, started)
	const n = 5
	results := make(chan *httptest.ResponseRecorder, n)
	for i := 0; i < n; i++ {
		go func() { results <- h.request(http.MethodGet, serverResourcesPath, nil) }()
	}
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("preference check did not start")
	}
	// All five concurrent requests share one preference read for the binding.
	time.Sleep(10 * time.Millisecond)
	if got := h.daemon.callCount(); got != 1 {
		t.Fatalf("concurrent preference checks dialled %d times", got)
	}
	close(hold)
	h.daemon.setHold(nil, nil)
	for i := 0; i < n; i++ {
		w := <-results
		if w.Code != 200 {
			t.Fatalf("shared read %d: %d %s", i, w.Code, w.Body.String())
		}
	}
	if h.tickCount() != 1 {
		t.Fatalf("concurrent requests caused %d ticks before advancing", h.tickCount())
	}

	// Unreadable preferences and timeouts are 503 resources_unavailable.
	h.daemon.set("not-json", http.StatusOK)
	w := h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 503, "resources_unavailable")
	h.daemon.set("", http.StatusServiceUnavailable)
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 503, "resources_unavailable")

	h.daemon.setEnabled(true)
	hold = make(chan struct{})
	started = make(chan struct{}, 1)
	h.daemon.setHold(hold, started)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Millisecond)
	defer cancel()
	req := httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil).WithContext(ctx)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	rec := httptest.NewRecorder()
	h.handler.ServeHTTP(rec, req)
	srError(t, rec, 503, "resources_unavailable")
	close(hold)
	h.daemon.setHold(nil, nil)

	// Revocation and site masking between permission and response commitment
	// refuse the reply.
	valid := []byte(`{"schema_version":1,"sampled_at":"2026-01-01T10:00:00.000Z","memory":null,"cpu":null,"memory_pressure":null,"cpu_pressure":null,"disk":null,"warning":{"since":null,"reasons":[]}}`)
	h.auth.resourcesFixture = srFixtureFunc(func(time.Time) ServerResourcesFixtureReply {
		h.auth.mu.Lock()
		delete(h.auth.sessions, "browser")
		h.auth.mu.Unlock()
		return ServerResourcesFixtureReply{Body: valid}
	})
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 401, "authentication_required")
	h.auth.mu.Lock()
	h.auth.sessions["browser"] = session{
		identity: Identity{Provider: "github", Subject: "42", UID: os.Getuid(), Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"},
		csrf:     "token", id: "s1",
		idle: h.clock.Now().Add(time.Hour), absolute: h.clock.Now().Add(time.Hour),
	}
	h.auth.mu.Unlock()

	h.auth.resourcesFixture = srFixtureFunc(func(time.Time) ServerResourcesFixtureReply {
		h.broker.setFacts(without("server-resources"), nil)
		return ServerResourcesFixtureReply{Body: valid}
	})
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 403, "experiment_disabled")
	h.broker.setFacts(siterules.Snapshot{}, nil)

	// Lab 503, oversized reply and silence.
	h.daemon.setEnabled(true)
	h.auth.resourcesFixture = srFixtureFunc(func(time.Time) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Status: http.StatusServiceUnavailable}
	})
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 503, "resources_unavailable")
	h.auth.resourcesFixture = srFixtureFunc(func(time.Time) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Body: []byte(strings.Repeat("x", serverResourcesMaxReply+1))}
	})
	w = h.request(http.MethodGet, serverResourcesPath, nil)
	srError(t, w, 503, "resources_unavailable")
	h.clock.Advance(2 * time.Second)
	h.auth.resourcesFixture = srFixtureFunc(func(time.Time) ServerResourcesFixtureReply {
		return ServerResourcesFixtureReply{Silence: true}
	})
	silentCtx, silentCancel := context.WithTimeout(context.Background(), 30*time.Millisecond)
	defer silentCancel()
	req = httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil).WithContext(silentCtx)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	rec = httptest.NewRecorder()
	startedAt := time.Now()
	h.handler.ServeHTTP(rec, req)
	if time.Since(startedAt) < 20*time.Millisecond || rec.Body.Len() != 0 {
		t.Fatalf("silence replied: %d %q in %v", rec.Code, rec.Body.String(), time.Since(startedAt))
	}
}

func TestServerResourcesRouteNoFreshTickAndAllMissing(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	s := h.auth.serverResources()
	s.mu.Lock()
	s.running = true
	s.runID = 1
	s.latest = nil
	s.mu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Millisecond)
	defer cancel()
	req := httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil).WithContext(ctx)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	rec := httptest.NewRecorder()
	h.handler.ServeHTTP(rec, req)
	srError(t, rec, 503, "resources_unavailable")
	// A stale tick older than 5 s is not served again.
	s.mu.Lock()
	s.latest = &serverResourcesTick{sampledAt: h.clock.Now().Add(-6 * time.Second), warning: serverResourcesWarning{reasons: []string{}}}
	s.mu.Unlock()
	ctx2, cancel2 := context.WithTimeout(context.Background(), 30*time.Millisecond)
	defer cancel2()
	req = httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil).WithContext(ctx2)
	req.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	rec = httptest.NewRecorder()
	h.handler.ServeHTTP(rec, req)
	srError(t, rec, 503, "resources_unavailable")

	// A fresh tick with every source missing is still a valid 200.
	h2 := newSRHarness(t)
	for _, name := range []string{"meminfo", "stat", "pressure/memory", "pressure/cpu"} {
		_ = os.Remove(filepath.Join(h2.procRoot, name))
	}
	h2.broker.setQuota(Quota{}, QuotaFilesystem{}, errors.New("quota unavailable"))
	w := h2.request(http.MethodGet, serverResourcesPath, nil)
	if w.Code != 200 {
		t.Fatalf("all-missing tick: %d %s", w.Code, w.Body.String())
	}
	srMatchSchema(t, w.Body.String())
	var reply serverResourcesReply
	_ = json.Unmarshal(w.Body.Bytes(), &reply)
	if reply.Memory != nil || reply.CPU != nil || reply.MemoryPressure != nil || reply.CPUPressure != nil || reply.Disk != nil {
		t.Fatalf("all-missing tick had readings: %s", w.Body.String())
	}
	if reply.Warning.Since != nil || len(reply.Warning.Reasons) != 0 {
		t.Fatalf("all-missing warning = %+v", reply.Warning)
	}
	// An active latch survives a tick whose sources are all missing.
	h3 := newSRHarness(t)
	h3.healthyProc()
	h3.writeProc("meminfo", "MemTotal: 1000 kB\nMemAvailable: 100 kB\n")
	for i := 0; i < 2; i++ {
		if w := h3.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
			t.Fatalf("low read %d: %d %s", i, w.Code, w.Body.String())
		}
		if i == 0 {
			h3.clock.Advance(2 * time.Second)
			h3.waitTicks(2)
		}
	}
	before := h3.latest()
	if len(before.warning.reasons) != 1 || before.warning.reasons[0] != "memory_low" {
		t.Fatalf("low memory warning = %+v", before.warning)
	}
	since := formatServerTimestamp(before.warning.since)
	for _, name := range []string{"meminfo", "stat", "pressure/memory", "pressure/cpu"} {
		_ = os.Remove(filepath.Join(h3.procRoot, name))
	}
	h3.broker.setQuota(Quota{}, QuotaFilesystem{}, errors.New("quota unavailable"))
	s3 := h3.auth.serverResources()
	s3.mu.Lock()
	s3.disk = serverDiskCache{}
	s3.mu.Unlock()
	h3.clock.Advance(2 * time.Second)
	h3.waitTicks(3)
	req3 := httptest.NewRequest(http.MethodGet, "https://host.test"+serverResourcesPath, nil)
	req3.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	rec3 := httptest.NewRecorder()
	h3.handler.ServeHTTP(rec3, req3)
	if rec3.Code != 200 {
		t.Fatalf("missing after latch: %d %s", rec3.Code, rec3.Body.String())
	}
	var after serverResourcesReply
	_ = json.Unmarshal(rec3.Body.Bytes(), &after)
	if after.Warning.Since == nil || *after.Warning.Since != since || len(after.Warning.Reasons) != 1 || after.Warning.Reasons[0] != "memory_low" {
		t.Fatalf("missing sources changed latch: %s (want since %s)", rec3.Body.String(), since)
	}
}

func TestServerResourcesSamplerDiskProbe(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	s := newServerResourcesSampler(h.auth)
	sess := h.auth.sessions["browser"]
	caller := serverResourcesCaller{key: "browser", sessionID: sess.id, identity: sess.identity, accessEmail: sess.accessEmail, at: h.clock.Now()}
	s.mu.Lock()
	s.callers["browser"] = caller
	s.mu.Unlock()
	touch := func() {
		caller.at = h.clock.Now()
		s.mu.Lock()
		s.callers["browser"] = caller
		s.mu.Unlock()
	}

	// The probe is asynchronous: a tick returns without awaiting the broker.
	block := make(chan struct{})
	started := make(chan struct{}, 1)
	h.broker.mu.Lock()
	h.broker.block, h.broker.started = block, started
	h.broker.mu.Unlock()
	startTime := h.clock.Now()
	s.tick(false)
	if s.latest.disk != nil {
		t.Fatal("first tick published a disk read that was still in flight")
	}
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("disk probe did not start")
	}
	close(block)
	srWait(t, "disk probe stored", func() bool {
		s.mu.Lock()
		defer s.mu.Unlock()
		return s.disk.valid && !s.diskBusy
	})
	if h.broker.lastQuotaSubject() != "42" || h.broker.listCalls != 0 {
		t.Fatalf("quota probe subject=%q listCalls=%d", h.broker.lastQuotaSubject(), h.broker.listCalls)
	}
	h.broker.mu.Lock()
	hasDeadline, deadline := h.broker.hasDeadline, h.broker.deadline
	h.broker.mu.Unlock()
	if !hasDeadline || time.Until(deadline) > serverResourcesDiskTimeout || time.Until(deadline) <= 0 {
		t.Fatalf("disk probe deadline = %v, %v", hasDeadline, deadline)
	}
	// It is published on the next tick, with its read completion time.
	h.clock.Advance(2 * time.Second)
	s.tick(false)
	if s.latest.disk == nil || s.latest.disk.capacity != 100<<30 || s.latest.disk.free != 50<<30 {
		t.Fatalf("published disk = %+v", s.latest.disk)
	}
	if !s.latest.disk.observed.Equal(startTime) {
		t.Fatalf("disk observed = %v want %v", s.latest.disk.observed, startTime)
	}
	body, _ := json.Marshal(s.latest.reply())
	if strings.Contains(string(body), "usage_bytes") || strings.Contains(string(body), "limit_bytes") {
		t.Fatalf("personal quota leaked into reply: %s", body)
	}

	// At most once each 60 s: no new read at 58 s, one at 60 s.
	h.clock.Advance(56 * time.Second) // now 58 s after the first attempt
	h.broker.mu.Lock()
	h.broker.block, h.broker.started = nil, nil
	h.broker.mu.Unlock()
	touch()
	s.tick(false)
	if h.broker.quotaCount() != 1 {
		t.Fatalf("quota probed twice within 60s: %d", h.broker.quotaCount())
	}
	h.clock.Advance(2 * time.Second) // 60 s
	touch()
	s.tick(false)
	srWait(t, "second disk probe", func() bool {
		return h.broker.quotaCount() == 2
	})
	srWait(t, "second disk probe stored", func() bool {
		s.mu.Lock()
		defer s.mu.Unlock()
		return !s.diskBusy && s.disk.valid && s.disk.reading.observed.Equal(h.clock.Now())
	})
	h.clock.Advance(2 * time.Second)
	s.tick(false)
	if s.latest.disk == nil || !s.latest.disk.observed.Equal(h.clock.Now().Add(-2*time.Second)) {
		t.Fatalf("second disk not published on next tick: %+v", s.latest.disk)
	}

	// A failed probe publishes null on the next tick.
	h.broker.setQuota(Quota{}, QuotaFilesystem{}, errors.New("quota failed"))
	h.clock.Advance(58 * time.Second) // next attempt due at 60 s after the last
	touch()
	s.tick(false)
	srWait(t, "failed disk probe", func() bool { return h.broker.quotaCount() == 3 })
	srWait(t, "failed disk probe stored", func() bool {
		s.mu.Lock()
		defer s.mu.Unlock()
		return !s.diskBusy && !s.disk.valid
	})
	h.clock.Advance(2 * time.Second)
	s.tick(false)
	if s.latest.disk != nil {
		t.Fatalf("failed probe did not publish null: %+v", s.latest.disk)
	}

	// ErrQuotaNotInUse keeps a validated filesystem reading.
	h.broker.setQuota(Quota{}, QuotaFilesystem{CapacityBytes: 8 << 30, FreeBytes: 3 << 30}, ErrQuotaNotInUse)
	h.clock.Advance(58 * time.Second)
	touch()
	s.tick(false)
	srWait(t, "not-in-use disk probe", func() bool { return h.broker.quotaCount() == 4 })
	srWait(t, "not-in-use disk stored", func() bool {
		s.mu.Lock()
		defer s.mu.Unlock()
		return !s.diskBusy && s.disk.valid && s.disk.reading.capacity == 8<<30 && s.disk.reading.free == 3<<30
	})
	h.clock.Advance(2 * time.Second)
	s.tick(false)
	if s.latest.disk == nil || s.latest.disk.capacity != 8<<30 || s.latest.disk.free != 3<<30 {
		t.Fatalf("not-in-use disk = %+v", s.latest.disk)
	}

	// An invalid filesystem is a failure, never published as zero.
	h.broker.setQuota(Quota{}, QuotaFilesystem{CapacityBytes: 0, FreeBytes: 1}, nil)
	h.clock.Advance(58 * time.Second)
	touch()
	s.tick(false)
	srWait(t, "invalid disk probe", func() bool { return h.broker.quotaCount() == 5 })
	srWait(t, "invalid disk probe stored", func() bool {
		s.mu.Lock()
		defer s.mu.Unlock()
		return !s.diskBusy && !s.disk.valid
	})
	h.clock.Advance(2 * time.Second)
	s.tick(false)
	if s.latest.disk != nil {
		t.Fatal("invalid filesystem published")
	}

	// A reading older than 65 s is published as null, even without a new read.
	s.mu.Lock()
	old := h.clock.Now().Add(-66 * time.Second)
	s.disk = serverDiskCache{valid: true, reading: serverDiskReading{observed: old, capacity: 100, free: 50}}
	s.lastDiskAttempt = h.clock.Now() // keep the next probe out of this tick
	s.diskBusy = false
	s.mu.Unlock()
	touch()
	s.tick(false)
	if s.latest.disk != nil {
		t.Fatalf("stale disk published: %+v", s.latest.disk)
	}
}

func TestServerResourcesDiskProbeRequiresCurrentPermittedCaller(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	s := newServerResourcesSampler(h.auth)
	sess := h.auth.sessions["browser"]
	caller := serverResourcesCaller{key: "browser", sessionID: sess.id, identity: sess.identity, accessEmail: sess.accessEmail}

	if subject, ok := h.auth.serverResourcesPermittedSubject(context.Background(), caller); !ok || subject != "42" {
		t.Fatalf("permitted caller = %q %v", subject, ok)
	}
	// Site mask, personal off, denied, expired and removed sessions all lose
	// permission, and the probe calls no broker read.
	checks := []struct {
		name  string
		setup func()
		reset func()
	}{
		{"site mask", func() { h.broker.setFacts(without("server-resources"), nil) }, func() { h.broker.setFacts(siterules.Snapshot{}, nil) }},
		{"preference off", func() { h.daemon.setEnabled(false) }, func() { h.daemon.setEnabled(true) }},
		{"denied", func() { h.auth.mu.Lock(); h.auth.settings.Denied = []string{"42"}; h.auth.mu.Unlock() }, func() { h.auth.mu.Lock(); h.auth.settings.Denied = nil; h.auth.mu.Unlock() }},
		{"expired", func() {
			h.auth.mu.Lock()
			s := h.auth.sessions["browser"]
			s.idle = h.clock.Now().Add(-time.Second)
			h.auth.sessions["browser"] = s
			h.auth.mu.Unlock()
		}, nil},
		{"removed", func() { h.auth.mu.Lock(); delete(h.auth.sessions, "browser"); h.auth.mu.Unlock() }, nil},
	}
	for _, tc := range checks {
		tc.setup()
		before := h.broker.quotaCount()
		s.diskProbe(caller)
		if h.broker.quotaCount() != before {
			t.Errorf("%s: quota read for a non-permitted caller", tc.name)
		}
		if _, ok := h.auth.serverResourcesPermittedSubject(context.Background(), caller); ok {
			t.Errorf("%s: caller still permitted", tc.name)
		}
		if tc.reset != nil {
			tc.reset()
		}
	}
}

func TestServerResourcesSamplerLoopStopMissedTickAndLatches(t *testing.T) {
	h := newSRHarness(t)
	srSetWithheld(t, false)
	h.healthyProc()
	// Busy cores alone never light the warning.
	h.writeProc("stat", "cpu  100 0 100 800 0 0 0 10 0 0\ncpu0 50 0 50 400 0 0 0 5 0 0\ncpu1 50 0 50 400 0 0 0 5 0 0\n")
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("first read: %d %s", w.Code, w.Body.String())
	}
	h.writeProc("stat", "cpu  200 0 200 800 0 0 0 10 0 0\ncpu0 100 0 100 400 0 0 0 5 0 0\ncpu1 100 0 100 400 0 0 0 5 0 0\n")
	h.clock.Advance(2 * time.Second)
	h.waitTicks(2)
	if w := h.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("second read: %d %s", w.Code, w.Body.String())
	}
	if t2 := h.latest(); t2.cpu == nil || t2.cpu.busyBP != 10000 || len(t2.warning.reasons) != 0 {
		t.Fatalf("busy tick = cpu %+v warning %+v", t2.cpu, t2.warning)
	}
	// A missed tick runs once, marks the gap and re-primes the CPU baseline.
	h.writeProc("stat", "cpu  300 0 300 800 0 0 0 10 0 0\ncpu0 150 0 150 400 0 0 0 5 0 0\ncpu1 150 0 150 400 0 0 0 5 0 0\n")
	before := h.tickCount()
	h.clock.Advance(6 * time.Second)
	h.waitTicks(before + 1)
	time.Sleep(5 * time.Millisecond)
	if got := h.tickCount(); got != before+1 {
		t.Fatalf("missed interval ran %d ticks", got-before)
	}
	if t3 := h.latest(); t3.cpu != nil {
		t.Fatalf("CPU after missed tick not re-primed: %+v", t3.cpu)
	}
	h.writeProc("stat", "cpu  400 0 400 800 0 0 0 10 0 0\ncpu0 200 0 200 400 0 0 0 5 0 0\ncpu1 200 0 200 400 0 0 0 5 0 0\n")
	h.clock.Advance(2 * time.Second)
	h.waitTicks(before + 2)
	if t4 := h.latest(); t4.cpu == nil || t4.cpu.busyBP != 10000 {
		t.Fatalf("CPU after missed tick did not recover: %+v", t4.cpu)
	}

	// Stop after 30 s without permitted reads; keep the warning latch, reset
	// qualifying streaks, and clear only after the full recovery window.
	h2 := newSRHarness(t)
	h2.healthyProc()
	h2.writeProc("meminfo", "MemTotal: 1000 kB\nMemAvailable: 100 kB\n")
	if w := h2.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("low read 1: %d", w.Code)
	}
	h2.clock.Advance(2 * time.Second)
	h2.waitTicks(2)
	if w := h2.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("low read 2: %d", w.Code)
	}
	active := h2.latest()
	if len(active.warning.reasons) != 1 || active.warning.reasons[0] != "memory_low" {
		t.Fatalf("warning = %+v", active.warning)
	}
	episode := formatServerTimestamp(active.warning.since)
	beforeStop := h2.tickCount()
	h2.clock.Advance(31 * time.Second)
	srWait(t, "sampler stop after 30s", func() bool { return !h2.samplerRunning() })
	if h2.tickCount() != beforeStop || h2.latest() != nil {
		t.Fatal("stopped sampler still ticked or kept a reading")
	}
	h2.clock.Advance(5 * time.Second)
	if h2.tickCount() != beforeStop {
		t.Fatal("stopped sampler resumed without a read")
	}
	// The same latch is still active on the next run, even with healthy
	// memory below the clear window.
	h2.writeProc("meminfo", "MemTotal: 1000 kB\nMemAvailable: 500 kB\n")
	if w := h2.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("read after stop: %d %s", w.Code, w.Body.String())
	}
	restarted := h2.latest()
	if len(restarted.warning.reasons) != 1 || restarted.warning.reasons[0] != "memory_low" || formatServerTimestamp(restarted.warning.since) != episode {
		t.Fatalf("latch after restart = %+v", restarted.warning)
	}
	// Healthy memory for 60 s clears it; keep the sampler alive with reads.
	baseTicks := h2.tickCount()
	for i := 0; i < 30; i++ {
		h2.permit()
		h2.clock.Advance(2 * time.Second)
		h2.waitTicks(baseTicks + uint64(i) + 1)
	}
	if cleared := h2.latest(); len(cleared.warning.reasons) != 0 || !cleared.warning.since.IsZero() {
		t.Fatalf("warning did not clear after 60s: %+v", cleared.warning)
	}

	// Site disable stops the sampler without another tick.
	h3 := newSRHarness(t)
	h3.healthyProc()
	if w := h3.request(http.MethodGet, serverResourcesPath, nil); w.Code != 200 {
		t.Fatalf("before disable: %d", w.Code)
	}
	ticks := h3.tickCount()
	h3.broker.setFacts(without("server-resources"), nil)
	h3.clock.Advance(2 * time.Second)
	srWait(t, "sampler stop on site disable", func() bool { return !h3.samplerRunning() })
	if h3.tickCount() != ticks {
		t.Fatal("disabled sampler ticked")
	}
	h3.clock.Advance(10 * time.Second)
	if h3.tickCount() != ticks {
		t.Fatal("disabled sampler resumed")
	}
}

func TestServerResourcesCachedDiskDoesNotSatisfyRecovery(t *testing.T) {
	h := newSRHarness(t)
	h.healthyProc()
	s := newServerResourcesSampler(h.auth)
	base := h.clock.Now()
	setDisk := func(capacity, free uint64, observed time.Time) {
		s.mu.Lock()
		s.disk = serverDiskCache{valid: true, reading: serverDiskReading{observed: observed, capacity: capacity, free: free}}
		s.mu.Unlock()
	}
	setDisk(1000, 40, base)
	s.tick(false)
	if len(s.latest.warning.reasons) != 1 || s.latest.warning.reasons[0] != "disk_low" {
		t.Fatalf("disk did not latch: %+v", s.latest.warning)
	}
	// One fresh recovery observation above 8% is not enough.
	h.clock.Advance(60 * time.Second)
	at := h.clock.Now()
	setDisk(1000, 200, at)
	s.tick(false)
	if len(s.latest.warning.reasons) != 1 {
		t.Fatalf("disk cleared on one fresh observation: %+v", s.latest.warning)
	}
	// The same cached reading on later ticks does not count as another sample.
	for i := 0; i < 3; i++ {
		h.clock.Advance(2 * time.Second)
		s.tick(false)
		if len(s.latest.warning.reasons) != 1 || s.latest.warning.reasons[0] != "disk_low" {
			t.Fatalf("cached disk cleared the latch on tick %d: %+v", i, s.latest.warning)
		}
	}
	// A second distinct fresh observation clears it.
	h.clock.Advance(2 * time.Second)
	at = h.clock.Now()
	setDisk(1000, 200, at)
	s.tick(false)
	if len(s.latest.warning.reasons) != 0 || !s.latest.warning.since.IsZero() {
		t.Fatalf("second fresh disk observation did not clear: %+v", s.latest.warning)
	}
}

func TestServerResourcesPermissionExpiresDuringPreferenceCheck(t *testing.T) {
	// Disk probe: revoking the session during the preference read prevents
	// the broker read.
	h := newSRHarness(t)
	h.healthyProc()
	hold := make(chan struct{})
	started := make(chan struct{}, 1)
	h.daemon.setHold(hold, started)
	s := newServerResourcesSampler(h.auth)
	sess := h.auth.sessions["browser"]
	caller := serverResourcesCaller{key: "browser", sessionID: sess.id, identity: sess.identity, accessEmail: sess.accessEmail}
	done := make(chan struct{})
	go func() { s.diskProbe(caller); close(done) }()
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("disk probe preference read did not start")
	}
	h.auth.mu.Lock()
	delete(h.auth.sessions, "browser")
	h.auth.mu.Unlock()
	close(hold)
	h.daemon.setHold(nil, nil)
	<-done
	if h.broker.quotaCount() != 0 {
		t.Fatal("revoked caller reached the broker after preference wait")
	}

	// Disk probe: a site mask during the preference read also prevents it.
	h2 := newSRHarness(t)
	h2.healthyProc()
	hold = make(chan struct{})
	started = make(chan struct{}, 1)
	h2.daemon.setHold(hold, started)
	s2 := newServerResourcesSampler(h2.auth)
	sess = h2.auth.sessions["browser"]
	caller = serverResourcesCaller{key: "browser", sessionID: sess.id, identity: sess.identity, accessEmail: sess.accessEmail}
	done = make(chan struct{})
	go func() { s2.diskProbe(caller); close(done) }()
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("disk probe preference read did not start")
	}
	h2.broker.setFacts(without("server-resources"), nil)
	close(hold)
	h2.daemon.setHold(nil, nil)
	<-done
	if h2.broker.quotaCount() != 0 {
		t.Fatal("masked caller reached the broker after preference wait")
	}

	// HTTP read: losing the session at the same point denies the request
	// without starting or extending the sampler.
	h3 := newSRHarness(t)
	h3.healthyProc()
	hold = make(chan struct{})
	started = make(chan struct{}, 1)
	h3.daemon.setHold(hold, started)
	results := make(chan *httptest.ResponseRecorder, 1)
	go func() { results <- h3.request(http.MethodGet, serverResourcesPath, nil) }()
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("HTTP preference read did not start")
	}
	h3.auth.mu.Lock()
	delete(h3.auth.sessions, "browser")
	h3.auth.mu.Unlock()
	close(hold)
	h3.daemon.setHold(nil, nil)
	w := <-results
	srError(t, w, 401, "authentication_required")
	if h3.samplerRunning() || h3.tickCount() != 0 || h3.broker.quotaCount() != 0 {
		t.Fatal("revoked HTTP read started collecting")
	}
}
