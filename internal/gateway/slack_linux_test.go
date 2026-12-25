//go:build linux

package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/slackread"
)

type slackProbeTransport func(*http.Request) (*http.Response, error)

func (f slackProbeTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestSlackSettingsSyntheticJourney(t *testing.T) {
	const key, excess = "xoxp-SYNTHETIC-DEMO", "xoxp-SYNTHETIC-EXCESS"
	x := newAccessHarness(t)
	var logs bytes.Buffer
	x.captureKeyLogs(t, &logs)
	ironDir := filepath.Join(x.dir, "iron")
	iron := newFakeIron(t, ironDir)
	dir, err := os.MkdirTemp("", "sl")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	listener, err := net.Listen("unix", filepath.Join(dir, "daemon.sock"))
	if err != nil {
		t.Fatal(err)
	}
	var mu sync.Mutex
	var gifts []slackread.Handoff
	var bodies []string
	native := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		mu.Lock()
		defer mu.Unlock()
		bodies = append(bodies, string(raw))
		var g slackread.Handoff
		if r.URL.RequestURI() != slackread.HandoffPath || r.Method != "POST" || json.Unmarshal(raw, &g) != nil || g.TeamID != "TDEMO" {
			t.Error("unexpected daemon request")
			w.WriteHeader(400)
			return
		}
		gifts = append(gifts, g)
		w.Write([]byte(`{"outcome":"saved"}`))
	})}
	go native.Serve(listener)
	defer native.Close()
	x.broker.routes["42"] = BrokerRoute{UID: uint32(os.Getuid()), Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}
	x.auth.snapshotDial = func(ctx context.Context, path string) (net.Conn, error) {
		if path != "/run/open-habitat/users/alice/daemon.sock" {
			t.Error("incorrect mapped daemon")
			return nil, os.ErrNotExist
		}
		return (&net.Dialer{}).DialContext(ctx, "unix", listener.Addr().String())
	}
	alice := x.login("42", "alice")
	aliceCSRF := x.csrf(alice)
	bob := x.login("43", "bob")
	probes := 0
	transport := slackProbeTransport(func(r *http.Request) (*http.Response, error) {
		probes++
		if r.Method != "POST" || r.URL.String() != "https://slack.com/api/auth.test" || r.Body != nil {
			t.Fatal("incorrect verification request")
		}
		h := make(http.Header)
		h.Add("X-OAuth-Scopes", "identify, channels:read, search:read.public")
		switch r.Header.Get("Authorization") {
		case "Bearer " + key:
		case "Bearer " + excess:
			h.Add("X-OAuth-Scopes", "chat:write, files:write, "+excess+", <hidden>")
		default:
			t.Fatal("unexpected verification credential")
		}
		return &http.Response{StatusCode: 200, Header: h, Body: io.NopCloser(strings.NewReader(`{"ok":true,"team_id":"TDEMO","user_id":"UDEMO","untrusted":"` + key + `"}`))}, nil
	})
	call := func(cookie *http.Cookie, csrf, method, body string, want int) string {
		t.Helper()
		r := httptest.NewRequest(method, "https://host.test"+slackread.SettingsPath, strings.NewReader(body))
		if cookie != nil {
			r.AddCookie(cookie)
		}
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		logged := diagnostic.Requests(x.auth.log, diagnostic.RequestOptions{ID: func(*http.Request) string { return diagnostic.NewRequestID() }}, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			x.auth.slackRouteWith(w, r, transport)
		}))
		logged.ServeHTTP(w, r)
		reply := w.Body.String()
		if strings.Contains(reply, "xoxp-") || strings.Contains(reply, "ohp_") || w.Code != want || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("unsafe or unexpected %s response: %d (want %d)", method, w.Code, want)
		}
		return reply
	}
	verify := `{"action":"verify","token":"` + key + `"}`
	call(nil, "", "POST", verify, 401)
	call(alice, "", "POST", verify, 403)
	call(alice, aliceCSRF, "POST", `{"action":"verify","token":"`+key+`","token":"`+excess+`"}`, 400)
	if probes != 0 {
		t.Fatal("untrusted verification reached Slack")
	}
	if reply := call(alice, aliceCSRF, "POST", `{"action":"verify","token":"`+excess+`"}`, 422); !strings.Contains(reply, "slack_excess_scopes") ||
		!strings.Contains(reply, `"excess_scopes":["chat:write","files:write"]`) || strings.Contains(reply, "hidden") {
		t.Fatal("wrong scope refusal")
	}
	var refused map[string]any
	for _, line := range strings.Split(strings.TrimSpace(logs.String()), "\n") {
		var record map[string]any
		if json.Unmarshal([]byte(line), &record) == nil && record["event"] == "http_request" && record["status"] == float64(422) {
			refused = record
		}
	}
	if refused["reason"] != "slack_excess_scopes" || refused["route"] != slackread.SettingsPath {
		t.Fatalf("scope refusal record: %v", refused)
	}
	scopes, _ := refused["excess_scopes"].([]any)
	if len(scopes) != 2 || scopes[0] != "chat:write" || scopes[1] != "files:write" {
		t.Fatalf("scope refusal facts: %v", refused)
	}
	if verify := call(alice, aliceCSRF, "POST", verify, 200); !strings.Contains(verify, `"verified":{"team_id":"TDEMO","user_id":"UDEMO"}`) {
		t.Fatal("verification did not identify workspace and user")
	}
	if iron.last() != "" {
		t.Fatal("verification wrote a route")
	}
	save := `{"action":"save","team_id":"TDEMO","user_id":"UDEMO","token":"` + key + `"}`
	call(alice, aliceCSRF, "POST", strings.Replace(save, "UDEMO", "UOTHER", 1), 409)
	if reply := call(alice, aliceCSRF, "POST", save, 200); !strings.Contains(reply, "TDEMO") {
		t.Fatal("missing saved workspace")
	}
	if reply := call(bob, "", "GET", "", 200); strings.Contains(reply, "TDEMO") {
		t.Fatal("workspace leaked to another session")
	}
	mu.Lock()
	if len(gifts) != 1 || gifts[0].Binding == nil || !gifts[0].Binding.Valid() || len(gifts[0].Binding.Scopes) != 2 {
		mu.Unlock()
		t.Fatal("did not publish exactly one safe binding")
	}
	sentinel := gifts[0].Binding.Sentinel
	mu.Unlock()
	if cfg := iron.last(); !strings.Contains(cfg, sentinel) || strings.Contains(cfg, key) {
		t.Fatal("bad rendered binding")
	}
	if reply := call(alice, aliceCSRF, "DELETE", `{"team_id":"TDEMO"}`, 200); strings.Contains(reply, "TDEMO") {
		t.Fatal("removal left metadata")
	}
	if strings.Contains(iron.last(), sentinel) {
		t.Fatal("removal left credential enabled")
	}
	mu.Lock()
	defer mu.Unlock()
	if len(gifts) != 2 || gifts[1].Binding != nil || probes != 4 {
		t.Fatal("disconnection did not clear the daemon or contacted Slack")
	}
	if strings.Contains(logs.String(), "xoxp-") || strings.Contains(strings.Join(bodies, "\n"), "xoxp-") {
		t.Fatal("real token crossed into daemon traffic or logs")
	}
}
