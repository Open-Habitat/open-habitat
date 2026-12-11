//go:build linux

package provision

import (
	"errors"
	"io"
	"os"
	"path/filepath"

	"golang.org/x/sys/unix"
)

const (
	companionUseBase = "/run/oh-egress"
	// microsoftUseName is the one entry a use directory may hold: the
	// Microsoft use socket that systemd binds for the companion (ADR 0042).
	microsoftUseName = "microsoft.sock"
)

func companionMicrosoftSocketFor(person string) string {
	return filepath.Join(companionUseBase, person, microsoftUseName)
}

// The pin is a root-only systemd EnvironmentFile, not a provider credential.
// A dot cannot occur in a person name, so pins and use directories cannot alias.
func usePinName(i ExecutorIdentity) string { return i.username + ".uid" }

func usePinContents(i ExecutorIdentity) string {
	return "OH_SECRETS_PERSON_UID=" + number(i.uid) + "\n"
}

func openCompanionUseBase() (int, error) {
	if err := safeParents(companionUseBase); err != nil {
		return -1, err
	}
	fd, err := unix.Open(companionUseBase, unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if err != nil {
		return -1, err
	}
	if !useMetadata(fd, 0, 0, unix.S_IFDIR|0711) {
		unix.Close(fd)
		return -1, errCompanion
	}
	return fd, nil
}

func useMetadata(fd int, uid, gid, mode uint32) bool {
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Uid != uid || st.Gid != gid || st.Mode != mode {
		return false
	}
	for _, key := range []string{"system.posix_acl_access", "system.posix_acl_default"} {
		if _, err := unix.Fgetxattr(fd, key, nil); !errors.Is(err, unix.ENODATA) && !errors.Is(err, unix.EOPNOTSUPP) {
			return false
		}
	}
	return true
}

// observeUsePin never opens a symlink or blocks on a special file. Root owns
// the containing directory, so only another privileged actor could replace
// the pin between these observations and systemd's read.
func observeUsePin(base int, i ExecutorIdentity) (bool, error) {
	fd, err := unix.Openat(base, usePinName(i), unix.O_RDONLY|unix.O_NONBLOCK|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if errors.Is(err, unix.ENOENT) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	f := os.NewFile(uintptr(fd), usePinName(i))
	defer f.Close()
	if !useMetadata(fd, 0, 0, unix.S_IFREG|0600) {
		return false, errCompanion
	}
	want := usePinContents(i)
	b, err := io.ReadAll(io.LimitReader(f, int64(len(want)+1)))
	if err != nil || string(b) != want {
		return false, errCompanion
	}
	return true, nil
}

func observeUseDir(base int, i ExecutorIdentity, unfinished bool) (bool, error) {
	fd, err := openDir(base, i.username)
	if errors.Is(err, unix.ENOENT) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	f := os.NewFile(uintptr(fd), i.username)
	defer f.Close()
	valid := useMetadata(fd, i.companionUID, i.uid, unix.S_IFDIR|02750)
	if unfinished {
		valid = useMetadata(fd, 0, 0, unix.S_IFDIR|0700) || useMetadata(fd, 0, 0, unix.S_IFDIR|02750)
	}
	if !valid {
		return false, errCompanion
	}
	// The only entries that may exist are the Microsoft use socket exactly
	// as systemd binds it, and the companion's own messaging and static-key
	// proxy sockets and published route description (they may outlive a
	// stopped companion). Anything else, even a socket of another name with
	// correct mode and ownership, is an unknown route, never inherited or
	// cleaned up here. An unfinished directory holds nothing at all.
	names, err := f.Readdirnames(5)
	if err != nil && err != io.EOF || len(names) > 4 {
		return false, errCompanion
	}
	for _, name := range names {
		switch {
		case unfinished:
			return false, errCompanion
		case name == microsoftUseName && useSocket(fd, i):
		case (name == messagingUseName || name == proxyUseName) && companionSocket(fd, name, i):
		case name == egressUseName && egressFile(fd, i):
		default:
			return false, errCompanion
		}
	}
	return true, nil
}

// messagingUseName is the companion's own messaging use listener (secrets
// package, ADR 0043), proxyUseName the tunnel listener of its static-key
// iron child and egressUseName the route description it publishes for the
// person's launchers (ADR 0042).
const (
	messagingUseName = "messaging.sock"
	proxyUseName     = "proxy.sock"
	egressUseName    = "egress.json"
)

// companionSocket reports whether the entry is a socket the companion (or
// its child) bound: the companion's, in the person's group from the setgid
// directory, no permission beyond 0770, one link, without following a link.
func companionSocket(dir int, name string, i ExecutorIdentity) bool {
	var st unix.Stat_t
	return unix.Fstatat(dir, name, &st, unix.AT_SYMLINK_NOFOLLOW) == nil && st.Mode&unix.S_IFMT == unix.S_IFSOCK && st.Mode&^unix.S_IFMT&^0770 == 0 && st.Uid == i.companionUID && st.Gid == i.uid && st.Nlink == 1
}

// egressFile reports whether the entry is the companion's published route
// description: a regular file of the companion's in the person's group,
// readable by the group at most, one link, without following a link.
func egressFile(dir int, i ExecutorIdentity) bool {
	var st unix.Stat_t
	return unix.Fstatat(dir, egressUseName, &st, unix.AT_SYMLINK_NOFOLLOW) == nil && st.Mode&unix.S_IFMT == unix.S_IFREG && st.Mode&^unix.S_IFMT&^0640 == 0 && st.Uid == i.companionUID && st.Gid == i.uid && st.Nlink == 1
}

// useSocket reports whether the use directory's entry is the Microsoft
// socket systemd binds: root's, in the person's group from the setgid
// directory, 0660, one link, without following a link.
func useSocket(dir int, i ExecutorIdentity) bool {
	var st unix.Stat_t
	return unix.Fstatat(dir, microsoftUseName, &st, unix.AT_SYMLINK_NOFOLLOW) == nil && st.Mode == unix.S_IFSOCK|0660 && st.Uid == 0 && st.Gid == i.uid && st.Nlink == 1
}

// reconcileCompanionUse runs in the socket's root activation gate under the
// committed ledger lock. Publish the pin first; it marks an otherwise vacant
// path as ours. A mismatched or unmarked directory must not be adopted.
func reconcileCompanionUse(base int, i ExecutorIdentity, create bool) error {
	dir, pin, err := observeUse(base, i, create)
	if err != nil || !create && (!dir || !pin) {
		return errCompanion
	}
	if !pin {
		stage := usePinName(i) + ".next"
		if err = writeNew(base, stage, []byte(usePinContents(i))); err != nil {
			return err
		}
		if err = unix.Renameat2(base, stage, base, usePinName(i), unix.RENAME_NOREPLACE); err != nil {
			return err
		}
	}
	if !dir {
		if err := unix.Mkdirat(base, i.username, 0700); err != nil {
			return err
		}
		fd, err := openDir(base, i.username)
		if err != nil {
			return err
		}
		defer unix.Close(fd)
		// Apply mode before transferring ownership: never grant an unverified
		// identity write access while setting group or setgid bits.
		if err = unix.Fchmod(fd, 02750); err != nil {
			return err
		}
		if err = unix.Fchown(fd, int(i.companionUID), int(i.uid)); err != nil {
			return err
		}
	}
	if ready, err := observeUseDir(base, i, false); err != nil || !ready {
		return errCompanion
	}
	if ready, err := observeUsePin(base, i); err != nil || !ready {
		return errCompanion
	}
	return nil
}

// An interrupted activation can leave a private staging file or a directory
// still owned by root. Only these exact intermediate states are retryable;
// the directory must have a valid committed pin already published beside it.
func observeUse(base int, i ExecutorIdentity, recoverInterrupted bool) (dir, pin bool, err error) {
	pin, err = observeUsePin(base, i)
	if err != nil {
		return false, false, err
	}
	dir, err = observeUseDir(base, i, false)
	if err != nil && pin && recoverInterrupted && i.companionUID != 0 {
		if partial, e := observeUseDir(base, i, true); e == nil && partial {
			err = unix.Unlinkat(base, i.username, unix.AT_REMOVEDIR)
		}
	}
	if err != nil || dir && !pin {
		return false, false, errCompanion
	}
	stage := usePinName(i) + ".next"
	var st unix.Stat_t
	if err = unix.Fstatat(base, stage, &st, unix.AT_SYMLINK_NOFOLLOW); err != unix.ENOENT {
		if err != nil || !recoverInterrupted || dir || pin || i.companionUID == 0 || st.Mode != unix.S_IFREG|0600 || st.Uid != 0 || st.Gid != 0 || st.Nlink != 1 {
			return false, false, errCompanion
		}
		if err = unix.Unlinkat(base, stage, 0); err != nil {
			return false, false, err
		}
	}
	return dir, pin, nil
}

func checkCompanionUseVacant(i ExecutorIdentity) error {
	base, err := openCompanionUseBase()
	if err != nil {
		return err
	}
	defer unix.Close(base)
	if !absent(base, i.username) || !absent(base, usePinName(i)) || !absent(base, usePinName(i)+".next") {
		return errCompanion
	}
	return nil
}

// Retire the use paths only after systemd has stopped both companion units.
// A foreign or nonempty path prevents removal/UID reuse instead of being
// deleted by name. An absent parent is normal on a predecessor installation.
func retireCompanionUse(i ExecutorIdentity) error {
	base, err := openCompanionUseBase()
	if errors.Is(err, unix.ENOENT) {
		return nil
	}
	if err != nil {
		return err
	}
	defer unix.Close(base)
	return retireUseAt(base, i)
}

func retireUseAt(base int, i ExecutorIdentity) error {
	dir, pin, err := observeUse(base, i, true)
	if err != nil || pin && i.companionUID == 0 {
		return errCompanion
	}
	if dir {
		// Both companion units are stopped here, so a socket still present
		// is one RemoveOnStop missed: nothing listens on it any more.
		if err := retireUseSocket(base, i); err != nil {
			return err
		}
		if err := unix.Unlinkat(base, i.username, unix.AT_REMOVEDIR); err != nil {
			return err
		}
	}
	if pin {
		return unix.Unlinkat(base, usePinName(i), 0)
	}
	return nil
}

func retireUseSocket(base int, i ExecutorIdentity) error {
	fd, err := openDir(base, i.username)
	if err != nil {
		return err
	}
	defer unix.Close(fd)
	for _, name := range []string{messagingUseName, proxyUseName} {
		if companionSocket(fd, name, i) {
			if err := unix.Unlinkat(fd, name, 0); err != nil {
				return err
			}
		}
	}
	if egressFile(fd, i) {
		if err := unix.Unlinkat(fd, egressUseName, 0); err != nil {
			return err
		}
	}
	if !useSocket(fd, i) {
		return nil
	}
	return unix.Unlinkat(fd, microsoftUseName, 0)
}
