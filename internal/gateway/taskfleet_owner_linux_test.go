//go:build linux

package gateway

import (
	"context"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestTaskfleetOwnerGatewayRevocation(t *testing.T) {
	now := time.Now()
	id := Identity{"github", "42", os.Getuid(), "alice", "/run/open-habitat/users/alice/daemon.sock"}
	const route = taskfleetOwnerBase + "/tfpi_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/open"
	first, second := strings.Repeat("A", 43), strings.Repeat("B", 43)
	s := func(key string) session {
		return session{identity: id, csrf: key, idle: now.Add(time.Hour), absolute: now.Add(time.Hour)}
	}
	a := &Auth{cfg: OAuthConfig{Origin: "https://host.test"}, now: func() time.Time { return now }, sessions: map[string]session{first: s(first), second: s(second)}}
	socket := filepath.Join(t.TempDir(), "daemon.sock")
	ln, err := net.Listen("unix", socket)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	started, release := make(chan struct{}, 2), make(chan struct{})
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != route || r.Header.Get("X-Agent-Host-Owner-Trial") != "1" || r.Header.Get("Cookie") != "" {
			t.Errorf("unexpected trial proxy request: %s %v", r.URL.Path, r.Header)
		}
		started <- struct{}{}
		select {
		case <-release:
		case <-r.Context().Done():
			return
		}
		_, _ = io.WriteString(w, `{"text":"private synthetic reply"}`)
	})}
	defer srv.Close()
	go srv.Serve(ln)
	a.snapshotDial = func(ctx context.Context, target string) (net.Conn, error) {
		if target != id.Socket {
			t.Errorf("wrong owner socket: %q", target)
		}
		return (&net.Dialer{}).DialContext(ctx, "unix", socket)
	}
	h := NewWithAuth("", a)
	read := func(key string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("GET", "https://host.test"+route, nil)
		r.RequestURI = route
		r.AddCookie(&http.Cookie{Name: cookieName, Value: key})
		r.Header.Set("X-Agent-Host-Owner-Trial", "browser-value-must-not-pass")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	result := make(chan *httptest.ResponseRecorder, 1)
	go func() { result <- read(first) }()
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("trial did not reach mapped daemon")
	}
	a.mu.Lock()
	a.publishSessions(map[string]session{second: s(second)})
	a.mu.Unlock()
	close(release)
	select {
	case w := <-result:
		if w.Code == 200 || strings.Contains(w.Body.String(), "private synthetic reply") {
			t.Fatalf("revoked data delivered: %d %s", w.Code, w.Body)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("withdrawn session still waiting for the daemon")
	}
	if w := read(first); w.Code != 401 {
		t.Fatalf("revoked reconnect: %d", w.Code)
	}
	if w := read(second); w.Code != 200 {
		t.Fatalf("other own session: %d %s", w.Code, w.Body)
	}
}
