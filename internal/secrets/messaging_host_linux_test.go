//go:build linux

package secrets

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

// TestFakeMessagingAdapter is the fake adapter child, not a test: the
// companion launches this binary with fixed arguments naming a fixture
// controller socket. It writes what the test tells it to emit, reports every
// frame the companion sends, and keeps its "native state" in its working
// directory, the private directory the companion gave it.
func TestFakeMessagingAdapter(t *testing.T) {
	i := slices.Index(os.Args, "fake-messaging-adapter")
	if i < 0 || i+2 >= len(os.Args) {
		t.Skip("fake adapter child only")
	}
	os.Exit(fakeAdapter(os.Args[i+1], os.Args[i+2]))
}

func fakeAdapter(ctl, app string) int {
	c, err := net.Dial("unix", ctl)
	if err != nil {
		return 2
	}
	cwd, _ := os.Getwd()
	state, err := os.ReadFile("device")
	if err != nil {
		state = []byte("-")
	}
	fmt.Fprintf(c, "hello %s %s %d %d %s\n", app, cwd, os.Getuid(), len(os.Environ()), state)
	go func() {
		in := bufio.NewScanner(os.Stdin)
		for in.Scan() {
			fmt.Fprintf(c, "got %s\n", in.Text())
		}
		fmt.Fprintf(c, "stdin-closed\n")
	}()
	r := bufio.NewScanner(c)
	for r.Scan() {
		cmd, arg, _ := strings.Cut(r.Text(), " ")
		switch cmd {
		case "emit":
			fmt.Fprintln(os.Stdout, arg)
		case "state":
			if os.WriteFile("device", []byte(arg), 0600) != nil {
				return 3
			}
		case "exit":
			return 4
		}
	}
	return 0
}

type fakeController struct {
	t  *testing.T
	ln *net.UnixListener
	rt MessagingRuntime
}

func newFakeController(t *testing.T, app MessagingApp) *fakeController {
	t.Helper()
	return fakeControllerAt(t, filepath.Join(t.TempDir(), "ctl"), app)
}

func fakeControllerAt(t *testing.T, path string, app MessagingApp) *fakeController {
	t.Helper()
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	return &fakeController{t: t, ln: ln, rt: MessagingRuntime{Path: exe, Args: []string{"-test.run=^TestFakeMessagingAdapter$", "--", "fake-messaging-adapter", path, string(app)}}}
}

type fakeChild struct {
	t     *testing.T
	c     *net.UnixConn
	r     *bufio.Reader
	app   string
	dir   string
	uid   string
	env   string
	state string
}

func (f *fakeController) next() *fakeChild {
	f.t.Helper()
	_ = f.ln.SetDeadline(time.Now().Add(10 * time.Second))
	c, err := f.ln.AcceptUnix()
	if err != nil {
		f.t.Fatal("adapter child did not start", err)
	}
	f.t.Cleanup(func() { c.Close() })
	child := &fakeChild{t: f.t, c: c, r: bufio.NewReader(c)}
	line := child.line()
	parts := strings.SplitN(line, " ", 6)
	if len(parts) != 6 || parts[0] != "hello" {
		f.t.Fatal("bad hello", line)
	}
	child.app, child.dir, child.uid, child.env, child.state = parts[1], parts[2], parts[3], parts[4], parts[5]
	return child
}

func (f *fakeController) none(within time.Duration) {
	f.t.Helper()
	_ = f.ln.SetDeadline(time.Now().Add(within))
	if c, err := f.ln.AcceptUnix(); err == nil {
		c.Close()
		f.t.Fatal("unexpected adapter child")
	}
}

func (c *fakeChild) line() string {
	c.t.Helper()
	_ = c.c.SetReadDeadline(time.Now().Add(10 * time.Second))
	s, err := c.r.ReadString('\n')
	if err != nil {
		c.t.Fatal("adapter child line", err)
	}
	return strings.TrimSuffix(s, "\n")
}

func (c *fakeChild) emit(frame string) {
	c.t.Helper()
	if _, err := fmt.Fprintf(c.c, "emit %s\n", frame); err != nil {
		c.t.Fatal(err)
	}
}

func (c *fakeChild) command(s string) {
	c.t.Helper()
	if _, err := fmt.Fprintln(c.c, s); err != nil {
		c.t.Fatal(err)
	}
}

func (c *fakeChild) expect(frame string) {
	c.t.Helper()
	if got := c.line(); got != "got "+frame {
		c.t.Fatalf("adapter received %q, want %q", got, frame)
	}
}

