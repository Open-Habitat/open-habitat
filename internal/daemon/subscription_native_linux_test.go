//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func usageFixture(t *testing.T, name string) []byte {
	t.Helper()
	data, err := os.ReadFile(filepath.Join("testdata/subscription-usage", name+".json"))
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func usageNativeFixture(t *testing.T, binary, script string) string {
	t.Helper()
	home := t.TempDir()
	dir := filepath.Join(home, ".local", "bin")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, binary), []byte("#!/bin/sh\nset -eu\n"+script), 0700); err != nil {
		t.Fatal(err)
	}
	return home
}

func TestCodexUsageNativeProtocol(t *testing.T) {
	t.Setenv("OPENAI_API_KEY", "synthetic-ambient-key")
	t.Setenv("CODEX_HOME", "/not-the-daemon-home")
	fixture := strings.ReplaceAll(string(usageFixture(t, "codex")), "\n", " ")
	home := usageNativeFixture(t, "codex", `
[ "$1 $2 $3" = 'app-server --listen stdio://' ]
[ "${OPENAI_API_KEY-unset} ${CODEX_HOME-unset}" = 'unset unset' ]
[ "$(pwd)" = '/' ]
read -r msg
case "$msg" in *'"method":"initialize"'*) ;; *) exit 11 ;; esac
printf '%s\n' '{"id":1,"result":{}}'
read -r msg
case "$msg" in *'"method":"initialized"'*) ;; *) exit 12 ;; esac
read -r msg
case "$msg" in *'"method":"account/read"'*) ;; *) exit 13 ;; esac
printf '%s\n' '{"id":2,"result":{"account":{"type":"chatgpt","email":"synthetic@example.invalid"}}}'
read -r msg
case "$msg" in *'"method":"account/rateLimits/read"'*) ;; *) exit 14 ;; esac
printf '%s\n' '{"method":"account/rateLimits/updated","params":{}}' '{"id":3,"result":`+fixture+`}'
`)
	got := codexUsage(home)(context.Background())
	if got.State != "fresh" || got.Provider != "codex" || len(got.Meters) != 4 {
		t.Fatalf("Codex report: %+v", got)
	}
	if m := got.Meters[0]; m.Kind != "session" || m.Percent != 92 || m.StartsAt != "2026-12-17T12:00:00Z" {
		t.Fatalf("primary window: %+v", m)
	}
	if m := got.Meters[2]; m.Scope != "Fixture model group" || m.Kind != "primary" || m.StartsAt == "" {
		t.Fatalf("scoped window: %+v", m)
	}
	if got.Meters[3].StartsAt != "" || got.Meters[3].ResetsAt != "" {
		t.Fatal("invented time for a window without timestamps")
	}
	data, err := json.Marshal(got)
	if err != nil || strings.Contains(string(data), "synthetic") {
		t.Fatalf("account metadata reached contract: %s (%v)", data, err)
	}
}

func TestCodexUsageLegacyOnly(t *testing.T) {
	rows := decodeCodexMeters([]byte(`{"rateLimits":{"primary":{"usedPercent":0,"resetsAt":1797526800},"secondary":{"resetsAt":1797526800}}}`))
	if len(rows) != 1 || rows[0].StartsAt != "" || rows[0].ResetsAt == "" || rows[0].Percent != 0 {
		t.Fatalf("legacy: %+v", rows)
	}
}

