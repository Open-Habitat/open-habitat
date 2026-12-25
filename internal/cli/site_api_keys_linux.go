//go:build linux

package cli

import (
	"context"
	"encoding/json"
	"io"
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

// siteAPIClientSocket is the discovery socket the agent command reads. It is a
// variable so tests can substitute a synthetic listener.
var siteAPIClientSocket = siteAPISocket

// agentSiteAPICommand lists the site's shared API services from the discovery
// socket. It is read-only and never handles a service key; the placeholder it
// returns is what the socket already gives this person.
func agentSiteAPICommand(args []string) (any, error) {
	if len(args) != 1 || args[0] != "list" {
		return nil, usage("expected agent site-api list; inspect agent site-api --help")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	conn, err := (&net.Dialer{}).DialContext(ctx, "unix", siteAPIClientSocket)
	if err != nil {
		return nil, system("site_api_unavailable", "site API discovery is unavailable; nothing was read")
	}
	defer conn.Close()
	tr := &http.Transport{
		DialContext:            func(context.Context, string, string) (net.Conn, error) { return conn, nil },
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 8192,
	}
	defer tr.CloseIdleConnections()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://localhost/v1/site-api-keys", nil)
	if err != nil {
		return nil, system("site_api_unavailable", "site API discovery request could not be formed")
	}
	req.Close = true
	client := &http.Client{
		Transport: tr,
		CheckRedirect: func(*http.Request, []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
	res, err := client.Do(req)
	if err != nil {
		return nil, system("site_api_unavailable", "site API discovery response is unavailable; nothing was read")
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, (1<<20)+1))
	if err != nil || len(body) > 1<<20 || !json.Valid(body) {
		return nil, system("invalid_agent_response", "site API discovery returned an invalid response")
	}
	if res.StatusCode != http.StatusOK {
		return nil, &cliError{code: "site_api_unavailable", message: "site API discovery refused or could not read the service list; nothing was read", exit: 1}
	}
	var found ironproxy.SiteAPIDiscovery
	if json.Unmarshal(body, &found) != nil || found.SchemaVersion != 1 || found.Services == nil {
		return nil, system("invalid_agent_response", "site API discovery returned an invalid service list")
	}
	return envelope(map[string]any{"cli_version": version, "result": json.RawMessage(body)}), nil
}
