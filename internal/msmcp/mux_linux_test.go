//go:build linux

package msmcp

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/tooloutcome"
	"github.com/open-habitat/open-habitat/internal/uiroutes"
	"golang.org/x/sys/unix"
)

// The test binary doubles as a fake native server when FAKE_MCP_DIR is set.
// It records every start, any overlap with another running instance, every
// call and every cancellation in that directory.
func TestMain(m *testing.M) {
	if dir := os.Getenv("FAKE_MCP_DIR"); dir != "" {
		fakeServer(dir)
		os.Exit(0)
	}
	// Or as a Pi entry's relay, the process a Pi (or its shell) starts.
	if home := os.Getenv("FAKE_RELAY_HOME"); home != "" {
		if Relay(home, Hello{Provider: "microsoft", Account: "a@example.test", Area: os.Getenv("FAKE_RELAY_AREA")}, nil, os.Stdin, os.Stdout) != nil {
			os.Exit(2)
		}
		os.Exit(0)
	}
	os.Exit(m.Run())
}

func appendLine(path, line string) {
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if err == nil {
		fmt.Fprintln(f, line)
		f.Close()
	}
}

var fakeTools = slices.Concat([]string{"list-folder-files", "search-query", "download-bytes-to-file", "delete-mail-folder", "send-mail", "list-mail-folders", "send-chat-message", "send-channel-message", "reply-to-channel-message", "login", "list-accounts", "send-shared-mailbox-mail"}, SharedMailTools)

func fakeServer(dir string) {
	account := os.Getenv("FAKE_ACCOUNT")
	lock, _ := os.OpenFile(filepath.Join(dir, "running.lock"), os.O_CREATE|os.O_RDWR, 0600)
	if syscall.Flock(int(lock.Fd()), syscall.LOCK_EX|syscall.LOCK_NB) != nil {
		appendLine(filepath.Join(dir, "overlap"), account)
	}
	appendLine(filepath.Join(dir, "starts"), account)
	var mu sync.Mutex
	out := bufio.NewWriter(os.Stdout)
	write := func(v any) {
		b, _ := json.Marshal(v)
		mu.Lock()
		out.Write(append(b, '\n'))
		out.Flush()
		mu.Unlock()
	}
	cancelled := map[string]chan struct{}{}
	var cmu sync.Mutex
	in := bufio.NewScanner(os.Stdin)
	in.Buffer(make([]byte, 1<<20), 1<<20)
	for in.Scan() {
		var msg struct {
			ID     json.RawMessage `json:"id"`
			Method string          `json:"method"`
			Params json.RawMessage `json:"params"`
		}
		if json.Unmarshal(in.Bytes(), &msg) != nil {
			continue
		}
		switch msg.Method {
		case "initialize":
			if strings.HasSuffix(account, "-start-failure") {
				os.Exit(3)
			}
			write(map[string]any{"jsonrpc": "2.0", "id": msg.ID, "result": map[string]any{"protocolVersion": "2025-06-18", "capabilities": map[string]any{"tools": map[string]any{}}, "serverInfo": map[string]any{"name": "fake", "version": "1"}, "instructions": "fake instructions"}})
		case "tools/list":
			var tools []any
			names := fakeTools
			if strings.HasSuffix(account, "-upload") {
				names = slices.Concat(names, []string{"get-drive-item", "create-upload-session", "delete-onedrive-file"})
			} else if strings.HasSuffix(account, "-upload-read-only") {
				names = slices.Concat(names, []string{"get-drive-item"})
			}
			for _, t := range names {
				tool := map[string]any{"name": t, "inputSchema": map[string]any{"type": "object"}}
				switch t {
				case "search-query", "get-shared-mailbox-message":
					tool["annotations"] = map[string]bool{"readOnlyHint": true}
				case "send-mail":
					tool["annotations"] = map[string]bool{"readOnlyHint": false}
				}
				tools = append(tools, tool)
			}
			write(map[string]any{"jsonrpc": "2.0", "id": msg.ID, "result": map[string]any{"tools": tools}})
		case "notifications/cancelled":
			var p struct {
				RequestID json.RawMessage `json:"requestId"`
			}
			json.Unmarshal(msg.Params, &p)
			appendLine(filepath.Join(dir, "cancelled"), string(p.RequestID))
			cmu.Lock()
			if ch := cancelled[string(p.RequestID)]; ch != nil {
				close(ch)
				delete(cancelled, string(p.RequestID))
			}
			cmu.Unlock()
		case "tools/call":
			var p struct {
				Name      string `json:"name"`
				Arguments struct {
					Delay int    `json:"delay"`
					Crash bool   `json:"crash"`
					Hang  bool   `json:"hang"`
					Huge  int    `json:"huge"`
					Tag   string `json:"tag"`
				} `json:"arguments"`
				Meta struct {
					Token json.RawMessage `json:"progressToken"`
				} `json:"_meta"`
			}
			json.Unmarshal(msg.Params, &p)
			appendLine(filepath.Join(dir, "calls"), account+" "+p.Name+" "+p.Arguments.Tag)
			if p.Name == "get-drive-item" || p.Name == "create-upload-session" {
				status, body := 200, `{"id":"folder"}`
				if p.Name == "create-upload-session" {
					var create struct {
						Arguments struct {
							DriveID, DriveItemID string
							Confirm              bool
							Body                 struct{ Item map[string]string }
						}
					}
					_ = json.Unmarshal(msg.Params, &create)
					a := create.Arguments
					switch {
					case a.DriveItemID == "existing":
						status, body = 409, `{"error":{"code":"nameAlreadyExists"}}`
					case a.DriveID == "drive" && a.DriveItemID == "folder:/file.txt:" && a.Confirm && len(a.Body.Item) == 1 && a.Body.Item["@microsoft.graph.conflictBehavior"] == "fail":
						body = `{"uploadUrl":"https://tenant.sharepoint.com/secret"}`
					default:
						status = 400
					}
				}
				result := map[string]any{"_meta": map[string]int{"http_status": status}, "isError": status != 200,
					"content": []map[string]string{{"type": "text", "text": body}}}
				write(map[string]any{"jsonrpc": "2.0", "id": msg.ID, "result": result})
				continue
			}
			if teamsSend(p.Name) {
				var call struct{ Arguments json.RawMessage }
				_ = json.Unmarshal(msg.Params, &call)
				appendLine(filepath.Join(dir, "teams"), string(call.Arguments))
				if bytes.Contains(call.Arguments, []byte("Lose upstream reply.")) {
					os.Exit(3)
				}
			}
			if p.Arguments.Crash {
				os.Exit(3)
			}
			if p.Arguments.Huge > 0 {
				// An answer past the bridge's line bound, written while
				// nobody may read it; ignore SIGPIPE like Node does.
				signal.Ignore(syscall.SIGPIPE)
				write(map[string]any{"jsonrpc": "2.0", "id": msg.ID, "result": map[string]any{"content": []any{map[string]any{"type": "text", "text": strings.Repeat("x", p.Arguments.Huge)}}}})
				time.Sleep(time.Hour)
			}
			done := make(chan struct{})
			cmu.Lock()
			cancelled[string(msg.ID)] = done
			cmu.Unlock()
			id := msg.ID
			go func() {
				if len(p.Meta.Token) > 0 {
					write(map[string]any{"jsonrpc": "2.0", "method": "notifications/progress", "params": map[string]any{"progressToken": p.Meta.Token, "progress": 1, "message": p.Arguments.Tag}})
				}
				wait := time.Duration(p.Arguments.Delay) * time.Millisecond
				if p.Arguments.Hang {
					wait = time.Hour
				}
				select {
				case <-done:
					return // a cancelled request is not answered
				case <-time.After(wait):
				}
				result := map[string]any{"content": []any{map[string]any{"type": "text", "text": account + ":" + p.Name + ":" + p.Arguments.Tag}}}
				if p.Arguments.Tag == "reserved-outcome" {
					result["isError"] = true
					result["structuredContent"] = map[string]string{tooloutcome.Key: tooloutcome.MicrosoftWrite, "other": "kept"}
				}
				write(map[string]any{"jsonrpc": "2.0", "id": id, "result": result})
			}()
		}
	}
}

