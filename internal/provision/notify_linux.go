//go:build linux

package provision

import (
	"errors"
	"net"
	"os"
	"strings"
	"time"
)

var errNotify = errors.New("systemd readiness notification failed")

// takeNotifySocket reads the service manager's readiness address and removes
// it from the environment, so the account tools and systemctl the broker runs
// never inherit it. An empty result means no manager waits for readiness.
func takeNotifySocket() string {
	addr := os.Getenv("NOTIFY_SOCKET")
	os.Unsetenv("NOTIFY_SOCKET")
	return addr
}

// notifyReady tells systemd the broker's startup is complete. The unit is
// Type=notify so that every unit ordered after it, in particular each
// person's binding gate, waits for what startup writes and verifies under the
// ledger lock (daemon slice drop-ins, runtime directories, recovered
// removals); a gate run in that window would refuse a valid binding.
func notifyReady(addr string) error {
	if addr == "" {
		return nil
	}
	// Only a filesystem path or a Linux abstract address ('@').
	if !strings.HasPrefix(addr, "/") && !strings.HasPrefix(addr, "@") {
		return errNotify
	}
	c, err := net.DialUnix("unixgram", nil, &net.UnixAddr{Name: addr, Net: "unixgram"})
	if err != nil {
		return errNotify
	}
	defer c.Close()
	_ = c.SetWriteDeadline(time.Now().Add(5 * time.Second))
	if _, err := c.Write([]byte("READY=1")); err != nil {
		return errNotify
	}
	return nil
}