// gone waits for the child's end without accepting another frame from it.
func (c *fakeChild) gone() {
	c.t.Helper()
	_ = c.c.SetReadDeadline(time.Now().Add(10 * time.Second))
	for {
		s, err := c.r.ReadString('\n')
		if err != nil {
			return
		}
		if strings.HasPrefix(s, "got ") {
			c.t.Fatal("dead adapter received", s)
		}
	}
}

func eventually(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(5 * time.Millisecond) {
		if ok() {
			return
		}
	}
	t.Fatal("timed out waiting for", what)
}

const sessionA = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
const sessionB = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

func newTestHost(t *testing.T, apps ...MessagingApp) (*MessagingHost, string, map[MessagingApp]*fakeController) {
	t.Helper()
	state := t.TempDir()
	if err := os.Chmod(state, 0700); err != nil {
		t.Fatal(err)
	}
	ctls := map[MessagingApp]*fakeController{}
	rts := map[MessagingApp]MessagingRuntime{}
	for _, app := range apps {
		ctls[app] = newFakeController(t, app)
		rts[app] = ctls[app].rt
	}
	ctx, cancel := context.WithCancel(context.Background())
	h, err := NewMessagingHost(ctx, state, os.Geteuid(), rts)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		for app := range h.apps {
			_ = h.Disconnect(app)
		}
		cancel()
	})
	return h, state, ctls
}

func chatsFrame(event, account string) string {
	return fmt.Sprintf(`{"event":%q,"account":%q,"chats":[{"peer":"peer-a","label":"Alice"},{"peer":"peer-b","label":"Bob"}]}`, event, account)
}

// linkDevice drives one attempt to an installed link and returns the
// long-lived child.
func linkDevice(t *testing.T, h *MessagingHost, ctl *fakeController, app MessagingApp, account string) *fakeChild {
	t.Helper()
	if err := h.Begin(app, sessionA); err != nil {
		t.Fatal(err)
	}
	stage := ctl.next()
	stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
	stage.command("state " + account)
	stage.emit(fmt.Sprintf(`{"event":"linked","account":%q}`, account))
	stage.gone()
	live := ctl.next()
	if live.state != account || filepath.Base(live.dir) != "live" {
		t.Fatalf("live session did not open the staged state: %+v", live)
	}
	mark := filepath.Join(filepath.Dir(live.dir), pendingMark)
	if _, err := os.Stat(mark); err != nil {
		t.Fatal("uncommitted install is not marked", err)
	}
	live.expect(`{"op":"run"}`)
	live.emit(chatsFrame("ready", account))
	eventually(t, "installed link", func() bool { return h.m.Status(app) == MessagingEmpty })
	// Only an accepted link loses its mark, so restart finds a device. The
	// directory itself never moves under the running adapter.
	eventually(t, "commit", func() bool {
		_, err := os.Stat(mark)
		return os.IsNotExist(err)
	})
	if b, err := os.ReadFile(filepath.Join(live.dir, "device")); err != nil || string(b) != account {
		t.Fatal("committed state", err)
	}
	if _, err := os.Stat(stage.dir); !os.IsNotExist(err) {
		t.Fatal("stage directory survived installation", err)
	}
	return live
}

func selectLabel(t *testing.T, h *MessagingHost, app MessagingApp, labels ...string) {
	t.Helper()
	view := h.m.Settings(app)
	var ids []string
	for _, c := range view.Chats {
		if slices.Contains(labels, c.Label) {
			ids = append(ids, c.ID)
		}
	}
	if err := h.Select(app, view.Generation, ids); err != nil {
		t.Fatal(err)
	}
}

func messageFrame(account, peer, text string, sent time.Time) string {
	return fmt.Sprintf(`{"event":"message","account":%q,"peer":%q,"text":%q,"sent_at":%d}`, account, peer, text, sent.UnixMilli())
}

