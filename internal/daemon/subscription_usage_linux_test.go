//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestClaudeUsageThroughPinnedSDK(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Fatal(err)
	}
	sdk, err := filepath.Abs("pi-device-test/node_modules/@anthropic-ai/claude-agent-sdk")
	if err != nil {
		t.Fatal(err)
	}
	fixture, err := os.ReadFile("pi-device-test/fixtures/claude-usage.mjs")
	if err != nil {
		t.Fatal(err)
	}
	root, home := t.TempDir(), t.TempDir()
	device := &PiDevice{Home: home, Node: filepath.Join(root, "bin", "node"), Entry: filepath.Join(root, "entry.js"), Manifest: filepath.Join(root, "manifest.json"), FixtureHome: true}
	for _, dir := range []string{filepath.Dir(device.Node), claudeCodeDir(root), filepath.Join(home, ".claude")} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	for link, target := range map[string]string{device.Node: node, filepath.Join(root, "node_modules/@anthropic-ai/claude-agent-sdk"): sdk} {
		if err := os.Symlink(target, link); err != nil {
			t.Fatal(err)
		}
	}
	// Use the very Node resolved by the test runner, not the daemon's PATH.
	fixture = append([]byte("#!"+node+"\n"), fixture[strings.IndexByte(string(fixture), '\n')+1:]...)
	if err := os.WriteFile(filepath.Join(claudeCodeDir(root), "claude"), fixture, 0700); err != nil {
		t.Fatal(err)
	}
	// The SDK subprocess reads its own credentials in production. This
	// stand-in needs only an account-generation marker, not a credential.
	if err := os.WriteFile(filepath.Join(home, ".claude", ".credentials.json"), []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	got := newClaudeUsage(device).snapshot(context.Background())
	if got.State != "fresh" || len(got.Meters) != 2 || got.Meters[0].Scope != "Fixture model" || got.Meters[0].Percent != 92 || got.Meters[1].Kind != "session" {
		t.Fatalf("pinned SDK did not return the ordered usage_report: %+v", got)
	}
}

func TestClaudeUsageMeterProjection(t *testing.T) {
	meters := decodeClaudeMeters([]byte(`[
		{"kind":"weekly_scoped","scope":"Fixture model","percent":92,"resets_at":"2026-12-19T04:00:00Z"},
		{"kind":"session","label":"Provider session","percent":0,"resets_at":"2026-12-17T17:00:00Z"},
		{"kind":"future_window","percent":5,"resets_at":"2026-12-19T04:00:00Z"},
		{"kind":"future_window","percent":7,"starts_at":"2026-12-14T04:00:00Z","resets_at":"2026-12-19T04:00:00Z"}
	]`))
	if len(meters) != 4 || meters[0].Scope != "Fixture model" || meters[0].StartsAt != "2026-12-12T04:00:00Z" || meters[1].Label != "Provider session" || meters[1].StartsAt != "2026-12-17T12:00:00Z" || meters[2].StartsAt != "" || meters[3].StartsAt != "2026-12-14T04:00:00Z" {
		t.Fatalf("bad projection: %+v", meters)
	}
	for _, input := range []string{`null`, `[{"kind":"session"}]`, `[{"kind":"session","percent":101}]`, `[{"kind":"not a kind","percent":0}]`} {
		if decodeClaudeMeters([]byte(input)) != nil {
			t.Fatalf("accepted %s", input)
		}
	}
}

func TestClaudeUsageFallbackBoundToNativeLogin(t *testing.T) {
	stamp := claudeUsageStamp{ino: 1}
	state := ""
	usage := &claudeUsage{
		native: func() (claudeUsageStamp, string) { return stamp, state },
		read:   func(context.Context) []subscriptionMeter { return []subscriptionMeter{{Kind: "session", Percent: 68}} },
	}
	ctx := context.Background()
	fresh := usage.snapshot(ctx)
	if fresh.State != "fresh" || fresh.MeasuredAt == "" {
		t.Fatalf("fresh: %+v", fresh)
	}
	usage.read = func(context.Context) []subscriptionMeter { return nil }
	if got := usage.snapshot(ctx); got.State != "stale" || got.MeasuredAt != fresh.MeasuredAt || len(got.Meters) != 1 {
		t.Fatalf("same-account fallback: %+v", got)
	}
	stamp.ino++
	if got := usage.snapshot(ctx); got.State != "unknown" || len(got.Meters) != 0 {
		t.Fatalf("previous account survived replacement: %+v", got)
	}
	usage.read = func(context.Context) []subscriptionMeter {
		stamp.ino++
		return fresh.Meters
	}
	if got := usage.snapshot(ctx); got.State != "unknown" || len(got.Meters) != 0 {
		t.Fatalf("accepted report across credential switch: %+v", got)
	}
	state = "signed_out"
	if got := usage.snapshot(ctx); got.State != state || len(got.Meters) != 0 {
		t.Fatalf("signed out: %+v", got)
	}
}

