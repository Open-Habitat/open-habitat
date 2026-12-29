package procreader

import (
	"bytes"
	"context"
	"io"
	"net"
	"os"
	"strconv"
	"testing"
	"time"
)

// Invoked after the private guest has set up the actual units and identities.
// This case never attempts to connect to a workstation's installed reader.
func TestCensusSystemdGuest(t *testing.T) {
	role := os.Getenv("OH_CENSUS_GUEST_ROLE")
	if role == "" {
		t.Skip("requires disposable systemd guest")
	}
	if os.Geteuid() == 0 {
		t.Fatal("probe must not run as root")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	alice := guestPID(t, "OH_CENSUS_ALICE")
	bob := guestPID(t, "OH_CENSUS_BOB")
	service := guestPID(t, "OH_CENSUS_SERVICE")
	for _, pid := range []uint32{alice, bob, service} {
		if role == "person" && uint32(guestPID(t, "OH_CENSUS_OWN")) == pid {
			continue
		}
		if _, err := os.ReadFile("/proc/" + strconv.FormatUint(uint64(pid), 10) + "/stat"); err == nil {
			t.Fatalf("%s gained a proc exemption", role)
		}
	}
	if role == "foreign-group" {
		c, err := (&net.Dialer{}).DialContext(ctx, "unix", Socket)
		if err != nil {
			t.Fatal("fixture did not reach gateway-group socket", err)
		}
		defer c.Close()
		_ = c.SetDeadline(time.Now().Add(time.Second))
		u := c.(*net.UnixConn)
		_, _ = io.WriteString(u, Request)
		_ = u.CloseWrite()
		if b, _ := io.ReadAll(io.LimitReader(u, MaxReply)); len(b) != 0 {
			t.Fatal("reader admitted the wrong kernel UID")
		}
		return
	}
	if role != "gateway" {
		if c, err := (&net.Dialer{}).DialContext(ctx, "unix", Socket); err == nil {
			defer c.Close()
			t.Fatal("foreign peer reached reader socket")
		}
		return
	}
	if os.Getenv("OH_CENSUS_STOPPED") == "1" {
		if _, err := Read(ctx); err == nil {
			t.Fatal("stopped reader still answered")
		}
		return
	}
	if os.Getenv("OH_CENSUS_DRIFT") == "1" {
		if _, err := Read(ctx); err == nil {
			t.Fatal("reader accepted mount drift")
		}
		return
	}
	c, err := (&net.Dialer{}).DialContext(ctx, "unix", Socket)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	_ = c.SetDeadline(time.Now().Add(2 * time.Second))
	u := c.(*net.UnixConn)
	if _, err := io.WriteString(u, Request+"canary-parameter"); err != nil {
		t.Fatal(err)
	}
	if err := u.CloseWrite(); err != nil {
		t.Fatal(err)
	}
	if b, _ := io.ReadAll(io.LimitReader(u, MaxReply)); len(b) != 0 {
		t.Fatal("reader answered input with a parameter")
	}
	c, err = (&net.Dialer{}).DialContext(ctx, "unix", Socket)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	_ = c.SetDeadline(time.Now().Add(3 * time.Second))
	u = c.(*net.UnixConn)
	if _, err := io.WriteString(u, Request); err != nil {
		t.Fatal(err)
	}
	if err := u.CloseWrite(); err != nil {
		t.Fatal(err)
	}
	b, err := io.ReadAll(io.LimitReader(u, MaxReply+1))
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(b, []byte("canary")) {
		t.Fatal("a private process name, argument or service name left the reader")
	}
	snap, err := decodeSnapshot(b, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	rows := map[uint32]Row{}
	for _, row := range snap.Rows {
		rows[row.PID] = row
	}
	if rows[alice].Program != "unknown" || rows[alice].UID != 21001 || rows[bob].Program != "sleep" || rows[bob].UID != 21002 || rows[service].Program != "sleep" || !rows[service].Service {
		t.Fatalf("incomplete guest evidence for the two people and service: %+v %+v %+v", rows[alice], rows[bob], rows[service])
	}
	if _, err := Read(ctx); err != nil {
		t.Fatal(err)
	}
}

func guestPID(t *testing.T, name string) uint32 {
	t.Helper()
	n, err := strconv.ParseUint(os.Getenv(name), 10, 32)
	if err != nil || n == 0 {
		t.Fatalf("missing synthetic PID: %s", name)
	}
	return uint32(n)
}