func TestMessagingHostSupervisesFakeAdapter(t *testing.T) {
	h, state, ctls := newTestHost(t, Signal)
	if h.m.Status(WhatsApp) != MessagingDisabled || h.Begin(WhatsApp, sessionA) == nil {
		t.Fatal("an app without an installed adapter is enabled")
	}
	ctl := ctls[Signal]
	if err := h.Begin(Signal, sessionA); err != nil {
		t.Fatal(err)
	}
	stage := ctl.next()
	if stage.uid != fmt.Sprint(os.Geteuid()) || stage.env != "4" || !strings.HasPrefix(stage.dir, filepath.Join(state, "messaging", "signal", "stage-")) || stage.app != "signal" {
		t.Fatalf("adapter identity, environment or directory: %+v", stage)
	}
	stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
	stage.emit(`{"event":"pairing","pairing":"sgnl://linkdevice?fixture=1"}`)
	eventually(t, "pairing", func() bool { return h.Control(Signal, sessionA).Pairing != "" })
	if v := h.Control(Signal, sessionB); v.Pairing != "" || v.State != MessagingLinking {
		t.Fatal("pairing material reached another session", v)
	}
	// Another session's cancel or logout leaves the attempt alone; a new
	// code from the same session replaces it and discards staged keys.
	h.Cancel(Signal, sessionB)
	h.EndSession(sessionB)
	stage.command("state staged-key")
	if err := h.Begin(Signal, sessionA); err != nil {
		t.Fatal(err)
	}
	stage.gone()
	if _, err := os.Stat(stage.dir); !os.IsNotExist(err) {
		t.Fatal("replaced attempt kept staged keys", err)
	}
	replacement := ctl.next()
	replacement.expect(`{"op":"link","device_name":"Open Habitat"}`)
	h.EndSession(sessionA)
	replacement.gone()
	eventually(t, "logout ends the attempt", func() bool { return h.m.Status(Signal) == MessagingUnlinked })

	live := linkDevice(t, h, ctl, Signal, "account-1")
	var st os.FileInfo
	st, err := os.Stat(filepath.Join(live.dir, "device"))
	if err != nil || st.Mode().Perm() != 0600 {
		t.Fatal("native state is not private", st, err)
	}
	if d, err := os.Stat(live.dir); err != nil || d.Mode().Perm() != 0700 {
		t.Fatal("native state directory is not private", err)
	}
	if h.Begin(Signal, sessionA) == nil {
		t.Fatal("a new attempt replaced an installed link")
	}
	before := time.Now().Add(-time.Second)
	selectLabel(t, h, Signal, "Alice")
	chats := h.m.List(Signal)
	if len(chats) != 1 || chats[0].Label != "Alice" {
		t.Fatal("selection", chats)
	}
	handle := chats[0].Handle
	live.emit(messageFrame("account-1", "peer-a", "before selection", before))
	live.emit(messageFrame("account-1", "peer-b", "unselected", time.Now()))
	live.emit(messageFrame("account-1", "peer-a", "hello", time.Now()))
	eventually(t, "selected text", func() bool { got, _ := h.m.Read(Signal, handle); return len(got) == 1 })
	if got, _ := h.m.Read(Signal, handle); got[0].Text != "hello" {
		t.Fatal("ingest", got)
	}

	done := make(chan MessageOutcome, 1)
	go func() { done <- h.m.Send(context.Background(), Signal, handle, "reply") }()
	live.expect(`{"op":"send","account":"account-1","peer":"peer-a","text":"reply","id":1}`)
	// An incoming event while the send holds the slot lock must not delay
	// the result behind it.
	live.emit(messageFrame("account-1", "peer-a", "concurrent", time.Now()))
	live.emit(`{"event":"sent","id":1,"outcome":"accepted"}`)
	if got := <-done; got != MessageAccepted {
		t.Fatal("send outcome", got)
	}

	// Transient loss fences use, keeps picks and drops backlog.
	live.emit(`{"event":"unavailable"}`)
	eventually(t, "pause", func() bool { return h.m.Status(Signal) == MessagingUnavailable })
	if _, err := h.m.Read(Signal, handle); err == nil || h.m.Send(context.Background(), Signal, handle, "offline") != MessageRejected {
		t.Fatal("paused link served use")
	}
	outage := time.Now()
	time.Sleep(5 * time.Millisecond)
	live.emit(chatsFrame("ready", "account-1"))
	eventually(t, "recovery", func() bool { return h.m.Status(Signal) == MessagingReady })
	live.emit(messageFrame("account-1", "peer-a", "backlog", outage))
	live.emit(messageFrame("account-1", "peer-a", "fresh", time.Now()))
	eventually(t, "fresh text", func() bool {
		got, _ := h.m.Read(Signal, handle)
		return len(got) > 0 && got[len(got)-1].Text == "fresh"
	})
	if got, _ := h.m.Read(Signal, handle); len(got) != 3 || got[0].Text != "hello" || got[1].Text != "concurrent" {
		t.Fatal("recovery kept backlog or lost retained text", got)
	}

	// A child that dies with a send in flight leaves delivery unknown, and
	// its replacement is never asked to send it again.
	go func() { done <- h.m.Send(context.Background(), Signal, handle, "uncertain") }()
	live.expect(`{"op":"send","account":"account-1","peer":"peer-a","text":"uncertain","id":2}`)
	live.command("exit")
	if got := <-done; got != MessageUnknown {
		t.Fatal("uncertain send", got)
	}
	eventually(t, "crash fences use", func() bool { return h.m.Status(Signal) == MessagingUnavailable })
	restarted := ctl.next()
	restarted.expect(`{"op":"run"}`)
	restarted.emit(chatsFrame("ready", "account-1"))
	eventually(t, "restart recovery", func() bool { return h.m.Status(Signal) == MessagingReady })
	if got := h.m.List(Signal); len(got) != 1 || got[0].Handle != handle {
		t.Fatal("restart lost picks", got)
	}

	// A protocol violation ends the child like a crash.
	restarted.emit(`{"event":"ready","raw_rpc":"x"}`)
	restarted.gone()
	again := ctl.next()
	again.expect(`{"op":"run"}`)
	again.emit(chatsFrame("ready", "account-1"))
	eventually(t, "recovery after violation", func() bool { return h.m.Status(Signal) == MessagingReady })

	// Disconnect stops the child and deletes native state and picks.
	if err := h.Disconnect(Signal); err != nil {
		t.Fatal(err)
	}
	again.gone()
	if _, err := os.Stat(again.dir); !os.IsNotExist(err) || h.m.Status(Signal) != MessagingUnlinked || len(h.m.List(Signal)) != 0 {
		t.Fatal("disconnect kept state", err)
	}
	ctl.none(1500 * time.Millisecond)
}

