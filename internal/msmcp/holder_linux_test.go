//go:build linux

package msmcp

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"maps"
	"net"
	"os"
	"path/filepath"
	"slices"
	"strconv"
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

// A holder's child runs under the holder's own account, so a host path
// never reaches it: download-bytes-to-file is listed as a byte transfer
// (with outputPath, for the relay) and runs as the native download-bytes
// with the Graph target alone; a call that still carries a path, or any
// other argument, is refused before the native server sees it.
func TestHolderRunsTransfersWithoutAHostPath(t *testing.T) {
	h := startHolder(t)
	files := h.dialHello(Hello{Provider: "microsoft", Account: "a@example.test", Area: "files"})
	files.request(1, "tools/list", map[string]any{})
	list := files.next(10 * time.Second)
	names := toolNames(t, list)
	if !slices.Contains(names, TransferTool) || !slices.Contains(names, "download-bytes") || slices.Contains(names, "upload-attachment-from-file") {
		t.Fatalf("holder listing: %v", names)
	}
	var tools struct {
		Tools []struct {
			Name   string `json:"name"`
			Schema struct {
				Properties map[string]json.RawMessage `json:"properties"`
				Required   []string                   `json:"required"`
			} `json:"inputSchema"`
		} `json:"tools"`
	}
	json.Unmarshal(list["result"], &tools)
	for _, tool := range tools.Tools {
		if tool.Name != TransferTool {
			continue
		}
		props := slices.Sorted(maps.Keys(tool.Schema.Properties))
		if !slices.Equal(props, []string{"accept", "outputPath", "target"}) || !slices.Equal(tool.Schema.Required, []string{"target", "outputPath"}) {
			t.Fatalf("transfer schema: %v %v", props, tool.Schema.Required)
		}
	}
	for i, args := range []map[string]any{
		{"target": "/me/photo/$value", "outputPath": "/var/lib/oh-secrets/x/microsoft/.token-cache.json"},
		{"target": "/me/photo/$value", "fileName": "x"},
		{"target": "/me/photo/$value", "tag": "path"},
		{"outputPath": "/tmp/x"},
	} {
		if m := files.call(10+i, TransferTool, args); errMessage(m) != errTransferArgs.Message {
			t.Fatalf("transfer %v: %s %s", args, m["error"], m["result"])
		}
	}
	if m := files.call(20, TransferTool, map[string]any{"target": "/drives/d/items/i/content", "accept": "application/pdf"}); m["result"] == nil {
		t.Fatalf("transfer refused: %s", m["error"])
	}
	params := strings.Join(h.lines("params"), "\n")
	if strings.Contains(params, "outputPath") || strings.Contains(params, "oh-secrets") || strings.Contains(params, TransferTool) {
		t.Fatalf("a host path or the host-path tool reached the native server: %s", params)
	}
	if !strings.Contains(params, `{"arguments":{"accept":"application/pdf","target":"/drives/d/items/i/content"},"name":"download-bytes"}`) {
		t.Fatalf("native call: %s", params)
	}
	// Mail has no download-bytes of its own: only the transfer reaches it.
	mail := h.dialHello(Hello{Provider: "microsoft", Account: "a@example.test", Area: "mail"})
	mail.request(1, "tools/list", map[string]any{})
	if names := toolNames(t, mail.next(10*time.Second)); !slices.Contains(names, TransferTool) || slices.Contains(names, "download-bytes") {
		t.Fatalf("mail listing: %v", names)
	}
	if m := mail.call(2, "download-bytes", map[string]any{"target": "/x"}); errMessage(m) != errUnknownTool.Message {
		t.Fatalf("mail ran download-bytes: %s", m["result"])
	}
}

