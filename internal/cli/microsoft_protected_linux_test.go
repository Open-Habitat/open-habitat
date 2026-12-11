//go:build linux

package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

const msTestConn = "person@example.test~00000000-0000-4000-8000-000000000001"

func TestMicrosoftProtectedArguments(t *testing.T) {
	for _, tc := range []struct {
		args []string
		json bool
		ok   bool
	}{
		{[]string{"status"}, false, true},
		{[]string{"status", "--output=jsonl"}, false, true},
		{[]string{"status", "--dry-run"}, true, true},
		{[]string{"status"}, true, false},
		{[]string{"status", "--output=jsonl"}, true, false},
		{[]string{"status", "--connection", msTestConn}, false, false},
		{[]string{"disconnect", "--connection", msTestConn}, false, true},
		{[]string{"disconnect"}, false, false},
		{[]string{"disconnect", "--connection", msTestConn, "--level", "read"}, false, false},
		{[]string{"move", "--connection", msTestConn, "--level", "read"}, false, true},
		{[]string{"move", "--connection", msTestConn}, false, false},
		{[]string{"move", "--connection", msTestConn, "--level", "app_folder"}, false, false},
		{[]string{"move", "--connection", "person@example.test", "--level", "read"}, false, false},
		{[]string{"status", "--origin", "https://site.example.test"}, false, true},
		{[]string{"status", "--origin", "http://site.example.test"}, false, false},
		{[]string{"status", "--origin", "https://site.example.test/settings"}, false, false},
		{[]string{"status", "--origin", "https://user@site.example.test"}, false, false},
		{[]string{"status", "--dry-run", "--dry-run"}, true, false},
		{[]string{"status", "--token", "x"}, false, false},
		{[]string{"token"}, false, false},
		{nil, false, false},
	} {
		_, err := parseMicrosoftProtected(tc.args, tc.json)
		if (err == nil) != tc.ok {
			t.Errorf("%v json=%v: %v", tc.args, tc.json, err)
		}
	}
	code, out, _ := call(t, "--json", "agent", "microsoft-protected", "move", "--connection", msTestConn, "--level", "read", "--origin", "https://site.example.test", "--dry-run")
	plan, _ := out["data"].(map[string]any)["plan"].(map[string]any)
	if code != 0 || plan["operation"] != "move" || plan["origin"] != "https://site.example.test" || plan["level"] != "read" {
		t.Fatal(code, out)
	}
}

// fakeSite answers the CLI routes as the gateway would for a scripted
// sequence of transaction states.
type fakeSite struct {
	mu      sync.Mutex
	begun   map[string]any
	states  []map[string]any
	polls   int
	cancels int
	origins []string
}

func (f *fakeSite) handler(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.origins = append(f.origins, r.Header.Get("Origin")+r.Header.Get("Cookie"))
	var body map[string]any
	_ = json.NewDecoder(r.Body).Decode(&body)
	switch r.URL.Path {
	case "/api/v1/cli/microsoft/begin":
		f.begun = body
		_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "transaction": strings.Repeat("T", 43), "code": "BCDF-2345", "expires_in": 300})
	case "/api/v1/cli/microsoft/run":
		if body["transaction"] != strings.Repeat("T", 43) {
			w.WriteHeader(404)
			return
		}
		if body["action"] == "cancel" {
			f.cancels++
			_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "state": "failed", "operation": "move", "reason": "cancelled"})
			return
		}
		i := min(f.polls, len(f.states)-1)
		f.polls++
		if f.states[i] == nil {
			w.WriteHeader(404)
			return
		}
		_ = json.NewEncoder(w).Encode(f.states[i])
	}
}

func withFakeSite(t *testing.T, states ...map[string]any) (*fakeSite, string) {
	f := &fakeSite{states: states}
	srv := httptest.NewTLSServer(http.HandlerFunc(f.handler))
	t.Cleanup(srv.Close)
	oldClient, oldPoll := msHTTPClient, msPoll
	msHTTPClient = srv.Client
	msPoll = time.Millisecond
	t.Cleanup(func() { msHTTPClient, msPoll = oldClient, oldPoll })
	return f, srv.URL
}

func runMS(args ...string) (int, string, string) {
	var out, errb bytes.Buffer
	code := Run(append([]string{"agent", "microsoft-protected"}, args...), &out, &errb)
	return code, out.String(), errb.String()
}