type harness struct {
	t    *testing.T
	home string
	dir  string
	srv  *Server
	stop context.CancelFunc
	done chan struct{}
	// accounts the resolver admits; others are refused.
	mu       sync.Mutex
	accounts map[string]string // account -> extra key part
}

func newHarness(t *testing.T, opt Options) *harness {
	t.Helper()
	if opt.Asks == nil {
		// The test's own connections stand for a browser conversation's
		// relay: their peer is this process, whose parent is accepted.
		ppid := os.Getppid() // the judge reads this, not parent.Pid, which Release writes
		parent, err := os.FindProcess(ppid)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = parent.Release() })
		opt.Asks = func(pid int) *os.Process {
			if pid == ppid {
				return parent
			}
			return nil
		}
	}
	return startHarness(t, opt)
}

// startHarness starts the server with opt exactly as given, so a test can
// prove what a server with no Asks judge does. Options must be final here:
// connections read them concurrently once Serve runs.
func startHarness(t *testing.T, opt Options) *harness {
	t.Helper()
	home := t.TempDir()
	dir := t.TempDir()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	h := &harness{t: t, home: home, dir: dir, accounts: map[string]string{"a@example.test": "", "b@example.test": ""}, done: make(chan struct{})}
	resolve := func(account string) (Binding, error) {
		h.mu.Lock()
		extra, ok := h.accounts[account]
		h.mu.Unlock()
		if !ok {
			return Binding{}, errors.New("unknown account")
		}
		if extra == "paused" {
			return Binding{}, ErrCapabilityOff
		}
		return Binding{Account: account, Key: account + "\x00" + extra, Path: exe, Env: []string{"FAKE_MCP_DIR=" + dir, "FAKE_ACCOUNT=" + account + extra, "PATH=/usr/bin:/bin"}, Dir: dir, SharedMail: extra == "-shared", TeamsAccount: account, SettingsPath: uiroutes.AgentDataConnection("microsoft", account, "")}, nil
	}
	if opt.Stop == 0 {
		opt.Stop = 300 * time.Millisecond
	}
	h.srv = NewServer(resolve, opt)
	ctx, cancel := context.WithCancel(context.Background())
	h.stop = cancel
	go func() {
		defer close(h.done)
		h.srv.Serve(ctx, home)
	}()
	t.Cleanup(h.close)
	deadline := time.Now().Add(5 * time.Second)
	for {
		if _, err := os.Stat(SocketPath(home)); err == nil {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("endpoint never appeared")
		}
		time.Sleep(10 * time.Millisecond)
	}
	return h
}

func (h *harness) close() {
	h.stop()
	select {
	case <-h.done:
	case <-time.After(10 * time.Second):
		h.t.Error("server did not stop")
	}
}

func (h *harness) lines(name string) []string {
	data, _ := os.ReadFile(filepath.Join(h.dir, name))
	var out []string
	for _, l := range strings.Split(strings.TrimSpace(string(data)), "\n") {
		if l != "" {
			out = append(out, l)
		}
	}
	return out
}

// mcpClient is a minimal client over the production socket.
type mcpClient struct {
	t    *testing.T
	conn *net.UnixConn
	mu   sync.Mutex
	got  chan map[string]json.RawMessage
}

func (h *harness) dial(account, area string) *mcpClient {
	h.t.Helper()
	return h.dialHello(Hello{Provider: "microsoft", Account: account, Area: area})
}

