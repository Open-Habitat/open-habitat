//go:build linux

package transport

import (
	"errors"
	"net"
	"os"
	"os/user"
	"path/filepath"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

// The queue of a listener systemd kept open across a restart: whatever waits
// in it, the daemon starts, or the next start meets the same queue and the
// person stays out until an administrator acts.
func TestStartupQueueNeverRefusesTheListener(t *testing.T) {
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	own := os.Geteuid()
	for _, tc := range []struct {
		name    string
		gateway int // the test's own connections are the gateway's, or not
		backlog int
		fill    func(t *testing.T, path string) []net.Conn
		kept    int
	}{
		{"more requests than the server takes at once", own, 0, func(t *testing.T, path string) []net.Conn {
			return dialMany(t, path, maxStartupQueue+20)
		}, maxStartupQueue},
		{"probe of a daemon that died here", own + 1, 0, func(t *testing.T, path string) []net.Conn {
			c := dialMany(t, path, 1)[0]
			if _, err := c.Write(make([]byte, 16)); err != nil {
				t.Fatal(err)
			}
			c.Close()
			return nil
		}, 0},
		{"silent connection of the person", own + 1, 0, func(t *testing.T, path string) []net.Conn {
			return dialMany(t, path, 1)
		}, 0},
		{"queue with no room for the probe", own, 4, func(t *testing.T, path string) []net.Conn {
			var conns []net.Conn
			for {
				c, err := net.Dial("unix", path)
				if errors.Is(err, unix.EAGAIN) {
					return conns
				}
				if err != nil {
					t.Fatal(err)
				}
				t.Cleanup(func() { c.Close() })
				conns = append(conns, c)
			}
		}, 5},
	} {
		t.Run(tc.name, func(t *testing.T) {
			path := filepath.Join(shortDir(t), "sock")
			ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
			if err != nil {
				t.Fatal(err)
			}
			defer ln.Close()
			if tc.backlog > 0 {
				raw, err := ln.SyscallConn()
				if err != nil {
					t.Fatal(err)
				}
				if err := raw.Control(func(fd uintptr) { err = unix.Listen(int(fd), tc.backlog) }); err != nil {
					t.Fatal(err)
				}
				if err != nil {
					t.Fatal(err)
				}
			}
			conns := tc.fill(t, path)
			cfg := Config{GatewayUID: tc.gateway, UID: own, Username: u.Username, Home: u.HomeDir, Socket: path, Provider: "github", Subject: "42"}
			if err := checkListener(cfg, ln, true, true); err != nil {
				t.Fatal("the queue refused the daemon's own listener")
			}
			pending, _ := startupConnections.LoadAndDelete(ln)
			kept, _ := pending.([]*net.UnixConn)
			defer func() {
				for _, c := range kept {
					c.Close()
				}
			}()
			if len(kept) != tc.kept {
				t.Fatalf("kept %d connections for the server, want %d", len(kept), tc.kept)
			}
			if len(kept) == 0 {
				return
			}
			// The newest request is still waiting for its answer.
			if _, err := kept[len(kept)-1].Write([]byte("x")); err != nil {
				t.Fatal(err)
			}
			last := conns[len(conns)-1]
			last.SetReadDeadline(time.Now().Add(5 * time.Second))
			if _, err := last.Read(make([]byte, 1)); err != nil {
				t.Fatal("the newest request was dropped")
			}
		})
	}
}

func dialMany(t *testing.T, path string, n int) []net.Conn {
	t.Helper()
	conns := make([]net.Conn, 0, n)
	for range n {
		c, err := net.Dial("unix", path)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.Close() })
		conns = append(conns, c)
	}
	return conns
}
