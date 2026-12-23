//go:build linux

package cli

import (
	"context"
	"net"
	"net/http"
	"os"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/secrets"
)

type companionPeer struct{}

// listenMicrosoftApps makes the endpoint secrets companions ask for the
// approved Microsoft application and a client assertion (ADR 0049).
func listenMicrosoftApps() (*net.UnixListener, error) {
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: secrets.MicrosoftAppsSocket, Net: "unix"})
	if err != nil {
		return nil, err
	}
	// Any account can connect; companionsOnly closes all but companions.
	if err := os.Chmod(secrets.MicrosoftAppsSocket, 0666); err != nil {
		ln.Close()
		return nil, err
	}
	return ln, nil
}

// companionsOnly closes a connection whose kernel peer is no person's
// companion account before a byte of it is read.
type companionsOnly struct{ *net.UnixListener }

type companionConn struct {
	*net.UnixConn
	person string
}

func (l companionsOnly) Accept() (net.Conn, error) {
	for {
		c, err := l.AcceptUnix()
		if err != nil {
			return nil, err
		}
		if uid, err := daemon.PeerUID(c); err == nil {
			if person := gateway.CompanionPerson(uid); person != "" {
				return companionConn{UnixConn: c, person: person}, nil
			}
		}
		_ = c.Close()
	}
}

func microsoftAppsServer(ctx context.Context, a *gateway.Auth, gate string) *http.Server {
	var h http.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		person, _ := r.Context().Value(companionPeer{}).(string)
		a.MicrosoftApps(w, r, person)
	})
	if gate != "" {
		h = entryGate(gate, h)
	}
	srv := &http.Server{
		Handler: h, ReadHeaderTimeout: 2 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 10 * time.Second, IdleTimeout: time.Second, MaxHeaderBytes: 4096,
		BaseContext: func(net.Listener) context.Context { return ctx },
		ConnContext: func(ctx context.Context, c net.Conn) context.Context {
			if cc, ok := c.(companionConn); ok {
				return context.WithValue(ctx, companionPeer{}, cc.person)
			}
			return ctx
		},
	}
	srv.SetKeepAlivesEnabled(false)
	return srv
}
