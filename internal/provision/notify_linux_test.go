//go:build linux

package provision

import (
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// The binding gate is ordered after a Type=notify broker, so the broker's
// readiness message is what releases every gate queued behind its startup.
func TestNotifyReadySendsReadyToManagerSocket(t *testing.T) {
	addr := filepath.Join(t.TempDir(), "n")
	l, err := net.ListenUnixgram("unixgram", &net.UnixAddr{Name: addr, Net: "unixgram"})
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	t.Setenv("NOTIFY_SOCKET", addr)
	got := takeNotifySocket()
	if got != addr {
		t.Fatalf("notify socket %q", got)
	}
	// Account tools and systemctl run by the broker must not inherit it.
	if _, ok := os.LookupEnv("NOTIFY_SOCKET"); ok {
		t.Fatal("NOTIFY_SOCKET left in the environment")
	}
	if err := notifyReady(got); err != nil {
		t.Fatal(err)
	}
	_ = l.SetReadDeadline(time.Now().Add(5 * time.Second))
	buf := make([]byte, 64)
	n, err := l.Read(buf)
	if err != nil || string(buf[:n]) != "READY=1" {
		t.Fatalf("manager received %q, %v", buf[:n], err)
	}
}

// Without a manager there is nothing to notify; an address the manager could
// not have given, or one nobody listens on, fails startup rather than leaving
// systemd waiting for a readiness that never comes.
func TestNotifyReadyAddresses(t *testing.T) {
	if err := notifyReady(""); err != nil {
		t.Fatalf("no manager: %v", err)
	}
	for _, addr := range []string{"relative/socket", filepath.Join(t.TempDir(), "absent")} {
		if notifyReady(addr) == nil {
			t.Fatalf("accepted %q", addr)
		}
	}
}
