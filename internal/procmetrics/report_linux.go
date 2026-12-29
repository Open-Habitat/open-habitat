// Package procmetrics is the daemon's one-way, own-UID report protocol. It
// carries measurements, never PID commands, titles, paths or conversation IDs.
package procmetrics

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"os"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

const (
	Directory = "/run/open-habitat-site-services"
	Socket    = Directory + "/census-report.sock"
	MaxPacket = 64 << 10
	MaxRows   = 500
	Cadence   = 5 * time.Second
	Window    = 5 * time.Second
)

type Report struct {
	Version int       `json:"version"`
	Subject string    `json:"subject"`
	Boot    string    `json:"boot"`
	At      time.Time `json:"at"`
	Rows    []Row     `json:"rows"`
}

type Row struct {
	PID   uint32  `json:"pid"`
	Start uint64  `json:"start"`
	PSS   *uint64 `json:"pss"`
	Disk  *uint64 `json:"disk"`
	Kind  uint8   `json:"kind"`
	Group uint16  `json:"group"`
}

const (
	Unassociated uint8 = iota
	Conversation
	Worker
	ManagedProcess
)

func Boot() string {
	b, err := os.ReadFile("/proc/sys/kernel/random/boot_id")
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(b))
}

func Decode(b []byte, now time.Time, boot string) (Report, bool) {
	var r Report
	var trailing json.RawMessage
	if len(b) > MaxPacket || len(boot) != 36 {
		return r, false
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&r) != nil || d.Decode(&trailing) != io.EOF || r.Version != 1 || r.Boot != boot || !subject.Valid(r.Subject) || r.At.After(now) || now.Sub(r.At) > Window || r.Rows == nil || len(r.Rows) > MaxRows {
		return Report{}, false
	}
	pids := make(map[uint32]bool, len(r.Rows))
	for _, row := range r.Rows {
		if row.PID == 0 || pids[row.PID] || row.Start == 0 || row.Kind > ManagedProcess || (row.Kind == Unassociated) != (row.Group == 0) || row.Group > MaxRows || row.PSS != nil && *row.PSS > 1<<53-1 || row.Disk != nil && *row.Disk > 1<<53-1 {
			return Report{}, false
		}
		pids[row.PID] = true
	}
	return r, true
}

// Enabled is only a trusted socket existence check. A tenant cannot turn on
// another daemon's sweeps by impersonating the gateway's Unix listener.
func Enabled(gatewayUID int) bool {
	for _, path := range []string{"/", "/run", Directory, Socket} {
		st, e := os.Lstat(path)
		if e != nil {
			return false
		}
		s, ok := st.Sys().(*syscall.Stat_t)
		if !ok {
			return false
		}
		switch path {
		case Socket:
			if int(s.Uid) != gatewayUID || st.Mode()&os.ModeSocket == 0 || st.Mode().Perm() != 0222 {
				return false
			}
		case Directory:
			if int(s.Uid) != gatewayUID || !st.IsDir() || st.Mode().Perm()&0022 != 0 {
				return false
			}
		default:
			if s.Uid != 0 || !st.IsDir() || st.Mode().Perm()&0022 != 0 {
				return false
			}
		}
	}
	return gatewayUID > 0
}

func Send(ctx context.Context, gatewayUID int, r Report) {
	if !Enabled(gatewayUID) {
		return
	}
	b, err := json.Marshal(r)
	if err != nil || len(b) > MaxPacket {
		return
	}
	c, err := (&net.Dialer{Timeout: 250 * time.Millisecond}).DialContext(ctx, "unixgram", Socket)
	if err != nil {
		return
	}
	defer c.Close()
	_ = c.SetWriteDeadline(time.Now().Add(250 * time.Millisecond))
	_, _ = c.Write(b)
}

func Listen() (*net.UnixConn, error) {
	// The runtime directory is private to the gateway as writer. A previous
	// gateway run may have left its same-owned socket behind.
	if i, err := os.Lstat(Socket); err == nil {
		if i.Mode()&os.ModeSocket == 0 || !Enabled(os.Geteuid()) {
			return nil, errors.New("unverified prior report socket")
		}
		if err := os.Remove(Socket); err != nil {
			return nil, err
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	addr := &net.UnixAddr{Name: Socket, Net: "unixgram"}
	c, err := net.ListenUnixgram("unixgram", addr)
	if err != nil {
		return nil, err
	}
	fd, err := c.SyscallConn()
	if err == nil {
		var optionErr error
		err = fd.Control(func(s uintptr) { optionErr = unix.SetsockoptInt(int(s), unix.SOL_SOCKET, unix.SO_PASSCRED, 1) })
		if err == nil {
			err = optionErr
		}
	}
	if err == nil {
		err = os.Chmod(Socket, 0222)
	}
	if err != nil {
		c.Close()
		_ = os.Remove(Socket)
		return nil, err
	}
	return c, nil
}

func Receive(c *net.UnixConn, payload, control []byte) (int, uint32, error) {
	n, oob, flags, _, err := c.ReadMsgUnix(payload, control)
	if err != nil {
		return 0, 0, err
	}
	messages, err := unix.ParseSocketControlMessage(control[:oob])
	var uid uint32
	credentials := 0
	for _, m := range messages {
		if m.Header.Level == unix.SOL_SOCKET && m.Header.Type == unix.SCM_RIGHTS {
			// Linux installs any complete received descriptors even for a
			// truncated control vector. Close those, and reject the packet.
			fds, _ := unix.ParseUnixRights(&m)
			for _, fd := range fds {
				_ = unix.Close(fd)
			}
			err = errors.New("unexpected report descriptor")
			continue
		}
		cred, e := unix.ParseUnixCredentials(&m)
		if e != nil {
			err = e
			continue
		}
		uid = cred.Uid
		credentials++
	}
	if err != nil || flags&(unix.MSG_TRUNC|unix.MSG_CTRUNC) != 0 || credentials != 1 || uid == 0 {
		return 0, 0, nil
	}
	return n, uid, nil
}
