//go:build linux

package msmcp

import (
	"bufio"
	"bytes"
	"encoding/json"
	"io"
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// heldFixture is a use directory as the broker makes it and a socket as
// systemd binds it, scaled to one unprivileged UID: the companion, the
// listener's peer and the person's group are all the test's own, and the
// test changes one property at a time to the wrong value.
type heldFixture struct {
	dir   string
	ln    *net.UnixListener
	hello chan Hello
}

func newHeldFixture(t *testing.T) *heldFixture {
	t.Helper()
	if os.Geteuid() == 0 {
		t.Skip("needs a nonroot UID")
	}
	dir := filepath.Join(shortDir(t), "p")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(dir, os.ModeSetgid|0750); err != nil {
		t.Fatal(err)
	}
	sock := filepath.Join(dir, socketName)
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: sock, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(sock, 0660); err != nil {
		t.Fatal(err)
	}
	f := &heldFixture{dir: dir, ln: ln, hello: make(chan Hello, 4)}
	t.Cleanup(func() { ln.Close() })
	go func() {
		for {
			c, err := ln.AcceptUnix()
			if err != nil {
				return
			}
			go func() {
				defer c.Close()
				r := bufio.NewReader(c)
				h, err := readHello(r)
				if err != nil {
					return
				}
				f.hello <- h
				line, err := r.ReadBytes('\n')
				if err != nil {
					return
				}
				_, _ = c.Write(line)
			}()
		}
	}()
	own := os.Geteuid()
	resolve := ResolveHeld
	ResolveHeld = func() (HeldEndpoint, error) {
		return HeldEndpoint{Dir: dir, GroupID: os.Getgid(), CompanionUID: own, PeerUID: own}, nil
	}
	t.Cleanup(func() { ResolveHeld = resolve })
	return f
}

func runHeld(t *testing.T, input string) (int, string, string) {
	t.Helper()
	var out, stderr bytes.Buffer
	done := make(chan int, 1)
	go func() {
		done <- Command([]string{"microsoft", "--account", "person@example.test~00000000-0000-4000-8000-000000000001", "--area", "files", "--held"}, bytes.NewReader([]byte(input)), &out, &stderr)
	}()
	select {
	case code := <-done:
		return code, out.String(), stderr.String()
	case <-time.After(15 * time.Second):
		t.Fatal("held relay did not end")
		return 0, "", ""
	}
}

func TestHeldRelayReachesOnlyTheCompanionSocket(t *testing.T) {
	f := newHeldFixture(t)
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "pi:0123abc")
	in, input := io.Pipe()
	output, out := io.Pipe()
	defer output.Close()
	var stderr bytes.Buffer
	done := make(chan int, 1)
	go func() {
		done <- Command([]string{"microsoft", "--account", "person@example.test~00000000-0000-4000-8000-000000000001", "--area", "files", "--held"}, in, out, &stderr)
		out.Close()
	}()
	request := "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}\n"
	go func() { _, _ = io.WriteString(input, request) }()
	line, err := bufio.NewReader(output).ReadString('\n')
	if err != nil || line != request {
		t.Fatalf("relayed %q %v", line, err)
	}
	input.Close()
	select {
	case code := <-done:
		if code != 0 || stderr.Len() != 0 {
			t.Fatalf("exit %d: %s", code, &stderr)
		}
	case <-time.After(10 * time.Second):
		t.Fatal("held relay did not end on stdin EOF")
	}
	select {
	case h := <-f.hello:
		if h.Account != "person@example.test~00000000-0000-4000-8000-000000000001" || h.Area != "files" || h.Conversation != "pi:0123abc" || h.Provider != "microsoft" {
			t.Fatalf("hello %+v", h)
		}
	default:
		t.Fatal("no hello reached the companion")
	}
}

