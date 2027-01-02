//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os/user"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/transport"
)

// Only the verified gateway's well-formed ID joins a daemon record to a
// gateway record; anything else is logged without an ID, never invented.
func TestRequestLogTakesIDOnlyFromTrustedGateway(t *testing.T) {
	for _, tc := range []struct {
		name    string
		trusted bool
		id      string
		want    string
	}{
		{"trusted", true, "AAAAAAAAAAAAAAAA", `"request_id":"AAAAAAAAAAAAAAAA"`},
		{"untrusted_peer", false, "AAAAAAAAAAAAAAAA", ""},
		{"malformed", true, "synthetic\"marker", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var buf bytes.Buffer
			h := RequestLog(diagnostic.New(&buf, "daemon").With("user", "alice"), func(*http.Request) bool { return tc.trusted }, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(http.StatusNoContent)
			}))
			r := httptest.NewRequest("POST", "http://unix/api/v1/workspaces", nil)
			r.Header.Set(diagnostic.RequestIDHeader, tc.id)
			h.ServeHTTP(httptest.NewRecorder(), r)
			out := buf.String()
			if !strings.Contains(out, `"route":"/api/v1/workspaces"`) || !strings.Contains(out, `"user":"alice"`) {
				t.Fatalf("record: %s", out)
			}
			if tc.want == "" && strings.Contains(out, "request_id") || tc.want != "" && !strings.Contains(out, tc.want) || strings.Contains(out, "marker") {
				t.Fatalf("request id handling: %s", out)
			}
		})
	}
}

// A slow snapshot names which native observation took the time, so a live
// report can be attributed without strace.
func TestSlowSnapshotRecordsPhases(t *testing.T) {
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	uid, _ := strconv.Atoi(u.Uid)
	cfg := transport.Config{GatewayUID: uid, UID: uid, Username: u.Username, Home: u.HomeDir, Provider: "github", Subject: "42", Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock"}
	slowGitHub := func(context.Context) nativegh.Observation {
		time.Sleep(diagnostic.SlowRead)
		return nativegh.Observation{State: "connected"}
	}
	snapshot := snapshotHandlerWithStatus(cfg, func(*http.Request) bool { return true }, func(transport.Config) Discovery { return Discovery{State: "empty"} }, func(transport.Config) ([]nativeSession, bool, error) { return nil, true, nil }, t.TempDir(), slowGitHub)
	var buf bytes.Buffer
	r := httptest.NewRequest("GET", "http://unix/api/v1/snapshot", nil)
	r.RequestURI = SnapshotPath
	w := httptest.NewRecorder()
	RequestLog(diagnostic.New(&buf, "daemon"), func(*http.Request) bool { return true }, snapshot).ServeHTTP(w, r)
	var rec struct {
		Route  string           `json:"route"`
		Phases map[string]int64 `json:"phases_ms"`
	}
	if w.Code != 200 || json.Unmarshal(buf.Bytes(), &rec) != nil || rec.Route != SnapshotPath {
		t.Fatalf("status %d record %s", w.Code, buf.String())
	}
	for _, phase := range []string{"discovery", "taskfleet", "sessions", "git", "github"} {
		if _, ok := rec.Phases[phase]; !ok {
			t.Fatalf("missing phase %s: %s", phase, buf.String())
		}
	}
	if rec.Phases["github"] < diagnostic.SlowRead.Milliseconds() {
		t.Fatalf("github phase not attributed: %s", buf.String())
	}
}

// A daemon refusal puts its fixed code on the request record and on the
// internal reply header the gateway joins to its own record.
func TestRequestLogRecordsDaemonRefusalCode(t *testing.T) {
	var buf bytes.Buffer
	h := RequestLog(diagnostic.New(&buf, "daemon"), func(*http.Request) bool { return true }, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		snapshotError(w, http.StatusConflict, "native_history_cut")
	}))
	r := httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:12345678-1234-4123-8123-123456789abc/history", nil)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	var rec map[string]any
	if w.Code != http.StatusConflict || w.Header().Get(diagnostic.ErrorCodeHeader) != "native_history_cut" || json.Unmarshal(buf.Bytes(), &rec) != nil {
		t.Fatalf("status=%d header=%q record=%s", w.Code, w.Header().Get(diagnostic.ErrorCodeHeader), buf.String())
	}
	if rec["event"] != "http_request" || rec["reason"] != "native_history_cut" || rec["route"] != "/api/v1/agents/{id}/history" {
		t.Fatalf("daemon refusal record: %s", buf.String())
	}
	if lines := strings.Count(strings.TrimSpace(buf.String()), "\n"); lines != 0 {
		t.Fatalf("want one request line: %s", buf.String())
	}
}

// A more specific named refusal travels to the gateway with the same reason
// the daemon record holds, rather than the shared wire code.
func TestRequestLogSharesSpecificDaemonReason(t *testing.T) {
	var buf bytes.Buffer
	h := RequestLog(diagnostic.New(&buf, "daemon"), func(*http.Request) bool { return true }, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		diagnostic.Reason(r.Context(), "quota_cut_record")
		snapshotError(w, http.StatusServiceUnavailable, "native_history_cut")
	}))
	r := httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:12345678-1234-4123-8123-123456789abc/history", nil)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	var rec map[string]any
	if w.Code != http.StatusServiceUnavailable || json.Unmarshal(buf.Bytes(), &rec) != nil || rec["reason"] != "quota_cut_record" || w.Header().Get(diagnostic.ErrorCodeHeader) != "quota_cut_record" {
		t.Fatalf("status=%d header=%q record=%s", w.Code, w.Header().Get(diagnostic.ErrorCodeHeader), buf.String())
	}
}

// A refusal written into the agent route's buffered reply still carries its
// code to the daemon's request record once the reply reaches the client.
func TestRequestLogRecordsAgentReplyRefusal(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	var buf bytes.Buffer
	const id = "12345678-1234-4123-8123-123456789abc"
	handler := RequestLog(diagnostic.New(&buf, "daemon"), func(*http.Request) bool { return true }, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c.sendAgentMessage(w, r, id, "send")
	}))
	r := httptest.NewRequest("POST", "http://unix/api/v1/conversations/"+id+"/send", strings.NewReader(`{"message":"hello","command_id":"bbbbbbbb-0000-4000-8000-0000000000a1"}`))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	var rec map[string]any
	if w.Code < 400 || json.Unmarshal(buf.Bytes(), &rec) != nil {
		t.Fatalf("status=%d record=%s", w.Code, buf.String())
	}
	code := w.Header().Get(diagnostic.ErrorCodeHeader)
	if code == "" || rec["reason"] != code {
		t.Fatalf("header=%q record=%s", code, buf.String())
	}
}