func TestClaudeUsageOverlappingReads(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	seen := make(chan struct{}, 10)
	release := make(chan struct{})
	calls := 0
	usage := &claudeUsage{
		native: func() (claudeUsageStamp, string) {
			seen <- struct{}{}
			return claudeUsageStamp{ino: 1}, ""
		},
		read: func(ctx context.Context) []subscriptionMeter {
			calls++
			select {
			case <-release:
				return []subscriptionMeter{{Kind: "session", Percent: 68}}
			case <-ctx.Done():
				return nil
			}
		},
	}
	results := make(chan subscriptionSnapshot, 2)
	go func() { results <- usage.snapshot(ctx) }()
	<-seen
	go func() { results <- usage.snapshot(ctx) }()
	<-seen // the second view has observed the same login during the read
	close(release)
	for range 2 {
		if got := <-results; got.State != "fresh" || len(got.Meters) != 1 {
			t.Fatalf("overlapping view did not get the measurement: %+v", got)
		}
	}
	if calls != 1 {
		t.Fatalf("overlapping views started %d native reads", calls)
	}
}

func TestSubscriptionUsageOutlivesOrdinarySocketDeadline(t *testing.T) {
	home := t.TempDir()
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{subscriptionUsageFeature: true}}); err != nil {
		t.Fatal(err)
	}
	const ordinary = 200 * time.Millisecond
	srv := httptest.NewUnstartedServer(subscriptionUsageHandler(
		transport.Config{UID: os.Geteuid(), Home: home}, func(*http.Request) bool { return true },
		func(ctx context.Context) subscriptionSnapshot {
			select {
			case <-time.After(2 * ordinary):
				return nativeUsageSnapshot("codex", "unknown", []subscriptionMeter{{Kind: "session", Percent: 42}})
			case <-ctx.Done():
				return nativeUsageSnapshot("codex", "unknown", nil)
			}
		},
	))
	srv.Config.ReadTimeout, srv.Config.WriteTimeout = ordinary, ordinary
	srv.Start()
	defer srv.Close()
	client := srv.Client()
	client.Timeout = 5 * time.Second
	req, err := http.NewRequest(http.MethodGet, srv.URL+SubscriptionUsagePath, nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Host = "unix"
	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var result struct{ Subscriptions []subscriptionSnapshot }
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil || resp.StatusCode != 200 || len(result.Subscriptions) != 1 || result.Subscriptions[0].State != "fresh" {
		t.Fatalf("slow probe did not produce its fresh report: %d %+v (%v)", resp.StatusCode, result, err)
	}
}

