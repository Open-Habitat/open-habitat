//go:build linux

package msmcp

import (
	"encoding/json"
	"errors"
	"io"
	"net"
	"os"
	"os/user"
	"strconv"
	"time"

	"golang.org/x/sys/unix"
)

// A held connection (ADR 0042) is one whose native cache and key live in the
// person's secrets companion, not in the person's home. Its Pi entries run
// the relay with --held, which dials the companion's Microsoft use socket
// instead of the daemon's endpoint. The relay holds no credential either
// way; what it checks is only that it speaks to the companion's socket and
// nothing a process of the person's own put in its place:
//
//   - the use directory /run/oh-egress/<person> is the companion's, in the
//     person's group, 2750, as the broker's activation check makes it;
//   - the socket in it is root's, in the person's group, 0660, one link, as
//     systemd binds it (the unit sets no owner, so nothing chowns the path);
//   - the listener's kernel peer is root, since systemd bound it.
//
// Everything below the directory is opened through its descriptor, so a
// renamed or replaced directory cannot redirect the connection. A person
// cannot write the directory, so they cannot plant a socket in it; these
// checks keep it so even if a mode were wrong. Nothing ever falls back to
// the daemon's endpoint: a held connection that cannot be reached is
// unavailable.

// heldBase is the broker's root-owned parent of the use directories.
var heldBase = "/run/oh-egress"

// HeldEndpoint is the person's use directory and the identities that must
// own it, derived from the kernel's view of this process, never from an
// argument or the environment.
type HeldEndpoint struct {
	Dir string
	// GroupID is the person's group, which the broker gives the directory
	// (the person's UID: every person has a group of their own number).
	GroupID      int
	CompanionUID int
	// PeerUID is the listener's expected kernel peer: root, which bound it.
	PeerUID int
}

var errHeldUnavailable = errors.New("msmcp: the companion's Microsoft socket is unavailable")

// ResolveHeld finds the calling person's endpoint. Tests replace it.
var ResolveHeld = func() (HeldEndpoint, error) {
	uid := os.Geteuid()
	if uid <= 0 || os.Getuid() != uid {
		return HeldEndpoint{}, errHeldUnavailable
	}
	me, err := user.LookupId(strconv.Itoa(uid))
	if err != nil || !personName(me.Username) {
		return HeldEndpoint{}, errHeldUnavailable
	}
	companion, err := user.Lookup(me.Username + "-secrets")
	if err != nil {
		return HeldEndpoint{}, errHeldUnavailable
	}
	cuid, err := strconv.Atoi(companion.Uid)
	if err != nil || cuid <= 0 || cuid == uid {
		return HeldEndpoint{}, errHeldUnavailable
	}
	return HeldEndpoint{Dir: heldBase + "/" + me.Username, GroupID: uid, CompanionUID: cuid, PeerUID: 0}, nil
}

// personName is the broker's account-name rule; anything else cannot be a
// person with a companion and is never put in a path.
func personName(s string) bool {
	if len(s) < 1 || len(s) > 24 || s[0] < 'a' || s[0] > 'z' {
		return false
	}
	for _, c := range s[1:] {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '_' || c == '-') {
			return false
		}
	}
	return true
}

// DialHeld connects to the companion's Microsoft use socket and sends the
// hello. The socket is socket-activated, so an absent companion process is
// started by the connection itself; only a missing or wrong socket, which no
// wait would fix quickly, fails at once after a short retry.
func DialHeld(h Hello, deadline time.Duration) (*net.UnixConn, error) {
	ep, err := ResolveHeld()
	if err != nil {
		return nil, err
	}
	h.Version = helloVersion
	line, err := json.Marshal(h)
	if err != nil {
		return nil, err
	}
	until := time.Now().Add(deadline)
	for {
		conn, err := dialHeldOnce(ep)
		if err == nil {
			_ = conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
			if _, err := conn.Write(append(line, '\n')); err != nil {
				conn.Close()
				return nil, err
			}
			_ = conn.SetWriteDeadline(time.Time{})
			return conn, nil
		}
		if errors.Is(err, errPeer) || time.Now().After(until) {
			return nil, err
		}
		time.Sleep(200 * time.Millisecond)
	}
}

func dialHeldOnce(ep HeldEndpoint) (*net.UnixConn, error) {
	dir, err := unix.Open(ep.Dir, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, err
	}
	defer unix.Close(dir)
	var st unix.Stat_t
	if err := unix.Fstat(dir, &st); err != nil {
		return nil, err
	}
	if st.Mode != unix.S_IFDIR|unix.S_ISGID|0750 || int(st.Uid) != ep.CompanionUID || int(st.Gid) != ep.GroupID {
		return nil, errPeer
	}
	if err := unix.Fstatat(dir, socketName, &st, unix.AT_SYMLINK_NOFOLLOW); err != nil {
		return nil, err
	}
	if st.Mode != unix.S_IFSOCK|0660 || int(st.Uid) != ep.PeerUID || int(st.Gid) != ep.GroupID || st.Nlink != 1 {
		return nil, errPeer
	}
	c, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: fdPath(dir, socketName), Net: "unix"})
	if err != nil {
		return nil, err
	}
	if peerUID(c) != ep.PeerUID {
		c.Close()
		return nil, errPeer
	}
	return c, nil
}

// RelayHeld copies a held entry's stdio to the companion until either side
// ends, as Relay does for the daemon's endpoint, and carries file fetches
// out as bounded byte transfers (pipeHeld).
func RelayHeld(h Hello, stdin io.Reader, stdout io.Writer) error {
	if AreaTools(h.Area) == nil {
		return errUnknownArea
	}
	conn, err := DialHeld(h, 2*time.Second)
	if err != nil {
		return err
	}
	return pipeHeld(conn, stdin, stdout)
}
