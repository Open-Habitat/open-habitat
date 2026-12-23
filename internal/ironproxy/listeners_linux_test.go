//go:build linux

package ironproxy

import (
	"context"
	"errors"
	"net"
	"os"
	"os/exec"
	"testing"
	"time"
)

func listen(t *testing.T) (net.Listener, string) {
	t.Helper()
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { l.Close() })
	return l, l.Addr().String()
}

// stranger is a live process other than the one being checked.
func stranger(t *testing.T) int {
	t.Helper()
	c := exec.Command("sleep", "60")
	if err := c.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = c.Process.Kill(); _ = c.Wait() })
	return c.Process.Pid
}

func TestCheckListenersAcceptsOwnListeners(t *testing.T) {
	_, a := listen(t)
	_, b := listen(t)
	if err := checkListeners(os.Getpid(), a, b); err != nil {
		t.Fatal(err)
	}
}

func TestCheckListenersRefusesPortHeldByAnotherProcess(t *testing.T) {
	_, a := listen(t)
	_, b := listen(t)
	// The listeners belong to this test process, so judged as the owner
	// being some other process they are someone else's.
	if err := checkListeners(stranger(t), a, b); !errors.Is(err, ErrPortTaken) {
		t.Fatalf("a held port must be refused, not waited for: %v", err)
	}
	if err := awaitListeners(context.Background(), stranger(t), nil, 10*time.Second, a); !errors.Is(err, ErrPortTaken) {
		t.Fatalf("got %v", err)
	}
}

func TestCheckListenersRefusesWildcardListenerOnSamePort(t *testing.T) {
	l, err := net.Listen("tcp", "0.0.0.0:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	_, port, _ := net.SplitHostPort(l.Addr().String())
	if err := checkListeners(stranger(t), "127.0.0.1:"+port); !errors.Is(err, ErrPortTaken) {
		t.Fatalf("got %v", err)
	}
}

func TestAwaitListenersWaitsForIronAndGivesUp(t *testing.T) {
	l, addr := listen(t)
	l.Close()
	// Nobody listens: waits out the time, reporting that iron is not there.
	err := awaitListeners(context.Background(), os.Getpid(), nil, 200*time.Millisecond, addr)
	if !errors.Is(err, errNotListening) {
		t.Fatalf("got %v", err)
	}
	// iron that has exited ends the wait early.
	exited := make(chan struct{})
	close(exited)
	if err := awaitListeners(context.Background(), os.Getpid(), exited, 10*time.Second, addr); err == nil {
		t.Fatal("exited iron accepted")
	}
	// A listener appearing during the wait is accepted.
	l2, err := net.Listen("tcp", addr)
	if err != nil {
		t.Skip("port reused")
	}
	defer l2.Close()
	if err := awaitListeners(context.Background(), os.Getpid(), nil, time.Second, addr); err != nil {
		t.Fatal(err)
	}
}

func TestPrepareDoesNotPublishAddresses(t *testing.T) {
	dir := Dir(t.TempDir() + "/iron")
	must(t, os.MkdirAll(string(dir), 0770))
	if err := dir.writeFile(dir.listen(), []byte(`{"tunnel":"127.0.0.1:9","management":"127.0.0.1:8"}`)); err != nil {
		t.Fatal(err)
	}
	_, addrs, err := Prepare(context.Background(), dir, "", func(_ context.Context, out string) error {
		must(t, dir.writeFile(dir.caCert(), []byte("c")))
		return dir.writeFile(dir.caKey(), []byte("k"))
	})
	if err != nil || addrs.Tunnel == "" || addrs.Management == "" {
		t.Fatal(addrs, err)
	}
	if _, err := dir.listenAddrs(); err == nil {
		t.Fatal("addresses published before iron's listeners were verified, or stale ones kept")
	}
}