func (h *harness) dialHello(hello Hello) *mcpClient {
	h.t.Helper()
	conn, err := Dial(h.home, hello, nil, 2*time.Second)
	if err != nil {
		h.t.Fatal(err)
	}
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

func (c *mcpClient) send(v any) {
	b, _ := json.Marshal(v)
	c.mu.Lock()
	defer c.mu.Unlock()
	c.conn.Write(append(b, '\n'))
}

func (c *mcpClient) request(id any, method string, params any) {
	c.send(map[string]any{"jsonrpc": "2.0", "id": id, "method": method, "params": params})
}

func (c *mcpClient) next(timeout time.Duration) map[string]json.RawMessage {
	c.t.Helper()
	select {
	case m, ok := <-c.got:
		if !ok {
			c.t.Fatal("connection closed")
		}
		return m
	case <-time.After(timeout):
		c.t.Fatal("no message")
	}
	return nil
}

func (c *mcpClient) none(timeout time.Duration) {
	c.t.Helper()
	select {
	case m, ok := <-c.got:
		if ok {
			c.t.Fatalf("unexpected message %s", m)
		}
	case <-time.After(timeout):
	}
}

func (c *mcpClient) call(id any, name string, args map[string]any) map[string]json.RawMessage {
	c.t.Helper()
	c.request(id, "tools/call", map[string]any{"name": name, "arguments": args})
	return c.next(10 * time.Second)
}

func text(t *testing.T, m map[string]json.RawMessage) string {
	t.Helper()
	var r struct {
		Content []struct {
			Text string `json:"text"`
		} `json:"content"`
	}
	if json.Unmarshal(m["result"], &r) != nil || len(r.Content) == 0 {
		t.Fatalf("no result: %s %s", m["result"], m["error"])
	}
	return r.Content[0].Text
}

func assertToolOutcome(t *testing.T, m map[string]json.RawMessage, want, message string) {
	t.Helper()
	var result struct {
		IsError    bool              `json:"isError"`
		Structured map[string]string `json:"structuredContent"`
	}
	if len(m["error"]) != 0 || json.Unmarshal(m["result"], &result) != nil || !result.IsError || result.Structured[tooloutcome.Key] != want || text(t, m) != message {
		t.Fatalf("tool result: %s; want error outcome %q and text %q", m, want, message)
	}
}

func TestFilesDownloadHookScopeAndCancellation(t *testing.T) {
	const tool = "download-bytes-to-file"
	entered := make(chan string, 1)
	cancelled := make(chan struct{})
	h := newHarness(t, Options{Download: func(ctx context.Context, b Binding, raw json.RawMessage) any {
		var args map[string]string
		_ = json.Unmarshal(raw, &args)
		switch args["tag"] {
		case "cancel":
			entered <- b.Account
			<-ctx.Done()
			close(cancelled)
		case "verified":
			return map[string]any{"content": []map[string]string{{"type": "text", "text": b.Account + ":verified"}}}
		}
		return nil
	}})
	files := h.dial("a@example.test", "files")
	mail := h.dial("a@example.test", "mail")
	if got := text(t, files.call(1, tool, map[string]any{"tag": "verified"})); got != "a@example.test:verified" {
		t.Fatal(got)
	}
	if got := text(t, mail.call(1, tool, map[string]any{"tag": "verified"})); got != "a@example.test:"+tool+":verified" {
		t.Fatal("mail must use the native byte tool", got)
	}
	if got := text(t, files.call(2, tool, map[string]any{"tag": "ordinary"})); got != "a@example.test:"+tool+":ordinary" {
		t.Fatal("ineligible files downloads must use the native byte tool", got)
	}
	files.request(3, "tools/call", map[string]any{"name": tool, "arguments": map[string]any{"tag": "cancel"}})
	select {
	case account := <-entered:
		if account != "a@example.test" {
			t.Fatal("incorrect account", account)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("local download did not start")
	}
	files.send(map[string]any{"jsonrpc": "2.0", "method": "notifications/cancelled", "params": map[string]any{"requestId": 3}})
	select {
	case <-cancelled:
	case <-time.After(5 * time.Second):
		t.Fatal("cancellation did not reach local download")
	}
	files.none(50 * time.Millisecond)
	if got := h.lines("calls"); len(got) != 2 {
		t.Fatal("cancelled or eligible request reached native server", got)
	}
}

func errMessage(m map[string]json.RawMessage) string {
	var e rpcError
	json.Unmarshal(m["error"], &e)
	return e.Message
}

func toolNames(t *testing.T, m map[string]json.RawMessage) []string {
	var r struct {
		Tools []struct {
			Name string `json:"name"`
		} `json:"tools"`
	}
	if json.Unmarshal(m["result"], &r) != nil {
		t.Fatalf("listing: %s", m["error"])
	}
	var out []string
	for _, tool := range r.Tools {
		out = append(out, tool.Name)
	}
	slices.Sort(out)
	return out
}

// Twenty connections across four "conversations" and all areas start the
// native server once and see only their area's tools; sign-in tools and
// another area's tools are neither listed nor callable.
func TestOneChildFilteredAreas(t *testing.T) {
	h := newHarness(t, Options{})
	var wg sync.WaitGroup
	var mu sync.Mutex
	listings := map[string][]string{}
	for conv := 0; conv < 4; conv++ {
		for _, area := range AreaNames() {
			wg.Add(1)
			go func(conv int, area string) {
				defer wg.Done()
				c := h.dial("a@example.test", area)
				c.request(1, "initialize", map[string]any{"protocolVersion": "2025-03-26"})
				init := c.next(10 * time.Second)
				var ir struct {
					Protocol     string `json:"protocolVersion"`
					Instructions string `json:"instructions"`
				}
				if json.Unmarshal(init["result"], &ir) != nil || ir.Protocol != "2025-03-26" || ir.Instructions != "fake instructions" {
					t.Errorf("initialize: %s", init["result"])
				}
				c.request(2, "tools/list", map[string]any{})
				names := toolNames(t, c.next(10*time.Second))
				c.request(3, "ping", nil)
				c.next(5 * time.Second)
				mu.Lock()
				listings[area] = names
				mu.Unlock()
			}(conv, area)
		}
	}
	wg.Wait()
	want := map[string][]string{"files": {"list-folder-files", "search-query", "download-bytes-to-file"}, "mail": {"download-bytes-to-file", "send-mail", "list-mail-folders"}, "admin": {"delete-mail-folder", "list-mail-folders"}, "teams": {"search-query", "download-bytes-to-file", "send-chat-message", "send-channel-message", "reply-to-channel-message"}, "calendar": nil, "contacts": nil}
	for area, names := range want {
		slices.Sort(names)
		if !slices.Equal(listings[area], names) {
			t.Errorf("%s lists %v, want %v", area, listings[area], names)
		}
	}
	if starts := h.lines("starts"); len(starts) != 1 {
		t.Fatalf("native starts: %v", starts)
	}
	files := h.dial("a@example.test", "files")
	if m := files.call(1, "delete-mail-folder", map[string]any{}); errMessage(m) != errUnknownTool.Message {
		t.Fatalf("files area ran an admin tool: %s", m)
	}
	if m := files.call(4, "send-chat-message", map[string]any{}); errMessage(m) != errUnknownTool.Message {
		t.Fatalf("files area sent a Teams message: %s", m)
	}
	if m := files.call(2, "login", map[string]any{}); errMessage(m) != errUnknownTool.Message {
		t.Fatalf("sign-in tool callable: %s", m)
	}
	if got := text(t, files.call(3, "list-folder-files", map[string]any{"tag": "x"})); got != "a@example.test:list-folder-files:x" {
		t.Fatalf("call: %q", got)
	}
	admin := h.dial("a@example.test", "admin")
	if got := text(t, admin.call("s", "delete-mail-folder", map[string]any{})); got != "a@example.test:delete-mail-folder:" {
		t.Fatalf("admin call: %q", got)
	}
}

func TestSharedMailboxRequiresGrantAreaAndTarget(t *testing.T) {
	h := newHarness(t, Options{})
	const account = "a@example.test"
	const folders = "list-shared-mailbox-folders"
	mail := h.dial(account, "mail")
	mail.request(1, "tools/list", nil)
	if names := toolNames(t, mail.next(5*time.Second)); slices.Contains(names, folders) || !slices.Contains(names, "list-mail-folders") {
		t.Fatalf("personal-only surface: %v", names)
	}
	target := map[string]any{"userId": "dispatch@example.test"}
	if got := errMessage(mail.call(2, folders, target)); !strings.Contains(got, SharedMailScope) {
		t.Fatalf("missing grant: %q", got)
	}
	h.mu.Lock()
	h.accounts[account] = "-shared"
	h.mu.Unlock()
	mail.request(3, "tools/list", nil)
	names := toolNames(t, mail.next(5*time.Second))
	for _, name := range SharedMailTools {
		if !slices.Contains(names, name) {
			t.Errorf("shared mail surface missing %s: %v", name, names)
		}
	}
	if slices.Contains(names, "send-shared-mailbox-mail") {
		t.Fatal("shared send appeared")
	}
	admin := h.dial(account, "admin")
	admin.request(1, "tools/list", nil)
	if slices.Contains(toolNames(t, admin.next(5*time.Second)), folders) {
		t.Fatal("shared read listed in admin area")
	}
	for _, response := range []map[string]json.RawMessage{
		admin.call(2, folders, target),
		mail.call(4, "send-shared-mailbox-mail", target),
	} {
		if errMessage(response) != errUnknownTool.Message {
			t.Fatalf("wrong area or shared send dispatched: %v", response)
		}
	}
	for i, args := range []map[string]any{
		{}, {"userId": "me"}, {"userId": []string{"dispatch@example.test"}},
		{"userId": "dispatch@example.test", "user-id": "other@example.test"},
		{"userId": "dispatch@example.test", "mailFolderId": ".."},
	} {
		if got := errMessage(mail.call(10+i, folders, args)); !strings.Contains(got, "Name the shared mailbox") {
			t.Fatalf("invalid target accepted: %v: %q", args, got)
		}
	}
	if got := errMessage(mail.call(20, "list-shared-mailbox-folder-messages", target)); !strings.Contains(got, "folder or message ID") {
		t.Fatalf("missing folder accepted: %q", got)
	}
	if got := text(t, mail.call(21, folders, target)); got != "a@example.test-shared:"+folders+":" {
		t.Fatalf("shared read: %q", got)
	}
	other := h.dial("b@example.test", "mail")
	if got := errMessage(other.call(1, folders, target)); !strings.Contains(got, SharedMailScope) {
		t.Fatalf("second account inherited the grant: %q", got)
	}
	if got := h.lines("calls"); len(got) != 1 {
		t.Fatalf("unexpected dispatch: %v", got)
	}
}

// A guarded call (sending, deleting, sharing) runs only through a relay
// whose parent Pi asks the person first. From any other relay, such as a
// Taskfleet worker's Pi that loads no permission hook, it is refused with an
// error that sends the agent back to the conversation, and the native server
// never sees it; reads still run there. Without Asks nothing is guarded-callable.
func TestGuardedCallsNeedAnAskingPi(t *testing.T) {
	var mu sync.Mutex
	var judged []int
	worker := newHarness(t, Options{Asks: func(pid int) *os.Process {
		mu.Lock()
		judged = append(judged, pid)
		mu.Unlock()
		return nil
	}})
	mail := worker.dial("a@example.test", "mail")
	if m := mail.call(1, "send-mail", map[string]any{"tag": "worker"}); errMessage(m) != errNotAsked.Message {
		t.Fatalf("worker sent mail: %s", m)
	}
	teams := worker.dial("a@example.test", "teams")
	if m := teams.call(1, "send-chat-message", map[string]any{"tag": "worker"}); errMessage(m) != errNotAsked.Message {
		t.Fatalf("worker sent a Teams message: %s", m)
	}
	if got := text(t, mail.call(2, "list-mail-folders", map[string]any{"tag": "read"})); got != "a@example.test:list-mail-folders:read" {
		t.Fatalf("worker read: %q", got)
	}
	// The filter judges the tool the native server will run: a second
	// spelling of the key or a duplicate key cannot show it another name.
	for i, raw := range []string{
		`{"name":"send-mail","Name":"list-mail-folders","arguments":{"tag":"spelled"}}`,
		`{"name":"list-mail-folders","name":"send-mail","arguments":{"tag":"duplicate"}}`,
	} {
		mail.send(map[string]any{"jsonrpc": "2.0", "id": 10 + i, "method": "tools/call", "params": json.RawMessage(raw)})
		if m := mail.next(10 * time.Second); errMessage(m) != errNotAsked.Message {
			t.Fatalf("%s: %s", raw, m)
		}
	}
	mail.send(map[string]any{"jsonrpc": "2.0", "id": 20, "method": "tools/call", "params": json.RawMessage(`{"Name":"list-mail-folders"}`)})
	if m := mail.next(10 * time.Second); errMessage(m) != errUnknownTool.Message {
		t.Fatalf("a key other than name named the tool: %s", m)
	}
	for _, line := range worker.lines("calls") {
		if strings.Contains(line, "send-") {
			t.Fatalf("native server saw a refused call: %v", worker.lines("calls"))
		}
	}
	mu.Lock()
	if len(judged) == 0 || judged[0] != os.Getppid() {
		t.Fatalf("Asks judged %v, want the relay's parent %d", judged, os.Getppid())
	}
	mu.Unlock()

	browser := newHarness(t, Options{})
	if got := text(t, browser.dial("a@example.test", "mail").call(1, "send-mail", map[string]any{"tag": "asked"})); got != "a@example.test:send-mail:asked" {
		t.Fatalf("conversation send: %q", got)
	}

	unset := startHarness(t, Options{})
	if m := unset.dial("a@example.test", "admin").call(1, "delete-mail-folder", map[string]any{}); errMessage(m) != errNotAsked.Message {
		t.Fatalf("nil Asks ran a guarded call: %s", m)
	}
}

// The relay a Pi starts itself is that Pi's child and is asked; the same
// relay started by a shell under it (a Pi's bash tool, a worker's launcher)
// has the shell as its parent and is refused.
func TestGuardedCallsJudgeTheRelaysParent(t *testing.T) {
	self, err := os.FindProcess(os.Getpid())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = self.Release() })
	h := newHarness(t, Options{Asks: func(pid int) *os.Process {
		if pid == self.Pid {
			return self
		}
		return nil
	}})
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	run := func(cmd *exec.Cmd, tag string) (send, read map[string]json.RawMessage) {
		t.Helper()
		cmd.Env = []string{"FAKE_RELAY_HOME=" + h.home, "FAKE_RELAY_AREA=mail", "PATH=/usr/bin:/bin"}
		in, _ := cmd.StdinPipe()
		out, _ := cmd.StdoutPipe()
		if err := cmd.Start(); err != nil {
			t.Fatal(err)
		}
		defer cmd.Wait()
		defer in.Close()
		r := bufio.NewReader(out)
		next := func() map[string]json.RawMessage {
			line, err := readLine(r, 1<<20)
			if err != nil {
				t.Fatalf("relay output: %v", err)
			}
			var m map[string]json.RawMessage
			json.Unmarshal(line, &m)
			return m
		}
		io.WriteString(in, `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"send-mail","arguments":{"tag":"`+tag+`"}}}`+"\n")
		send = next()
		io.WriteString(in, `{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list-mail-folders","arguments":{"tag":"`+tag+`"}}}`+"\n")
		return send, next()
	}
	send, _ := run(exec.Command(exe), "direct")
	if got := text(t, send); got != "a@example.test:send-mail:direct" {
		t.Fatalf("direct child: %q", got)
	}
	// The trailing command keeps the shell from exec'ing the relay in place.
	send, read := run(exec.Command("/bin/sh", "-c", `"$0"; :`, exe), "shell")
	if errMessage(send) != errNotAsked.Message {
		t.Fatalf("relay under a shell sent mail: %s", send)
	}
	if got := text(t, read); got != "a@example.test:list-mail-folders:shell" {
		t.Fatalf("relay under a shell could not read: %q", got)
	}
}

