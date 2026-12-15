//go:build linux

package secrets

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"
)

// The Signal adapter is qualified offline against a scripted stand-in for
// the pinned signal-cli: each process the adapter starts connects to the
// test, reports its arguments, forwards its stdin and writes what the test
// tells it to. The replies and notifications follow the pinned 0.14.11
// jsonRpc shapes (man page signal-cli-jsonrpc(5) and the release's JSON
// schemas), including its out-of-order replies.

const (
	aliceACI = "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a01"
	bobACI   = "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a02"
	selfACI  = "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0aff"
	selfNum  = "+15550100"
)

func TestFakeSignalCLI(t *testing.T) {
	i := slices.Index(os.Args, "fake-signal-cli")
	if i < 0 || i+1 >= len(os.Args) {
		t.Skip("fake signal-cli child only")
	}
	os.Exit(fakeSignalCLI(os.Args[i+1], os.Args[i+2:]))
}

func fakeSignalCLI(ctl string, args []string) int {
	c, err := net.Dial("unix", ctl)
	if err != nil {
		return 70
	}
	b, _ := json.Marshal(args)
	fmt.Fprintf(c, "argv %s\n", b)
	go func() {
		s := bufio.NewScanner(os.Stdin)
		s.Buffer(make([]byte, 64<<10), 1<<20)
		for s.Scan() {
			fmt.Fprintf(c, "in %s\n", s.Text())
		}
		fmt.Fprintf(c, "eof\n")
	}()
	r := bufio.NewScanner(c)
	r.Buffer(make([]byte, 64<<10), 1<<20)
	for r.Scan() {
		cmd, arg, _ := strings.Cut(r.Text(), " ")
		switch cmd {
		case "out":
			os.Stdout.WriteString(arg + "\n")
		case "exit":
			n, _ := strconv.Atoi(arg)
			return n
		}
	}
	return 71
}

type fakeSignal struct {
	t    *testing.T
	ln   *net.UnixListener
	path string
}

func newFakeSignal(t *testing.T) *fakeSignal {
	t.Helper()
	path := filepath.Join(t.TempDir(), "s")
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	return &fakeSignal{t: t, ln: ln, path: path}
}

func fakeSignalPrefix(ctl string) []string {
	return []string{"-test.run=^TestFakeSignalCLI$", "--", "fake-signal-cli", ctl}
}

func (f *fakeSignal) next() *fakeProc {
	f.t.Helper()
	_ = f.ln.SetDeadline(time.Now().Add(10 * time.Second))
	c, err := f.ln.AcceptUnix()
	if err != nil {
		f.t.Fatal("signal-cli was not started", err)
	}
	f.t.Cleanup(func() { c.Close() })
	p := &fakeProc{t: f.t, c: c, r: bufio.NewReaderSize(c, 1<<20)}
	line := p.line()
	rest, ok := strings.CutPrefix(line, "argv ")
	if !ok || json.Unmarshal([]byte(rest), &p.args) != nil {
		f.t.Fatal("bad argv", line)
	}
	return p
}

func (f *fakeSignal) none(within time.Duration) {
	f.t.Helper()
	_ = f.ln.SetDeadline(time.Now().Add(within))
	if c, err := f.ln.AcceptUnix(); err == nil {
		c.Close()
		f.t.Fatal("unexpected signal-cli process")
	}
}

type fakeProc struct {
	t    *testing.T
	c    *net.UnixConn
	r    *bufio.Reader
	args []string
}

type rpcRequest struct {
	ID     int64          `json:"id"`
	Method string         `json:"method"`
	Params map[string]any `json:"params"`
}

func (p *fakeProc) line() string {
	p.t.Helper()
	_ = p.c.SetReadDeadline(time.Now().Add(10 * time.Second))
	s, err := p.r.ReadString('\n')
	if err != nil {
		p.t.Fatal("signal-cli stand-in line", err)
	}
	return strings.TrimSuffix(s, "\n")
}

func (p *fakeProc) request(method string) rpcRequest {
	p.t.Helper()
	line := p.line()
	rest, ok := strings.CutPrefix(line, "in ")
	var req rpcRequest
	if !ok || json.Unmarshal([]byte(rest), &req) != nil || req.Method != method {
		p.t.Fatalf("want %s request, got %q", method, line)
	}
	return req
}

func (p *fakeProc) eof() {
	p.t.Helper()
	if got := p.line(); got != "eof" {
		p.t.Fatalf("want stdin closed, got %q", got)
	}
}

func (p *fakeProc) out(v any) {
	p.t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		p.t.Fatal(err)
	}
	p.raw(string(b))
}

func (p *fakeProc) raw(line string) {
	p.t.Helper()
	if _, err := fmt.Fprintf(p.c, "out %s\n", line); err != nil {
		p.t.Fatal(err)
	}
}

func (p *fakeProc) reply(id int64, result any) {
	p.out(map[string]any{"jsonrpc": "2.0", "id": id, "result": result})
}

func (p *fakeProc) fail(id int64, code int, data any) {
	p.out(map[string]any{"jsonrpc": "2.0", "id": id, "error": map[string]any{"code": code, "message": "failed", "data": data}})
}

func (p *fakeProc) exit(code int) {
	p.t.Helper()
	fmt.Fprintf(p.c, "exit %d\n", code)
}

// nextSend answers the adapter's pre-dispatch check of peer (whose stored
// number is number, or none) and returns the send request that follows.
func (p *fakeProc) nextSend(peer, number string) rpcRequest {
	p.t.Helper()
	for {
		line := p.line()
		rest, ok := strings.CutPrefix(line, "in ")
		var req rpcRequest
		if !ok || json.Unmarshal([]byte(rest), &req) != nil {
			p.t.Fatalf("want a request, got %q", line)
		}
		switch req.Method {
		case "send":
			return req
		case "listContacts":
			if r, _ := req.Params["recipient"].([]any); len(r) != 1 || r[0] != peer {
				p.t.Fatal("contact check params", req.Params)
			}
			row := map[string]any{"uuid": peer, "name": "Peer", "unregistered": false}
			if number != "" {
				row["number"] = number
			}
			p.reply(req.ID, []any{row})
		case "getUserStatus":
			if r, _ := req.Params["recipient"].([]any); len(r) != 1 || r[0] != number {
				p.t.Fatal("status check params", req.Params)
			}
			p.reply(req.ID, []any{map[string]any{"recipient": number, "number": number, "uuid": peer, "isRegistered": true}})
		default:
			p.t.Fatalf("unexpected %s request", req.Method)
		}
	}
}

func (p *fakeProc) has(args ...string) bool {
	for _, a := range args {
		if !slices.Contains(p.args, a) {
			return false
		}
	}
	return true
}

// adapterHarness runs one adapter in-process with the companion's pipes.
type adapterHarness struct {
	t      *testing.T
	in     *io.PipeWriter
	frames chan adapterFrame
	done   chan int
}

