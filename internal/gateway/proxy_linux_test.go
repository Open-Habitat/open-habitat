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
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
)

func proxyFixture(t *testing.T, handler http.Handler) (http.Handler, *Auth) {
	t.Helper()
	path := filepath.Join(t.TempDir(), "daemon.sock")
	ln, err := net.Listen("unix", path)
	if err != nil {
		t.Fatal(err)
	}
	// The daemon reads a request's body before it answers. A fake that
	// answers first lets the server close the connection under the gateway's
	// body write, which the proxy reports as 503, so read it here for every
	// fake handler.
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, err := io.ReadAll(r.Body)
		if err != nil {
			t.Errorf("fake daemon read: %v", err)
			return
		}
		r.Body = io.NopCloser(bytes.NewReader(body))
		handler.ServeHTTP(w, r)
	})}
	go srv.Serve(ln)
	t.Cleanup(func() { srv.Close(); ln.Close() })
	m := Identity{"github", "42", os.Getuid(), "alice", path}
	now := time.Now()
	a := &Auth{cfg: OAuthConfig{Origin: "https://host.test"}, now: func() time.Time { return now }, sessions: map[string]session{"browser": {identity: m, csrf: "token", idle: now.Add(time.Hour), absolute: now.Add(time.Hour)}}}
	a.snapshotDial = func(ctx context.Context, _ string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", path)
	}
	if err := a.loadKeys(""); err != nil {
		t.Fatal(err)
	}
	return NewWithAuth("", a), a
}
func proxyCall(h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(body))
	r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	if method == "POST" {
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", "token")
		r.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	if strings.HasPrefix(path, "/api/v1/events?") {
		h.ServeHTTP(streamRecorder{w}, r)
	} else {
		h.ServeHTTP(w, r)
	}
	return w
}

func TestProxyCancellationDoesNotBlameDaemon(t *testing.T) {
	for _, tc := range []struct {
		name, body string
	}{
		{"before_headers", ""},
		{"during_finite_body", "partial"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			started := make(chan struct{})
			h, a := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if tc.body != "" {
					_, _ = io.WriteString(w, tc.body)
					w.(http.Flusher).Flush()
				}
				close(started)
				<-r.Context().Done()
			}))
			var log bytes.Buffer
			a.log = CallbackLogger(&log)
			ctx, cancel := context.WithCancel(context.Background())
			r := httptest.NewRequest("GET", "https://host.test/api/v1/snapshot", nil).WithContext(ctx)
			r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
			done := make(chan struct{})
			go func() { h.ServeHTTP(httptest.NewRecorder(), r); close(done) }()
			select {
			case <-started:
			case <-time.After(3 * time.Second):
				t.Fatal("upstream not reached")
			}
			cancel()
			select {
			case <-done:
			case <-time.After(3 * time.Second):
				t.Fatal("proxy did not release canceled request")
			}
			if log.Len() != 0 {
				t.Fatalf("client cancellation blamed on daemon: %s", log.String())
			}
		})
	}
}

func TestProxyFailureDiagnosticUsesVerifiedRoute(t *testing.T) {
	h, a := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, "synthetic-secret-content"+strings.Repeat("x", int(proxyBodyLimit)))
	}))
	var log bytes.Buffer
	a.log = CallbackLogger(&log)
	w := proxyCall(h, "GET", "/api/v1/snapshot", "")
	if w.Code != 503 {
		t.Fatalf("response: %d", w.Code)
	}
	var event map[string]any
	if err := json.Unmarshal(log.Bytes(), &event); err != nil {
		t.Fatal(err)
	}
	if event["event"] != "daemon_route" || event["user"] != "alice" || event["operation"] != "snapshot" || event["reason"] != "daemon_response_unavailable" || strings.Contains(log.String(), "synthetic-secret-content") {
		t.Fatalf("unsafe or missing classification: %s", log.String())
	}
}