func TestProcParent(t *testing.T) {
	if got := procParent(os.Getpid()); got != os.Getppid() {
		t.Fatalf("procParent = %d, want %d", got, os.Getppid())
	}
	if got := procParent(-1); got != 0 {
		t.Fatalf("unknown process: %d", got)
	}
}

// Request ids are the client's own: two clients using the same id and the
// same progress token each get their own answer and progress.
func TestIDsAndProgressStayWithTheirClient(t *testing.T) {
	h := newHarness(t, Options{})
	a := h.dial("a@example.test", "files")
	b := h.dial("a@example.test", "files")
	for _, c := range []*mcpClient{a, b} {
		c.request(1, "tools/list", map[string]any{})
		c.next(10 * time.Second)
	}
	a.request(7, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"tag": "A", "delay": 100}, "_meta": map[string]any{"progressToken": 1}})
	b.request(7, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"tag": "B", "delay": 50}, "_meta": map[string]any{"progressToken": 1}})
	for name, c := range map[string]*mcpClient{"A": a, "B": b} {
		progress := c.next(5 * time.Second)
		var p struct {
			Token   json.RawMessage `json:"progressToken"`
			Message string          `json:"message"`
		}
		json.Unmarshal(progress["params"], &p)
		if string(progress["method"]) != `"notifications/progress"` || string(p.Token) != "1" || p.Message != name {
			t.Fatalf("%s progress: %s", name, progress)
		}
		resp := c.next(5 * time.Second)
		if string(resp["id"]) != "7" || text(t, resp) != "a@example.test:search-query:"+name {
			t.Fatalf("%s answer: %s", name, resp)
		}
	}
}