func startTestAdapter(t *testing.T, fs *fakeSignal, dir string, refresh time.Duration) *adapterHarness {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	inR, inW := io.Pipe()
	outR, outW := io.Pipe()
	a := &signalAdapter{cli: exe, prefix: fakeSignalPrefix(fs.path), version: signalCLIVersion, dir: dir, in: inR, out: outW, refresh: refresh}
	h := &adapterHarness{t: t, in: inW, frames: make(chan adapterFrame, 64), done: make(chan int, 1)}
	go func() {
		code := a.run()
		outW.Close()
		h.done <- code
	}()
	go func() {
		defer close(h.frames)
		s := bufio.NewScanner(outR)
		for s.Scan() {
			var f adapterFrame
			if json.Unmarshal(s.Bytes(), &f) != nil {
				t.Error("adapter wrote a non-frame", s.Text())
				return
			}
			h.frames <- f
		}
	}()
	t.Cleanup(func() {
		inW.Close()
		select {
		case <-h.done:
		case <-time.After(10 * time.Second):
		}
	})
	return h
}

func (h *adapterHarness) send(f adapterFrame) {
	h.t.Helper()
	b, _ := json.Marshal(f)
	if _, err := h.in.Write(append(b, '\n')); err != nil {
		h.t.Fatal(err)
	}
}

func (h *adapterHarness) next() adapterFrame {
	h.t.Helper()
	select {
	case f, ok := <-h.frames:
		if !ok {
			h.t.Fatal("adapter output ended")
		}
		return f
	case <-time.After(10 * time.Second):
		h.t.Fatal("no frame from adapter")
	}
	return adapterFrame{}
}

func (h *adapterHarness) exit() int {
	h.t.Helper()
	return h.exitWithin(10 * time.Second)
}

func (h *adapterHarness) exitWithin(d time.Duration) int {
	h.t.Helper()
	select {
	case code := <-h.done:
		h.done <- code
		return code
	case <-time.After(d):
		h.t.Fatal("adapter did not exit")
	}
	return -1
}

func (h *adapterHarness) quiet(within time.Duration) {
	h.t.Helper()
	select {
	case f, ok := <-h.frames:
		if ok {
			h.t.Fatalf("unexpected frame %+v", f)
		}
	case <-time.After(within):
	}
}