func TestMessagingHostLateAndMismatchedLinks(t *testing.T) {
	h, _, ctls := newTestHost(t, Signal, WhatsApp)
	ctl := ctls[Signal]

	// Cancel between the stage's success and the session's first answer:
	// the late session cannot install, and its state is discarded.
	if err := h.Begin(Signal, sessionA); err != nil {
		t.Fatal(err)
	}
	stage := ctl.next()
	stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
	stage.command("state account-1")
	stage.emit(`{"event":"linked","account":"account-1"}`)
	live := ctl.next()
	live.expect(`{"op":"run"}`)
	h.Cancel(Signal, sessionA)
	live.gone()
	if _, err := os.Stat(live.dir); !os.IsNotExist(err) || h.m.Status(Signal) != MessagingUnlinked {
		t.Fatal("canceled link kept state", err)
	}

	// The session must verify the same account the stage linked.
	if err := h.Begin(Signal, sessionA); err != nil {
		t.Fatal(err)
	}
	stage = ctl.next()
	stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
	stage.emit(`{"event":"linked","account":"account-1"}`)
	live = ctl.next()
	live.expect(`{"op":"run"}`)
	live.emit(chatsFrame("ready", "account-2"))
	live.gone()
	eventually(t, "mismatch refused", func() bool { return h.m.Status(Signal) == MessagingUnlinked })
	eventually(t, "mismatched state discarded", func() bool { _, err := os.Stat(live.dir); return os.IsNotExist(err) })

	// Apps are distinct: the WhatsApp adapter is its own child and state.
	wa := linkDevice(t, h, ctls[WhatsApp], WhatsApp, "wa-account")
	if wa.app != "whatsapp" || h.m.Status(Signal) != MessagingUnlinked || !strings.Contains(wa.dir, "/whatsapp/") {
		t.Fatal("apps share a slot", wa)
	}

	// Terminal provider evidence revokes the device and its state.
	sig := linkDevice(t, h, ctl, Signal, "account-1")
	selectLabel(t, h, Signal, "Alice", "Bob")
	sig.emit(`{"event":"lost","reason":"relink"}`)
	sig.gone()
	eventually(t, "relink", func() bool { return h.m.Status(Signal) == MessagingRelink })
	if _, err := os.Stat(sig.dir); !os.IsNotExist(err) || len(h.m.List(Signal)) != 0 {
		t.Fatal("lost link kept state or picks", err)
	}
	if h.m.Status(WhatsApp) != MessagingEmpty {
		t.Fatal("one app's loss reached the other")
	}
	// A stale Settings view cannot select on the relinked device.
	old := h.m.Settings(WhatsApp)
	if err := h.Disconnect(WhatsApp); err != nil {
		t.Fatal(err)
	}
	wa.gone()
	linkDevice(t, h, ctls[WhatsApp], WhatsApp, "wa-account")
	if h.Select(WhatsApp, old.Generation, []string{old.Chats[0].ID}) == nil || len(h.m.List(WhatsApp)) != 0 {
		t.Fatal("a stale view selected on a replacement device")
	}
}