// Another account's call waits for the running account's call to finish,
// then the child is stopped and reaped before the next one starts: never
// two at once, and the first answer still reaches its client.
func TestAccountSwitchDrainsAndReaps(t *testing.T) {
	h := newHarness(t, Options{})
	a := h.dial("a@example.test", "files")
	b := h.dial("b@example.test", "files")
	a.request(1, "tools/list", map[string]any{})
	a.next(10 * time.Second)
	a.request(2, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"tag": "slow", "delay": 600}})
	time.Sleep(100 * time.Millisecond)
	b.request(1, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"tag": "b"}})
	first := a.next(10 * time.Second)
	if text(t, first) != "a@example.test:search-query:slow" {
		t.Fatalf("a: %s", first)
	}
	if got := text(t, b.next(10*time.Second)); got != "b@example.test:search-query:b" {
		t.Fatalf("b: %q", got)
	}
	// a's next call switches back.
	if got := text(t, a.call(3, "search-query", map[string]any{"tag": "again"})); got != "a@example.test:search-query:again" {
		t.Fatalf("a again: %q", got)
	}
	if starts := h.lines("starts"); !slices.Equal(starts, []string{"a@example.test", "b@example.test", "a@example.test"}) {
		t.Fatalf("starts: %v", starts)
	}
	if overlap := h.lines("overlap"); len(overlap) != 0 {
		t.Fatalf("two native processes ran at once: %v", overlap)
	}
	// A changed binding of the same account (a new level) is a switch too,
	// and its listing is not answered from the old one's.
	h.mu.Lock()
	h.accounts["a@example.test"] = "+level"
	h.mu.Unlock()
	if got := text(t, a.call(4, "search-query", map[string]any{"tag": "level"})); got != "a@example.test+level:search-query:level" {
		t.Fatalf("after level change: %q", got)
	}
}

func TestRunningMicrosoftRelayChecksTheSiteRuleAtEachCall(t *testing.T) {
	h := newHarness(t, Options{})
	const account = "a@example.test"
	c := h.dial(account, "files")
	call := func(id int) map[string]json.RawMessage {
		return c.call(id, "search-query", map[string]any{"tag": "allowed"})
	}
	if got := text(t, call(1)); got != account+":search-query:allowed" {
		t.Fatal(got)
	}
	h.mu.Lock()
	h.accounts[account] = "paused"
	h.mu.Unlock()
	if got := errMessage(call(2)); !strings.Contains(got, "capability_off") {
		t.Fatalf("existing relay didn't report the live rule: %q", got)
	}
	h.mu.Lock()
	h.accounts[account] = ""
	h.mu.Unlock()
	if got := text(t, call(3)); got != account+":search-query:allowed" {
		t.Fatal(got)
	}
}

func TestPauseDrainsAndReapsBeforeNativeCacheWrite(t *testing.T) {
	h := newHarness(t, Options{})
	c := h.dial("a@example.test", "mail")
	c.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "inflight", "delay": 400}})
	deadline := time.Now().Add(5 * time.Second)
	for len(h.lines("calls")) == 0 {
		if time.Now().After(deadline) {
			t.Fatal("call never dispatched")
		}
		time.Sleep(10 * time.Millisecond)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	resume, err := h.srv.Pause(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer resume()
	if got := text(t, c.next(time.Second)); got != "a@example.test:send-mail:inflight" {
		t.Fatal(got)
	}
	if h.srv.Running() != 0 {
		t.Fatal("pause returned before reaping")
	}
	c.request(2, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "queued"}})
	c.none(100 * time.Millisecond)
	if len(h.lines("starts")) != 1 || len(h.lines("calls")) != 1 {
		t.Fatal("native work admitted during pause")
	}
	resume()
	if got := text(t, c.next(5*time.Second)); got != "a@example.test:send-mail:queued" {
		t.Fatal(got)
	}
	if len(h.lines("starts")) != 2 || len(h.lines("calls")) != 2 || len(h.lines("overlap")) != 0 {
		t.Fatal("restart overlapped or replayed a call")
	}
}