func TestMicrosoftProtectedMoveStreams(t *testing.T) {
	unconfirmed := map[string]any{"schema_version": 1, "state": "unconfirmed", "operation": "move", "connection": msTestConn, "expires_in": 200}
	waiting := map[string]any{"schema_version": 1, "state": "running", "operation": "move", "connection": msTestConn, "expires_in": 1000, "sign_in": map[string]any{"state": "waiting", "user_code": "ABCD-EFGH", "verification_uri": "https://microsoft.com/devicelogin", "expires_in": 800}}
	done := map[string]any{"schema_version": 1, "state": "done", "operation": "move", "connection": msTestConn, "kept_directories": []string{"~/OneDrive"}}
	f, origin := withFakeSite(t, unconfirmed, waiting, waiting, done)
	code, out, errText := runMS("move", "--connection", msTestConn, "--level", "read", "--origin", origin, "--output=jsonl")
	if code != 0 {
		t.Fatal(code, out, errText)
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.begun["operation"] != "move" || f.begun["connection"] != msTestConn || f.begun["level"] != "read" {
		t.Fatal("begin", f.begun)
	}
	for _, o := range f.origins {
		if o != "" {
			t.Fatal("the CLI sent an Origin or cookie", o)
		}
	}
	var phases []string
	var last map[string]any
	for i, line := range strings.Split(strings.TrimSpace(out), "\n") {
		var e map[string]any
		if json.Unmarshal([]byte(line), &e) != nil || e["seq"] != float64(i+1) || e["schema_version"] != float64(1) {
			t.Fatal("event", line)
		}
		phases = append(phases, e["event"].(string)+":"+func() string { p, _ := e["phase"].(string); return p }())
		last = e
	}
	// The Microsoft code is shown once, after the confirmation.
	if strings.Join(phases, ",") != "progress:confirm,progress:confirmed,progress:microsoft_sign_in,result:" {
		t.Fatal(phases)
	}
	if last["data"].(map[string]any)["state"] != "done" || strings.Contains(out, strings.Repeat("T", 43)) {
		t.Fatal("result", last)
	}
}

func TestMicrosoftProtectedTextAndRefusals(t *testing.T) {
	status := map[string]any{"schema_version": 1, "state": "done", "operation": "status", "connections": []map[string]any{{"name": msTestConn, "level": "read", "state": "ready"}}}
	_, origin := withFakeSite(t, status)
	code, out, errText := runMS("status", "--origin", origin)
	if code != 0 || !strings.Contains(out, msTestConn+"\tread\tready") || !strings.Contains(errText, "BCDF-2345") || !strings.Contains(errText, "/settings/agent-data") || strings.Contains(out+errText, strings.Repeat("T", 43)) {
		t.Fatal(code, out, errText)
	}
	for _, tc := range []struct {
		state map[string]any
		code  string
	}{
		{map[string]any{"schema_version": 1, "state": "denied", "operation": "status"}, "denied"},
		{map[string]any{"schema_version": 1, "state": "failed", "operation": "status", "reason": "mismatch"}, "mismatch"},
		{map[string]any{"schema_version": 1, "state": "failed", "operation": "status", "reason": "provider said <script>"}, "failed"},
		{nil, "transaction_unknown"},
	} {
		_, origin := withFakeSite(t, tc.state)
		code, out, errText := runMS("status", "--origin", origin, "--output=jsonl")
		lines := strings.Split(strings.TrimSpace(out), "\n")
		var e map[string]any
		_ = json.Unmarshal([]byte(lines[len(lines)-1]), &e)
		data, _ := e["data"].(map[string]any)
		if code != 1 || e["event"] != "error" || data["code"] != tc.code || strings.Contains(out, "<script>") {
			t.Fatal(tc.code, code, out, errText)
		}
	}
}

func TestMicrosoftProtectedCancelEndsTheTransaction(t *testing.T) {
	unconfirmed := map[string]any{"schema_version": 1, "state": "unconfirmed", "operation": "move", "expires_in": 200}
	f, origin := withFakeSite(t, unconfirmed)
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	o := msProtectedOptions{op: "move", connection: msTestConn, level: "read"}
	_, err := runMicrosoftProtected(ctx, msHTTPClient(), origin, o, &msEmitter{stdout: &bytes.Buffer{}, stderr: &bytes.Buffer{}})
	f.mu.Lock()
	defer f.mu.Unlock()
	if err == nil || f.cancels != 1 {
		t.Fatal(err, f.cancels)
	}
}