func TestProxyForwardsUninterpretedRepliesAndBody(t *testing.T) {
	h, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/v1/conversations" && r.Method == "POST" {
			data, _ := io.ReadAll(r.Body)
			if string(data) != `{"workspace_id":"ws_12345678","extension":true}` || r.Header.Get("Cookie") != "" || r.Header.Get("X-Agent-Host-CSRF") != "" {
				t.Errorf("request leaked/changed: %s %v", data, r.Header)
			}
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.Write([]byte(`{"agent_id":"pi:12345678-1234-4123-8123-123456789abc","new_field":42}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(418)
		w.Write([]byte(`{"new_code":"future","new_field":42}`))
	}))
	create := proxyCall(h, "POST", conversationBase, `{"workspace_id":"ws_12345678","extension":true}`)
	if create.Code != 200 || create.Header().Get("Content-Type") != "application/json; charset=utf-8" || !strings.Contains(create.Body.String(), `"new_field":42`) {
		t.Fatalf("create: %d %s", create.Code, create.Body.String())
	}
	for _, path := range []string{"/api/v1/snapshot", "/api/v1/onboarding/pi/status", "/api/v1/onboarding/pi/attempt", "/api/v1/agents/pi:12345678-1234-4123-8123-123456789abc/history", conversationBase + "/12345678-1234-4123-8123-123456789abc/status"} {
		w := proxyCall(h, "GET", path, "")
		if w.Code != 418 || w.Body.String() != `{"new_code":"future","new_field":42}` {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
		}
	}
}

func TestProxyFiniteLimitAndStreamBeyondIt(t *testing.T) {
	payload := strings.Repeat("x", int(proxyBodyLimit)+1)
	h, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/v1/events" {
			w.Header().Set("Content-Type", "text/event-stream")
			w.(http.Flusher).Flush()
			_, _ = io.WriteString(w, payload)
			return
		}
		_, _ = io.WriteString(w, payload)
	}))
	if w := proxyCall(h, "GET", "/api/v1/snapshot", ""); w.Code != 503 || strings.Contains(w.Body.String(), "xxx") {
		t.Fatalf("finite: %d", w.Code)
	}
	w := proxyCall(h, "GET", "/api/v1/events?after=ev1:12345678-1234-4123-8123-123456789abc:1", "")
	if w.Code != 200 || w.Body.Len() != len(payload) || !w.Flushed {
		t.Fatalf("stream: %d %d flushed=%v", w.Code, w.Body.Len(), w.Flushed)
	}
}

func TestProxyStreamCancellationClosesDaemonConnection(t *testing.T) {
	closed := make(chan struct{})
	started := make(chan struct{})
	h, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.(http.Flusher).Flush()
		_, _ = io.WriteString(w, ": heartbeat\n\n")
		w.(http.Flusher).Flush()
		close(started)
		<-r.Context().Done()
		close(closed)
	}))
	ctx, cancel := context.WithCancel(context.Background())
	r := httptest.NewRequest("GET", "https://host.test/api/v1/events?after=ev1:12345678-1234-4123-8123-123456789abc:1", nil).WithContext(ctx)
	r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	done := make(chan struct{})
	go func() { h.ServeHTTP(streamRecorder{httptest.NewRecorder()}, r); close(done) }()
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("not started")
	}
	cancel()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("gateway retained stream")
	}
	select {
	case <-closed:
	case <-time.After(time.Second):
		t.Fatal("daemon retained connection")
	}
}

// On HTTP/2 a stream write deadline left armed resets the idle stream when it
// passes, so a quiet daemon between heartbeats must not end the browser's
// stream (the test host's browsers reconnected every few seconds).
func TestProxyStreamSurvivesQuietDaemonOverHTTP2(t *testing.T) {
	old := streamWriteTimeout
	streamWriteTimeout = 100 * time.Millisecond
	t.Cleanup(func() { streamWriteTimeout = old })
	h, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		_, _ = io.WriteString(w, ": open\n\n")
		w.(http.Flusher).Flush()
		time.Sleep(4 * streamWriteTimeout)
		_, _ = io.WriteString(w, ": heartbeat\n\n")
		w.(http.Flusher).Flush()
	}))
	srv := httptest.NewUnstartedServer(h)
	srv.EnableHTTP2 = true
	srv.StartTLS()
	t.Cleanup(srv.Close)
	r, _ := http.NewRequest("GET", srv.URL+"/api/v1/events?after=ev1:12345678-1234-4123-8123-123456789abc:1", nil)
	r.Host = "host.test"
	r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	res, err := srv.Client().Do(r)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	body, err := io.ReadAll(res.Body)
	if res.ProtoMajor != 2 || res.StatusCode != 200 || err != nil || string(body) != ": open\n\n: heartbeat\n\n" {
		t.Fatalf("%s %d %q %v", res.Proto, res.StatusCode, body, err)
	}
}

// The gateway and daemon records of one proxied request share a gateway-made
// ID; a browser cannot choose it, because only selected headers are forwarded.
func TestProxyJoinsGatewayAndDaemonRecords(t *testing.T) {
	seen := make(chan string, 1)
	_, a := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen <- r.Header.Get("X-Agent-Host-Request-Id")
		w.WriteHeader(http.StatusNoContent)
	}))
	var log bytes.Buffer
	a.log = CallbackLogger(&log)
	h := NewWithAuth("", a)
	r := httptest.NewRequest("POST", "https://host.test/api/v1/workspaces", strings.NewReader(`{}`))
	r.RequestURI = "/api/v1/workspaces"
	r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
	r.Header.Set("Origin", "https://host.test")
	r.Header.Set("X-Agent-Host-CSRF", "token")
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-Agent-Host-Request-Id", "BrowserChosenIdX")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != http.StatusNoContent {
		t.Fatalf("status %d", w.Code)
	}
	id := <-seen
	var event map[string]any
	if err := json.Unmarshal(log.Bytes(), &event); err != nil {
		t.Fatalf("%v: %s", err, log.String())
	}
	if id == "" || id == "BrowserChosenIdX" || event["request_id"] != id || event["event"] != "http_request" || event["user"] != "alice" || event["route"] != "/api/v1/workspaces" || event["status"] != float64(204) {
		t.Fatalf("forwarded %q, gateway record %s", id, log.String())
	}
}

// The daemon's refusal code reaches the gateway's request record with the
// same value as the daemon's own line, never forwarded to the browser.
func TestProxyLogsDaemonRefusalCode(t *testing.T) {
	const code = "native_history_cut"
	for _, tc := range []struct {
		name, header, bodyCode string
	}{
		{"header", code, code},
		{"hostile body code", "", "xoxp-SYNTHETIC-TOKEN"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, a := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				if tc.header != "" {
					w.Header().Set(diagnostic.ErrorCodeHeader, tc.header)
				}
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusConflict)
				_, _ = io.WriteString(w, `{"schema_version":1,"error":{"code":"`+tc.bodyCode+`","message":"Request could not be completed"}}`)
			}))
			var log bytes.Buffer
			a.log = CallbackLogger(&log)
			h = NewWithAuth("", a)
			method, path, body, route := "GET", "/api/v1/snapshot", "", "/api/v1/snapshot"
			if tc.name == "hostile body code" {
				method, path, body, route = "POST", conversationBase, `{"workspace_id":"ws_12345678"}`, conversationBase
			}
			w := proxyCall(h, method, path, body)
			if w.Code != http.StatusConflict || w.Header().Get(diagnostic.ErrorCodeHeader) != "" {
				t.Fatalf("status=%d header=%q", w.Code, w.Header().Get(diagnostic.ErrorCodeHeader))
			}
			var rec map[string]any
			if err := json.Unmarshal(log.Bytes(), &rec); err != nil {
				t.Fatalf("record: %v %q", err, log.String())
			}
			want := code
			if tc.name == "hostile body code" {
				want = ""
			}
			if got, _ := rec["reason"].(string); rec["event"] != "http_request" || got != want || rec["route"] != route {
				t.Fatalf("record: %s", log.String())
			}
			if strings.Contains(log.String(), "xoxp") {
				t.Fatalf("hostile code logged: %s", log.String())
			}
		})
	}
}

func TestProxySchedulesThinkingHeaderForwarded(t *testing.T) {
	got := []string{}
	h, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = append(got, r.Header.Get(scheduleThinkingHeader))
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"schema_version":1}`)
	}))
	send := func(method, path, value string) *httptest.ResponseRecorder {
		var body io.Reader = http.NoBody
		if method == http.MethodPost {
			body = strings.NewReader(`{"action":"seen"}`)
		}
		r := httptest.NewRequest(method, "https://host.test"+path, body)
		r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		if method == http.MethodPost {
			r.Header.Set("Origin", "https://host.test")
			r.Header.Set("X-Agent-Host-CSRF", "token")
			r.Header.Set("Content-Type", "application/json")
		}
		if value != "" {
			r.Header.Set(scheduleThinkingHeader, value)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	action := "/api/v1/schedules/sch_0123456789abcdef"
	w := send(http.MethodGet, "/api/v1/schedules", "1")
	if w.Code != 200 || !strings.Contains(strings.Join(w.Header().Values("Vary"), ","), scheduleThinkingHeader) {
		t.Fatalf("list Vary: %d %q", w.Code, w.Header().Values("Vary"))
	}
	w = send(http.MethodPost, action, "1")
	if w.Code != 200 {
		t.Fatalf("action: %d %s", w.Code, w.Body.String())
	}
	send(http.MethodGet, "/api/v1/schedules", "2")
	send(http.MethodPost, action, "")
	if len(got) != 4 || got[0] != "1" || got[1] != "1" || got[2] != "" || got[3] != "" {
		t.Fatalf("thinking header forwarded wrong: %v", got)
	}
}

func TestProxyGitHubAppEvidenceUsesSiteConfiguration(t *testing.T) {
	const header = "X-Agent-Host-GitHub-Client-Id"
	var got atomic.Value
	got.Store("")
	h, auth := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got.Store(r.Header.Get(header))
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"schema_version":1}`)
	}))
	auth.cfg.ClientID = "synthetic-site"
	for _, tc := range []struct{ path, want string }{
		{"/api/v1/snapshot", "synthetic-site"},
		{githubLookupPath + "?full_name=example-org%2Fprivate", "synthetic-site"},
		{"/api/v1/schedules", ""},
	} {
		r := httptest.NewRequest("GET", "https://host.test"+tc.path, nil)
		r.RequestURI = r.URL.RequestURI()
		r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		r.Header.Set(header, "browser-chosen-client")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != 200 || got.Load() != tc.want || w.Header().Get(header) != "" {
			t.Fatalf("%s: %d, daemon got %q; browser got %q", tc.path, w.Code, got.Load(), w.Header().Get(header))
		}
	}
}

func TestOIDCCodeHostProxy(t *testing.T) {
	var got atomic.Value
	got.Store("")
	h, a := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got.Store(r.Header.Get(OIDCCodeHostHeader))
		_, _ = io.WriteString(w, "{}")
	}))
	request := func(method, path, csrf string) int {
		r := httptest.NewRequest(method, "https://host.test"+path, strings.NewReader(""))
		r.RequestURI = r.URL.RequestURI()
		r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		r.Header.Set(OIDCCodeHostHeader, "1") // browser bit, not an assertion
		r.Header.Set("Origin", "https://host.test")
		r.Header.Set("X-Agent-Host-CSRF", csrf)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	if code := request("GET", integrationLoginPath+"?provider=github", ""); code != 200 || got.Load() != "" {
		t.Fatalf("GitHub session supplied OIDC marker: %d %q", code, got.Load())
	}
	// The binding stays GitHub after OIDC migration.
	a.cfg.SignIn, a.oidcSource = SignInOIDC, "test-issuer"
	a.oidc = &oidcProvider{}
	key := a.cookieKey("browser")
	s := a.sessions[key]
	s.method, s.oidcSource = "oidc", a.oidcSource
	a.sessions[key] = s
	if code := request("GET", integrationLoginPath+"?provider=github", ""); code != 200 || got.Load() != "1" {
		t.Fatalf("OIDC session lost marker after migration: %d %q", code, got.Load())
	}
	if code := request("GET", integrationGitHubPath, ""); code != 200 || got.Load() != "1" {
		t.Fatalf("OIDC code host read lost the session assertion: %d %q", code, got.Load())
	}
	s.method = "link"
	a.sessions[key] = s
	got.Store("")
	if code := request("GET", integrationGitHubPath, ""); code != 403 || got.Load() != "" {
		t.Fatalf("device-link session reached the code-host connection route: %d %q", code, got.Load())
	}
	if code := request("GET", integrationLoginPath+"?provider=github", ""); code != 200 || got.Load() != "" {
		t.Fatalf("device-link session inherited the direct OIDC assertion: %d %q", code, got.Load())
	}
	s.method = "oidc"
	a.sessions[key] = s
	got.Store("")
	if code := request("POST", integrationLoginPath, "wrong"); code != 403 || got.Load() != "" {
		t.Fatalf("OIDC write without CSRF reached the daemon: %d %q", code, got.Load())
	}
	if code := request("GET", "/api/v1/schedules", ""); code != 200 || got.Load() != "" {
		t.Fatalf("OIDC marker reached an unrelated route: %d %q", code, got.Load())
	}
}

func TestProxyEventsAdditionOptInQuery(t *testing.T) {
	var gotQuery string
	h, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotQuery = r.URL.RawQuery
		w.Header().Set("Content-Type", "text/event-stream")
		_, _ = io.WriteString(w, ": open\n\n")
	}))
	cursor := "ev1:12345678-1234-4123-8123-123456789abc:1"
	w := proxyCall(h, "GET", "/api/v1/events?after="+cursor+"&additions=1", "")
	if w.Code != 200 || !strings.Contains(gotQuery, "additions=1") {
		t.Fatalf("addition opt-in: %d %q %s", w.Code, gotQuery, w.Body.String())
	}
	gotQuery = ""
	w = proxyCall(h, "GET", "/api/v1/events?after="+cursor+"&additions=2", "")
	if w.Code != 400 || gotQuery != "" {
		t.Fatalf("non-1 addition opt-in: %d %q", w.Code, gotQuery)
	}
}

func TestProxyWireAdditionsHeaderForwardedOnlyAsOne(t *testing.T) {
	var got atomic.Value
	got.Store("")
	h, _ := proxyFixture(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got.Store(r.Header.Get(wireAdditionsHeader))
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"schema_version":1}`)
	}))
	send := func(value string) int {
		r := httptest.NewRequest("GET", "https://host.test/api/v1/agents/pi:11111111-1111-4111-8111-111111111111/history?messages=1", nil)
		r.AddCookie(&http.Cookie{Name: cookieName, Value: "browser"})
		if value != "" {
			r.Header.Set(wireAdditionsHeader, value)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	if code := send("1"); code != 200 || got.Load() != "1" {
		t.Fatalf("wire opt-in forwarded: %d %v", code, got.Load())
	}
	if code := send("2"); code != 200 || got.Load() != "" {
		t.Fatalf("non-1 wire opt-in forwarded: %d %v", code, got.Load())
	}
}
