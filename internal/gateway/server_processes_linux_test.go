package gateway

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/procmetrics"
	"github.com/open-habitat/open-habitat/internal/procreader"
)

type censusTestBroker struct {
	*srBroker
	gen atomic.Uint64
	n   atomic.Int64
}

func (b *censusTestBroker) CensusBindings(_ context.Context, headOnly bool) ([]CensusBinding, CensusBindingVersion, error) {
	b.n.Add(1)
	v := CensusBindingVersion{Generation: b.gen.Load(), Epoch: 1}
	if headOnly {
		return nil, v, nil
	}
	return []CensusBinding{{501, "42"}, {502, "43"}}, v, nil
}

func newCensusTest(t *testing.T, source func(*srHarness, context.Context) (procreader.Snapshot, error)) (*srHarness, *censusTestBroker) {
	t.Helper()
	start := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	clock := newSRClock(start)
	b := &censusTestBroker{srBroker: &srBroker{}}
	b.gen.Store(1)
	a := &Auth{cfg: OAuthConfig{Origin: "https://host.test"}, broker: b, now: clock.Now,
		settings: serverSettings{Administrators: []string{"42"}}, log: slog.New(slog.DiscardHandler),
		sessions: map[string]session{"browser": {identity: Identity{Provider: "github", Subject: "42", UID: 501, Username: "alice"}, csrf: "token", id: "s1", idle: start.Add(time.Hour), absolute: start.Add(time.Hour)}}}
	h := &srHarness{t: t, clock: clock, auth: a, handler: NewWithAuth("", a)}
	h.auth.census = newServerCensus(true, func(ctx context.Context) (procreader.Snapshot, error) { return source(h, ctx) })
	return h, b
}

const censusTestBoot = "00000000-0000-4000-8000-000000000001"

func TestCensusRoleIsCheckedBeforeReaderAndAfterBlocking(t *testing.T) {
	first := make(chan struct{})
	release := make(chan struct{})
	defer func() {
		if release != nil {
			close(release)
		}
	}()
	h, b := newCensusTest(t, func(h *srHarness, ctx context.Context) (procreader.Snapshot, error) {
		close(first)
		select {
		case <-release:
		case <-ctx.Done():
			return procreader.Snapshot{}, ctx.Err()
		}
		return procreader.Snapshot{SampledAt: h.clock.Now(), Boot: censusTestBoot, Rows: []procreader.Row{{UID: 501, PID: 90, StartTicks: 1, UniformUID: true, Program: "node"}}}, nil
	})
	h.admin(false)
	if res := h.request(http.MethodGet, serverProcessesPath, nil); res.Code != 403 || b.n.Load() != 0 {
		t.Fatalf("ordinary request reached source: %d %d", res.Code, b.n.Load())
	}
	h.admin(true)
	done := make(chan *httptest.ResponseRecorder, 1)
	go func() { done <- h.request(http.MethodGet, serverProcessesPath, nil) }()
	select {
	case <-first:
	case <-time.After(2 * time.Second):
		t.Fatal("reader not called")
	}
	h.admin(false)
	close(release)
	res := <-done
	release = nil
	if res.Code != 403 || strings.Contains(res.Body.String(), "node") || res.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("role lost while in reader: %d %s", res.Code, res.Body)
	}
}

