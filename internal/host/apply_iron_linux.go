//go:build linux

package host

import (
	"context"
	"errors"
	"io"
	"io/fs"
	"os"
	"os/user"
	"path/filepath"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"
)

const (
	ironAccount    = "open-habitat-iron"
	ironStateDir   = "/var/lib/open-habitat-iron"
	gatewayStateAt = "/var/lib/open-habitat-gateway"
)

// ironAccountPolicy gives iron-proxy its own account and puts the gateway in
// that account's group, which is how the gateway files keys in iron's state.
// iron's account is in no group of the gateway's.
var ironAccountPolicy = policyFile{"/etc/sysusers.d/open-habitat-iron.conf", "u " + ironAccount + " - \"Open Habitat iron\" /nonexistent /usr/sbin/nologin\nm " + gatewayAccount + " " + ironAccount + "\n"}

// ironNSSSafe is gatewayNSSSafe's counterpart for iron's account, which guards
// every key the proxy keeps: if it exists it is the dedicated, non-login
// account sysusers declares, its group is its own alone and holds no member
// but the gateway, and no other account or group shares its group ID.
func ironNSSSafe(db string, b []byte) error {
	var gid string
	lines := strings.Split(strings.TrimSpace(string(b)), "\n")
	for _, line := range lines {
		f := strings.Split(line, ":")
		if db == "passwd" && len(f) == 7 && f[0] == ironAccount {
			if f[5] != "/nonexistent" || f[6] != "/usr/sbin/nologin" {
				return ErrImmutable
			}
			gid = f[3]
		}
		if db == "group" && len(f) == 4 && f[0] == ironAccount {
			if f[3] != "" && f[3] != gatewayAccount {
				return ErrImmutable
			}
			gid = f[2]
		}
	}
	if gid == "" {
		return nil
	}
	for _, line := range lines {
		f := strings.Split(line, ":")
		if db == "passwd" && len(f) == 7 && f[3] == gid && f[0] != ironAccount {
			return ErrImmutable
		}
		if db == "group" && len(f) == 4 && f[2] == gid && f[0] != ironAccount {
			return ErrImmutable
		}
	}
	return nil
}

// siteKeyRecords are the gateway's site key records, which iron holds copies of.
var siteKeyRecords = []string{"site-search-key.json", "site-ai-key.json"}

