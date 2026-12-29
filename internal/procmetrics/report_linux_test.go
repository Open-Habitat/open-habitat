package procmetrics

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestReportRejectsPrivateFieldsBadKindsAndOversize(t *testing.T) {
	now := time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC)
	boot := "00000000-0000-4000-8000-000000000001"
	report := Report{Version: 1, Subject: "42", Boot: boot, At: now, Rows: []Row{{PID: 321, Start: 1, Kind: Conversation, Group: 3}}}
	marshal := func(r Report) []byte {
		t.Helper()
		b, err := json.Marshal(r)
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	if _, ok := Decode(marshal(report), now, boot); !ok {
		t.Fatal("normal report refused")
	}
	b := marshal(report)
	for _, v := range [][]byte{
		[]byte(fmt.Sprintf(`{"command":"canary",%s`, b[1:])),
		[]byte(fmt.Sprintf(`%s,"title":"canary"}`, b[:len(b)-1])),
		make([]byte, MaxPacket+1),
	} {
		if _, ok := Decode(v, now, boot); ok {
			t.Fatal("unexpected report accepted")
		}
	}
	if _, ok := Decode(b, now.Add(Window+time.Nanosecond), boot); ok {
		t.Fatal("late report accepted")
	}
	report.Rows = append(report.Rows, report.Rows[0])
	if _, ok := Decode(marshal(report), now, boot); ok {
		t.Fatal("duplicate PID accepted")
	}
}

func TestReportUsesKernelDatagramCredential(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("reports deliberately reject root")
	}
	address := &net.UnixAddr{Name: filepath.Join(t.TempDir(), "report.sock"), Net: "unixgram"}
	l, err := net.ListenUnixgram("unixgram", address)
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	_ = l.SetReadDeadline(time.Now().Add(time.Second))
	raw, err := l.SyscallConn()
	if err != nil {
		t.Fatal(err)
	}
	var setup error
	if err := raw.Control(func(fd uintptr) { setup = unix.SetsockoptInt(int(fd), unix.SOL_SOCKET, unix.SO_PASSCRED, 1) }); err != nil || setup != nil {
		t.Fatalf("credentials setup: %v %v", err, setup)
	}
	sender := &net.UnixAddr{Name: filepath.Join(filepath.Dir(address.Name), "sender.sock"), Net: "unixgram"}
	c, err := net.ListenUnixgram("unixgram", sender)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	buffer := make([]byte, 64)
	control := make([]byte, unix.CmsgSpace(unix.SizeofUcred)+unix.CmsgSpace(4*16))
	f, err := os.Open("/dev/null")
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	if _, _, err := c.WriteMsgUnix([]byte("fd"), unix.UnixRights(int(f.Fd())), address); err != nil {
		t.Fatal(err)
	}
	if n, uid, err := Receive(l, buffer, control); n != 0 || uid != 0 || err != nil {
		t.Fatalf("descriptor-bearing packet accepted: %d %d %v", n, uid, err)
	}
	if _, err := c.WriteToUnix([]byte("ok"), address); err != nil {
		t.Fatal(err)
	}
	if n, uid, err := Receive(l, buffer, control); n != 2 || uid != uint32(os.Geteuid()) || err != nil {
		t.Fatalf("kernel UID not verified: %d %d %v", n, uid, err)
	}
}
