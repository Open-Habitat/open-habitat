//go:build linux

package msmcp

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

// holderHarness serves the slot as the companion does: on a listener of its
// own, for a person whose UID is not the holder's, with every guarded call
// decided in the ledger. An unprivileged test cannot connect as another UID,
// so the accepted peer's UID is replaced with the person's; a test that
// clears it connects as the holder itself.
type holderHarness struct {
	*harness
	ledger *Ledger
	sock   string
}

func startHolder(t *testing.T) *holderHarness {
	t.Helper()
	person := os.Geteuid() + 1
	peerUIDOverride.Store(&person)
	t.Cleanup(func() { peerUIDOverride.Store(nil) })
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	h := &harness{t: t, dir: dir, accounts: map[string]string{"a@example.test": ""}, done: make(chan struct{})}
	resolve := func(account string) (Binding, error) {
		h.mu.Lock()
		extra, ok := h.accounts[account]
		h.mu.Unlock()
		if !ok {
			return Binding{}, errors.New("unknown account")
		}
		return Binding{Account: account, Key: account + "\x00" + extra, Path: exe, Env: []string{"FAKE_MCP_DIR=" + dir, "FAKE_ACCOUNT=" + account + extra, "PATH=/usr/bin:/bin"}, Dir: dir}, nil
	}
	l := NewLedger(time.Minute, 8)
	h.srv = NewServer(resolve, Options{Stop: 300 * time.Millisecond, Approve: l.Approve})
	sock := filepath.Join(t.TempDir(), "m.sock")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: sock, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	h.stop = cancel
	go func() {
		defer close(h.done)
		if err := h.srv.ServeHolder(ctx, ln, person); err != nil {
			t.Error(err)
		}
	}()
	t.Cleanup(h.close)
	<-h.srv.Serving()
	return &holderHarness{harness: h, ledger: l, sock: sock}
}

// dialHello connects with an exact hello line, as a relay of the person
// would, and returns a client over it.
func (h *holderHarness) dialHello(hello Hello) *mcpClient {
	h.t.Helper()
	hello.Version = helloVersion
	line, _ := json.Marshal(hello)
	conn, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: h.sock, Net: "unix"})
	if err != nil {
		h.t.Fatal(err)
	}
	conn.Write(append(line, '\n'))
	c := &mcpClient{t: h.t, conn: conn, got: make(chan map[string]json.RawMessage, 64)}
	go func() {
		r := bufio.NewReader(conn)
		for {
			line, err := readLine(r, 1<<20)
			if err != nil {
				close(c.got)
				return
			}
			var m map[string]json.RawMessage
			json.Unmarshal(line, &m)
			c.got <- m
		}
	}()
	h.t.Cleanup(func() { conn.Close() })
	return c
}

// A holder that could run a guarded call without the person's decision, or
// admit itself, is refused before it serves.
func TestServeHolderRefusesUnsafeConfiguration(t *testing.T) {
	ln := func() *net.UnixListener {
		l, err := net.ListenUnix("unix", &net.UnixAddr{Name: filepath.Join(t.TempDir(), "s"), Net: "unix"})
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { l.Close() })
		return l
	}
	approve := func(context.Context, Approval) error { return nil }
	other := os.Geteuid() + 1
	for name, c := range map[string]struct {
		opt    Options
		person int
		ln     *net.UnixListener
	}{
		"no approval": {Options{}, other, ln()},
		"asks judge":  {Options{Approve: approve, Asks: func(int) bool { return true }}, other, ln()},
		"own uid":     {Options{Approve: approve}, os.Geteuid(), ln()},
		"no person":   {Options{Approve: approve}, 0, ln()},
		"no listener": {Options{Approve: approve}, other, nil},
	} {
		if err := NewServer(func(string) (Binding, error) { return Binding{}, errors.New("none") }, c.opt).ServeHolder(context.Background(), c.ln, c.person); !errors.Is(err, ErrHolder) {
			t.Errorf("%s: %v", name, err)
		}
	}
}

// The holder's own UID, and anyone else who is not the person, is closed
// before the hello is read.
func TestHolderAdmitsOnlyThePerson(t *testing.T) {
	h := startHolder(t)
	peerUIDOverride.Store(nil)
	conn, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: h.sock, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	conn.Write([]byte(`{"habitat_mcp":1,"provider":"microsoft","account":"a@example.test","area":"files"}` + "\n" + `{"jsonrpc":"2.0","id":1,"method":"ping"}` + "\n"))
	conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	if n, err := conn.Read(make([]byte, 64)); n != 0 || err == nil {
		t.Fatalf("the holder's own UID was answered: %d %v", n, err)
	}
}

