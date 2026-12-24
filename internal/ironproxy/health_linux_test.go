//go:build linux

package ironproxy

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
)

func TestAnsweringUsesPublishedLocalListenersWithoutReloading(t *testing.T) {
	tunnel, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer tunnel.Close()
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "" {
			t.Error("health check sent credentials")
		}
		// Management need not offer a public health resource: an HTTP error
		// response from the management server still proves it answered.
		w.WriteHeader(http.StatusNotFound)
	})
	management := httptest.NewServer(mux)
	defer management.Close()
	dir := Dir(t.TempDir())
	raw, err := json.Marshal(listenAddrs{Tunnel: tunnel.Addr().String(), Management: management.Listener.Addr().String()})
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(dir.listen(), raw, 0600); err != nil {
		t.Fatal(err)
	}
	if !Answering(context.Background(), string(dir)) {
		t.Fatal("published listeners were not recognized")
	}
	management.Close()
	if Answering(context.Background(), string(dir)) {
		t.Fatal("stale published addresses were treated as healthy")
	}
}
