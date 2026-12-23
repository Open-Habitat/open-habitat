//go:build linux

package provision

import (
	"context"
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestUsePlaneRefusesUnmarkedOrMismatchedPaths(t *testing.T) {
	scratch := t.TempDir()
	fd, err := unix.Open(scratch, unix.O_DIRECTORY|unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(fd)
	i := ExecutorIdentity{username: "person", uid: 24001, companionUID: 401}
	if err := reconcileCompanionUse(fd, i, false); err == nil {
		t.Fatal("an absent plane reported ready")
	}
	for _, name := range []string{i.username, usePinName(i)} {
		path := filepath.Join(scratch, name)
		if err := os.Symlink("missing", path); err != nil {
			t.Fatal(err)
		}
		if reconcileCompanionUse(fd, i, true) == nil || retireUseAt(fd, i) == nil {
			t.Fatal("accepted foreign path", name)
		}
		if link, err := os.Readlink(path); err != nil || link != "missing" {
			t.Fatal("changed foreign path", link, err)
		}
		if err := os.Remove(path); err != nil {
			t.Fatal(err)
		}
	}
}

// Runs as root only in a fixture with real accounts and the shipped tmpfiles
// policy. A rootless ordinary Go run never touches the host's runtime paths.
func TestUsePlaneLifecycleAsRoot(t *testing.T) {
	if os.Getenv("PROVISION_UID_CONTAINER") != "1" || os.Geteuid() != 0 {
		t.Skip("requires disposable root container")
	}
	i := ExecutorIdentity{username: "egressfixture", uid: 24001, companionUID: 401}
	base, err := openCompanionUseBase()
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(base)
	if err = writeNew(base, usePinName(i)+".next", []byte("partial")); err != nil {
		t.Fatal(err)
	}
	if err = reconcileCompanionUse(base, i, true); err != nil {
		t.Fatal("first reconciliation after interrupted pin write", err)
	}
	if err := unix.Unlinkat(base, i.username, unix.AT_REMOVEDIR); err != nil {
		t.Fatal(err)
	}
	if err := unix.Mkdirat(base, i.username, 0700); err != nil {
		t.Fatal(err)
	}
	if err = reconcileCompanionUse(base, i, true); err != nil {
		t.Fatal("retry after interrupted directory setup", err)
	}
	if err = reconcileCompanionUse(base, i, false); err != nil {
		t.Fatal("existing reconciliation", err)
	}
	// An earlier release's Microsoft use socket, bound by systemd as root in
	// the person's group, may be left behind: reconciliation tolerates it,
	// and retirement after both units stopped removes it.
	useSock := filepath.Join(companionUseBase, i.username, "microsoft.sock")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: useSock, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	ln.SetUnlinkOnClose(false)
	if err = os.Chown(useSock, 0, int(i.uid)); err != nil {
		t.Fatal(err)
	}
	if err = os.Chmod(useSock, 0660); err != nil {
		t.Fatal(err)
	}
	if err = reconcileCompanionUse(base, i, false); err != nil {
		t.Fatal("reconciliation refused a leftover use socket", err)
	}
	if err = reconcileCompanionUse(base, i, true); err != nil {
		t.Fatal("activation refused a leftover use socket", err)
	}
	// Anything but that socket is an unknown route: refused, and neither
	// adopted nor removed by retirement.
	for name, change := range map[string]func() error{
		"world-writable": func() error { return os.Chmod(useSock, 0666) },
		"person-owned":   func() error { return os.Chown(useSock, int(i.uid), int(i.uid)) },
		"gateway group":  func() error { return os.Chown(useSock, 0, int(i.uid)+1) },
	} {
		if err := change(); err != nil {
			t.Fatal(err)
		}
		if reconcileCompanionUse(base, i, false) == nil {
			t.Fatal("accepted a use socket that is", name)
		}
		if err := retireUseSocket(base, i); err != nil {
			t.Fatal(err)
		}
		if _, err := os.Lstat(useSock); err != nil {
			t.Fatal("retirement removed a use socket that is", name, err)
		}
		if err := os.Chown(useSock, 0, int(i.uid)); err != nil {
			t.Fatal(err)
		}
		if err := os.Chmod(useSock, 0660); err != nil {
			t.Fatal(err)
		}
	}
	extra := filepath.Join(filepath.Dir(useSock), "other.sock")
	if err = os.WriteFile(extra, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if reconcileCompanionUse(base, i, false) == nil || retireUseAt(base, i) == nil {
		t.Fatal("accepted a second entry beside the use socket")
	}
	if err = os.Remove(extra); err != nil {
		t.Fatal(err)
	}
	ln.Close()
	if err = retireUseAt(base, i); err != nil {
		t.Fatal("retirement refused a stopped use socket", err)
	}
	if err = checkCompanionUseVacant(i); err != nil {
		t.Fatal("retirement left the use socket", err)
	}
	if err = reconcileCompanionUse(base, i, true); err != nil {
		t.Fatal("reactivation after retirement", err)
	}
	// A leftover may be a plain file (an earlier build's route description
	// shares the tolerance), which retirement removes; a link is never
	// followed, accepted or removed.
	if err = os.WriteFile(useSock, nil, 0660); err != nil {
		t.Fatal(err)
	}
	if reconcileCompanionUse(base, i, false) != nil || retireUseAt(base, i) != nil {
		t.Fatal("refused a leftover plain file")
	}
	if _, err := os.Lstat(useSock); !os.IsNotExist(err) {
		t.Fatal("retirement left a leftover plain file", err)
	}
	if err = reconcileCompanionUse(base, i, true); err != nil {
		t.Fatal("reactivation after retirement", err)
	}
	if err := os.Symlink("/etc/shadow", useSock); err != nil {
		t.Fatal(err)
	}
	if reconcileCompanionUse(base, i, false) == nil || retireUseAt(base, i) == nil {
		t.Fatal("accepted a link named like the use socket")
	}
	if _, err := os.Lstat(useSock); err != nil {
		t.Fatal("removed a foreign entry", err)
	}
	if err := os.Remove(useSock); err != nil {
		t.Fatal(err)
	}
	foreign := i
	foreign.uid++
	if reconcileCompanionUse(base, foreign, true) == nil || retireUseAt(base, foreign) == nil {
		t.Fatal("accepted different committed UID")
	}
	dir := filepath.Join(companionUseBase, i.username)
	stale := filepath.Join(dir, "unexpected")
	if err = os.WriteFile(stale, []byte("unknown data"), 0600); err != nil {
		t.Fatal(err)
	}
	if retireUseAt(base, i) == nil || reconcileCompanionUse(base, i, true) == nil {
		t.Fatal("accepted or removed non-empty use plane")
	}
	if err = os.Remove(stale); err != nil {
		t.Fatal(err)
	}
	// The companion's own use sockets may outlive it; the same name owned by
	// anyone else is still an unknown route.
	for _, name := range []string{"messaging.sock", "microsoft.sock"} {
		sock := filepath.Join(dir, name)
		for _, owner := range []struct {
			uid, gid int
			ok       bool
		}{{int(i.uid), int(i.uid), false}, {int(i.companionUID), int(i.uid), true}} {
			ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: sock, Net: "unix"})
			if err != nil {
				t.Fatal(err)
			}
			ln.SetUnlinkOnClose(false)
			ln.Close()
			if err := os.Lchown(sock, owner.uid, owner.gid); err != nil {
				t.Fatal(err)
			}
			if err := os.Chmod(sock, 0660); err != nil {
				t.Fatal(err)
			}
			if got := reconcileCompanionUse(base, i, false) == nil; got != owner.ok {
				t.Fatalf("use socket owned by %d accepted=%v", owner.uid, got)
			}
			if !owner.ok {
				if retireUseAt(base, i) == nil {
					t.Fatal("retired a foreign socket")
				}
				if err := os.Remove(sock); err != nil {
					t.Fatal(err)
				}
			}
		}
	}
	// A leftover route description: a regular file of the companion's in
	// the person's group, with no permission beyond 0770.
	published := filepath.Join(dir, "egress.json")
	for _, c := range []struct {
		uid  int
		mode os.FileMode
		ok   bool
	}{{int(i.uid), 0640, false}, {int(i.companionUID), 0777, false}, {int(i.companionUID), 0640, true}} {
		if err := os.WriteFile(published, []byte("{}"), 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Lchown(published, c.uid, int(i.uid)); err != nil {
			t.Fatal(err)
		}
		if err := os.Chmod(published, c.mode); err != nil {
			t.Fatal(err)
		}
		if got := reconcileCompanionUse(base, i, false) == nil; got != c.ok {
			t.Fatalf("route description %d/%o accepted=%v", c.uid, c.mode, got)
		}
		if !c.ok {
			if retireUseAt(base, i) == nil {
				t.Fatal("retired a foreign route description")
			}
			if err := os.Remove(published); err != nil {
				t.Fatal(err)
			}
		}
	}
	if err := os.Symlink("/etc/shadow", published+".x"); err != nil {
		t.Fatal(err)
	}
	if reconcileCompanionUse(base, i, false) == nil {
		t.Fatal("accepted an unknown entry")
	}
	if err := os.Remove(published + ".x"); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err = retireUseAt(base, i); err != nil {
			t.Fatal("retirement not repeatable", err)
		}
	}
	if err = checkCompanionUseVacant(i); err != nil {
		t.Fatal("retirement left runtime artifacts", err)
	}
	for _, mode := range []uint32{0, 0700, 02750} {
		if err := writeNew(base, usePinName(i), []byte(usePinContents(i))); err != nil {
			t.Fatal(err)
		}
		if mode != 0 {
			if err := unix.Mkdirat(base, i.username, 0700); err != nil {
				t.Fatal(err)
			}
			if err := unix.Fchmodat(base, i.username, mode, 0); err != nil {
				t.Fatal(err)
			}
		}
		if err := retireUseAt(base, i); err != nil || checkCompanionUseVacant(i) != nil {
			t.Fatalf("interrupted plane (mode %o) blocked retirement: %v", mode, err)
		}
	}
	if err = writeNew(base, usePinName(i)+".next", []byte("partial")); err != nil {
		t.Fatal(err)
	}
	if err := retireUseAt(base, i); err != nil || checkCompanionUseVacant(i) != nil {
		t.Fatal("interrupted pin write blocked retirement", err)
	}
	// StopListeners, the native removal and revocation path, must not accept
	// even a matching unmarked directory.
	if err := unix.Mkdirat(base, i.username, 0700); err != nil {
		t.Fatal(err)
	}
	if retireCompanionUse(i) == nil {
		t.Fatal("retired a foreign directory")
	}
	if err := os.Remove(dir); err != nil {
		t.Fatal(err)
	}
	e := NewLinuxHostExecutor(21900, 21900)
	if _, err := e.CreateCompanion(context.Background(), i); err == nil {
		t.Fatal("recorded UID passed first-creation gate")
	}
}

// The systemd fixture seeds an existing binding and prepares the native
// directory ACLs. This executes the actual broker writer/executor, not a
// simulated stop or a manual deletion of the egress paths.
func TestUsePlaneRealSystemdRevocation(t *testing.T) {
	if os.Getenv("PROVISION_SYSTEMD_CONTAINER") != "1" || os.Geteuid() != 0 {
		t.Skip("requires disposable systemd fixture")
	}
	if _, err := os.Stat("/run/.containerenv"); err != nil {
		t.Fatal("not a container", err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	w := NewWriter(brokerState, 24001, 24010, NewLinuxHostExecutor(21900, 21900))
	if _, err := w.stopRevoked(ctx, "123", nil); err != nil {
		t.Fatal("revoke with systemd", err)
	}
	for _, path := range []string{companionSocketFor("egressfixture"), filepath.Join(companionUseBase, "egressfixture"), filepath.Join(companionUseBase, "egressfixture.uid")} {
		if _, err := os.Lstat(path); !os.IsNotExist(err) {
			t.Fatal("revoked path remains", path, err)
		}
	}
}