func TestPauseWithoutEndpointOwnershipRefuses(t *testing.T) {
	s := NewServer(nil, Options{})
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	if resume, err := s.Pause(ctx); err == nil {
		resume()
		t.Fatal("non-serving daemon permitted a native cache write")
	}
	if ctx.Err() != nil {
		t.Fatal("pause waited for a scheduler that never started")
	}
}

func TestCancelledPauseReleasesSlot(t *testing.T) {
	h := newHarness(t, Options{})
	c := h.dial("a@example.test", "mail")
	c.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "inflight", "delay": 400}})
	deadline := time.Now().Add(5 * time.Second)
	for len(h.lines("calls")) == 0 {
		if time.Now().After(deadline) {
			t.Fatal("call never dispatched")
		}
		time.Sleep(10 * time.Millisecond)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if resume, err := h.srv.Pause(ctx); err == nil {
		resume()
		t.Fatal("canceled pause succeeded")
	}
	if got := text(t, c.next(5*time.Second)); got != "a@example.test:send-mail:inflight" {
		t.Fatal(got)
	}
	if got := text(t, c.call(2, "send-mail", map[string]any{"tag": "next"})); got != "a@example.test:send-mail:next" {
		t.Fatal(got)
	}
}

// A native crash fails the call as of unknown outcome and never sends it
// again; the next call starts a fresh child.
func TestCrashIsNotReplayed(t *testing.T) {
	h := newHarness(t, Options{})
	c := h.dial("a@example.test", "mail")
	m := c.call(1, "send-mail", map[string]any{"crash": true, "tag": "once"})
	assertToolOutcome(t, m, tooloutcome.MicrosoftWrite, errUpstream.Message)
	time.Sleep(200 * time.Millisecond)
	if calls := h.lines("calls"); !slices.Equal(calls, []string{"a@example.test send-mail once"}) {
		t.Fatalf("calls after crash: %v", calls)
	}
	if got := text(t, c.call(2, "send-mail", map[string]any{"tag": "next"})); got != "a@example.test:send-mail:next" {
		t.Fatalf("after restart: %q", got)
	}
	if calls := h.lines("calls"); len(calls) != 2 {
		t.Fatalf("calls: %v", calls)
	}
}

// The writer can pick up a reply as soon as it is enqueued. Inspect the
// slot at that handoff, rather than relying on a socket scheduling race.
func TestReplyReleasesSlotBeforeHandoff(t *testing.T) {
	id := json.RawMessage(`1`)
	for _, tc := range []struct {
		name string
		run  func(*client)
	}{
		{"result", func(c *client) { c.reply(id, struct{}{}) }},
		{"error", func(c *client) { c.errorReply(id, errStart) }},
		{"managed tool error", func(c *client) { c.toolOrError(id, "tools/call", errStart, tooloutcome.MicrosoftStart) }},
		{"upstream", func(c *client) {
			ch := &child{inflight: map[int64]*call{2: {c: c, id: id}}}
			c.s.routeResponse(ch, json.RawMessage(`2`), []byte(`{"jsonrpc":"2.0","id":2,"result":{}}`))
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c := &client{
				s: NewServer(nil, Options{PerClient: 1}), pi: &os.Process{},
				outstanding: map[string]bool{}, withdrawn: map[string]bool{},
			}
			handoffs := 0
			c.enqueue = func(line []byte) {
				handoffs++
				if len(c.outstanding) != 0 {
					t.Errorf("reply handed off with its slot still held: %s", line)
				}
			}
			if e := c.begin(id); e != nil {
				t.Fatal(e)
			}
			if e := c.begin(id); e == nil || e.Message != "duplicate request id" {
				t.Fatalf("duplicate while outstanding: got %v", e)
			}
			if e := c.begin(json.RawMessage(`2`)); e != errTooMany {
				t.Fatalf("concurrent request at capacity: got %v", e)
			}
			tc.run(c)
			if handoffs != 1 {
				t.Fatalf("got %d replies, want one", handoffs)
			}
			if e := c.begin(id); e != nil {
				t.Fatalf("sequential request reusing the ID: %v", e)
			}
			c.withdrawn[string(id)] = true
			tc.run(c)
			if handoffs != 1 {
				t.Fatal("reply handed off for a withdrawn request")
			}
			if e := c.begin(id); e != nil || c.cancelled(id) {
				t.Fatalf("withdrawn request still owns the ID: %v", e)
			}
		})
	}
}

func TestToolStartAndQueueOutcomesDoNotDispatch(t *testing.T) {
	h := newHarness(t, Options{PerClient: 1})
	h.mu.Lock()
	h.accounts["b@example.test"] = "-start-failure"
	h.mu.Unlock()
	b := h.dial("b@example.test", "mail")
	const hint = "The Microsoft server could not be started for this account. Its Settings card shows whether it needs a new sign-in: /settings/agent-data#connection/microsoft/b%40example.test"
	assertToolOutcome(t, b.call(1, "list-mail-messages", nil), tooloutcome.MicrosoftStart, hint)
	b.request(2, "initialize", nil)
	if got := errMessage(b.next(5 * time.Second)); got != hint {
		t.Fatalf("discovery failure should remain an RPC error, got %q", got)
	}

	a := h.dial("a@example.test", "mail")
	a.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"hang": true, "tag": "first"}})
	deadline := time.Now().Add(5 * time.Second)
	for len(h.lines("calls")) == 0 && time.Now().Before(deadline) {
		time.Sleep(5 * time.Millisecond)
	}
	assertToolOutcome(t, a.call(2, "send-mail", nil), tooloutcome.MicrosoftQueue, errTooMany.Message)
	if calls := h.lines("calls"); !slices.Equal(calls, []string{"a@example.test send-mail first"}) {
		t.Fatalf("only the admitted call should be dispatched, got %v", calls)
	}
}

func TestToolOutcomeNamespaceIsRelayOwned(t *testing.T) {
	h := newHarness(t, Options{})
	c := h.dial("a@example.test", "files")
	m := c.call(1, "search-query", map[string]any{"tag": "reserved-outcome"})
	assertToolOutcome(t, m, "", "a@example.test:search-query:reserved-outcome")
	if !strings.Contains(string(m["result"]), `"other":"kept"`) {
		t.Fatalf("unrelated upstream fields were lost: %s", m)
	}
}

