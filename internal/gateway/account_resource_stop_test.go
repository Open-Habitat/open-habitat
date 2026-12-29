//go:build linux

package gateway

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

func TestResourceStopRoute(t *testing.T) {
	h := newARHarness(t)
	second := h.auth.sessions["browser"]
	second.id, second.csrf = "s2", "token2"
	h.auth.sessions["different"] = second
	const raw = "AAAAAAAAAAAAAAAAAAAAAAAAAA"
	const id = "11111111-2222-4333-8444-555555555555"
	var forwarded atomic.Int32
	h.daemon.mu.Lock()
	h.daemon.stop = func(w http.ResponseWriter, r *http.Request) {
		forwarded.Add(1)
		if r.Header.Get("Cookie") != "" || len(r.Header.Get(resourceStopScopeHeader)) != 64 || strings.Contains(r.Header.Get(resourceStopScopeHeader), "browser") {
			t.Error("daemon saw browser credentials or no scope")
		}
		operation := r.URL.Query().Get("operation_id")
		if r.Method == http.MethodPost {
			var q resourceStopRequest
			if err := json.NewDecoder(r.Body).Decode(&q); err != nil || q.Target != raw || q.Operation != id {
				t.Errorf("unexpected private daemon request: %+v %v", q, err)
			}
			operation = q.Operation
		}
		if r.Method == http.MethodPost {
			writeJSON(w, resourceStopReply{SchemaVersion: 1, Operation: operation, Result: "pending"})
			return
		}
		program := "test-runner"
		if forwarded.Load() > 2 {
			program = "/bin/test-runner"
		}
		writeJSON(w, resourceStopReply{SchemaVersion: 1, Operation: operation, Result: "remaining", Programs: []string{program}})
	}
	h.daemon.mu.Unlock()

	proc := arProcess(3412, "magick", 20, nil, nil, nil)
	proc["stop_target"] = raw
	h.daemon.setResource(h.daemonReply("complete", false, 0, []map[string]any{
		arGroup("conversation", arStr("pi:175e175e-0010-4000-8000-000000000001"), nil, proc),
	}), 200)
	listing := h.request(http.MethodGet, accountResourcesPath, nil)
	var page accountResourcesReply
	if listing.Code != 200 || json.Unmarshal(listing.Body.Bytes(), &page) != nil || len(page.Groups) != 1 || len(page.Groups[0].Processes) != 1 || page.Groups[0].Processes[0].StopTarget == nil {
		t.Fatal(listing.Code, listing.Body)
	}
	target := *page.Groups[0].Processes[0].StopTarget
	if target != boundResourceTarget("browser", raw) {
		t.Fatal("target not scoped to the listing's session")
	}
	post := func(login, csrf, origin, suffix string) *httptest.ResponseRecorder {
		b, _ := json.Marshal(resourceStopRequest{Target: target, Operation: id})
		r := httptest.NewRequest(http.MethodPost, "https://host.test"+accountResourceStopPath+suffix, strings.NewReader(string(b)))
		r.RequestURI = r.URL.RequestURI()
		if login != "" {
			r.AddCookie(&http.Cookie{Name: cookieName, Value: login})
		}
		r.Header.Set("Origin", origin)
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.handler.ServeHTTP(w, r)
		return w
	}
	for _, tc := range []struct {
		login, csrf, origin, suffix string
		code                        int
	}{
		{"", "token", "https://host.test", "", 401},
		{"browser", "token", "https://not-host.test", "", 403},
		{"browser", "wrong", "https://host.test", "", 403},
		{"different", "token2", "https://host.test", "", 400},
		{"browser", "token", "https://host.test", "?extra=1", 400},
	} {
		if w := post(tc.login, tc.csrf, tc.origin, tc.suffix); w.Code != tc.code {
			t.Fatalf("expected %d, got %d: %s", tc.code, w.Code, w.Body)
		}
	}
	if forwarded.Load() != 0 {
		t.Fatal("refused write reached a daemon")
	}
	if w := post("browser", "token", "https://host.test", ""); w.Code != 200 || !strings.Contains(w.Body.String(), `"result":"pending"`) || forwarded.Load() != 1 {
		t.Fatal(w.Code, w.Body, forwarded.Load())
	}
	r := httptest.NewRequest(http.MethodGet, "https://host.test"+accountResourceStopPath+"?operation_id="+id, nil)
	r.RequestURI = r.URL.RequestURI()
	r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	w := httptest.NewRecorder()
	h.handler.ServeHTTP(w, r)
	if w.Code != 200 || forwarded.Load() != 2 || !strings.Contains(w.Body.String(), `"result":"remaining","programs":["test-runner"]`) {
		t.Fatal(w.Code, w.Body, forwarded.Load())
	}
	w = httptest.NewRecorder()
	h.handler.ServeHTTP(w, r)
	if w.Code != 200 || forwarded.Load() != 3 || !strings.Contains(w.Body.String(), `"result":"unknown"`) || strings.Contains(w.Body.String(), "/bin/test-runner") {
		t.Fatal(w.Code, w.Body, forwarded.Load())
	}
	// A dispatched operation can settle privately, but revoking the role
	// before the daemon reply must prevent its result crossing the gateway.
	h.daemon.mu.Lock()
	h.daemon.stop = func(w http.ResponseWriter, _ *http.Request) {
		forwarded.Add(1)
		h.auth.mu.Lock()
		h.auth.settings.Administrators = nil
		h.auth.mu.Unlock()
		writeJSON(w, resourceStopReply{SchemaVersion: 1, Operation: id, Result: "stopped"})
	}
	h.daemon.mu.Unlock()
	w = httptest.NewRecorder()
	h.handler.ServeHTTP(w, r)
	srError(t, w, 403, "admin_required")
	srError(t, post("browser", "token", "https://host.test", ""), 403, "admin_required")
	w = httptest.NewRecorder()
	h.handler.ServeHTTP(w, r)
	srError(t, w, 403, "admin_required")
	if forwarded.Load() != 4 {
		t.Fatal("revoked role reached the daemon")
	}
}
