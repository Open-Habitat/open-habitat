//go:build linux

package cli

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

const siteAPISocket = "/run/open-habitat-site-services/discovery.sock"

type siteAPIPeer struct{}

func listenSiteAPIs() (*net.UnixListener, error) {
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: siteAPISocket, Net: "unix"})
	if err != nil {
		return nil, err
	}
	if err := os.Chmod(siteAPISocket, 0666); err != nil {
		ln.Close()
		return nil, err
	}
	return ln, nil
}

func siteAPIServer(ctx context.Context, a *gateway.Auth, gate string) *http.Server {
	h := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet || r.RequestURI != "/v1/site-api-keys" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		uid, _ := r.Context().Value(siteAPIPeer{}).(uint32)
		services, status := a.AgentSiteAPIs(r.Context(), uid)
		if status != http.StatusOK {
			w.WriteHeader(status)
			return
		}
		found, err := ironproxy.DiscoverSiteAPIs(ironproxy.RunDirectory, services)
		if err != nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(found)
	})
	var handler http.Handler = h
	if gate != "" {
		handler = entryGate(gate, h)
	}
	return &http.Server{
		Handler: handler, ReadHeaderTimeout: 2 * time.Second, ReadTimeout: 3 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: time.Second, MaxHeaderBytes: 4096,
		BaseContext: func(net.Listener) context.Context { return ctx },
		ConnContext: func(ctx context.Context, c net.Conn) context.Context {
			if uc, ok := c.(*net.UnixConn); ok {
				if uid, err := daemon.PeerUID(uc); err == nil {
					return context.WithValue(ctx, siteAPIPeer{}, uid)
				}
			}
			return ctx
		},
	}
}
