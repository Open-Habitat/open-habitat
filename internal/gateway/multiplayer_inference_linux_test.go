//go:build linux

package gateway

import (
	"context"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestMultiplayerAdmitsPeerOnEachRequest(t *testing.T) {
	addr := &net.UnixAddr{Name: filepath.Join(t.TempDir(), "inference.sock"), Net: "unix"}
	ln, err := net.ListenUnix("unix", addr)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	peers := make(chan *net.UnixConn, 2)
	var allowed atomic.Bool
	allowed.Store(true)
	policy := MultiplayerInference{Provider: "openai", APIKey: "synthetic-site-key", Models: []string{"gpt-example"}, DefaultModel: "gpt-example"}
	go func() {
		done <- policy.ServeMultiplayerInference(ctx, ln, func(_ context.Context, peer *net.UnixConn) bool {
			peers <- peer
			return allowed.Load()
		}, nil)
	}()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Errorf("multiplayer listener: %v", err)
		}
	}()
	client := &http.Client{Timeout: 3 * time.Second, Transport: &http.Transport{
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, "unix", addr.Name)
		},
	}}
	defer client.CloseIdleConnections()
	check := func(method, path, body string, status int) *net.UnixConn {
		t.Helper()
		req, err := http.NewRequestWithContext(t.Context(), method, "http://unix"+path, strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		res, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		if _, err := io.Copy(io.Discard, res.Body); err != nil {
			t.Fatal(err)
		}
		if res.StatusCode != status || res.Header.Get("Cache-Control") != "no-store" {
			t.Fatalf("expected %d and no-store; got %d %v", status, res.StatusCode, res.Header)
		}
		select {
		case peer := <-peers:
			return peer
		default:
			t.Fatal("request bypassed peer admission")
			return nil
		}
	}
	peer := check("GET", "/models", "", http.StatusOK)
	allowed.Store(false)
	// Use a malformed inference body so a broken gate cannot contact a provider.
	if peer != check("POST", "/v1/responses", "{", http.StatusNotFound) {
		t.Fatal("test did not reuse the admitted connection")
	}
}

func TestMultiplayerInferenceBodyBudget(t *testing.T) {
	const limit = 16 << 20
	h := limitMultiplayerInference(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n, err := io.Copy(io.Discard, r.Body)
		if e, ok := err.(*http.MaxBytesError); n != limit || !ok || e.Limit != limit {
			t.Fatalf("body budget: read %d bytes, error %v", n, err)
		}
	}))
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("POST", "/v1/responses", strings.NewReader(strings.Repeat(" ", limit+1))))
}

func TestMultiplayerListenerReleasesConnectionSlotOnce(t *testing.T) {
	addr := &net.UnixAddr{Name: filepath.Join(t.TempDir(), "inference.sock"), Net: "unix"}
	ln, err := net.ListenUnix("unix", addr)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	listener := &multiplayerListener{UnixListener: ln, slots: make(chan struct{}, 1)}
	for range 2 {
		client, err := net.DialUnix("unix", nil, addr)
		if err != nil {
			t.Fatal(err)
		}
		server, err := listener.Accept()
		if err != nil {
			client.Close()
			t.Fatal(err)
		}
		if len(listener.slots) != 1 {
			t.Fatal("accepted connection did not take a slot")
		}
		if err := server.Close(); err != nil {
			t.Fatal(err)
		}
		_ = server.Close()
		_ = client.Close()
		if len(listener.slots) != 0 {
			t.Fatal("closing a connection did not release its slot")
		}
	}
}
