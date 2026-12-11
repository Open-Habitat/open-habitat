//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/egress"
)

const wsTestKey = "BSAprotected0000000000000Ab12"

func runWS(stdin string, args ...string) (int, string, string) {
	var out, errb bytes.Buffer
	opts := options{}
	for _, a := range args {
		opts.json = opts.json || a == "--json"
	}
	rest := []string{}
	for _, a := range args {
		if a != "--json" {
			rest = append(rest, a)
		}
	}
	code := webSearchProtectedCommand(rest, opts, strings.NewReader(stdin), &out, &errb)
	return code, out.String(), errb.String()
}

func TestWebSearchProtectedArguments(t *testing.T) {
	for _, args := range [][]string{
		{},
		{"read"},
		{"key", "--origin", "https://site.test"},
		{"key", "--secret-file", "/home/person/key.txt", "--origin", "https://site.test"},
		{"status", "--secret-file", "-", "--origin", "https://site.test"},
		{"status", "--origin", "http://site.test"},
		{"status", "--origin", "https://site.test", "--json"},
		{"status", "--connection", msTestConn, "--origin", "https://site.test"},
		{"key", "--secret-file", "-", "--secret-file", "-", "--origin", "https://site.test"},
	} {
		if code, out, errText := runWS(wsTestKey, args...); code != 1 || strings.Contains(out+errText, wsTestKey) {
			t.Errorf("%v: %d %s %s", args, code, out, errText)
		}
	}
	code, out, _ := runWS("", "key", "--secret-file", "-", "--origin", "https://site.test", "--dry-run", "--json")
	if code != 0 || !strings.Contains(out, `"operation": "web-search-key"`) && !strings.Contains(out, `"operation":"web-search-key"`) {
		t.Fatal("dry run", code, out)
	}
	for _, stdin := range []string{"", "short", "$BRAVE_API_KEY\n", egress.BraveSearchSentinel + "\n", strings.Repeat("a", 300)} {
		if code, out, errText := runWS(stdin, "key", "--secret-file", "-", "--origin", "https://site.test"); code != 1 || strings.Contains(out+errText, stdin) && stdin != "" {
			t.Errorf("stdin %q: %d %s %s", stdin, code, out, errText)
		}
	}
}

func TestWebSearchProtectedKeyStreams(t *testing.T) {
	unconfirmed := map[string]any{"schema_version": 1, "state": "unconfirmed", "operation": "web-search-key", "expires_in": 200}
	running := map[string]any{"schema_version": 1, "state": "running", "operation": "web-search-key", "expires_in": 200}
	done := map[string]any{"schema_version": 1, "state": "done", "operation": "web-search-key", "protected_state": "ready"}
	f, origin := withFakeSite(t, unconfirmed, running, done)
	code, out, errText := runWS(wsTestKey+"\n", "key", "--secret-file", "-", "--origin", origin, "--output=jsonl")
	if code != 0 {
		t.Fatal(code, out, errText)
	}
	f.mu.Lock()
	begun := f.begun
	f.mu.Unlock()
	if begun["operation"] != "web-search-key" || begun["key"] != wsTestKey || len(begun) != 2 {
		t.Fatal("begin", begun)
	}
	if strings.Contains(out+errText, wsTestKey) {
		t.Fatal("key in output")
	}
	lines := strings.Split(strings.TrimSpace(out), "\n")
	var last map[string]any
	if json.Unmarshal([]byte(lines[len(lines)-1]), &last) != nil || last["event"] != "result" || last["component"] != "agent web-search-protected" {
		t.Fatal("result", lines)
	}
	if data := last["data"].(map[string]any); data["protected_state"] != "ready" || data["operation"] != "web-search-key" {
		t.Fatal("result data", data)
	}
	_, origin = withFakeSite(t, map[string]any{"schema_version": 1, "state": "done", "operation": "web-search-disconnect", "protected_state": "absent"})
	code, out, errText = runWS("", "disconnect", "--origin", origin)
	if code != 0 || !strings.Contains(out, "no longer in protected storage") || !strings.Contains(errText, "Web search key in protected storage") {
		t.Fatal(code, out, errText)
	}
	_, origin = withFakeSite(t, map[string]any{"schema_version": 1, "state": "failed", "operation": "web-search-status", "reason": "native_unavailable"})
	if code, out, errText := runWS("", "status", "--origin", origin); code != 1 || !strings.Contains(errText, "home search key file") {
		t.Fatal(code, out, errText)
	}
}
