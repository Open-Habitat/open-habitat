//go:build linux

// Package udssecure validates the systemd-created route before connecting.
// SO_PEERCRED on a socket created by PID 1 names root (the listening socket's
// creator), not the daemon UID that later accepts from the inherited fd.
package udssecure

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"syscall"
)

var ErrUntrusted = errors.New("untrusted systemd socket")

// Mapped requires a root-controlled traversal and a socket owned by the
// mapped UID, in the gateway's group. This is paired with SO_PEERCRED UID 0
// on the connected socket and daemon-side SO_PEERCRED of the gateway UID.
func Mapped(path string, uid int) error { return mapped(path, uid, "daemon.sock", 0660, true) }

// Agent validates the own-UID endpoint; no gateway group is granted access.
func Agent(path string, uid int) error { return mapped(path, uid, "agent.sock", 0600, false) }

// Guest validates the guest endpoint from the gateway's side: owned by the
// mapped UID, in the gateway's group, behind root-controlled directories.
func Guest(path string, uid int) error { return mapped(path, uid, "guest.sock", 0660, true) }

// Companion validates the gateway-only control socket owned by the companion.
func Companion(path string, uid int) error { return mapped(path, uid, "secrets.sock", 0660, true) }

// GuestListener validates the same endpoint from the daemon's side, which
// cannot name the gateway's group and checks the connecting peer instead.
func GuestListener(path string, uid int) error {
	return mapped(path, uid, "guest.sock", 0660, false)
}

func mapped(path string, uid int, base string, mode os.FileMode, gateway bool) error {
	if uid <= 0 || !strings.HasPrefix(path, "/run/open-habitat/users/") || filepath.Clean(path) != path || filepath.Base(path) != base {
		return ErrUntrusted
	}
	return socket(path, uid, os.Getegid(), mode, gateway)
}

const ProcReaderPath = "/run/open-habitat-census/reader.sock"

// ProcReader is root-owned; the gateway group can connect but cannot replace
// it. The accepting reader verifies the gateway's actual peer UID.
func ProcReader(gid int) error {
	if gid <= 0 {
		return ErrUntrusted
	}
	return socket(ProcReaderPath, 0, gid, 0660, true)
}

func socket(path string, uid, gid int, mode os.FileMode, checkGroup bool) error {
	for dir := filepath.Dir(path); ; dir = filepath.Dir(dir) {
		info, e := os.Lstat(dir)
		if e != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 || info.Mode().Perm()&0022 != 0 {
			return ErrUntrusted
		}
		st, ok := info.Sys().(*syscall.Stat_t)
		if !ok || st.Uid != 0 {
			return ErrUntrusted
		}
		if dir == "/" {
			break
		}
	}
	info, e := os.Lstat(path)
	if e != nil || info.Mode()&os.ModeSocket == 0 || info.Mode()&os.ModeSymlink != 0 || info.Mode().Perm() != mode {
		return ErrUntrusted
	}
	st, ok := info.Sys().(*syscall.Stat_t)
	if !ok || int(st.Uid) != uid || (checkGroup && int(st.Gid) != gid) {
		return ErrUntrusted
	}
	return nil
}