// migrateIronState moves iron's state out of the gateway's state directory
// (where it lived while iron ran as the gateway's account) into iron's own,
// gives it to uid:gid with the shared group mode, and copies the site key
// records beside it, which iron cannot read from the gateway's state. It
// reports whether there was state to move. iron must be stopped.
//
// This runs as root over a tree the gateway's account owns, with the gateway
// and iron stopped, so nothing is reached by a path that could have been
// replaced with a link: every entry is opened without following links, must be
// owned by the gateway's account (owner) or already by iron's, and is changed
// through the open descriptor; the records are published by a rename inside
// the tree.
func migrateIronState(gatewayState, ironState string, owner, uid, gid int) (bool, error) {
	gw, err := unix.Open(gatewayState, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if errors.Is(err, fs.ErrNotExist) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	defer unix.Close(gw)
	old, err := unix.Openat(gw, "iron", unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if errors.Is(err, fs.ErrNotExist) {
		return false, nil
	}
	if err != nil {
		return false, ErrTrust
	}
	defer unix.Close(old)
	if _, err = os.Lstat(ironState); err == nil {
		// State in both places is one an operator must settle.
		return false, ErrRecovery
	} else if !errors.Is(err, fs.ErrNotExist) {
		return false, err
	}
	// Everything is made right in place and the rename comes last, so an
	// interrupted move leaves the old directory whole and a finished one leaves
	// the new directory right.
	for _, name := range siteKeyRecords {
		if err = copyRecord(gw, old, name, uid, gid); err != nil {
			return false, err
		}
	}
	if err = fixTree(old, owner, uid, gid); err != nil {
		return false, err
	}
	if err = os.Rename(filepath.Join(gatewayState, "iron"), ironState); err != nil {
		return false, err
	}
	return true, nil
}

// copyRecord publishes a fresh iron-owned record, replacing the destination
// rather than writing through it. A retry must be able to validate the copy
// just like the rest of the tree. A missing source record is skipped.
func copyRecord(from, to int, name string, uid, gid int) error {
	src, err := unix.Openat(from, name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return ErrTrust
	}
	in := os.NewFile(uintptr(src), name)
	defer in.Close()
	if st, err := in.Stat(); err != nil || !st.Mode().IsRegular() {
		return ErrTrust
	}
	b, err := io.ReadAll(io.LimitReader(in, 4<<20))
	if err != nil {
		return err
	}
	tmp := ".migrate-" + name
	_ = unix.Unlinkat(to, tmp, 0)
	dst, err := unix.Openat(to, tmp, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return err
	}
	out := os.NewFile(uintptr(dst), tmp)
	_, err = out.Write(b)
	if err == nil {
		err = unix.Fchown(dst, uid, gid)
	}
	if err == nil {
		err = unix.Fchmod(dst, 0660)
	}
	if cerr := out.Close(); err == nil {
		err = cerr
	}
	if err == nil {
		err = unix.Renameat(to, tmp, to, name)
	}
	if err != nil {
		_ = unix.Unlinkat(to, tmp, 0)
	}
	return err
}

// fixTree gives the directory dir and everything below it to uid:gid with the
// shared modes. Only regular files and directories are accepted.
func fixTree(dir, owner, uid, gid int) error {
	if err := unix.Fchown(dir, uid, gid); err != nil {
		return err
	}
	if err := unix.Fchmod(dir, 02770); err != nil {
		return err
	}
	// ReadDir on a duplicate: the caller's descriptor stays open.
	dup, err := unix.Dup(dir)
	if err != nil {
		return err
	}
	d := os.NewFile(uintptr(dup), "dir")
	defer d.Close()
	names, err := d.Readdirnames(-1)
	if err != nil {
		return err
	}
	for _, name := range names {
		fd, err := unix.Openat(dir, name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
		if err != nil {
			return ErrTrust
		}
		err = fixEntry(fd, owner, uid, gid)
		unix.Close(fd)
		if err != nil {
			return err
		}
	}
	return nil
}

func fixEntry(fd, owner, uid, gid int) error {
	var st unix.Stat_t
	if err := unix.Fstat(fd, &st); err != nil {
		return err
	}
	// Only what the gateway's account made: a file it owns, with no other
	// name (a hard link to someone else's file would be chowned with it).
	if int(st.Uid) != owner && int(st.Uid) != uid {
		return ErrTrust
	}
	switch st.Mode & unix.S_IFMT {
	case unix.S_IFDIR:
		return fixTree(fd, owner, uid, gid)
	case unix.S_IFREG:
		if st.Nlink != 1 {
			return ErrTrust
		}
		if err := unix.Fchown(fd, uid, gid); err != nil {
			return err
		}
		return unix.Fchmod(fd, 0660)
	}
	return ErrTrust
}

// migrateIron is migrateIronState for the installed account. It runs before
// the new units are installed, while the gateway and iron (which ran as the
// gateway's account) are stopped: the gateway starts again at the end of the
// activation, and iron with it.
func migrateIron(ctx context.Context, owner uint32) (bool, error) {
	if _, err := os.Lstat(filepath.Join(gatewayStateAt, "iron")); errors.Is(err, fs.ErrNotExist) {
		return false, nil
	}
	for _, unit := range []string{"open-habitat-gateway.service", "open-habitat-iron.service"} {
		if _, err := nativeCommand(ctx, "/usr/bin/systemctl", "stop", unit); err != nil {
			return false, err
		}
	}
	u, err := user.Lookup(ironAccount)
	if err != nil {
		return false, err
	}
	uid, err := strconv.Atoi(u.Uid)
	if err != nil {
		return false, err
	}
	gid, err := strconv.Atoi(u.Gid)
	if err != nil {
		return false, err
	}
	return migrateIronState(gatewayStateAt, ironStateDir, int(owner), uid, gid)
}