// Cancelling a sent call reaches the native server and nothing is answered;
// cancelling a queued call removes it before it is ever sent. A closed
// connection cancels what it still had in flight.
func TestCancellation(t *testing.T) {
	h := newHarness(t, Options{})
	a := h.dial("a@example.test", "files")
	a.request(1, "tools/list", map[string]any{})
	a.next(10 * time.Second)
	a.request(2, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"hang": true, "tag": "sent"}})
	time.Sleep(100 * time.Millisecond)
	// b's call queues behind a's account switch.
	b := h.dial("b@example.test", "files")
	b.request(9, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"tag": "queued"}})
	time.Sleep(100 * time.Millisecond)
	b.send(map[string]any{"jsonrpc": "2.0", "method": "notifications/cancelled", "params": map[string]any{"requestId": 9}})
	a.send(map[string]any{"jsonrpc": "2.0", "method": "notifications/cancelled", "params": map[string]any{"requestId": 2}})
	a.none(400 * time.Millisecond)
	b.none(400 * time.Millisecond)
	if got := h.lines("cancelled"); len(got) != 1 {
		t.Fatalf("native cancellations: %v", got)
	}
	for _, call := range h.lines("calls") {
		if strings.HasSuffix(call, "queued") {
			t.Fatalf("a cancelled queued call was sent: %v", call)
		}
	}
	a.request(3, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"hang": true, "tag": "orphan"}})
	// Close only once the call is in flight; a queued one is simply dropped.
	for deadline := time.Now().Add(10 * time.Second); !slices.Contains(h.lines("calls"), "a@example.test search-query orphan"); {
		if time.Now().After(deadline) {
			t.Fatalf("orphan never sent: %v", h.lines("calls"))
		}
		time.Sleep(20 * time.Millisecond)
	}
	a.conn.Close()
	deadline := time.Now().Add(5 * time.Second)
	for len(h.lines("cancelled")) < 2 {
		if time.Now().After(deadline) {
			t.Fatalf("disconnect did not cancel: %v calls %v starts %v", h.lines("cancelled"), h.lines("calls"), h.lines("starts"))
		}
		time.Sleep(20 * time.Millisecond)
	}
}

// An account the daemon's records do not hold, an unknown area and a
// malformed hello get nothing from the native server.
func TestSpoofedClaims(t *testing.T) {
	h := newHarness(t, Options{})
	c := h.dial("someone@else.test", "files")
	c.request(1, "initialize", map[string]any{})
	if m := c.next(5 * time.Second); errMessage(m) != errAccount.Message {
		t.Fatalf("unknown account: %s", m)
	}
	c.request(2, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{}})
	if m := c.next(5 * time.Second); errMessage(m) != errAccount.Message {
		t.Fatalf("unknown account call: %s", m)
	}
	u := h.dial("a@example.test", "everything")
	u.request(1, "tools/list", map[string]any{})
	if m := u.next(5 * time.Second); m["error"] == nil {
		t.Fatalf("unknown area answered: %s", m)
	}
	conn, err := dialOnce(h.home)
	if err != nil {
		t.Fatal(err)
	}
	conn.Write([]byte(`{"habitat_mcp":1,"provider":"microsoft","account":"a@example.test","area":"files","command":"/bin/sh"}` + "\n"))
	conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	if n, err := conn.Read(make([]byte, 1)); n != 0 || !errors.Is(err, io.EOF) {
		t.Fatalf("hello with an extra field was not refused: %d %v", n, err)
	}
	if starts := h.lines("starts"); len(starts) != 0 {
		t.Fatalf("a spoofed claim started the native server: %v", starts)
	}
}

// The endpoint is private: its directory 0700 and socket 0600, both the
// person's; a directory another account could write is refused by the
// relay, and a second daemon of the same person does not serve.
func TestEndpointIsPrivateAndSingle(t *testing.T) {
	h := newHarness(t, Options{})
	st, err := os.Stat(filepath.Dir(SocketPath(h.home)))
	if err != nil || st.Mode().Perm() != 0700 {
		t.Fatalf("directory: %v %v", st.Mode(), err)
	}
	st, err = os.Lstat(SocketPath(h.home))
	if err != nil || st.Mode().Perm() != 0600 || st.Mode()&os.ModeSocket == 0 {
		t.Fatalf("socket: %v %v", st.Mode(), err)
	}
	second := NewServer(func(string) (Binding, error) { return Binding{}, errors.New("no") }, Options{})
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	if err := second.Serve(ctx, h.home); err != nil {
		t.Fatal(err)
	}
	// The first still serves.
	c := h.dial("a@example.test", "files")
	c.request(1, "ping", nil)
	c.next(5 * time.Second)

	os.Chmod(filepath.Dir(SocketPath(h.home)), 0750)
	if _, err := dialOnce(h.home); !errors.Is(err, errPeer) {
		t.Fatalf("group-readable directory accepted: %v", err)
	}
	os.Chmod(filepath.Dir(SocketPath(h.home)), 0700)
}

// WhileNotServed holds off a daemon from serving, and runs nothing while
// another serves: a startup step that renames a native cache needs both.
func TestWhileNotServedExcludesServing(t *testing.T) {
	h := newHarness(t, Options{})
	ran := false
	if free, err := WhileNotServed(h.home, func() { ran = true }); err != nil || free || ran {
		t.Fatalf("ran beside a serving daemon: %v %v %v", free, err, ran)
	}
	home := t.TempDir()
	os.Chmod(home, 0700)
	served := make(chan bool, 1)
	if free, err := WhileNotServed(home, func() {
		second := NewServer(func(string) (Binding, error) { return Binding{}, errors.New("no") }, Options{})
		ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
		defer cancel()
		go func() { <-second.Serving(); served <- true }()
		_ = second.Serve(ctx, home)
	}); err != nil || !free {
		t.Fatal(free, err)
	}
	select {
	case <-served:
		t.Fatal("a daemon served while the lock was held")
	default:
	}
}

// A connection from another kernel UID is dropped before its hello is read.
// The peer UID is the kernel's; an unprivileged test cannot make another
// UID's connection, so the UID read is replaced for this one test.
func TestForeignPeerUIDIsDropped(t *testing.T) {
	h := newHarness(t, Options{})
	foreign := os.Geteuid() + 1
	peerUIDOverride.Store(&foreign)
	defer peerUIDOverride.Store(nil)
	// Keep the socket path within sockaddr_un even with a long test TMPDIR,
	// but don't use dialOnce: here only the server must check the peer UID.
	dir, err := openStateDir(h.home, false)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(dir)
	conn, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: fdPath(dir, socketName), Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	conn.Write([]byte(`{"habitat_mcp":1,"provider":"microsoft","account":"a@example.test","area":"files"}` + "\n" + `{"jsonrpc":"2.0","id":1,"method":"ping"}` + "\n"))
	conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	if n, err := conn.Read(make([]byte, 64)); n != 0 || err == nil {
		t.Fatalf("foreign UID answered: %d %v", n, err)
	}
}