func TestMessagingHostRestoresWithoutGrants(t *testing.T) {
	state := t.TempDir()
	if err := os.Chmod(state, 0700); err != nil {
		t.Fatal(err)
	}
	for _, dir := range []string{"messaging", "messaging/signal", "messaging/signal/live", "messaging/signal/stage-0011223344556677"} {
		if err := os.Mkdir(filepath.Join(state, dir), 0700); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(state, "messaging/signal/live/device"), []byte("account-1"), 0600); err != nil {
		t.Fatal(err)
	}
	ctl := newFakeController(t, Signal)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	h, err := NewMessagingHost(ctx, state, os.Geteuid(), map[MessagingApp]MessagingRuntime{Signal: ctl.rt})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(state, "messaging/signal/stage-0011223344556677")); !os.IsNotExist(err) {
		t.Fatal("interrupted attempt's staged keys survived restart", err)
	}
	live := ctl.next()
	if live.state != "account-1" {
		t.Fatal("restore did not open native state", live.state)
	}
	live.expect(`{"op":"run"}`)
	// Before the adapter verifies the device, Settings must not call it
	// unlinked: the device is on disk and Disconnect has to stay offered.
	if v := h.Control(Signal, sessionA); v.State != MessagingUnavailable || v.Generation != "" {
		t.Fatal("pending restore", v)
	}
	live.emit(chatsFrame("ready", "account-1"))
	eventually(t, "restored link", func() bool { return h.m.Status(Signal) == MessagingEmpty })
	if len(h.m.List(Signal)) != 0 {
		t.Fatal("restart restored grants")
	}
	// Shutdown stops the child but keeps the device.
	cancel()
	live.gone()
	if _, err := os.Stat(filepath.Join(state, "messaging/signal/live/device")); err != nil {
		t.Fatal("shutdown discarded native state", err)
	}
}

func TestMessagingControlRoutes(t *testing.T) {
	h, _, ctls := newTestHost(t, Signal)
	srv := Handler(Config{Person: "alice", State: "/nonexistent-state"}, h, nil)
	call := func(path, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, httptest.NewRequest(http.MethodPost, path, strings.NewReader(body)))
		return w
	}
	for _, c := range []struct{ path, body string }{
		{"/v1/messaging/signal/status", `{"session":"short"}`},
		{"/v1/messaging/signal/status", `{"session":"` + sessionA + `","account":"x"}`},
		{"/v1/messaging/signal/status", `{"session":"` + sessionA + `","chats":["x"]}`},
		{"/v1/messaging/signal/status?x=1", `{"session":"` + sessionA + `"}`},
		{"/v1/messaging/signal/raw", `{"session":"` + sessionA + `"}`},
		{"/v1/messaging/telegram/status", `{"session":"` + sessionA + `"}`},
		{"/v1/messaging/signal%2Fstatus", `{"session":"` + sessionA + `"}`},
	} {
		if w := call(c.path, c.body); w.Code < 400 || w.Code == 409 {
			t.Fatalf("%s %s: %d", c.path, c.body, w.Code)
		}
	}
	decode := func(w *httptest.ResponseRecorder) MessagingControlReply {
		t.Helper()
		var r MessagingControlReply
		if w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" || json.Unmarshal(w.Body.Bytes(), &r) != nil {
			t.Fatalf("reply %d %s", w.Code, w.Body.String())
		}
		return r
	}
	if r := decode(call("/v1/messaging/signal/link", `{"session":"`+sessionA+`"}`)); r.State != MessagingLinking {
		t.Fatal(r)
	}
	stage := ctls[Signal].next()
	stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
	stage.emit(`{"event":"pairing","pairing":"sgnl://linkdevice?fixture=2"}`)
	eventually(t, "pairing", func() bool { return h.Control(Signal, sessionA).Pairing != "" })
	if r := decode(call("/v1/messaging/signal/status", `{"session":"`+sessionA+`"}`)); r.Pairing != "" || r.ExpiresAt != nil {
		t.Fatal("ordinary status returned pairing material")
	}
	if r := decode(call("/v1/messaging/signal/pairing", `{"session":"`+sessionA+`"}`)); r.Pairing != "sgnl://linkdevice?fixture=2" || r.ExpiresAt == nil {
		t.Fatal("owner session lost pairing", r)
	}
	if r := decode(call("/v1/messaging/signal/pairing", `{"session":"`+sessionB+`"}`)); r.Pairing != "" || r.ExpiresAt != nil {
		t.Fatal("pairing reached another session", r)
	}
	if w := call("/v1/messaging/session-end", `{"session":"`+sessionA+`"}`); w.Code != 204 {
		t.Fatal(w.Code)
	}
	stage.gone()
	live := linkDevice(t, h, ctls[Signal], Signal, "account-1")
	view := decode(call("/v1/messaging/signal/status", `{"session":"`+sessionB+`"}`))
	if view.State != MessagingEmpty || len(view.Chats) != 2 || view.Generation == "" || strings.Contains(fmt.Sprint(view), "peer-") || strings.Contains(fmt.Sprint(view), "account-1") {
		t.Fatal("settings view", view)
	}
	sel := fmt.Sprintf(`{"session":%q,"generation":%q,"chats":[%q]}`, sessionB, view.Generation, view.Chats[0].ID)
	if r := decode(call("/v1/messaging/signal/select", sel)); r.State != MessagingReady || !r.Chats[0].Selected {
		t.Fatal("select", r)
	}
	stale := fmt.Sprintf(`{"session":%q,"generation":%q,"chats":[]}`, sessionB, strings.Repeat("0", 32))
	if w := call("/v1/messaging/signal/select", stale); w.Code != 409 || len(h.m.List(Signal)) != 1 {
		t.Fatal("stale withdrawal reported as success", w.Code)
	}
	if r := decode(call("/v1/messaging/signal/disconnect", `{"session":"`+sessionB+`"}`)); r.State != MessagingUnlinked || len(r.Chats) != 0 {
		t.Fatal("disconnect", r)
	}
	live.gone()
}