func TestSubscriptionUsageRoute(t *testing.T) {
	home := t.TempDir()
	cfg := transport.Config{UID: os.Geteuid(), Home: home}
	calls := 0
	usage := &claudeUsage{
		native: func() (claudeUsageStamp, string) { return claudeUsageStamp{ino: 1}, "" },
		read: func(context.Context) []subscriptionMeter {
			calls++
			return []subscriptionMeter{{Kind: "session", Percent: 41, ResetsAt: "2026-12-17T17:00:00Z"}}
		},
	}
	call := func(method, path, body string, peer bool) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, "http://unix"+path, strings.NewReader(body))
		w := httptest.NewRecorder()
		subscriptionUsageHandler(cfg, func(*http.Request) bool { return peer }, usage.snapshot,
			func(context.Context) subscriptionSnapshot {
				return nativeUsageSnapshot("codex", "unknown", nil)
			}).ServeHTTP(w, r)
		return w
	}
	if got := call("GET", SubscriptionUsagePath, "", true); got.Code != 404 || calls != 0 {
		t.Fatalf("experiment off: %d / %d", got.Code, calls)
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{subscriptionUsageFeature: true}}); err != nil {
		t.Fatal(err)
	}
	for _, input := range []struct{ method, suffix, body string }{{"POST", "", "{}"}, {"GET", "?uid=1", ""}, {"GET", "", "{}"}} {
		if got := call(input.method, SubscriptionUsagePath+input.suffix, input.body, true); got.Code != 400 {
			t.Fatalf("accepted bad request: %+v: %d", input, got.Code)
		}
	}
	if got := call("GET", SubscriptionUsagePath, "", false); got.Code != 403 || calls != 0 {
		t.Fatalf("untrusted: %d / %d", got.Code, calls)
	}
	got := call("GET", SubscriptionUsagePath, "", true)
	if got.Code != 200 || got.Header().Get("Cache-Control") != "no-store" || calls != 1 || !json.Valid(got.Body.Bytes()) {
		t.Fatalf("read: %d / %d: %s", got.Code, calls, got.Body.String())
	}
	matchesSchema(t, "subscription-usage.schema.json", got.Body.String())
	var response struct {
		Subscriptions []subscriptionSnapshot `json:"subscriptions"`
	}
	if err := json.Unmarshal(got.Body.Bytes(), &response); err != nil || len(response.Subscriptions) != 2 || response.Subscriptions[0].State != "fresh" || response.Subscriptions[1].State != "unknown" {
		t.Fatalf("providers did not settle independently: %+v (%v)", response, err)
	}
}

// Only what the person has connected is listed, and an unknown row says why.
func TestSubscriptionUsageListsConnectedServices(t *testing.T) {
	// A stub that knows Codex with an API key, and a CLI with no sign-in.
	home := usageNativeFixture(t, "codex", `
read -r _; printf '%s\n' '{"id":1,"result":{}}'
read -r _; read -r _
printf '%s\n' '{"id":2,"result":{"account":{"type":"apiKey"}}}'
read -r _ || true
`)
	if err := os.WriteFile(filepath.Join(home, ".local/bin/agy"), []byte("#!/bin/sh\nexit 1\n"), 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{subscriptionUsageFeature: true}}); err != nil {
		t.Fatal(err)
	}
	read := func() string {
		t.Helper()
		w := httptest.NewRecorder()
		subscriptionUsageHandler(transport.Config{UID: os.Geteuid(), Home: home}, func(*http.Request) bool { return true },
			newClaudeUsage(&PiDevice{Home: home, FixtureHome: true}).snapshot, codexUsage(home), openCodeGoUsage(home), antigravityUsage(home),
		).ServeHTTP(w, httptest.NewRequest("GET", "http://unix"+SubscriptionUsagePath, nil))
		matchesSchema(t, "subscription-usage.schema.json", w.Body.String())
		return w.Body.String()
	}
	if got := read(); !strings.Contains(got, `"subscriptions":[]`) {
		t.Fatalf("a service without a credential was listed: %s", got)
	}
	// A stored key the daemon must not read, and a CLI that is signed in but
	// gives no report.
	auth := filepath.Join(home, ".pi", "agent", "auth.json")
	if err := os.MkdirAll(filepath.Dir(auth), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(auth, []byte(`{"opencode-go":{"type":"api_key","key":"!synthetic"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(home, ".local/bin/agy"), []byte("#!/bin/sh\n[ \"$1\" = login ]\n"), 0700); err != nil {
		t.Fatal(err)
	}
	var report struct{ Subscriptions []subscriptionSnapshot }
	if err := json.Unmarshal([]byte(read()), &report); err != nil || len(report.Subscriptions) != 2 ||
		report.Subscriptions[0].Provider != openCodeGoSubscription || report.Subscriptions[0].Reason != "login_unreadable" ||
		report.Subscriptions[1].Provider != antigravitySubscription || report.Subscriptions[1].Reason != "no_report" {
		t.Fatalf("connected services or their reasons: %+v (%v)", report, err)
	}
}