// The held relay writes a transfer's bytes as the person, to the path it
// kept, and answers like the native tool; it never replaces a file, and a
// native error or a withdrawn call writes nothing.
func TestHeldRelayWritesTransfers(t *testing.T) {
	h := startHolder(t)
	conn, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: h.sock, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	hello, _ := json.Marshal(Hello{Version: helloVersion, Provider: "microsoft", Account: "a@example.test", Area: "mail", Conversation: "c1"})
	conn.Write(append(hello, '\n'))
	inR, inW := io.Pipe()
	outR, outW := io.Pipe()
	go pipeHeld(conn, inR, outW)
	t.Cleanup(func() { inW.Close(); conn.Close() })
	got := make(chan map[string]json.RawMessage, 16)
	go func() {
		r := bufio.NewReader(outR)
		for {
			line, err := readLine(r, maxRelayLine)
			if err != nil {
				close(got)
				return
			}
			var m map[string]json.RawMessage
			json.Unmarshal(line, &m)
			got <- m
		}
	}()
	call := func(id int, args map[string]any) map[string]json.RawMessage {
		t.Helper()
		b, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": id, "method": "tools/call", "params": map[string]any{"name": TransferTool, "arguments": args}})
		inW.Write(append(b, '\n'))
		select {
		case m := <-got:
			return m
		case <-time.After(90 * time.Second):
			t.Fatal("no answer")
		}
		return nil
	}
	dir := t.TempDir()
	out := filepath.Join(dir, "a.pdf")
	m := call(1, map[string]any{"target": "/me/messages/m/attachments/a/$value", "outputPath": out})
	var receipt struct {
		Path    string `json:"path"`
		Type    string `json:"contentType"`
		Written int    `json:"bytesWritten"`
	}
	if json.Unmarshal([]byte(text(t, m)), &receipt) != nil || receipt.Path != out || receipt.Type != "application/pdf" || receipt.Written != len("/me/messages/m/attachments/a/$value") {
		t.Fatalf("receipt: %s", m["result"])
	}
	if b, err := os.ReadFile(out); err != nil || string(b) != "/me/messages/m/attachments/a/$value" {
		t.Fatalf("written: %q %v", b, err)
	}
	if st, _ := os.Stat(out); st.Mode().Perm() != 0600 {
		t.Fatalf("mode %v", st.Mode())
	}
	// An existing file is refused before anything is asked.
	before := len(h.lines("calls"))
	if m := call(2, map[string]any{"target": "/other", "outputPath": out}); !strings.Contains(text(t, m), "already exists") {
		t.Fatalf("replaced: %s", m["result"])
	}
	if b, _ := os.ReadFile(out); string(b) != "/me/messages/m/attachments/a/$value" || len(h.lines("calls")) != before {
		t.Fatal("an existing file was replaced or the call was sent")
	}
	// A link where the file would go is not followed.
	link := filepath.Join(dir, "link")
	os.Symlink(filepath.Join(dir, "elsewhere"), link)
	if m := call(3, map[string]any{"target": "/x", "outputPath": link}); !strings.Contains(text(t, m), "already exists") {
		t.Fatalf("link: %s", m["result"])
	}
	if _, err := os.Lstat(filepath.Join(dir, "elsewhere")); err == nil {
		t.Fatal("followed a link")
	}
	for i, args := range []map[string]any{
		{"target": "/x", "outputPath": "relative.pdf"},
		{"target": "/x"},
	} {
		if m := call(4+i, args); !strings.Contains(text(t, m), "outputPath") {
			t.Fatalf("%v: %s", args, m["result"])
		}
	}
	if m := call(6, map[string]any{"target": "/x", "outputPath": filepath.Join(dir, "no", "such.pdf")}); !strings.Contains(text(t, m), "parent directory") {
		t.Fatalf("missing parent: %s", m["result"])
	}
	// The native error passes as it is and writes nothing.
	missing := filepath.Join(dir, "missing.pdf")
	if m := call(7, map[string]any{"target": "/missing", "outputPath": missing}); !strings.Contains(text(t, m), "not found") {
		t.Fatalf("native error: %s", m["result"])
	}
	if _, err := os.Lstat(missing); err == nil {
		t.Fatal("a failed fetch wrote a file")
	}
	// Past the bound, nothing is written.
	big := filepath.Join(dir, "big.bin")
	if m := call(8, map[string]any{"target": "/size/" + strconv.Itoa(MaxTransfer+1), "outputPath": big}); !strings.Contains(text(t, m), "larger than") {
		t.Fatalf("over the bound: %s", m["result"])
	}
	if _, err := os.Lstat(big); err == nil {
		t.Fatal("an over-bound transfer wrote a file")
	}
	// Other calls pass unchanged.
	b, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 9, "method": "tools/call", "params": map[string]any{"name": "list-mail-folders", "arguments": map[string]any{"tag": "t"}}})
	inW.Write(append(b, '\n'))
	if m := <-got; text(t, m) != "a@example.test:list-mail-folders:t" {
		t.Fatalf("plain call: %s", m["result"])
	}
}