func TestDecodeMessagingReplyIsClosed(t *testing.T) {
	soon := time.Now().Add(time.Minute).UTC().Format(time.RFC3339Nano)
	good := `{"version":1,"app":"signal","state":"available","generation":"0123456789abcdef0123456789abcdef","chats":[{"id":"00000000000000000000000000000001","label":"A","selected":true,"number":"+15550122","profile_name":"A. Example","shared_group":"Fixture group","last_activity":1767268800000}]}`
	if r, err := DecodeMessagingReply(strings.NewReader(good), Signal); err != nil || len(r.Chats) != 1 || r.Chats[0].LastActivity != 1767268800000 || r.Chats[0].ChatHints != (ChatHints{Number: "+15550122", ProfileName: "A. Example", SharedGroup: "Fixture group"}) {
		t.Fatal(r, err)
	}
	for _, bad := range []string{
		strings.Replace(good, `"app":"signal"`, `"app":"whatsapp"`, 1),
		strings.Replace(good, `"state":"available"`, `"state":"raw"`, 1),
		strings.Replace(good, `"00000000000000000000000000000001"`, `"+15550100"`, 1),
		strings.Replace(good, `"generation":"0123456789abcdef0123456789abcdef",`, ``, 1),
		strings.Replace(good, `"version":1`, `"version":1,"peer":"x"`, 1),
		strings.Replace(good, `"+15550122"`, `"not a number"`, 1),
		strings.Replace(good, `"number":`, `"group":true,"number":`, 1),
		strings.Replace(good, `"A. Example"`, `"A\u202e"`, 1),
		strings.Replace(good, `1767268800000`, `-1`, 1),
		strings.Replace(good, `1767268800000`, `9007199254740992`, 1),
		`{"version":1,"app":"signal","state":"available","pairing":"sgnl://x","expires_at":"` + soon + `"}`,
		`{"version":1,"app":"signal","state":"linking","pairing":"sgnl://x"}`,
		`{"version":1,"app":"signal","state":"linking","pairing":"sgnl://x","expires_at":"2999-01-01T00:00:00Z"}`,
	} {
		if _, err := DecodeMessagingReply(strings.NewReader(bad), Signal); err == nil {
			t.Fatal("accepted", bad)
		}
	}
}

func preparedState(t *testing.T, apps ...string) string {
	t.Helper()
	state := t.TempDir()
	if err := os.Chmod(state, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(state, "messaging"), 0700); err != nil {
		t.Fatal(err)
	}
	for _, app := range apps {
		if err := os.Mkdir(filepath.Join(state, "messaging", app), 0700); err != nil {
			t.Fatal(err)
		}
	}
	return state
}

func TestMessagingHostStopDuringInstallRestoresNothing(t *testing.T) {
	state := preparedState(t)
	ctl := newFakeController(t, Signal)
	ctx, cancel := context.WithCancel(context.Background())
	h, err := NewMessagingHost(ctx, state, os.Geteuid(), map[MessagingApp]MessagingRuntime{Signal: ctl.rt})
	if err != nil {
		t.Fatal(err)
	}
	if err := h.Begin(Signal, sessionA); err != nil {
		t.Fatal(err)
	}
	stage := ctl.next()
	stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
	stage.command("state account-1")
	stage.emit(`{"event":"linked","account":"account-1"}`)
	live := ctl.next()
	live.expect(`{"op":"run"}`)
	// The companion stops before the session's first ready.
	cancel()
	live.gone()
	eventually(t, "uncommitted install discarded", func() bool {
		entries, err := os.ReadDir(filepath.Join(state, "messaging", "signal"))
		return err == nil && len(entries) == 0
	})
	// A crash leaves the marked install behind instead; startup discards
	// it, and a legacy pending directory too.
	for _, d := range []string{"pending", "live"} {
		if err := os.Mkdir(filepath.Join(state, "messaging", "signal", d), 0700); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(state, "messaging", "signal", pendingMark), nil, 0600); err != nil {
		t.Fatal(err)
	}
	ctx2, cancel2 := context.WithCancel(context.Background())
	defer cancel2()
	h2, err := NewMessagingHost(ctx2, state, os.Geteuid(), map[MessagingApp]MessagingRuntime{Signal: ctl.rt})
	if err != nil {
		t.Fatal(err)
	}
	ctl.none(500 * time.Millisecond)
	if h2.m.Status(Signal) != MessagingUnlinked {
		t.Fatal("an uncommitted link was restored")
	}
	if entries, err := os.ReadDir(filepath.Join(state, "messaging", "signal")); err != nil || len(entries) != 0 {
		t.Fatal("uncommitted state survived restart", entries, err)
	}
}

