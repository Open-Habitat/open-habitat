package procreader

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"os"
	"time"

	"github.com/open-habitat/open-habitat/internal/udssecure"
)

var ErrUnavailable = errors.New("process reader unavailable")
var ErrAbsent = errors.New("process reader socket absent")

// Read uses the fixed systemd socket. PID 1 created the listener, so its peer
// UID is not evidence about the accepting process. Use the root-controlled
// path and local socket permissions, then validate the entire private reply.
func Read(ctx context.Context) (Snapshot, error) {
	if udssecure.ProcReader(os.Getegid()) != nil {
		if _, err := os.Lstat(Socket); errors.Is(err, os.ErrNotExist) {
			return Snapshot{}, ErrAbsent
		}
		return Snapshot{}, ErrUnavailable
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	c, err := (&net.Dialer{}).DialContext(ctx, "unix", Socket)
	if err != nil {
		return Snapshot{}, ErrUnavailable
	}
	defer c.Close()
	if udssecure.ProcReader(os.Getegid()) != nil {
		return Snapshot{}, ErrUnavailable
	}
	deadline, _ := ctx.Deadline()
	_ = c.SetDeadline(deadline)
	stop := context.AfterFunc(ctx, func() { c.Close() })
	defer stop()
	u := c.(*net.UnixConn)
	if _, err := io.WriteString(u, Request); err != nil || u.CloseWrite() != nil {
		return Snapshot{}, ErrUnavailable
	}
	b, err := io.ReadAll(io.LimitReader(c, MaxReply+1))
	if err != nil || len(b) > MaxReply || ctx.Err() != nil {
		return Snapshot{}, ErrUnavailable
	}
	return decodeSnapshot(b, time.Now())
}

func decodeSnapshot(b []byte, now time.Time) (Snapshot, error) {
	var s Snapshot
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	var trailing json.RawMessage
	if d.Decode(&s) != nil || d.Decode(&trailing) != io.EOF || !validBoot(s.Boot) || s.Rows == nil || len(s.Rows) > MaxProcesses || s.SampledAt.IsZero() || now.Sub(s.SampledAt) > Expiry || s.SampledAt.After(now) {
		return Snapshot{}, ErrUnavailable
	}
	seen := make(map[uint32]bool, len(s.Rows))
	for _, v := range s.Rows {
		if v.PID == 0 || seen[v.PID] || !ValidProgram(v.Program) || v.AgeSeconds > maxNumber || v.RSSBytes != nil && *v.RSSBytes > maxNumber || v.CPUBP != nil && *v.CPUBP > maxNumber {
			return Snapshot{}, ErrUnavailable
		}
		seen[v.PID] = true
	}
	return s, nil
}