func privateTestDir(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.Chmod(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	return dir
}

func TestSignalAdapterLinksIntoStage(t *testing.T) {
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h := startTestAdapter(t, fs, dir, time.Hour)
	h.send(adapterFrame{Op: "link", DeviceName: deviceName})
	p := fs.next()
	if !p.has("-d", dir, "jsonRpc", "--receive-mode=manual") || slices.Contains(p.args, "-a") || slices.Contains(p.args, "register") {
		t.Fatal("link must use multi-account jsonRpc in the stage, never registration", p.args)
	}
	start := p.request("startLink")
	uri := "sgnl://linkdevice?uuid=fixture&pub_key=fixture"
	p.reply(start.ID, map[string]any{"deviceLinkUri": uri})
	if f := h.next(); f.Event != "pairing" || f.Pairing != uri {
		t.Fatal("pairing", f)
	}
	finish := p.request("finishLink")
	if finish.Params["deviceLinkUri"] != uri || finish.Params["deviceName"] != deviceName {
		t.Fatal("finishLink params", finish.Params)
	}
	p.reply(finish.ID, map[string]any{"number": selfNum, "aci": strings.ToUpper(selfACI)})
	// signal-cli is stopped gracefully before the link is reported, so the
	// account is on disk when the companion moves the directory. The pinned
	// native build ends a closed stdin with status 99.
	p.eof()
	h.quiet(100 * time.Millisecond)
	p.exit(99)
	if f := h.next(); f.Event != "linked" || f.Account != selfACI {
		t.Fatal("linked", f)
	}
	if b, err := os.ReadFile(filepath.Join(dir, signalPinMark)); err != nil || string(b) != signalCLIVersion+"\n" {
		t.Fatal("pin mark", string(b), err)
	}
	h.in.Close()
	if code := h.exit(); code != 0 {
		t.Fatal("exit", code)
	}
}

func TestSignalAdapterLinkRefusesForeignPairing(t *testing.T) {
	for name, uri := range map[string]string{
		"other scheme": "https://example.invalid/link",
		"whitespace":   "sgnl://linkdevice?uuid=a b",
		"control":      "sgnl://linkdevice?uuid=a\x1b",
	} {
		t.Run(name, func(t *testing.T) {
			fs := newFakeSignal(t)
			h := startTestAdapter(t, fs, privateTestDir(t), time.Hour)
			h.send(adapterFrame{Op: "link", DeviceName: deviceName})
			p := fs.next()
			p.reply(p.request("startLink").ID, map[string]any{"deviceLinkUri": uri})
			if code := h.exit(); code != 1 {
				t.Fatal("exit", code)
			}
			if f, ok := <-h.frames; ok {
				t.Fatal("frame after refusal", f)
			}
		})
	}
}

func TestSignalAdapterRefusesUnknownOpening(t *testing.T) {
	fs := newFakeSignal(t)
	h := startTestAdapter(t, fs, privateTestDir(t), time.Hour)
	h.send(adapterFrame{Op: "send", ID: 1, Account: selfACI, Peer: aliceACI, Text: "hi"})
	if code := h.exit(); code != 2 {
		t.Fatal("exit", code)
	}
	fs.none(100 * time.Millisecond)
}

// probeReply answers the adapter's listAccounts run.
func probeReply(t *testing.T, fs *fakeSignal, dir string, accounts any, code int) {
	t.Helper()
	p := fs.next()
	if !p.has("-d", dir, "-o", "json", "listAccounts") {
		t.Fatal("probe args", p.args)
	}
	if accounts != nil {
		p.out(accounts)
	}
	p.exit(code)
}

func TestSignalAdapterUnlinkedStateNeedsRelink(t *testing.T) {
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h := startTestAdapter(t, fs, dir, time.Hour)
	h.send(adapterFrame{Op: "run"})
	// signal-cli lists only registered accounts; one the phone removed is
	// recorded as unregistered and disappears.
	probeReply(t, fs, dir, []any{}, 0)
	if f := h.next(); f.Event != "lost" || f.Reason != "relink" {
		t.Fatal("lost", f)
	}
	fs.none(100 * time.Millisecond)
}

func TestSignalAdapterProbeFailureIsTransient(t *testing.T) {
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h := startTestAdapter(t, fs, dir, time.Hour)
	h.send(adapterFrame{Op: "run"})
	// No network while signal-cli checks the account: exit 3, no verdict.
	probeReply(t, fs, dir, nil, 3)
	if code := h.exit(); code != 1 {
		t.Fatal("exit", code)
	}
	if f, ok := <-h.frames; ok {
		t.Fatal("a transient failure produced a frame", f)
	}
}

func TestSignalAdapterPinDrift(t *testing.T) {
	t.Run("state from a newer signal-cli is relinked, not downgraded", func(t *testing.T) {
		fs := newFakeSignal(t)
		dir := privateTestDir(t)
		if err := writePinMark(dir, "0.15.0"); err != nil {
			t.Fatal(err)
		}
		h := startTestAdapter(t, fs, dir, time.Hour)
		h.send(adapterFrame{Op: "run"})
		if f := h.next(); f.Event != "lost" || f.Reason != "relink" {
			t.Fatal("lost", f)
		}
		fs.none(100 * time.Millisecond)
	})
	t.Run("unreadable mark is uncertain state", func(t *testing.T) {
		fs := newFakeSignal(t)
		dir := privateTestDir(t)
		if err := os.WriteFile(filepath.Join(dir, signalPinMark), []byte("latest\n"), 0o600); err != nil {
			t.Fatal(err)
		}
		h := startTestAdapter(t, fs, dir, time.Hour)
		h.send(adapterFrame{Op: "run"})
		if f := h.next(); f.Event != "lost" {
			t.Fatal("lost", f)
		}
	})
	t.Run("state from an older signal-cli is opened and re-marked", func(t *testing.T) {
		fs := newFakeSignal(t)
		dir := privateTestDir(t)
		if err := writePinMark(dir, "0.14.10"); err != nil {
			t.Fatal(err)
		}
		h := startTestAdapter(t, fs, dir, time.Hour)
		h.send(adapterFrame{Op: "run"})
		probeReply(t, fs, dir, []any{map[string]any{"number": nil, "aci": selfACI}}, 0)
		p := fs.next()
		if !p.has("-a", selfACI) {
			t.Fatal("session args", p.args)
		}
		if b, _ := os.ReadFile(filepath.Join(dir, signalPinMark)); string(b) != signalCLIVersion+"\n" {
			t.Fatal("mark not raised", string(b))
		}
		p.exit(1)
		if code := h.exit(); code != 1 {
			t.Fatal("exit", code)
		}
	})
}

func contactsFixture() []any {
	return []any{
		map[string]any{"uuid": strings.ToUpper(aliceACI), "number": "+15550101", "name": "Alice", "nickName": "Nickname", "profile": map[string]any{"givenName": "Profile Name"}, "isBlocked": false, "isHidden": false, "unregistered": false, "isArchived": false, "messageExpirationTime": 0, "profileSharing": true},
		map[string]any{"uuid": bobACI, "number": nil, "name": nil, "nickName": "", "profile": map[string]any{"givenName": "Bob", "familyName": "‮B"}, "profileSharing": true, "isBlocked": false, "isHidden": false, "unregistered": false},
		map[string]any{"uuid": nil, "number": "+15550102", "name": "No ACI"},
		map[string]any{"uuid": selfACI, "number": selfNum, "name": "Me"},
		map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a03", "name": "Blocked", "isBlocked": true},
		map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a04", "name": "Gone", "unregistered": true},
		map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a05", "name": "Twice", "profileSharing": true},
		map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a05", "name": "Twice again", "profileSharing": true},
		map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a06", "name": "Address book only"},
		map[string]any{"uuid": "not-an-aci", "name": "Broken"},
	}
}

func groupsFixture() []any {
	return []any{
		map[string]any{"id": "Z3JvdXAtYQ==", "name": "Family", "isMember": true, "isBlocked": false,
			"members":        []any{map[string]any{"uuid": strings.ToUpper(aliceACI)}, map[string]any{"number": "+15550101"}},
			"pendingMembers": []any{map[string]any{"uuid": bobACI}}},
		map[string]any{"id": "Z3JvdXAtYg==", "name": "Left", "isMember": false, "isBlocked": false,
			"members": []any{map[string]any{"uuid": bobACI}}},
	}
}

var wantChats = []adapterRow{
	{Peer: aliceACI, Label: "Alice", ChatHints: ChatHints{Number: "+15550101", ProfileName: "Profile Name", SharedGroup: "Family"}},
	{Peer: bobACI, Label: "Bob B", ChatHints: ChatHints{ProfileName: "Bob B"}},
	{Peer: "group:Z3JvdXAtYQ==", Label: "Family", Group: true},
}

// openSession drives an adapter from run to a subscribed session.
func openSession(t *testing.T, fs *fakeSignal, dir string, refresh time.Duration) (*adapterHarness, *fakeProc, int) {
	t.Helper()
	h := startTestAdapter(t, fs, dir, refresh)
	h.send(adapterFrame{Op: "run"})
	probeReply(t, fs, dir, []any{map[string]any{"number": selfNum, "aci": selfACI}}, 0)
	p := fs.next()
	if !p.has("-d", dir, "-a", selfACI, "jsonRpc", "--receive-mode=manual", "--ignore-attachments", "--ignore-stories", "--ignore-avatars", "--ignore-stickers") || slices.Contains(p.args, "--send-read-receipts") {
		t.Fatal("session must pin the ACI, receive manually and download nothing", p.args)
	}
	contacts := p.request("listContacts")
	// A notification before the subscription exists is not this session's.
	p.out(receive(99, selfNum, envelope(aliceACI, time.Now(), dataMessage("too early"))))
	p.reply(contacts.ID, contactsFixture())
	p.reply(p.request("listGroups").ID, groupsFixture())
	f := h.next()
	if f.Event != "ready" || f.Account != selfACI || !slices.Equal(f.Chats, wantChats) {
		t.Fatalf("ready %+v", f)
	}
	sub := p.request("subscribeReceive")
	p.reply(sub.ID, 7)
	p.reply(p.request("sendSyncRequest").ID, nil)
	return h, p, 7
}

func dataMessage(text string) map[string]any {
	return map[string]any{"timestamp": 1, "message": text, "expiresInSeconds": 0, "viewOnce": false, "mentions": []any{}, "attachments": []any{}, "contacts": []any{}}
}

func envelope(source string, received time.Time, data map[string]any) map[string]any {
	return map[string]any{"source": "+15550101", "sourceNumber": "+15550101", "sourceUuid": source, "sourceName": "Alice", "sourceDevice": 1,
		"timestamp": received.UnixMilli() - 5, "serverReceivedTimestamp": received.UnixMilli(), "serverDeliveredTimestamp": received.UnixMilli(),
		"isUnidentifiedSender": true, "dataMessage": data}
}

func receive(sub int, account string, env map[string]any) map[string]any {
	return map[string]any{"jsonrpc": "2.0", "method": "receive", "params": map[string]any{"subscription": sub, "result": map[string]any{"envelope": env, "account": account}}}
}

func TestSignalAdapterSessionReadsOnlyPlainDirectText(t *testing.T) {
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h, p, sub := openSession(t, fs, dir, time.Hour)
	now := time.Now()
	p.out(receive(sub, "+15559999", envelope(aliceACI, now, dataMessage("other account"))))
	group := dataMessage("group text")
	group["groupInfo"] = map[string]any{"groupId": "Z3JvdXAtYQ==", "revision": 1, "type": "DELIVER"}
	p.out(receive(sub, selfNum, envelope(aliceACI, now, group)))
	p.raw(`{"jsonrpc":"2.0","method":"receive","params":{"subscription":7,"result":{"account":"+15550100","envelope":{"sourceUuid":"` + aliceACI + `","serverReceivedTimestamp":1,"timestamp":1,"serverDeliveredTimestamp":1,"isUnidentifiedSender":false,"dataMessage":{"timestamp":1,"message":"truncated"`)
	p.out(receive(sub, selfNum, envelope(strings.ToUpper(aliceACI), now, dataMessage("hello from Alice"))))
	if f := h.next(); f.Event != "message" || f.Account != selfACI || f.Peer != aliceACI || f.Text != "hello from Alice" || f.SentAt != now.UnixMilli() {
		t.Fatalf("message %+v", f)
	}
	h.quiet(100 * time.Millisecond)
	_ = dir
}

func TestSignalMessageClassification(t *testing.T) {
	account := signalAccount{ACI: selfACI, Self: selfNum}
	now := time.Now()
	with := func(edit func(env, data map[string]any)) json.RawMessage {
		data := dataMessage("text")
		env := envelope(aliceACI, now, data)
		edit(env, data)
		b, _ := json.Marshal(receive(7, selfNum, env)["params"])
		return b
	}
	if f, ok := signalMessage(with(func(env, data map[string]any) {}), 7, account); !ok || f.Peer != aliceACI || f.Text != "text" {
		t.Fatal("plain text was not accepted", f, ok)
	}
	numberless := signalAccount{ACI: selfACI, Self: selfACI}
	b, _ := json.Marshal(receive(7, selfACI, envelope(aliceACI, now, dataMessage("x")))["params"])
	if _, ok := signalMessage(b, 7, numberless); !ok {
		t.Fatal("a numberless account is named by its ACI")
	}
	drop := map[string]func(env, data map[string]any){
		"attachment":   func(env, data map[string]any) { data["attachments"] = []any{map[string]any{"id": "a"}} },
		"view once":    func(env, data map[string]any) { data["viewOnce"] = true },
		"disappearing": func(env, data map[string]any) { data["expiresInSeconds"] = 3600 },
		"group":        func(env, data map[string]any) { data["groupInfo"] = map[string]any{"groupId": "g", "revision": 1} },
		"sticker":      func(env, data map[string]any) { data["sticker"] = map[string]any{"packId": "p"} },
		"reaction": func(env, data map[string]any) {
			data["reaction"] = map[string]any{"emoji": "x"}
			delete(data, "message")
		},
		"remote delete":  func(env, data map[string]any) { data["remoteDelete"] = map[string]any{"timestamp": 1} },
		"poll":           func(env, data map[string]any) { data["pollCreate"] = map[string]any{} },
		"mention":        func(env, data map[string]any) { data["mentions"] = []any{map[string]any{"start": 0}} },
		"shared contact": func(env, data map[string]any) { data["contacts"] = []any{map[string]any{}} },
		"future field":   func(env, data map[string]any) { data["somethingNew"] = true },
		"end session":    func(env, data map[string]any) { data["isEndSession"] = true },
		"no text":        func(env, data map[string]any) { delete(data, "message") },
		"blank text":     func(env, data map[string]any) { data["message"] = "   " },
		"null text":      func(env, data map[string]any) { data["message"] = nil },
		"too long":       func(env, data map[string]any) { data["message"] = strings.Repeat("a", maxText+1) },
		"edit": func(env, data map[string]any) {
			delete(env, "dataMessage")
			env["editMessage"] = map[string]any{"targetSentTimestamp": 1}
		},
		"sync sent": func(env, data map[string]any) {
			delete(env, "dataMessage")
			env["syncMessage"] = map[string]any{"sentMessage": data}
		},
		"sync beside data": func(env, data map[string]any) { env["syncMessage"] = map[string]any{} },
		"story":            func(env, data map[string]any) { delete(env, "dataMessage"); env["storyMessage"] = map[string]any{} },
		"receipt":          func(env, data map[string]any) { delete(env, "dataMessage"); env["receiptMessage"] = map[string]any{} },
		"typing":           func(env, data map[string]any) { delete(env, "dataMessage"); env["typingMessage"] = map[string]any{} },
		"from self":        func(env, data map[string]any) { env["sourceUuid"] = selfACI },
		"no ACI":           func(env, data map[string]any) { env["sourceUuid"] = nil },
		"phone as ACI":     func(env, data map[string]any) { env["sourceUuid"] = "+15550101" },
		"no server time":   func(env, data map[string]any) { delete(env, "serverReceivedTimestamp") },
	}
	for name, edit := range drop {
		if f, ok := signalMessage(with(edit), 7, account); ok {
			t.Errorf("%s was accepted: %+v", name, f)
		}
	}
	params := func(v any) json.RawMessage { b, _ := json.Marshal(v); return b }
	env := envelope(aliceACI, now, dataMessage("x"))
	for name, p := range map[string]json.RawMessage{
		"other subscription": params(map[string]any{"subscription": 8, "result": map[string]any{"envelope": env, "account": selfNum}}),
		"no subscription":    params(map[string]any{"envelope": env, "account": selfNum}),
		"other account":      params(map[string]any{"subscription": 7, "result": map[string]any{"envelope": env, "account": "+15550199"}}),
		"ACI for numbered":   params(map[string]any{"subscription": 7, "result": map[string]any{"envelope": env, "account": selfACI}}),
		"decrypt failure":    params(map[string]any{"subscription": 7, "result": map[string]any{"envelope": env, "account": selfNum, "exception": map[string]any{"message": "x", "type": "ProtocolInvalidMessageException"}}}),
		"no envelope":        params(map[string]any{"subscription": 7, "result": map[string]any{"account": selfNum}}),
	} {
		if f, ok := signalMessage(p, 7, account); ok {
			t.Errorf("%s was accepted: %+v", name, f)
		}
	}
}

func TestSignalSendOutcome(t *testing.T) {
	result := func(uuid, kind string) map[string]any {
		return map[string]any{"recipientAddress": map[string]any{"uuid": uuid, "number": "+15550101"}, "type": kind}
	}
	ok := func(v any) signalReply { b, _ := json.Marshal(v); return signalReply{Result: b} }
	fail := func(code int, data any) signalReply {
		var raw json.RawMessage
		if data != nil {
			raw, _ = json.Marshal(data)
		} else {
			raw = json.RawMessage("null")
		}
		return signalReply{Error: &signalError{Code: code, Data: raw}}
	}
	resp := func(rs ...any) map[string]any {
		return map[string]any{"response": map[string]any{"timestamp": 5, "results": rs}}
	}
	for name, c := range map[string]struct {
		reply signalReply
		want  MessageOutcome
	}{
		"success":                {ok(map[string]any{"timestamp": 5, "results": []any{result(aliceACI, "SUCCESS")}}), MessageAccepted},
		"success upper case":     {ok(map[string]any{"timestamp": 5, "results": []any{result(strings.ToUpper(aliceACI), "SUCCESS")}}), MessageAccepted},
		"success other peer":     {ok(map[string]any{"timestamp": 5, "results": []any{result(bobACI, "SUCCESS")}}), MessageUnknown},
		"success no results":     {ok(map[string]any{"timestamp": 5}), MessageUnknown},
		"two results":            {ok(map[string]any{"timestamp": 5, "results": []any{result(aliceACI, "SUCCESS"), result(aliceACI, "SUCCESS")}}), MessageUnknown},
		"empty result object":    {ok(map[string]any{}), MessageUnknown},
		"user error before send": {fail(-1, nil), MessageRejected},
		"invalid params":         {fail(-32602, nil), MessageRejected},
		"invalid request":        {fail(-32600, nil), MessageRejected},
		"internal error":         {fail(-32603, nil), MessageUnknown},
		"io error":               {fail(-3, nil), MessageUnknown},
		"unregistered":           {fail(-1, resp(result(aliceACI, "UNREGISTERED_FAILURE"))), MessageRejected},
		"untrusted identity":     {fail(-4, resp(result(aliceACI, "IDENTITY_FAILURE"))), MessageRejected},
		"rate limited":           {fail(-5, resp(result(aliceACI, "RATE_LIMIT_FAILURE"))), MessageRejected},
		"invalid pre-key":        {fail(-1, resp(result(aliceACI, "INVALID_PRE_KEY_FAILURE"))), MessageRejected},
		"network failure":        {fail(-1, resp(result(aliceACI, "NETWORK_FAILURE"))), MessageUnknown},
		"mixed failure":          {fail(-1, resp(result(aliceACI, "UNREGISTERED_FAILURE"), result(aliceACI, "NETWORK_FAILURE"))), MessageUnknown},
		"unknown kind":           {fail(-1, resp(result(aliceACI, "SOMETHING_NEW"))), MessageUnknown},
		"results with -32603":    {fail(-32603, resp(result(aliceACI, "UNREGISTERED_FAILURE"))), MessageUnknown},
		"empty results":          {fail(-1, resp()), MessageUnknown},
		"malformed data":         {signalReply{Error: &signalError{Code: -1, Data: json.RawMessage(`"x"`)}}, MessageUnknown},
	} {
		if got := signalSendOutcome(c.reply, aliceACI); got != c.want {
			t.Errorf("%s: got %s, want %s", name, got, c.want)
		}
	}
}

func TestSignalAdapterSendsOnceAndClassifies(t *testing.T) {
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h, p, _ := openSession(t, fs, dir, time.Hour)
	sends := 0
	expectSend := func(id uint64, text string) rpcRequest {
		t.Helper()
		h.send(adapterFrame{Op: "send", ID: id, Account: selfACI, Peer: aliceACI, Text: text})
		req := p.nextSend(aliceACI, "+15550101")
		sends++
		if r, _ := req.Params["recipient"].([]any); len(r) != 1 || r[0] != aliceACI || req.Params["message"] != text || len(req.Params) != 2 {
			t.Fatal("send params", req.Params)
		}
		return req
	}
	outcome := func(id uint64, want MessageOutcome) {
		t.Helper()
		f := h.next()
		if f.Event != "sent" || f.ID != id || f.Outcome != string(want) {
			t.Fatalf("sent %+v, want %d %s", f, id, want)
		}
	}
	// Two sends in flight are answered out of order and matched by id; a
	// notification in between still arrives.
	r1 := expectSend(1, "first")
	r2 := expectSend(2, "second")
	p.fail(r2.ID, -1, map[string]any{"response": map[string]any{"timestamp": 9, "results": []any{map[string]any{"recipientAddress": map[string]any{"uuid": aliceACI}, "type": "NETWORK_FAILURE"}}}})
	outcome(2, MessageUnknown)
	p.out(receive(7, selfNum, envelope(aliceACI, time.Now(), dataMessage("interleaved"))))
	if f := h.next(); f.Event != "message" || f.Text != "interleaved" {
		t.Fatal("interleaved message", f)
	}
	p.reply(r1.ID, map[string]any{"timestamp": 9, "results": []any{map[string]any{"recipientAddress": map[string]any{"uuid": aliceACI}, "type": "SUCCESS"}}})
	outcome(1, MessageAccepted)
	r3 := expectSend(3, "third")
	p.fail(r3.ID, -1, nil)
	outcome(3, MessageRejected)
	// A frame that is not a verified send never reaches signal-cli.
	for id, f := range map[uint64]adapterFrame{
		4: {Op: "send", ID: 4, Account: selfACI, Peer: "+15550101", Text: "number"},
		5: {Op: "send", ID: 5, Account: bobACI, Peer: aliceACI, Text: "other account"},
		6: {Op: "send", ID: 6, Account: selfACI, Peer: selfACI, Text: "self"},
		7: {Op: "send", ID: 7, Account: selfACI, Peer: aliceACI, Text: " "},
	} {
		h.send(f)
		outcome(id, MessageRejected)
	}
	// signal-cli ending with a send in flight ends the adapter; the
	// companion settles that send as delivery unknown and never resends it.
	expectSend(8, "last")
	p.exit(1)
	if code := h.exit(); code != 1 {
		t.Fatal("exit", code)
	}
	if sends != 4 {
		t.Fatal("sends reaching signal-cli", sends)
	}
	fs.none(200 * time.Millisecond)
}

func TestSignalAdapterRefreshesChats(t *testing.T) {
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h, p, _ := openSession(t, fs, dir, 50*time.Millisecond)
	// Unchanged lists send nothing.
	p.reply(p.request("listContacts").ID, contactsFixture())
	p.reply(p.request("listGroups").ID, groupsFixture())
	h.quiet(20 * time.Millisecond)
	more := append(contactsFixture(), map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a07", "name": "Carol", "profileSharing": true})
	p.reply(p.request("listContacts").ID, more)
	p.reply(p.request("listGroups").ID, groupsFixture())
	f := h.next()
	if f.Event != "chats" || f.Account != selfACI || len(f.Chats) != 4 || f.Chats[2].Label != "Carol" {
		t.Fatalf("chats %+v", f)
	}
}

func TestSignalAdapterRefreshesPickerOnContactsSync(t *testing.T) {
	fs := newFakeSignal(t)
	h, p, sub := openSession(t, fs, privateTestDir(t), time.Hour)
	at := time.Now().Add(-time.Minute).UnixMilli()
	p.out(receive(sub, selfNum, map[string]any{"sourceUuid": selfACI, "syncMessage": map[string]any{"sentMessage": map[string]any{
		"destinationUuid": bobACI, "timestamp": at, "message": "Never forward the sync transcript",
	}}}))
	p.out(receive(sub, selfNum, map[string]any{"sourceUuid": selfACI, "syncMessage": map[string]any{"type": "CONTACTS_SYNC"}}))
	contacts := append(contactsFixture(),
		map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a08", "name": "Zoë Synced", "isArchived": true},
		map[string]any{"uuid": "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a09", "number": "+15550109", "profileSharing": true},
	)
	p.reply(p.request("listContacts").ID, contacts)
	p.reply(p.request("listGroups").ID, groupsFixture())
	f := h.next()
	if f.Event != "chats" || f.Text != "" || len(f.Chats) != 5 {
		t.Fatalf("expected only the refreshed rows: %+v", f)
	}
	labels := []string{"Bob B", "Alice", "Zoë Synced", "+15550109", "Family"}
	for i, row := range f.Chats {
		if row.Label != labels[i] || (i == 0 && row.LastActivity != at) || (i != 0 && row.LastActivity != 0) {
			t.Fatalf("unexpected row %d: %+v", i, row)
		}
	}
}

func TestSignalAdapterBoundsChats(t *testing.T) {
	var contacts []any
	for i := range 200 {
		contacts = append(contacts, map[string]any{"uuid": fmt.Sprintf("0d6e1a4e-5c1f-4f1a-9a59-%012d", i+100), "name": fmt.Sprintf("Contact %03d", i), "profileSharing": true})
	}
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h := startTestAdapter(t, fs, dir, time.Hour)
	h.send(adapterFrame{Op: "run"})
	probeReply(t, fs, dir, []any{map[string]any{"number": nil, "aci": selfACI}}, 0)
	p := fs.next()
	p.reply(p.request("listContacts").ID, contacts)
	p.reply(p.request("listGroups").ID, groupsFixture())
	f := h.next()
	if f.Event != "ready" || len(f.Chats) != maxChats || f.Chats[0].Label != "Contact 000" || f.Chats[maxChats-1].Group {
		t.Fatalf("ready with %d chats", len(f.Chats))
	}
	b, _ := json.Marshal(f)
	if len(b) >= maxFrame {
		t.Fatal("ready frame exceeds the pipe frame bound", len(b))
	}
}

func TestSignalLabelUsesPinnedNicknameFields(t *testing.T) {
	var c signalContact
	if err := json.Unmarshal([]byte(`{"nickGivenName":"Pat","nickFamilyName":"Example","number":"+15550102"}`), &c); err != nil {
		t.Fatal(err)
	}
	if got := c.label(); got != "Pat Example" {
		t.Fatalf("label = %q", got)
	}
	if got := (signalContact{Username: "fixture.01"}).label(); got != "fixture.01" {
		t.Fatalf("username-only label = %q", got)
	}
}

func TestSignalHelpers(t *testing.T) {
	if got, ok := canonicalACI(strings.ToUpper(aliceACI)); !ok || got != aliceACI {
		t.Fatal("canonical ACI", got)
	}
	for _, bad := range []string{"", "00000000-0000-0000-0000-000000000000", "0d6e1a4e5c1f4f1a9a591b0e8b9c0a01", "0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0a0g", "+15550101"} {
		if _, ok := canonicalACI(bad); ok {
			t.Error("accepted ACI", bad)
		}
	}
	if got := cleanLabel("  A‮lice\x00\n "); got != "Alice" {
		t.Fatalf("label %q", got)
	}
	if got := cleanLabel(strings.Repeat("ä", 200)); len(got) > 256 || got != strings.Repeat("ä", 128) {
		t.Fatal("label bound", len(got))
	}
	for v, want := range map[string]bool{"0.14.12": true, "0.15.0": true, "0.14.11": false, "0.14.10": false, "0.14.4.1": false, "1.0.0": true} {
		dir := t.TempDir()
		if err := writePinMark(dir, v); err != nil {
			t.Fatal(err)
		}
		if got, _ := pinMarkNewer(dir, "0.14.11"); got != want {
			t.Errorf("%s newer than 0.14.11: %v", v, got)
		}
	}
	if got, err := pinMarkNewer(t.TempDir(), "0.14.11"); got || err != nil {
		t.Fatal("missing mark", got, err)
	}
	if !validLinkURI("sgnl://linkdevice?uuid=x&pub_key=y") || validLinkURI("sgnl://addstickers?x") {
		t.Fatal("link uri")
	}
}

func TestSignalPinMatchesOperatorRecord(t *testing.T) {
	const pinPath = "operator-pins/signal-cli/pin.json"
	b, err := os.ReadFile("../../" + pinPath)
	if err != nil {
		t.Fatal(err)
	}
	var pin struct {
		Version string `json:"version"`
		License string `json:"license"`
		Targets map[string]struct {
			InstallPath  string `json:"install_path"`
			BinarySHA256 string `json:"binary_sha256"`
			BinarySize   int64  `json:"binary_size"`
		} `json:"targets"`
	}
	if err := json.Unmarshal(b, &pin); err != nil {
		t.Fatal(err)
	}
	target, ok := pin.Targets["linux-x86_64"]
	if !ok || len(pin.Targets) != 1 || signalCLIArch != "amd64" {
		t.Fatal("targets", pin.Targets)
	}
	if pin.Version != signalCLIVersion || target.InstallPath != filepath.Join(signalCLIDir, signalCLIName) ||
		target.BinarySHA256 != signalCLISHA256 || target.BinarySize != signalCLISize || pin.License != "GPL-3.0-only" {
		t.Fatalf("%s and the companion's constants differ", pinPath)
	}
}

func testInstall(t *testing.T, content []byte) signalInstall {
	t.Helper()
	root := t.TempDir()
	dir := filepath.Join(root, "lib", "signal-cli")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	for _, d := range []string{root, filepath.Join(root, "lib"), dir} {
		if err := os.Chmod(d, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(dir, "signal-cli-x"), content, 0o755); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(content)
	return signalInstall{Trusted: root, Dir: dir, Name: "signal-cli-x", SHA256: hex.EncodeToString(sum[:]), Size: int64(len(content)), Owner: os.Geteuid()}
}

func TestSignalInstallVerification(t *testing.T) {
	content := []byte("#!/bin/sh\nexit 0\n")
	good := testInstall(t, content)
	if path, err := good.verify(); err != nil || path != filepath.Join(good.Dir, good.Name) {
		t.Fatal("pinned install refused", err)
	}
	if !good.offered() {
		t.Fatal("install directory not offered")
	}
	missing := good
	missing.Dir = filepath.Join(good.Trusted, "absent")
	if missing.offered() {
		t.Fatal("absent install directory offered")
	}
	cases := map[string]func(i *signalInstall){
		"digest":     func(i *signalInstall) { i.SHA256 = strings.Repeat("0", 64) },
		"size":       func(i *signalInstall) { i.Size++ },
		"owner":      func(i *signalInstall) { i.Owner++ },
		"other name": func(i *signalInstall) { i.Name = "signal-cli-y" },
		"path name":  func(i *signalInstall) { i.Name = "../signal-cli-x" },
		"outside":    func(i *signalInstall) { i.Trusted = filepath.Join(i.Dir, "sub") },
		"file writable": func(i *signalInstall) {
			_ = os.Chmod(filepath.Join(i.Dir, i.Name), 0o775)
		},
		"not executable": func(i *signalInstall) {
			_ = os.Chmod(filepath.Join(i.Dir, i.Name), 0o644)
		},
		"dir writable": func(i *signalInstall) { _ = os.Chmod(filepath.Dir(i.Dir), 0o775) },
		"symlink": func(i *signalInstall) {
			real := filepath.Join(i.Dir, "real")
			_ = os.Rename(filepath.Join(i.Dir, i.Name), real)
			_ = os.Symlink(real, filepath.Join(i.Dir, i.Name))
		},
		"symlinked dir": func(i *signalInstall) {
			link := filepath.Join(i.Trusted, "link")
			_ = os.Symlink(i.Dir, link)
			i.Dir = link
		},
	}
	for name, edit := range cases {
		i := testInstall(t, content)
		edit(&i)
		if _, err := i.verify(); err == nil {
			t.Errorf("%s: verified", name)
		}
	}
}

func TestMessagingUnverifiedSignalNeedsOperator(t *testing.T) {
	state := privateTestDir(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	h, err := NewMessagingHost(ctx, state, os.Geteuid(), map[MessagingApp]MessagingRuntime{})
	if err != nil {
		t.Fatal(err)
	}
	h.markUnusable([]MessagingApp{Signal})
	if v := h.Control(Signal, sessionA); v.State != MessagingUnsupported {
		t.Fatal("state", v.State)
	}
	if h.Begin(Signal, sessionA) == nil || h.Disconnect(Signal) == nil || h.Select(Signal, "g", nil) == nil {
		t.Fatal("an unverified runtime accepted a change")
	}
	if h.m.Status(WhatsApp) != MessagingDisabled {
		t.Fatal("WhatsApp offered")
	}
	if len(h.m.List(Signal)) != 0 {
		t.Fatal("tools listed chats")
	}
}

func TestSignalAdapterChild(t *testing.T) {
	i := slices.Index(os.Args, "signal-adapter-child")
	if i < 0 || i+1 >= len(os.Args) {
		t.Skip("Signal adapter child only")
	}
	exe, _ := os.Executable()
	dir, _ := os.Getwd()
	a := &signalAdapter{cli: exe, prefix: fakeSignalPrefix(os.Args[i+1]), version: signalCLIVersion, dir: dir, in: os.Stdin, out: os.Stdout, refresh: time.Hour}
	os.Exit(a.run())
}

func dataDir(t *testing.T, p *fakeProc) string {
	t.Helper()
	i := slices.Index(p.args, "-d")
	if i < 0 || i+1 >= len(p.args) {
		t.Fatal("no data directory", p.args)
	}
	return p.args[i+1]
}

// TestSignalThroughCompanion runs the companion's supervisor with the real
// adapter as its child and the scripted signal-cli under it: link by QR into
// a stage, install, pick a chat, read, send once, then the phone removes
// the device and the companion asks for relink.
func TestSignalThroughCompanion(t *testing.T) {
	fs := newFakeSignal(t)
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	state := privateTestDir(t)
	ctx, cancel := context.WithCancel(context.Background())
	rt := MessagingRuntime{Path: exe, Args: []string{"-test.run=^TestSignalAdapterChild$", "--", "signal-adapter-child", fs.path}}
	h, err := NewMessagingHost(ctx, state, os.Geteuid(), map[MessagingApp]MessagingRuntime{Signal: rt})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = h.Disconnect(Signal)
		cancel()
	})

	if err := h.Begin(Signal, sessionA); err != nil {
		t.Fatal(err)
	}
	stage := fs.next()
	if d := dataDir(t, stage); !strings.HasPrefix(d, filepath.Join(state, "messaging", "signal", "stage-")) {
		t.Fatal("link outside a stage", d)
	}
	uri := "sgnl://linkdevice?uuid=fixture&pub_key=fixture"
	stage.reply(stage.request("startLink").ID, map[string]any{"deviceLinkUri": uri})
	eventually(t, "pairing", func() bool { return h.Control(Signal, sessionA).Pairing == uri })
	if h.Control(Signal, sessionB).Pairing != "" {
		t.Fatal("pairing reached another session")
	}
	finish := stage.request("finishLink")
	stage.reply(finish.ID, map[string]any{"number": selfNum, "aci": selfACI})
	stage.eof()
	stage.exit(99)

	probe := fs.next()
	if !probe.has("listAccounts") || filepath.Base(dataDir(t, probe)) != "live" {
		t.Fatal("probe", probe.args)
	}
	probe.out([]any{map[string]any{"number": selfNum, "aci": selfACI}})
	probe.exit(0)
	session := fs.next()
	if !session.has("-a", selfACI) {
		t.Fatal("session", session.args)
	}
	session.reply(session.request("listContacts").ID, contactsFixture())
	session.reply(session.request("listGroups").ID, groupsFixture())
	session.reply(session.request("subscribeReceive").ID, 7)
	session.reply(session.request("sendSyncRequest").ID, nil)
	eventually(t, "installed link", func() bool { return h.m.Status(Signal) == MessagingEmpty })
	eventually(t, "committed state", func() bool {
		_, err := os.Stat(filepath.Join(state, "messaging", "signal", "live", signalPinMark))
		return err == nil
	})
	view := h.m.Settings(Signal)
	var group string
	for _, c := range view.Chats {
		if c.Group {
			group = c.ID
		}
	}
	if len(view.Chats) != 3 || group == "" {
		t.Fatalf("settings chats %+v", view.Chats)
	}
	if h.Select(Signal, view.Generation, []string{group}) == nil {
		t.Fatal("a group chat was selectable")
	}
	selectLabel(t, h, Signal, "Alice")
	chats := h.m.List(Signal)
	if len(chats) != 1 || chats[0].Label != "Alice" {
		t.Fatal("selection", chats)
	}
	handle := chats[0].Handle

	session.out(receive(7, selfNum, envelope(bobACI, time.Now(), dataMessage("unselected"))))
	session.out(receive(7, selfNum, envelope(aliceACI, time.Now(), dataMessage("hello"))))
	eventually(t, "selected text", func() bool {
		got, err := h.m.Read(Signal, handle)
		return err == nil && len(got) == 1 && got[0].Text == "hello"
	})

	sent := make(chan MessageOutcome, 1)
	go func() { sent <- h.m.Send(context.Background(), Signal, handle, "reply") }()
	req := session.nextSend(aliceACI, "+15550101")
	if r, _ := req.Params["recipient"].([]any); len(r) != 1 || r[0] != aliceACI || req.Params["message"] != "reply" {
		t.Fatal("send", req.Params)
	}
	session.reply(req.ID, map[string]any{"timestamp": 5, "results": []any{map[string]any{"recipientAddress": map[string]any{"uuid": aliceACI}, "type": "SUCCESS"}}})
	if got := <-sent; got != MessageAccepted {
		t.Fatal("send outcome", got)
	}

	// The phone removes the linked device: signal-cli marks the account
	// unregistered and its session ends. The companion restarts the adapter,
	// whose probe finds no account, and the app asks for relink.
	session.exit(0)
	again := fs.next()
	if !again.has("listAccounts") || filepath.Base(dataDir(t, again)) != "live" {
		t.Fatal("restart probe", again.args)
	}
	again.out([]any{})
	again.exit(0)
	eventually(t, "relink required", func() bool { return h.m.Status(Signal) == MessagingRelink })
	if len(h.m.List(Signal)) != 0 {
		t.Fatal("tools still list chats after logout")
	}
	eventually(t, "native state removed", func() bool {
		_, err := os.Stat(filepath.Join(state, "messaging", "signal", "live"))
		return os.IsNotExist(err)
	})
	fs.none(1500 * time.Millisecond)
}

// TestSignalCLIPinnedBinaryOffline runs the real pinned signal-cli, never
// against Signal: every connection is sent to a closed local port through
// signal-cli's own --tls-proxy, and only operations that need no account
// run. OH_SIGNAL_CLI_BINARY names the extracted upstream binary.
func TestSignalCLIPinnedBinaryOffline(t *testing.T) {
	bin := os.Getenv("OH_SIGNAL_CLI_BINARY")
	if bin == "" {
		t.Skip("set OH_SIGNAL_CLI_BINARY to the extracted pinned signal-cli")
	}
	bin, err := filepath.Abs(bin)
	if err != nil {
		t.Fatal(err)
	}
	st, err := os.Stat(bin)
	if err != nil {
		t.Fatal(err)
	}
	install := signalInstall{Trusted: filepath.Dir(bin), Dir: filepath.Dir(bin), Name: filepath.Base(bin), SHA256: signalCLISHA256, Size: signalCLISize, Owner: os.Geteuid()}
	if _, err := install.verify(); err != nil || st.Size() != signalCLISize {
		t.Fatal("binary is not the pinned signal-cli")
	}
	offline := []string{"--tls-proxy", "127.0.0.1:9"}
	dir := privateTestDir(t)
	env := []string{"HOME=" + dir, "LANG=C.UTF-8", "PATH=/usr/bin:/bin", "TMPDIR=" + dir}

	out, err := (&execCmd{bin, []string{"--version"}, dir, env}).run(t)
	if err != nil || strings.TrimSpace(out) != "signal-cli "+signalCLIVersion {
		t.Fatalf("version %q %v", out, err)
	}

	// The adapter's run on a state with no account: the probe lists none
	// and the device is reported as needing relink.
	runDir := privateTestDir(t)
	h := startRealAdapter(t, bin, offline, runDir)
	h.send(adapterFrame{Op: "run"})
	if f := h.next(); f.Event != "lost" || f.Reason != "relink" {
		t.Fatal("empty state", f)
	}

	// jsonRpc framing: concurrent requests are answered by id, out of
	// order; an unknown method and a send with no account are refused
	// before any dispatch, which the classifier must call not sent.
	rpcDir := privateTestDir(t)
	c, err := startSignalRPC(bin, append(append([]string{}, offline...), "-d", rpcDir, "jsonRpc", "--receive-mode=manual"), rpcDir, env)
	if err != nil {
		t.Fatal(err)
	}
	defer c.kill()
	type res struct {
		name string
		r    signalReply
		err  error
	}
	results := make(chan res, 3)
	for _, m := range []string{"listAccounts", "version", "noSuchMethod"} {
		go func() {
			r, err := c.call(signalCallTimeout, m, nil)
			results <- res{m, r, err}
		}()
	}
	for range 3 {
		got := <-results
		switch {
		case got.err != nil:
			t.Fatal(got.name, got.err)
		case got.name == "listAccounts" && (got.r.Error != nil || string(got.r.Result) != "[]"):
			t.Fatal("listAccounts", string(got.r.Result))
		case got.name == "version" && (got.r.Error != nil || !strings.Contains(string(got.r.Result), signalCLIVersion)):
			t.Fatal("version", string(got.r.Result))
		case got.name == "noSuchMethod" && (got.r.Error == nil || got.r.Error.Code != -32601):
			t.Fatal("unknown method", got.r.Error)
		}
	}
	r, err := c.call(signalCallTimeout, "send", map[string]any{"recipient": []string{aliceACI}, "message": "x"})
	if err != nil || r.Error == nil || signalSendOutcome(r, aliceACI) != MessageRejected {
		t.Fatalf("send without an account: %+v %v", r.Error, err)
	}
	t.Logf("send without an account: code %d", r.Error.Code)

	// A link attempt that cannot reach Signal fails without pairing, at
	// the latest when the adapter's call deadline passes.
	linkDir := privateTestDir(t)
	l := startRealAdapter(t, bin, offline, linkDir)
	l.send(adapterFrame{Op: "link", DeviceName: deviceName})
	if code := l.exitWithin(2 * signalCallTimeout); code != 1 {
		t.Fatal("offline link exit", code)
	}
	if f, ok := <-l.frames; ok {
		t.Fatal("offline link produced a frame", f)
	}
}

type execCmd struct {
	path string
	args []string
	dir  string
	env  []string
}

func (e *execCmd) run(t *testing.T) (string, error) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	cmd := exec.CommandContext(ctx, e.path, e.args...)
	cmd.Dir, cmd.Env = e.dir, e.env
	out, err := cmd.Output()
	return string(out), err
}

func startRealAdapter(t *testing.T, bin string, prefix []string, dir string) *adapterHarness {
	t.Helper()
	inR, inW := io.Pipe()
	outR, outW := io.Pipe()
	a := &signalAdapter{cli: bin, prefix: prefix, version: signalCLIVersion, dir: dir, in: inR, out: outW, refresh: time.Hour}
	h := &adapterHarness{t: t, in: inW, frames: make(chan adapterFrame, 64), done: make(chan int, 1)}
	go func() {
		code := a.run()
		outW.Close()
		h.done <- code
	}()
	go func() {
		defer close(h.frames)
		s := bufio.NewScanner(outR)
		for s.Scan() {
			var f adapterFrame
			if json.Unmarshal(s.Bytes(), &f) == nil {
				h.frames <- f
			}
		}
	}()
	t.Cleanup(func() {
		inW.Close()
		select {
		case <-h.done:
		case <-time.After(30 * time.Second):
		}
	})
	return h
}

// signal-cli re-resolves an ACI the server calls unregistered through its
// stored number and sends again to whoever holds that number now. The
// adapter checks before dispatch that the number still belongs to the ACI.
func TestSignalAdapterRefusesReassignedNumber(t *testing.T) {
	fs := newFakeSignal(t)
	dir := privateTestDir(t)
	h, p, _ := openSession(t, fs, dir, time.Hour)
	outcome := func(id uint64, want MessageOutcome) {
		t.Helper()
		f := h.next()
		if f.Event != "sent" || f.ID != id || f.Outcome != string(want) {
			t.Fatalf("sent %+v, want %d %s", f, id, want)
		}
	}
	peer := func(n int) string { return fmt.Sprintf("0d6e1a4e-5c1f-4f1a-9a59-1b0e8b9c0b%02d", n) }

	// The number now belongs to another account: refused, nothing sent.
	h.send(adapterFrame{Op: "send", ID: 1, Account: selfACI, Peer: peer(1), Text: "x"})
	r := p.request("listContacts")
	p.reply(r.ID, []any{map[string]any{"uuid": peer(1), "number": "+15550111"}})
	r = p.request("getUserStatus")
	p.reply(r.ID, []any{map[string]any{"recipient": "+15550111", "number": "+15550111", "uuid": bobACI, "isRegistered": true}})
	outcome(1, MessageRejected)

	// The contact is known to be unregistered.
	h.send(adapterFrame{Op: "send", ID: 2, Account: selfACI, Peer: peer(2), Text: "x"})
	r = p.request("listContacts")
	p.reply(r.ID, []any{map[string]any{"uuid": peer(2), "number": "+15550112", "unregistered": true}})
	outcome(2, MessageRejected)

	// The number is no longer registered at all.
	h.send(adapterFrame{Op: "send", ID: 3, Account: selfACI, Peer: peer(3), Text: "x"})
	r = p.request("listContacts")
	p.reply(r.ID, []any{map[string]any{"uuid": peer(3), "number": "+15550113"}})
	r = p.request("getUserStatus")
	p.reply(r.ID, []any{map[string]any{"recipient": "+15550113", "number": "+15550113", "uuid": nil, "isRegistered": false}})
	outcome(3, MessageRejected)

	// The check itself fails: no network for contact discovery.
	h.send(adapterFrame{Op: "send", ID: 4, Account: selfACI, Peer: peer(4), Text: "x"})
	r = p.request("listContacts")
	p.reply(r.ID, []any{map[string]any{"uuid": peer(4), "number": "+15550114"}})
	r = p.request("getUserStatus")
	p.fail(r.ID, -3, nil)
	outcome(4, MessageRejected)

	// No stored row for the ACI.
	h.send(adapterFrame{Op: "send", ID: 5, Account: selfACI, Peer: peer(5), Text: "x"})
	p.reply(p.request("listContacts").ID, []any{})
	outcome(5, MessageRejected)

	// A row without a number cannot be re-routed: no discovery needed.
	h.send(adapterFrame{Op: "send", ID: 6, Account: selfACI, Peer: peer(6), Text: "x"})
	send := p.nextSend(peer(6), "")
	p.reply(send.ID, map[string]any{"timestamp": 5, "results": []any{map[string]any{"recipientAddress": map[string]any{"uuid": peer(6)}, "type": "SUCCESS"}}})
	outcome(6, MessageAccepted)
	// A verified binding is reused for a while; the next send goes direct.
	h.send(adapterFrame{Op: "send", ID: 7, Account: selfACI, Peer: peer(6), Text: "y"})
	send = p.request("send")
	p.reply(send.ID, map[string]any{"timestamp": 6, "results": []any{map[string]any{"recipientAddress": map[string]any{"uuid": peer(6)}, "type": "SUCCESS"}}})
	outcome(7, MessageAccepted)
}