// Cancel racing the first ready has one outcome: no link and no state, or
// an installed link with its state. Never a published link without state.
func TestMessagingHostCancelRacesCommit(t *testing.T) {
	h, state, ctls := newTestHost(t, Signal)
	ctl := ctls[Signal]
	for i := range 20 {
		if err := h.Begin(Signal, sessionA); err != nil {
			t.Fatal(i, err)
		}
		stage := ctl.next()
		stage.expect(`{"op":"link","device_name":"Open Habitat"}`)
		stage.command("state account-1")
		stage.emit(`{"event":"linked","account":"account-1"}`)
		live := ctl.next()
		live.expect(`{"op":"run"}`)
		live.emit(chatsFrame("ready", "account-1"))
		if i%2 == 0 {
			time.Sleep(time.Duration(i) * 100 * time.Microsecond)
		}
		// Explicit cancel and logout's session-end notice take the same
		// path: either they win, or the link is installed and visible.
		if i%3 == 0 {
			h.EndSession(sessionA)
		} else {
			h.Cancel(Signal, sessionA)
		}
		time.Sleep(20 * time.Millisecond)
		dev := filepath.Join(state, "messaging", "signal", "live", "device")
		_, err := os.Stat(dev)
		switch h.m.Status(Signal) {
		case MessagingEmpty:
			if err != nil {
				t.Fatal(i, "installed link without native state", err)
			}
		case MessagingUnlinked:
			if !os.IsNotExist(err) {
				t.Fatal(i, "canceled link kept native state", err)
			}
		default:
			t.Fatal(i, "state", h.m.Status(Signal))
		}
		if err := h.Disconnect(Signal); err != nil {
			t.Fatal(err)
		}
		live.c.Close()
	}
}

// Logout cancels a pending pairing only best-effort. A link that committed
// before the notice arrived stays: it is the person's own device on their
// own account, shown in Settings and removable with Disconnect.
func TestMessagingHostLogoutAfterCommitLeavesVisibleLink(t *testing.T) {
	h, _, ctls := newTestHost(t, Signal)
	live := linkDevice(t, h, ctls[Signal], Signal, "account-1")
	h.EndSession(sessionA)
	if v := h.Control(Signal, sessionB); v.State != MessagingEmpty || v.Generation == "" || len(v.Chats) == 0 || v.Pairing != "" {
		t.Fatalf("committed link is not visible to another session after logout: %+v", v)
	}
	if err := h.Disconnect(Signal); err != nil {
		t.Fatal(err)
	}
	live.gone()
	if _, err := os.Stat(live.dir); !os.IsNotExist(err) {
		t.Fatal("disconnect kept native state", err)
	}
	if h.m.Status(Signal) != MessagingUnlinked {
		t.Fatal("state after disconnect", h.m.Status(Signal))
	}
}

func TestMessagingHostLostBeforeRestore(t *testing.T) {
	state := preparedState(t, "signal")
	if err := os.Mkdir(filepath.Join(state, "messaging/signal/live"), 0700); err != nil {
		t.Fatal(err)
	}
	ctl := newFakeController(t, Signal)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	h, err := NewMessagingHost(ctx, state, os.Geteuid(), map[MessagingApp]MessagingRuntime{Signal: ctl.rt})
	if err != nil {
		t.Fatal(err)
	}
	live := ctl.next()
	live.expect(`{"op":"run"}`)
	live.emit(`{"event":"lost","reason":"relink"}`)
	live.gone()
	eventually(t, "relink", func() bool { return h.m.Status(Signal) == MessagingRelink })
	if _, err := os.Stat(filepath.Join(state, "messaging/signal/live")); !os.IsNotExist(err) {
		t.Fatal("revoked device kept state", err)
	}
	ctl.none(1500 * time.Millisecond)
}