// Each wrong property refuses the connection before a byte is sent, and the
// daemon's own endpoint, serving in the person's home, is never tried in its
// place.
func TestHeldRelayRefusesAnythingButTheBoundSocket(t *testing.T) {
	own := os.Geteuid()
	cases := map[string]func(t *testing.T, f *heldFixture){
		"directory without setgid": func(t *testing.T, f *heldFixture) { must(t, os.Chmod(f.dir, 0750)) },
		"directory writable by the group": func(t *testing.T, f *heldFixture) {
			must(t, os.Chmod(f.dir, os.ModeSetgid|0770))
		},
		"directory of another owner": func(t *testing.T, f *heldFixture) {
			ResolveHeld = func() (HeldEndpoint, error) {
				return HeldEndpoint{Dir: f.dir, GroupID: os.Getgid(), CompanionUID: own + 1, PeerUID: own}, nil
			}
		},
		"directory of another group": func(t *testing.T, f *heldFixture) {
			ResolveHeld = func() (HeldEndpoint, error) {
				return HeldEndpoint{Dir: f.dir, GroupID: os.Getgid() + 1, CompanionUID: own, PeerUID: own}, nil
			}
		},
		"world-writable socket": func(t *testing.T, f *heldFixture) {
			must(t, os.Chmod(filepath.Join(f.dir, socketName), 0666))
		},
		"socket of another owner": func(t *testing.T, f *heldFixture) {
			ResolveHeld = func() (HeldEndpoint, error) {
				return HeldEndpoint{Dir: f.dir, GroupID: os.Getgid(), CompanionUID: own, PeerUID: own + 1}, nil
			}
		},
		"symlinked socket": func(t *testing.T, f *heldFixture) {
			sock := filepath.Join(f.dir, socketName)
			must(t, os.Rename(sock, filepath.Join(f.dir, "real.sock")))
			must(t, os.Symlink("real.sock", sock))
		},
		"symlinked directory": func(t *testing.T, f *heldFixture) {
			link := filepath.Join(filepath.Dir(f.dir), "link")
			must(t, os.Symlink(f.dir, link))
			ResolveHeld = func() (HeldEndpoint, error) {
				return HeldEndpoint{Dir: link, GroupID: os.Getgid(), CompanionUID: own, PeerUID: own}, nil
			}
		},
		"no socket": func(t *testing.T, f *heldFixture) { must(t, os.Remove(filepath.Join(f.dir, socketName))) },
	}
	for name, change := range cases {
		t.Run(name, func(t *testing.T) {
			f := newHeldFixture(t)
			home := shortDir(t)
			t.Setenv("HOME", home)
			// A listener where the daemon's endpoint is, counting who
			// reaches it.
			must(t, os.MkdirAll(filepath.Dir(SocketPath(home)), 0700))
			daemon, err := net.ListenUnix("unix", &net.UnixAddr{Name: SocketPath(home), Net: "unix"})
			must(t, err)
			defer daemon.Close()
			reached := make(chan struct{}, 1)
			go func() {
				if c, err := daemon.Accept(); err == nil {
					reached <- struct{}{}
					c.Close()
				}
			}()
			change(t, f)
			code, out, stderr := runHeld(t, "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}\n")
			var e struct {
				Error struct{ Code string } `json:"error"`
			}
			if code != 2 || out != "" || json.Unmarshal([]byte(stderr), &e) != nil || e.Error.Code != "companion_unavailable" {
				t.Fatalf("exit %d out %q err %q", code, out, stderr)
			}
			select {
			case h := <-f.hello:
				t.Fatalf("a refused socket received %+v", h)
			default:
			}
			select {
			case <-reached:
				t.Fatal("the held relay fell back to the daemon's endpoint")
			default:
			}
		})
	}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

// shortDir keeps socket paths under the kernel's limit: a subtest's
// TempDir carries its whole name.
func shortDir(t *testing.T) string {
	t.Helper()
	d, err := os.MkdirTemp("", "h")
	must(t, err)
	t.Cleanup(func() { os.RemoveAll(d) })
	return d
}
