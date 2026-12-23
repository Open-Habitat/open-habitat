//go:build linux

package ironproxy

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// auditLine is iron's record of one call as the pinned v0.65.0 writes it,
// with the parts a test varies.
func auditLine(host, path string, status int, secretFile, header string, response string) string {
	swap := ""
	if secretFile != "" {
		swap = fmt.Sprintf(`,"annotations":{"swapped":[{"secret":%q,"locations":["header:%s"]}]}`, secretFile, header)
	}
	return fmt.Sprintf(`{"time":"2026-12-23T22:48:18.02+02:00","level":"INFO","msg":"request","audit":{"host":%q,"method":"POST","path":%q,"remote_addr":"127.0.0.1:37952","sni":%q,"mode":"mitm","action":"allow","status_code":%d,"duration_ms":6.1},`+
		`"request_transforms":[{"name":"site-api-limits","action":"allow","duration_ms":4.5},{"name":"secrets","action":"allow","duration_ms":0.1%s}]%s}`,
		host, path, host, status, swap, response) + "\n"
}

const answeredOK = `,"response_transforms":[{"name":"site-api-limits","action":"allow","duration_ms":0.8},{"name":"secrets","action":"allow","duration_ms":0}]`

// A service's 401 and 403 answers to calls made with its site key are
// counted per day and as a run that any other answer ends; nothing else in
// iron's record counts, and what is kept names no request.
func TestKeyHealthCountsOnlyAnswersToASwappedSiteKey(t *testing.T) {
	dir, store := stateDir(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	ctx := context.Background()
	demo, err := store.SaveSiteAPI(ctx, demoSiteAPIDraft())
	must(t, err)
	twin := demoSiteAPIDraft() // the same host and header as demo
	twin.Name, twin.Secret, twin.Hosts = "Twin", "SYNTHETIC-TWIN-KEY-012345", []string{"video.example"}
	shared, err := store.SaveSiteAPI(ctx, twin)
	must(t, err)
	bearer := demoSiteAPIDraft() // the same host, another header
	bearer.Name, bearer.Secret, bearer.Hosts, bearer.Header, bearer.Prefix = "Bearer", "SYNTHETIC-BEARER-KEY-0123", []string{"images.example"}, "Authorization", "Bearer"
	other, err := store.SaveSiteAPI(ctx, bearer)
	must(t, err)

	var clock atomic.Pointer[time.Time]
	set := func(v time.Time) { clock.Store(&v) }
	start := time.Date(2026, 12, 18, 8, 40, 0, 0, time.Local)
	set(start)
	s := NewDecider(dir, func() time.Time { return *clock.Load() })
	if !s.Counting() {
		t.Fatal("the counts did not open")
	}
	// Nothing is attributed before admission has read the services: the
	// log's reader reads no file itself.
	s.observe([]byte(auditLine("images.example", "/v1/x", 401, dir.siteAPIs(), "X-Api-Key", answeredOK)))
	if _, _, err := s.snapshot(); err != nil {
		t.Fatal(err)
	}
	file := dir.siteAPIs()
	state := func() SiteAPIUsage {
		t.Helper()
		s.ledger.saveHealthNow()
		usage, err := store.SiteAPIUsage(*clock.Load())
		must(t, err)
		return usage
	}
	run := func(u SiteAPIUsage, id string) SiteAPIDenying {
		for _, r := range u.Denying {
			if r.Service == id {
				return r
			}
		}
		return SiteAPIDenying{}
	}

	// What says nothing: a call without a swap, another file's swap, a
	// refusal iron made, an answer iron could not pass on, a 5xx.
	for _, line := range []string{
		auditLine("images.example", "/v1/x", 401, "", "", answeredOK),
		auditLine("images.example", "/v1/x", 401, "/elsewhere/keys.json", "X-Api-Key", answeredOK),
		auditLine("images.example", "/v1/x", 401, file, "X-Api-Key", ""),
		auditLine("images.example", "/v1/x", 401, file, "X-Api-Key", `,"response_transforms":[{"name":"site-api-limits","action":"error"}]`),
		auditLine("images.example", "/v1/x", 503, file, "X-Api-Key", answeredOK),
		auditLine("unknown.example", "/v1/x", 401, file, "X-Api-Key", answeredOK),
		strings.Replace(auditLine("images.example", "/v1/x", 401, file, "X-Api-Key", answeredOK), `"action":"allow","status_code"`, `"action":"reject","status_code"`, 1),
		"not json at all \"swapped\"\n",
	} {
		s.observe([]byte(line))
	}
	if u := state(); len(u.Denying) != 0 || len(u.Denied) != 0 {
		t.Fatalf("counted what says nothing of a key: %+v", u)
	}

	// Three refusals on the host only demo has with that header.
	for i := range 3 {
		set(start.Add(time.Duration(i) * time.Minute))
		s.observe([]byte(auditLine("images.example", "/v1/secret-path", 401+2*(i%2), file, "x-api-key", answeredOK)))
	}
	u := state()
	if got := run(u, demo.ID); got.Failed != 3 || !got.Since.Equal(start) || !got.Last.Equal(start.Add(2*time.Minute)) {
		t.Fatalf("demo's run: %+v", got)
	}
	if len(u.Denying) != 1 || len(u.Denied) != 1 || u.Denied[0] != (SiteAPIDeniedRow{"2026-12-18", demo.ID, 3}) {
		t.Fatalf("after three refusals: %+v", u)
	}
	// A host and header two services share counts for both; the bearer
	// service on the same host is told apart by its header.
	s.observe([]byte(auditLine("video.example:443", "/v1/x", 403, file, "X-Api-Key", answeredOK)))
	s.observe([]byte(auditLine("images.example", "/v1/x", 401, file, "Authorization", answeredOK)))
	u = state()
	if run(u, demo.ID).Failed != 4 || run(u, shared.ID).Failed != 1 || run(u, other.ID).Failed != 1 {
		t.Fatalf("shared host: %+v", u.Denying)
	}
	// The run survives a restart of the supervisor.
	s.Close()
	s = NewDecider(dir, func() time.Time { return *clock.Load() })
	defer s.Close()
	if _, _, err := s.snapshot(); err != nil {
		t.Fatal(err)
	}
	if got := run(state(), demo.ID); got.Failed != 4 || !got.Since.Equal(start) {
		t.Fatalf("after a restart: %+v", got)
	}
	// Any other answer ends it; the day's count stays for the report.
	s.observe([]byte(auditLine("images.example", "/v1/x", 404, file, "X-Api-Key", answeredOK)))
	u = state()
	if run(u, demo.ID).Failed != 0 || run(u, shared.ID).Failed != 1 || run(u, other.ID).Failed != 1 {
		t.Fatalf("after another answer: %+v", u.Denying)
	}
	denied := map[string]int64{}
	for _, r := range u.Denied {
		denied[r.Service] += r.Denied
	}
	if denied[demo.ID] != 4 || denied[shared.ID] != 1 || denied[other.ID] != 1 {
		t.Fatalf("denied by service: %v", denied)
	}
	// A run nothing added to for the whole retention is dropped with the days.
	set(start.AddDate(0, 0, UsageRetentionDays+2))
	if ok, err := s.ledger.admit(subjAlice, demo.ID, -1); err != nil || !ok {
		t.Fatal(err)
	}
	if u = state(); len(u.Denying) != 0 || len(u.Denied) != 0 {
		t.Fatalf("kept past retention: %+v", u)
	}
	// Nor does a restart after the retention bring an old run back.
	set(start)
	s.observe([]byte(auditLine("images.example", "/v1/x", 401, file, "X-Api-Key", answeredOK)))
	if u = state(); run(u, demo.ID).Failed != 1 {
		t.Fatalf("a new run: %+v", u.Denying)
	}
	s.Close()
	set(start.AddDate(0, 0, UsageRetentionDays+2))
	s = NewDecider(dir, func() time.Time { return *clock.Load() })
	defer s.Close()
	if u = state(); len(u.Denying) != 0 {
		t.Fatalf("a restart brought back an expired run: %+v", u.Denying)
	}
	// Nothing of a request is in what the gateway reads.
	b, err := os.ReadFile(dir.UsagePath())
	must(t, err)
	for _, word := range []string{"secret-path", "/v1/", "127.0.0.1", "X-Api-Key", "images.example"} {
		if strings.Contains(string(b), word) {
			t.Errorf("the projection holds %q", word)
		}
	}
	var fields map[string]json.RawMessage
	must(t, json.Unmarshal(b, &fields))
	if len(fields) != 5 {
		t.Errorf("the projection has fields %v", fields)
	}
}

// The gateway reads the projection as data from another account.
func TestSiteAPIUsageRejectsMalformedKeyHealth(t *testing.T) {
	dir, store := stateDir(t, nil)
	now := time.Date(2026, 12, 23, 12, 0, 0, 0, time.Local)
	for name, body := range map[string]string{
		"service":      `{"denied":[{"day":"2026-12-23","service":"../x","denied":1}]}`,
		"day":          `{"denied":[{"day":"yesterday","service":"aaaaaaaaaaaaaaaaaaaaaaaa","denied":1}]}`,
		"negative":     `{"denied":[{"day":"2026-12-23","service":"aaaaaaaaaaaaaaaaaaaaaaaa","denied":-1}]}`,
		"empty run":    `{"denying":[{"service":"aaaaaaaaaaaaaaaaaaaaaaaa","since":"2026-12-23T08:00:00Z","last":"2026-12-23T08:00:00Z","failed":0}]}`,
		"backward run": `{"denying":[{"service":"aaaaaaaaaaaaaaaaaaaaaaaa","since":"2026-12-23T08:00:00Z","last":"2026-12-22T08:00:00Z","failed":2}]}`,
		"run service":  `{"denying":[{"service":"x","since":"2026-12-23T08:00:00Z","last":"2026-12-23T08:00:00Z","failed":2}]}`,
	} {
		must(t, dir.writeFile(dir.UsagePath(), []byte(body)))
		if u, err := store.SiteAPIUsage(now); err == nil || len(u.Denied) != 0 || len(u.Denying) != 0 {
			t.Errorf("%s: accepted %+v", name, u)
		}
	}
	// A projection from before key health was recorded still reads.
	must(t, dir.writeFile(dir.UsagePath(), []byte(`{"today":"2026-12-23","rows":[{"day":"2026-12-23","person":"42","service":"aaaaaaaaaaaaaaaaaaaaaaaa","admitted":2,"refused":0}]}`)))
	if u, err := store.SiteAPIUsage(now); err != nil || len(u.Rows) != 1 || u.Denied == nil || u.Denying == nil {
		t.Fatalf("older projection: %+v %v", u, err)
	}
}

// The real `iron exec` with the pinned iron: a service that answers 401 to
// the key is seen in the projection after the calls, and an accepted call
// ends the run. A refusal at the limit, which iron makes, is not the key's.
func TestRealIronSupervisorRecordsAKeyTheServiceRefuses(t *testing.T) {
	var deny atomic.Bool
	n := newInternetWithReply(t, func(w http.ResponseWriter, _ *http.Request) {
		if deny.Load() {
			w.WriteHeader(401)
			return
		}
		w.Write([]byte(`{}`))
	})
	dir, store, run, logs := startIronLogs(t, n)
	ctx := context.Background()
	draft := demoSiteAPIDraft()
	saved, err := store.SaveSiteAPI(ctx, draft)
	must(t, err)
	list, err := store.SiteAPIsFor(ctx, subjAlice)
	must(t, err)
	proxy, err := os.ReadFile(filepath.Join(run, "proxy"))
	must(t, err)
	ca, err := os.ReadFile(filepath.Join(run, "ca.crt"))
	must(t, err)
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM(ca)
	u, _ := url.Parse("http://" + strings.TrimSpace(string(proxy)))
	c := &http.Client{Timeout: 10 * time.Second, Transport: &http.Transport{Proxy: http.ProxyURL(u), TLSClientConfig: &tls.Config{RootCAs: pool}, ForceAttemptHTTP2: true}}
	call := func(want int) {
		t.Helper()
		req, _ := http.NewRequest("POST", "https://images.example/v1/generate?q=CANARY-QUERY", nil)
		req.Header.Set("X-Api-Key", list[0].Placeholder)
		res, err := c.Do(req)
		must(t, err)
		res.Body.Close()
		if res.StatusCode != want {
			t.Fatalf("status %d, want %d", res.StatusCode, want)
		}
	}
	await := func(what string, ok func(SiteAPIUsage) bool) SiteAPIUsage {
		t.Helper()
		for i := 0; ; i++ {
			usage, err := store.SiteAPIUsage(time.Now())
			must(t, err)
			if ok(usage) {
				return usage
			}
			if i > 50 {
				t.Fatalf("%s: %+v", what, usage)
			}
			time.Sleep(200 * time.Millisecond)
		}
	}
	call(200)
	deny.Store(true)
	before := time.Now()
	for range 3 {
		call(401)
	}
	usage := await("the refusals", func(u SiteAPIUsage) bool { return len(u.Denying) == 1 && u.Denying[0].Failed == 3 })
	if got := usage.Denying[0]; got.Service != saved.ID || got.Since.Before(before.Add(-time.Second)) || got.Last.Before(got.Since) ||
		len(usage.Denied) != 1 || usage.Denied[0].Denied != 3 || usage.Denied[0].Service != saved.ID {
		t.Fatalf("recorded %+v", usage)
	}
	// At the limit iron answers itself: that is no word from the service.
	four := int64(4)
	must(t, store.SetSiteAPILimit(ctx, saved.ID, "", &four))
	call(429)
	deny.Store(false)
	must(t, store.SetSiteAPILimit(ctx, saved.ID, "", nil))
	call(200)
	usage = await("the accepted call", func(u SiteAPIUsage) bool { return len(u.Denying) == 0 })
	if len(usage.Denied) != 1 || usage.Denied[0].Denied != 3 {
		t.Fatalf("the day's refusals: %+v", usage.Denied)
	}
	b, err := os.ReadFile(dir.UsagePath())
	must(t, err)
	if text := string(b) + logs(); strings.Contains(text, draft.Secret) || strings.Contains(text, "ohs_") || strings.Contains(string(b), "generate") || strings.Contains(text, "CANARY-QUERY") {
		t.Fatal("the projection or iron's log holds a credential or a request")
	}
}