func TestMessagingHostRefusalStartsNothing(t *testing.T) {
	state := preparedState(t, "signal")
	if err := os.Mkdir(filepath.Join(state, "messaging/signal/live"), 0700); err != nil {
		t.Fatal(err)
	}
	// The other app's directory is not private.
	if err := os.Mkdir(filepath.Join(state, "messaging/whatsapp"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(filepath.Join(state, "messaging/whatsapp"), 0755); err != nil {
		t.Fatal(err)
	}
	signal := newFakeController(t, Signal)
	whatsapp := newFakeController(t, WhatsApp)
	for range 5 {
		if _, err := NewMessagingHost(context.Background(), state, os.Geteuid(), map[MessagingApp]MessagingRuntime{Signal: signal.rt, WhatsApp: whatsapp.rt}); err == nil {
			t.Fatal("accepted a non-private app directory")
		}
	}
	signal.none(500 * time.Millisecond)
}

// An offered app whose native state cannot be opened reads as needing an
// operator, distinct from an app the installation does not offer, and
// refuses every change.
func TestUnusableMessagingHostNeedsOperator(t *testing.T) {
	h := unusableMessagingHost(map[MessagingApp]MessagingRuntime{Signal: {}})
	if v := h.Control(Signal, sessionA); v.State != MessagingUnsupported || v.Generation != "" || v.Pairing != "" {
		t.Fatal("offered app", v)
	}
	if h.Control(WhatsApp, sessionA).State != MessagingDisabled {
		t.Fatal("app not offered")
	}
	if h.Begin(Signal, sessionA) == nil || h.Disconnect(Signal) == nil || h.Select(Signal, "", nil) == nil {
		t.Fatal("unusable host accepted a change")
	}
	h.EndSession(sessionA)
}

// Settings views race: a tab still showing an older selection cannot undo a
// revocation another tab saved, whatever order the saves arrive in.
func TestMessagingHostStaleSelectionCannotUndoRevocation(t *testing.T) {
	h, _, ctls := newTestHost(t, Signal)
	linkDevice(t, h, ctls[Signal], Signal, "account-1")
	selectLabel(t, h, Signal, "Alice")
	stale := h.Control(Signal, "")
	fresh := h.Control(Signal, "")
	var alice string
	for _, c := range stale.Chats {
		if c.Label == "Alice" && c.Selected {
			alice = c.ID
		}
	}
	if alice == "" {
		t.Fatal("selection not shown", stale)
	}
	if err := h.Select(Signal, fresh.Generation, []string{}); err != nil {
		t.Fatal(err)
	}
	if err := h.Select(Signal, stale.Generation, []string{alice}); err == nil {
		t.Fatal("an older view restored a revoked chat")
	}
	if got := h.m.List(Signal); len(got) != 0 {
		t.Fatal("revocation undone", got)
	}
	// Ids stay stable on the same device, so a re-read view can choose again.
	again := h.Control(Signal, "")
	if again.Generation == stale.Generation || h.Select(Signal, again.Generation, []string{alice}) != nil || len(h.m.List(Signal)) != 1 {
		t.Fatal("a fresh view could not reselect", again)
	}
}

// A chat the provider stops listing loses its grant. If it reappears, a view
// read while it was still selected cannot grant it again.
func TestMessagingHostAutomaticRevocationFencesOlderViews(t *testing.T) {
	h, _, ctls := newTestHost(t, Signal)
	live := linkDevice(t, h, ctls[Signal], Signal, "account-1")
	selectLabel(t, h, Signal, "Alice")
	stale := h.Control(Signal, "")
	var alice string
	for _, c := range stale.Chats {
		if c.Label == "Alice" {
			alice = c.ID
		}
	}
	live.emit(`{"event":"chats","account":"account-1","chats":[{"peer":"peer-b","label":"Bob"}]}`)
	eventually(t, "revoked", func() bool { return len(h.m.List(Signal)) == 0 })
	live.emit(chatsFrame("chats", "account-1"))
	eventually(t, "reappeared", func() bool { return len(h.Control(Signal, "").Chats) == 2 })
	if h.Select(Signal, stale.Generation, []string{alice}) == nil || len(h.m.List(Signal)) != 0 {
		t.Fatal("an older view granted an automatically revoked chat again")
	}
}

// A mark left by an earlier failure, with no live state, guards nothing and
// must not block the next link.
func TestMessagingHostStaleMarkDoesNotBlockLink(t *testing.T) {
	h, state, ctls := newTestHost(t, Signal)
	if err := os.WriteFile(filepath.Join(state, "messaging", "signal", pendingMark), nil, 0600); err != nil {
		t.Fatal(err)
	}
	linkDevice(t, h, ctls[Signal], Signal, "account-1")
}
