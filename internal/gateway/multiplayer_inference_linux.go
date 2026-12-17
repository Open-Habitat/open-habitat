//go:build linux

package gateway

import (
	"context"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/modelrelay"
)

// MultiplayerInference is installed only on a private Unix listener. The
// gateway already holds site credentials; this credential has no seed path.
// A peer is a server user, not necessarily a Habitat-managed turn.
type MultiplayerInference struct {
	Provider     string   `json:"provider"`
	APIKey       string   `json:"api_key"`
	Models       []string `json:"models"`
	DefaultModel string   `json:"default_model"`
}

// Bound connections before net/http allocates per-connection state, and
// release the slot when the server closes the connection.
type multiplayerListener struct {
	*net.UnixListener
	slots chan struct{}
}

type multiplayerConn struct {
	*net.UnixConn
	slots chan struct{}
	once  sync.Once
}

func (l *multiplayerListener) Accept() (net.Conn, error) {
	for {
		conn, err := l.AcceptUnix()
		if err != nil {
			return nil, err
		}
		select {
		case l.slots <- struct{}{}:
			return &multiplayerConn{UnixConn: conn, slots: l.slots}, nil
		default:
			_ = conn.Close()
		}
	}
}

func (c *multiplayerConn) Close() error {
	err := c.UnixConn.Close()
	c.once.Do(func() { <-c.slots })
	return err
}

// ServeMultiplayerInference serves only a caller-authenticated Unix listener.
// The listener's connection context supplies the admitted kernel peer, not an
// HTTP header, host name or any part of the upstream payload.
func (p MultiplayerInference) ServeMultiplayerInference(ctx context.Context, ln *net.UnixListener, admit func(context.Context, *net.UnixConn) bool, log *slog.Logger) error {
	relay := modelrelay.Policy(p).Handler(limitMultiplayerInference, log)
	type peerKey struct{}
	checks := make(chan struct{}, 4)
	checkPeer := func(r *http.Request) bool {
		peer, _ := r.Context().Value(peerKey{}).(*net.UnixConn)
		if peer == nil {
			return false
		}
		// Admission itself calls the broker: do not let contention on
		// the inference socket consume unbounded broker concurrency.
		select {
		case checks <- struct{}{}:
			defer func() { <-checks }()
			return admit(r.Context(), peer)
		default:
			return false
		}
	}
	srv := &http.Server{
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: 6 * time.Minute, IdleTimeout: 10 * time.Second, MaxHeaderBytes: 8 << 10,
		ConnContext: func(ctx context.Context, conn net.Conn) context.Context {
			if peer, ok := conn.(*multiplayerConn); ok {
				return context.WithValue(ctx, peerKey{}, peer.UnixConn)
			}
			return ctx
		},
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-store")
			if !checkPeer(r) {
				http.NotFound(w, r)
				return
			}
			relay.ServeHTTP(w, r)
		}),
	}
	stop := context.AfterFunc(ctx, func() { _ = srv.Close() })
	defer stop()
	err := srv.Serve(&multiplayerListener{UnixListener: ln, slots: make(chan struct{}, 64)})
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}

func limitMultiplayerInference(next http.Handler) http.Handler {
	active := make(chan struct{}, 16)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case active <- struct{}{}:
			defer func() { <-active }()
		default:
			http.Error(w, "The multiplayer model is busy.", http.StatusTooManyRequests)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 16<<20)
		next.ServeHTTP(w, r)
	})
}