// With nothing to do the child stops; the next call starts it again.
func TestIdleStopAndRelease(t *testing.T) {
	h := newHarness(t, Options{Idle: 300 * time.Millisecond})
	c := h.dial("a@example.test", "files")
	text(t, c.call(1, "search-query", map[string]any{}))
	if h.srv.Running() == 0 {
		t.Fatal("child not running after a call")
	}
	deadline := time.Now().Add(5 * time.Second)
	for h.srv.Running() != 0 {
		if time.Now().After(deadline) {
			t.Fatal("idle child kept running")
		}
		time.Sleep(20 * time.Millisecond)
	}
	text(t, c.call(2, "search-query", map[string]any{}))
	h.srv.Release("a@example.test")
	if h.srv.Running() != 0 {
		t.Fatal("released account's child still runs")
	}
	if starts := h.lines("starts"); len(starts) != 2 {
		t.Fatalf("starts: %v", starts)
	}
}

// The relay carries a whole session over stdio.
func TestRelay(t *testing.T) {
	h := newHarness(t, Options{})
	inR, inW := io.Pipe()
	outR, outW := io.Pipe()
	done := make(chan error, 1)
	go func() {
		done <- Relay(h.home, Hello{Provider: "microsoft", Account: "a@example.test", Area: "files"}, nil, inR, outW)
	}()
	r := bufio.NewReader(outR)
	io.WriteString(inW, `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}`+"\n")
	line, err := readLine(r, 1<<20)
	if err != nil || !strings.Contains(string(line), `"serverInfo"`) {
		t.Fatalf("%s %v", line, err)
	}
	io.WriteString(inW, `{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list-folder-files","arguments":{"tag":"r"}}}`+"\n")
	line, _ = readLine(r, 1<<20)
	if !strings.Contains(string(line), "list-folder-files:r") {
		t.Fatalf("%s", line)
	}
	inW.Close()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("relay did not end with its stdin")
	}
	if err := Relay(h.home, Hello{Provider: "microsoft", Account: "a@example.test", Area: "nope"}, nil, strings.NewReader(""), io.Discard); err == nil {
		t.Fatal("unknown area relayed")
	}
}

// Shutdown stops the child and fails what waited.
func TestShutdownReaps(t *testing.T) {
	h := newHarness(t, Options{})
	c := h.dial("a@example.test", "files")
	text(t, c.call(1, "search-query", map[string]any{}))
	pid := h.srv.Running()
	h.close()
	if err := syscall.Kill(pid, 0); err == nil {
		t.Fatalf("native process %d survived shutdown", pid)
	}
	_ = strconv.Itoa
}

// An answer past the line bound fails its call as of unknown outcome, the
// child is stopped and reaped even though it is stuck writing, and the next
// call gets a fresh child.
func TestOversizedAnswerDoesNotWedgeTheSlot(t *testing.T) {
	h := newHarness(t, Options{MaxLine: 256 << 10})
	c := h.dial("a@example.test", "files")
	m := c.call(1, "search-query", map[string]any{"huge": 1 << 20})
	assertToolOutcome(t, m, tooloutcome.MicrosoftRead, errUpstream.Message)
	if got := text(t, c.call(2, "search-query", map[string]any{"tag": "after"})); got != "a@example.test:search-query:after" {
		t.Fatalf("after: %q", got)
	}
	if overlap := h.lines("overlap"); len(overlap) != 0 {
		t.Fatalf("overlap: %v", overlap)
	}
}

// A child that starts while the server shuts down is stopped, not awaited.
func TestShutdownStopsAStartingChild(t *testing.T) {
	release := make(chan struct{})
	var once sync.Once
	opt := Options{started: func(Binding) { once.Do(func() { <-release }) }}
	h := newHarness(t, opt)
	c := h.dial("a@example.test", "files")
	c.request(1, "tools/list", map[string]any{})
	for deadline := time.Now().Add(5 * time.Second); len(h.lines("starts")) == 0; {
		if time.Now().After(deadline) {
			t.Fatal("never started")
		}
		time.Sleep(10 * time.Millisecond)
	}
	h.stop()
	time.Sleep(50 * time.Millisecond)
	close(release)
	select {
	case <-h.done:
	case <-time.After(10 * time.Second):
		t.Fatal("shutdown waited forever on a starting child")
	}
	lock, _ := os.OpenFile(filepath.Join(h.dir, "running.lock"), os.O_RDWR, 0600)
	defer lock.Close()
	if err := syscall.Flock(int(lock.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); err != nil {
		t.Fatal("native process survived shutdown")
	}
}

// A call that waited while its account's binding changed is failed, never
// sent to the old child; removal fails what was queued for the account.
func TestQueuedCallsDoNotOutliveTheirBinding(t *testing.T) {
	h := newHarness(t, Options{})
	a := h.dial("a@example.test", "files")
	b := h.dial("b@example.test", "files")
	a.request(1, "tools/list", map[string]any{})
	a.next(10 * time.Second)
	a.request(2, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"delay": 400, "tag": "running"}})
	time.Sleep(100 * time.Millisecond)
	b.request(1, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"tag": "b"}})
	time.Sleep(50 * time.Millisecond)
	a.request(3, "tools/call", map[string]any{"name": "search-query", "arguments": map[string]any{"tag": "queued"}})
	time.Sleep(50 * time.Millisecond)
	h.mu.Lock()
	h.accounts["a@example.test"] = "+downgraded"
	h.mu.Unlock()
	b.send(map[string]any{"jsonrpc": "2.0", "method": "notifications/cancelled", "params": map[string]any{"requestId": 1}})
	got := map[string]string{}
	for i := 0; i < 2; i++ {
		m := a.next(10 * time.Second)
		if m["error"] != nil {
			got[string(m["id"])] = errMessage(m)
		} else {
			got[string(m["id"])] = text(t, m)
		}
	}
	if got["2"] != "a@example.test:search-query:running" || got["3"] != errChanged.Message {
		t.Fatalf("answers: %v", got)
	}
	for _, call := range h.lines("calls") {
		if strings.HasSuffix(call, "queued") {
			t.Fatalf("stale call sent: %v", h.lines("calls"))
		}
	}
}

// A request of a client that is gone is never dispatched.
func TestGoneClientIsNotAdmitted(t *testing.T) {
	h := newHarness(t, Options{})
	c := h.dial("a@example.test", "files")
	text(t, c.call(1, "search-query", map[string]any{}))
	b, _ := h.srv.resolve("a@example.test")
	gone := &client{s: h.srv, closed: true, outstanding: map[string]bool{"9": true}, withdrawn: map[string]bool{}}
	h.srv.submit(&call{c: gone, id: json.RawMessage("9"), method: "tools/call", params: json.RawMessage(`{"name":"search-query","arguments":{"tag":"ghost"}}`), binding: b})
	time.Sleep(200 * time.Millisecond)
	for _, call := range h.lines("calls") {
		if strings.HasSuffix(call, "ghost") {
			t.Fatal("a gone client's call was sent")
		}
	}
	if len(gone.outstanding) != 0 {
		t.Fatal("refused request kept its slot")
	}
}