func TestAntigravityUsageNativeReport(t *testing.T) {
	t.Setenv("GEMINI_API_KEY", "synthetic-ambient-key")
	script := `[ "$*" = 'usage --json' ]
[ "${GEMINI_API_KEY-unset}" = 'unset' ]
printf '%s' '` + string(usageFixture(t, "agy")) + `'`
	home := usageNativeFixture(t, "agy", script)
	probe := antigravityUsage(home)
	got := probe(context.Background())
	if got.State != "fresh" || len(got.Meters) != 3 || got.Meters[0].Percent != 87.5 || got.Meters[0].Scope != "Fixture models" || got.Meters[0].Kind != "weekly_all" || got.Meters[1].Percent != 0 || got.Meters[1].ResetsAt != "" || got.Meters[2].Percent != 100 {
		t.Fatalf("Antigravity fractions, unknown reset or unsupported buckets: %+v", got)
	}
	if err := os.WriteFile(filepath.Join(home, ".local/bin/agy"), []byte("#!/bin/sh\n[ \"$1\" = login ]\n"), 0700); err != nil {
		t.Fatal(err)
	}
	if got := probe(context.Background()); got.State != "unknown" || len(got.Meters) != 0 {
		t.Fatalf("failed read reused earlier native login: %+v", got)
	}
}

type usageRoundTrip func(*http.Request) (*http.Response, error)

func (fn usageRoundTrip) RoundTrip(req *http.Request) (*http.Response, error) { return fn(req) }

func TestOpenCodeGoUsageHTTP(t *testing.T) {
	status, body, calls := http.StatusOK, string(usageFixture(t, "opencode-go")), 0
	client := openCodeGoUsageClient(usageRoundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.URL.String() != "https://opencode.ai/inference/go/v1/usage" || r.Method != "GET" || r.Header.Get("Authorization") != "Bearer oc_sk_fixture" {
			t.Fatalf("unexpected provider request: %s %s", r.Method, r.URL)
		}
		return &http.Response{StatusCode: status, Header: http.Header{"Location": {"https://elsewhere.invalid/"}}, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	}))
	read := func() (string, []subscriptionMeter) {
		return readOpenCodeGoUsage(context.Background(), client, "oc_sk_fixture")
	}
	_, got := read()
	if len(got) != 3 || got[0].Percent != 30 || got[0].StartsAt != "2026-12-17T12:00:00Z" || got[1].Percent != 100 || got[2].Kind != "monthly" || got[2].ResetsAt == "" || got[2].StartsAt != "" {
		t.Fatalf("OpenCode meters: %+v", got)
	}
	for _, tc := range []struct {
		status int
		want   string
	}{{302, "unknown"}, {401, "signed_out"}, {403, "unknown"}, {429, "unknown"}, {500, "unknown"}} {
		status, body = tc.status, "synthetic-private-diagnostic"
		before := calls
		state, rows := read()
		if state != tc.want || rows != nil || calls != before+1 {
			t.Fatalf("HTTP %d: %s %+v, calls %d", tc.status, state, rows, calls-before)
		}
	}
}

func TestOpenCodeGoUsageKeySource(t *testing.T) {
	home := t.TempDir()
	auth := filepath.Join(home, ".pi", "agent", "auth.json")
	if err := os.MkdirAll(filepath.Dir(auth), 0700); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ data, key, state string }{
		{`{"opencode":{"type":"api_key","key":"oc_sk_non_go"}}`, "", "absent"},
		{`{"opencode-go":{"type":"api_key","key":"oc_sk_fixture"}}`, "oc_sk_fixture", ""},
		{`{"opencode-go":{"type":"api_key","key":"!echo do-not-execute"}}`, "", "unreadable"},
		{`{"opencode-go":{"type":"oauth","access":"never-read"}}`, "", "unreadable"},
	} {
		if err := os.WriteFile(auth, []byte(tc.data), 0600); err != nil {
			t.Fatal(err)
		}
		if key, state := openCodeGoKey(home); key != tc.key || state != tc.state {
			t.Fatalf("unexpected key admission or status %s", state)
		}
	}
	outside := filepath.Join(t.TempDir(), "other.json")
	if err := os.Rename(auth, outside); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(outside, []byte(`{"opencode-go":{"type":"api_key","key":"oc_sk_fixture"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, auth); err != nil {
		t.Fatal(err)
	}
	if key, state := openCodeGoKey(home); key != "" || state != "unreadable" {
		t.Fatalf("followed symlink or misclassified it: %s", state)
	}
}