// The relay reads the holder's answer strictly: damaged or mislabelled
// content, a length that does not match, or a withdrawn call writes
// nothing.
func TestHeldRelayRefusesDamagedTransfers(t *testing.T) {
	dir := t.TempDir()
	var out bytes.Buffer
	p := &heldPipe{out: &out, paths: map[string]string{}, gone: map[string]bool{}}
	answer := func(body string) string {
		t.Helper()
		out.Reset()
		path := filepath.Join(dir, "f")
		os.Remove(path)
		req, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": map[string]any{"name": TransferTool, "arguments": map[string]any{"target": "/x", "outputPath": path}}})
		if fwd, ok := p.upstream(req); !ok || strings.Contains(string(fwd), "outputPath") {
			t.Fatalf("forwarded %s", fwd)
		}
		text, _ := json.Marshal(body)
		line := []byte(`{"jsonrpc":"2.0","id":1,"result":{"content":[{"type":"text","text":` + string(text) + `}]}}`)
		if back, ok := p.downstream(line); ok {
			out.Write(back)
		}
		if _, err := os.Lstat(path); err == nil {
			return "written"
		}
		return out.String()
	}
	for _, body := range []string{
		`{"encoding":"base64","contentBytes":"!!!"}`,
		`{"encoding":"utf8","contentBytes":"aGk="}`,
		`{"encoding":"base64","contentLength":5,"contentBytes":"aGk="}`,
		`not json`,
	} {
		if got := answer(body); got == "written" || !strings.Contains(got, "isError") {
			t.Fatalf("%s: %s", body, got)
		}
	}
	if got := answer(`{"encoding":"base64","contentLength":2,"contentBytes":"aGk="}`); got != "written" {
		t.Fatalf("valid content: %s", got)
	}
	// Withdrawn before the answer: nothing is written or answered.
	out.Reset()
	path := filepath.Join(dir, "w")
	req, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": "w", "method": "tools/call", "params": map[string]any{"name": TransferTool, "arguments": map[string]any{"target": "/x", "outputPath": path}}})
	p.upstream(req)
	p.upstream([]byte(`{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":"w"}}`))
	if len(p.paths) != 0 {
		t.Fatal("a withdrawn transfer kept its path")
	}
	if back, ok := p.downstream([]byte(`{"jsonrpc":"2.0","id":"w","result":{"content":[{"type":"text","text":"{\"encoding\":\"base64\",\"contentBytes\":\"aGk=\"}"}]}}`)); ok || back != nil || out.Len() != 0 {
		t.Fatalf("withdrawn answered: %s %s", back, out.String())
	}
	if _, err := os.Lstat(path); err == nil {
		t.Fatal("a withdrawn transfer wrote a file")
	}
}

func TestDaemonOffersHostPathTools(t *testing.T) {
	own := startHarness(t, Options{}).dial("a@example.test", "files")
	own.request(1, "tools/list", map[string]any{})
	if names := toolNames(t, own.next(10*time.Second)); !slices.Contains(names, "download-bytes-to-file") {
		t.Fatalf("daemon listing: %v", names)
	}
}
