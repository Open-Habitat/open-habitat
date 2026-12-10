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

// A use directory holds nothing but the Microsoft use socket exactly as
// systemd binds it. Ownership is the test's own UID and GID standing in for
// the companion and the person, so this runs without root.
func TestUseDirectoryAdmitsOnlyTheMicrosoftSocket(t *testing.T) {
	scratch, err := os.MkdirTemp("", "u")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(scratch)
	base, err := unix.Open(scratch, unix.O_DIRECTORY|unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(base)
	i := ExecutorIdentity{username: "p", uid: uint32(os.Getegid()), companionUID: uint32(os.Getuid())}
	dir := filepath.Join(scratch, i.username)
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Chown(dir, -1, os.Getegid()); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(dir, 02750); err != nil {
		t.Fatal(err)
	}
	var st unix.Stat_t
	if err := unix.Stat(dir, &st); err != nil {
		t.Fatal(err)
	}
	if st.Mode&unix.S_ISGID == 0 {
		// The kernel drops setgid when the caller does not hold the group
		// (some sandboxes run tests without it); the root fixture covers it.
		t.Skip("cannot set setgid on a directory here")
	}
	ready := func() bool { ok, err := observeUseDir(base, i, false); return ok && err == nil }
	if !ready() {
		t.Fatal("empty use directory refused")
	}
	sock := filepath.Join(dir, microsoftUseName)
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: sock, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	ln.SetUnlinkOnClose(false)
	defer ln.Close()
	if err := os.Chmod(sock, 0660); err != nil {
		t.Fatal(err)
	}
	if !ready() {
		t.Fatal("bound Microsoft socket refused")
	}
	if ok, err := observeUseDir(base, i, true); ok || err == nil {
		t.Fatal("unfinished directory accepted with a socket in it")
	}
	if err := os.Chmod(sock, 0666); err != nil {
		t.Fatal(err)
	}
	if ready() {
		t.Fatal("world-writable socket accepted")
	}
	if err := retireUseSocket(base, i); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(sock); err != nil {
		t.Fatal("retirement removed a socket that is not the companion's", err)
	}
	if err := os.Chmod(sock, 0660); err != nil {
		t.Fatal(err)
	}
	other := i
	other.companionUID++
	if ok, _ := observeUseDir(base, other, false); ok {
		t.Fatal("accepted a directory of another companion")
	}
	extra := filepath.Join(dir, "other.sock")
	if err := os.WriteFile(extra, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if ready() {
		t.Fatal("accepted a second entry")
	}
	if err := os.Remove(extra); err != nil {
		t.Fatal(err)
	}
	if err := retireUseSocket(base, i); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(sock); !os.IsNotExist(err) {
		t.Fatal("left a stopped socket behind", err)
	}
	for _, plant := range []func() error{
		func() error { return os.WriteFile(sock, nil, 0660) },
		func() error { return os.Symlink("elsewhere", sock) },
	} {
		if err := plant(); err != nil {
			t.Fatal(err)
		}
		if ready() {
			t.Fatal("accepted a non-socket named like the use socket")
		}
		if err := retireUseSocket(base, i); err != nil {
			t.Fatal(err)
		}
		if _, err := os.Lstat(sock); err != nil {
			t.Fatal("retirement removed a foreign entry", err)
		}
		if err := os.Remove(sock); err != nil {
			t.Fatal(err)
		}
	}
	if !ready() {
		t.Fatal("emptied directory refused")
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
	// systemd binds the Microsoft use socket as root and hands it to the
	// companion in the person's group; reconciliation accepts it, and
	// retirement after both units stopped removes what RemoveOnStop missed.
	useSock := companionMicrosoftSocketFor(i.username)
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: useSock, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	ln.SetUnlinkOnClose(false)
	if err = os.Chown(useSock, int(i.companionUID), int(i.uid)); err != nil {
		t.Fatal(err)
	}
	if err = os.Chmod(useSock, 0660); err != nil {
		t.Fatal(err)
	}
	if err = reconcileCompanionUse(base, i, false); err != nil {
		t.Fatal("reconciliation refused the bound use socket", err)
	}
	if err = reconcileCompanionUse(base, i, true); err != nil {
		t.Fatal("activation refused the bound use socket", err)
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
