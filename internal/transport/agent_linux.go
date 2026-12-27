//go:build linux

package transport

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"github.com/open-habitat/open-habitat/internal/udssecure"
	"golang.org/x/sys/unix"
)

func AgentPath(c Config) string { return filepath.Join(filepath.Dir(c.Socket), "agent.sock") }

type agentPeerKey struct{}

// AgentPeer is deliberately not TrustedPeer: own-user requests never acquire
// the gateway's authority, even when an adapter is accidentally shared.
func AgentPeer(r *http.Request) bool {
	peer, _ := r.Context().Value(agentPeerKey{}).(*unix.Ucred)
	return peer != nil && int(peer.Uid) == os.Geteuid() && os.Geteuid() > 0
}

// AgentPeerPID is kernel-supplied on the agent listener, never from HTTP.
func AgentPeerPID(r *http.Request) int {
	peer, _ := r.Context().Value(agentPeerKey{}).(*unix.Ucred)
	if peer == nil || int(peer.Uid) != os.Geteuid() || os.Geteuid() == 0 {
		return 0
	}
	return int(peer.Pid)
}

// ValidateAgentListener proves the pathname reaches this descriptor without
// reading a byte of a queued request. A random abstract client address identifies
// only our probe; unlike an owner-UID probe, it cannot consume the activation call.
func ValidateAgentListener(c Config, ln *net.UnixListener) error {
	if validate(c, false) != nil || udssecure.Agent(AgentPath(c), c.UID) != nil {
		return denied
	}
	return probeAgentListener(c, ln)
}
func probeAgentListener(c Config, ln *net.UnixListener) error {
	return probeListener(ln, AgentPath(c), c.UID, "@oh-agent-probe-")
}

// maxStartupQueue is how many connections that arrived before the daemon are
// kept for the server, which serves as many at a time.
const maxStartupQueue = 64

// probeListener connects to path from a random abstract address and accepts
// until that probe arrives, keeping the connections from peer queued for the
// server: a socket activation starts with the triggering request queued.
//
// What else is in the queue never decides whether the daemon starts. systemd
// keeps the listener open across a restart, so the queue holds everything that
// arrived during a slow stop, and what an earlier daemon that died here left:
// its own probe, in this daemon's UID. Refusing on any of it would meet the
// rest of the same queue at the next start, and the next, until systemd's
// start limit takes the person's sockets down.
func probeListener(ln *net.UnixListener, path string, peer int, prefix string) error {
	if ln == nil || ln.Addr().String() != path {
		return denied
	}
	var nonce [24]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return denied
	}
	name := prefix + hex.EncodeToString(nonce[:])
	var queued []*net.UnixConn
	verified := false
	limit := time.Now().Add(time.Second)
	ln.SetDeadline(limit)
	defer func() {
		ln.SetDeadline(time.Time{})
		if !verified {
			for _, conn := range queued {
				conn.Close()
			}
		}
	}()
	// accept takes one connection and reports whether it is the probe.
	accept := func() (bool, error) {
		conn, err := ln.AcceptUnix()
		if err != nil {
			return false, denied
		}
		uid := peerUID(conn)
		if uid == os.Geteuid() && conn.RemoteAddr().String() == name {
			conn.Close()
			return true, nil
		}
		if uid != peer {
			conn.Close()
			return false, nil
		}
		if len(queued) == maxStartupQueue {
			// The one that waited longest is the likeliest to be abandoned.
			queued[0].Close()
			queued = queued[1:]
		}
		queued = append(queued, conn)
		return false, nil
	}
	dialer := net.Dialer{Deadline: limit, LocalAddr: &net.UnixAddr{Name: name, Net: "unix"}}
	for {
		probe, err := dialer.Dial("unix", path)
		if err == nil {
			defer probe.Close()
			break
		}
		// A full queue refuses the probe at once; only accepting makes room.
		if !errors.Is(err, unix.EAGAIN) {
			return denied
		}
		if _, err := accept(); err != nil {
			return denied
		}
	}
	for {
		ours, err := accept()
		if err != nil {
			return denied
		}
		if ours {
			break
		}
	}
	if len(queued) > 0 {
		startupConnections.Store(ln, queued)
	}
	verified = true
	return nil
}

// ServeAgent accepts only the daemon UID. Its handler must be a separate,
// default-deny table, never the browser mux or token handoff handler.
func ServeAgent(ctx context.Context, ln *net.UnixListener, c Config, handler http.Handler) error {
	if ln == nil || c.UID <= 0 || c.UID != os.Geteuid() || ln.Addr().String() != AgentPath(c) {
		return denied
	}
	pending, _ := startupConnections.LoadAndDelete(ln)
	guard := &guardListener{UnixListener: ln, cfg: Config{GatewayUID: c.UID}, ctx: ctx, slots: make(chan struct{}, maxStartupQueue)}
	if pending != nil {
		guard.pending = pending.([]*net.UnixConn)
	}
	defer func() {
		for _, conn := range guard.pending {
			conn.Close()
		}
	}()
	srv := &http.Server{Handler: handler, ReadHeaderTimeout: deadline, ReadTimeout: deadline, WriteTimeout: deadline, IdleTimeout: deadline, MaxHeaderBytes: maxHeaders,
		ConnContext: func(ctx context.Context, conn net.Conn) context.Context {
			if s, ok := conn.(*slotConn); ok {
				return context.WithValue(ctx, agentPeerKey{}, peerCredentials(s.UnixConn))
			}
			return ctx
		}}
	srv.SetKeepAlivesEnabled(false)
	done := make(chan struct{})
	stop := context.AfterFunc(ctx, func() {
		defer close(done)
		grace, cancel := context.WithTimeout(context.Background(), deadline)
		defer cancel()
		srv.Shutdown(grace)
	})
	defer func() {
		if !stop() {
			<-done
		}
	}()
	err := srv.Serve(guard)
	if ctx.Err() != nil || errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return ErrServeEnded
}