func TestCensusPagesArePrivateAndBindingFenced(t *testing.T) {
	h, b := newCensusTest(t, func(h *srHarness, _ context.Context) (procreader.Snapshot, error) {
		rows := []procreader.Row{}
		for i := 0; i < censusPageRows+1; i++ {
			rows = append(rows, procreader.Row{UID: 501, PID: uint32(800 + i), StartTicks: 5, UniformUID: true, Program: "node"})
		}
		return procreader.Snapshot{SampledAt: h.clock.Now(), Boot: censusTestBoot, Rows: rows}, nil
	})
	res := h.request(http.MethodGet, serverProcessesPath, nil)
	var page censusPage
	if res.Code != 200 || json.Unmarshal(res.Body.Bytes(), &page) != nil || len(page.Accounts) != 1 || len(page.Accounts[0].Rows) != censusPageRows || page.Next == nil {
		t.Fatalf("first page %d: %.256s", res.Code, res.Body)
	}
	for _, forbidden := range []string{`"pid"`, `"uid"`, `"start_ticks"`, `"username"`, `"command"`, `"stop_target"`, `"alice"`} {
		if strings.Contains(res.Body.String(), forbidden) {
			t.Fatalf("leaked %q", forbidden)
		}
	}
	path := fmt.Sprintf("%s?cursor=%s", serverProcessesPath, *page.Next)
	res = h.request(http.MethodGet, path, nil)
	if res.Code != 200 || json.Unmarshal(res.Body.Bytes(), &page) != nil || len(page.Accounts[0].Rows) != 1 || page.Next != nil {
		t.Fatalf("last page: %d %.256s", res.Code, res.Body)
	}
	setRole := func(admins []string) {
		h.auth.mu.Lock()
		next := h.auth.settings
		next.Administrators = admins
		h.auth.installAdministrationLocked(next)
		h.auth.mu.Unlock()
	}
	setRole(nil)
	reads := b.n.Load()
	if res = h.request(http.MethodGet, path, nil); res.Code != 403 || b.n.Load() != reads {
		t.Fatalf("revoked second page reached the broker: %d", res.Code)
	}
	setRole([]string{"42"})
	if res = h.request(http.MethodGet, path, nil); res.Code != 503 {
		t.Fatalf("old cursor revived on role restoration: %d", res.Code)
	}
	res = h.request(http.MethodGet, serverProcessesPath, nil)
	if res.Code != 200 || json.Unmarshal(res.Body.Bytes(), &page) != nil || page.Next == nil {
		t.Fatalf("fresh cursor unavailable: %d", res.Code)
	}
	path = fmt.Sprintf("%s?cursor=%s", serverProcessesPath, *page.Next)
	b.gen.Store(2)
	if res = h.request(http.MethodGet, path, nil); res.Code != 503 || strings.Contains(res.Body.String(), "node") {
		t.Fatalf("old binding page still usable: %d %s", res.Code, res.Body)
	}
}

func TestCensusOffDoesNotTouchSource(t *testing.T) {
	h, b := newCensusTest(t, func(*srHarness, context.Context) (procreader.Snapshot, error) { panic("off tried to sample") })
	h.auth.census.enabled = false
	res := h.request(http.MethodGet, serverProcessesPath, nil)
	if res.Code != 200 || !strings.Contains(res.Body.String(), `"state":"off"`) || b.n.Load() != 0 {
		t.Fatalf("off was not a closed empty reply: %d %s", res.Code, res.Body)
	}
}

func TestCensusClaimsJoinOnlyMatchingIncarnations(t *testing.T) {
	h, _ := newCensusTest(t, func(h *srHarness, _ context.Context) (procreader.Snapshot, error) {
		return procreader.Snapshot{SampledAt: h.clock.Now(), Boot: censusTestBoot, Rows: []procreader.Row{
			{UID: 501, PID: 100, StartTicks: 5, UniformUID: true, Program: "node"},
			{UID: 501, PID: 101, StartTicks: 6, UniformUID: true, Program: "git"},
			{UID: 502, PID: 102, StartTicks: 8, UniformUID: true, Program: "pi"},
		}}, nil
	})
	now := h.clock.Now()
	reports := &h.auth.census.reports
	reports.version, reports.boundAt = CensusBindingVersion{1, 1}, now
	reports.subjects, reports.byUID, reports.lastInput = map[uint32]string{501: "42", 502: "43"}, map[uint32][]receivedCensusReport{}, map[uint32]time.Time{}
	pss := uint64(222)
	packet := func(subject string, at time.Time, pss *uint64) []byte {
		b, err := json.Marshal(procmetrics.Report{Version: 1, Subject: subject, Boot: censusTestBoot, At: at, Rows: []procmetrics.Row{{PID: 100, Start: 5, PSS: pss, Kind: procmetrics.Conversation, Group: 3}, {PID: 101, Start: 5, PSS: pss, Kind: procmetrics.Conversation, Group: 3}, {PID: 102, Start: 8, PSS: pss, Kind: procmetrics.Conversation, Group: 3}}})
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	reports.accept(502, packet("42", now, &pss), censusTestBoot, now) // wrong subject
	reports.accept(501, packet("42", now, &pss), censusTestBoot, now)
	reports.accept(501, packet("42", now, nil), censusTestBoot, now.Add(3*time.Second)) // replay
	res := h.request(http.MethodGet, serverProcessesPath, nil)
	var page censusPage
	if res.Code != 200 || json.Unmarshal(res.Body.Bytes(), &page) != nil {
		t.Fatalf("page failed: %d %s", res.Code, res.Body)
	}
	row := map[string]censusRow{}
	for _, account := range page.Accounts {
		for _, program := range account.Rows {
			row[program.Program] = program
		}
	}
	if row["node"].PSS == nil || *row["node"].PSS != pss || row["node"].WorkKey == nil || row["git"].PSS != nil || row["pi"].PSS != nil {
		t.Fatalf("borrowed or lost measurements: %+v", row)
	}
}