// A guarded call through the holder is asked in the conversation its relay
// named, runs once when that exact call is approved, and is refused at once
// from a relay that named no conversation, where nobody can be asked.
func TestHolderAsksInTheRelaysConversation(t *testing.T) {
	h := startHolder(t)
	mail := h.dialHello(Hello{Provider: "microsoft", Account: "a@example.test", Area: "mail", Conversation: "pi:conv-7"})
	mail.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "held"}})
	p := waitPending(t, h.ledger)
	if p.Conversation != "pi:conv-7" || p.Tool != "send-mail" || p.Account != "a@example.test" {
		t.Fatalf("pending: %+v", p)
	}
	d := approveOf(p)
	d.Conversation = "pi:conv-8"
	if h.ledger.Decide(d) == nil {
		t.Fatal("an approval naming another conversation was accepted")
	}
	if m := mail.next(10 * time.Second); errMessage(m) != errNotApproved.Message {
		t.Fatalf("approval for another conversation: %s", m)
	}
	mail.request(2, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "held"}})
	p = waitPending(t, h.ledger)
	if err := h.ledger.Decide(approveOf(p)); err != nil {
		t.Fatal(err)
	}
	if got := text(t, mail.next(10*time.Second)); got != "a@example.test:send-mail:held" {
		t.Fatalf("approved: %q", got)
	}
	if sends(h.harness, "held") != 1 {
		t.Fatalf("calls: %v", h.lines("calls"))
	}

	worker := h.dialHello(Hello{Provider: "microsoft", Account: "a@example.test", Area: "mail"})
	if m := worker.call(1, "send-mail", map[string]any{"tag": "unasked"}); errMessage(m) != errNotApproved.Message {
		t.Fatalf("no conversation: %s", m)
	}
	if len(h.ledger.Pending()) != 0 || sends(h.harness, "unasked") != 0 {
		t.Fatal("a call from a relay with no conversation was asked or made")
	}
	// Reads need no one.
	if got := text(t, worker.call(2, "list-mail-folders", map[string]any{"tag": "read"})); got != "a@example.test:list-mail-folders:read" {
		t.Fatalf("read: %q", got)
	}
}

// The conversation is a bounded printable routing value; anything else is
// a malformed hello and gets nothing.
func TestHelloConversationIsBounded(t *testing.T) {
	for _, bad := range []string{"pi:a b", "pi:\x01", string(make([]byte, 129))} {
		line, _ := json.Marshal(Hello{Version: helloVersion, Provider: "microsoft", Account: "a@example.test", Area: "files", Conversation: bad})
		if _, err := readHello(bufio.NewReader(bytes.NewReader(append(line, '\n')))); err == nil {
			t.Errorf("conversation %q accepted", bad)
		}
	}
	line, _ := json.Marshal(Hello{Version: helloVersion, Provider: "microsoft", Account: "a@example.test", Area: "files", Conversation: "pi:abc"})
	if h, err := readHello(bufio.NewReader(bytes.NewReader(append(line, '\n')))); err != nil || h.Conversation != "pi:abc" {
		t.Fatalf("%+v %v", h, err)
	}
}

// Re-encoding escapes HTML characters; a guarded call whose checked bytes
// outgrow what the holder can list is refused, never asked or made.
func TestHolderRefusesGuardedCallTooLargeToShow(t *testing.T) {
	h := startHolder(t)
	mail := h.dialHello(Hello{Provider: "microsoft", Account: "a@example.test", Area: "mail", Conversation: "pi:conv-7"})
	big := strings.Repeat("<", MaxApprovalParams/6+1)
	// Written by hand: json.Marshal would escape the request itself.
	mail.conn.Write([]byte(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"send-mail","arguments":{"tag":"big","body":"` + big + `"}}}` + "\n"))
	if m := mail.next(10 * time.Second); errMessage(m) != errTooLarge.Message {
		t.Fatalf("oversized: %s", errMessage(m))
	}
	if len(h.ledger.Pending()) != 0 || sends(h.harness, "big") != 0 {
		t.Fatal("an oversized guarded call was asked or made")
	}
}

// A holder's child runs under the holder's own account, so a tool that
// reads or writes a host path is neither listed nor run there, while the
// person's own daemon still offers it.
func TestHolderRefusesHostPathTools(t *testing.T) {
	h := startHolder(t)
	files := h.dialHello(Hello{Provider: "microsoft", Account: "a@example.test", Area: "files"})
	files.request(1, "tools/list", map[string]any{})
	names := toolNames(t, files.next(10*time.Second))
	if slices.Contains(names, "download-bytes-to-file") || !slices.Contains(names, "list-folder-files") {
		t.Fatalf("holder listing: %v", names)
	}
	if m := files.call(2, "download-bytes-to-file", map[string]any{"tag": "path"}); m["error"] == nil {
		t.Fatalf("host path tool ran: %s", m["result"])
	}
	if strings.Contains(strings.Join(h.lines("calls"), "\n"), "download-bytes-to-file") {
		t.Fatal("host path tool reached the native server")
	}
}

func TestDaemonOffersHostPathTools(t *testing.T) {
	own := startHarness(t, Options{}).dial("a@example.test", "files")
	own.request(1, "tools/list", map[string]any{})
	if names := toolNames(t, own.next(10*time.Second)); !slices.Contains(names, "download-bytes-to-file") {
		t.Fatalf("daemon listing: %v", names)
	}
}
