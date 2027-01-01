//go:build linux

package browserhost

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/wsframe"
)

// Opt-in native evidence with real Xvnc and Chrome in a disposable profile:
//
//	OH_BROWSER_NATIVE=/usr/bin/Xtigervnc:/opt/google/chrome/google-chrome
//
// TestNativePopupIsMarkedAndFitted needs only that. The relaunch case also
// needs OH_BROWSER_NATIVE_COPY, a writable copy of Chrome's directory whose
// program the test replaces as a package upgrade does. A copy outside
// /opt/google/chrome gets no sandbox from the host's AppArmor profile, so
// that case runs it with --no-sandbox: it proves the relaunch, not the
// sandbox.

type nativeCDP struct {
	t    *testing.T
	c    net.Conn
	r    *bufio.Reader
	next int
}

func dialNative(t *testing.T, dir string) *nativeCDP {
	t.Helper()
	c, err := net.Dial("unix", filepath.Join(dir, CDPSocket))
	if err != nil {
		t.Fatal(err)
	}
	key, _ := wsframe.NewKey()
	fmt.Fprintf(c, "GET /devtools/browser HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: %s\r\n\r\n", key)
	r := bufio.NewReader(c)
	res, err := http.ReadResponse(r, nil)
	if err != nil || !wsframe.ValidResponse(res, key) {
		t.Fatalf("cdp upgrade %v %v", res, err)
	}
	return &nativeCDP{t: t, c: c, r: r}
}

func (n *nativeCDP) call(method string, params any, session string) json.RawMessage {
	n.t.Helper()
	n.next++
	msg := map[string]any{"id": n.next, "method": method, "params": params}
	if session != "" {
		msg["sessionId"] = session
	}
	b, _ := json.Marshal(msg)
	if _, err := n.c.Write(wsframe.AppendFrame(nil, wsframe.OpText, b, true)); err != nil {
		n.t.Fatal(err)
	}
	_ = n.c.SetReadDeadline(time.Now().Add(20 * time.Second))
	for {
		f, err := wsframe.ReadFrame(n.r, 16<<20, false)
		if err != nil {
			n.t.Fatalf("%s: %v", method, err)
		}
		var reply struct {
			ID     int             `json:"id"`
			Result json.RawMessage `json:"result"`
			Error  json.RawMessage `json:"error"`
		}
		if json.Unmarshal(f.Payload, &reply) != nil || reply.ID != n.next {
			continue
		}
		if len(reply.Error) > 0 {
			n.t.Fatalf("%s: %s", method, reply.Error)
		}
		return reply.Result
	}
}

func (n *nativeCDP) close() { n.c.Close() }

func nativeHost(t *testing.T, chrome string, args ...string) (dir string, stop func()) {
	t.Helper()
	return nativeHostConfig(t, chrome, nil, args...)
}

func nativeHostConfig(t *testing.T, chrome string, configure func(*Config), args ...string) (dir string, stop func()) {
	t.Helper()
	spec := os.Getenv("OH_BROWSER_NATIVE")
	if spec == "" {
		t.Skip("set OH_BROWSER_NATIVE=<Xvnc>:<Chrome> for native browser evidence")
	}
	xvnc, defaultChrome, _ := strings.Cut(spec, ":")
	if chrome == "" {
		chrome = defaultChrome
	}
	root, err := os.MkdirTemp("/var/tmp", "ohnb")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(root) })
	dir = filepath.Join(root, "host")
	home := filepath.Join(root, "home")
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	cfg := Config{Dir: dir, Xvnc: xvnc, Chrome: chrome, Profile: filepath.Join(home, "profile"), Cache: filepath.Join(home, "cache"),
		Idle: time.Hour, Width: 1280, Height: 800, Env: []string{"HOME=" + home, "LANG=C.UTF-8", "PATH=/usr/bin:/bin"}, ChromeArgs: args,
		Log: slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: slog.LevelInfo}))}
	if configure != nil {
		configure(&cfg)
	}
	go func() { done <- Run(ctx, cfg) }()
	deadline := time.Now().Add(40 * time.Second)
	for {
		if st, err := nativeStatus(dir); err == nil && len(st.Windows) > 0 {
			break
		}
		if time.Now().After(deadline) {
			cancel()
			t.Fatal("the browser did not start")
		}
		time.Sleep(200 * time.Millisecond)
	}
	return dir, func() {
		cancel()
		select {
		case <-done:
		case <-time.After(20 * time.Second):
			t.Error("the browser did not stop")
		}
	}
}

func TestNativeNoSaveUsesOnlyItsDisposableProfile(t *testing.T) {
	var allowed atomic.Bool
	allowed.Store(true)
	var normal, runtime string
	dir, stop := nativeHostConfig(t, "", func(cfg *Config) {
		runtime = filepath.Join(filepath.Dir(cfg.Dir), "browser-nosave")
		if err := os.Mkdir(runtime, 0700); err != nil {
			t.Fatal(err)
		}
		cfg.NoSaveDir, cfg.Allowed = runtime, allowed.Load
		logFile := filepath.Join(runtime, "chrome.log")
		cfg.ChromeArgs = append(cfg.ChromeArgs, "--enable-logging", "--log-file="+logFile)
		t.Cleanup(func() {
			if t.Failed() {
				if log, err := os.ReadFile(logFile); err == nil {
					t.Logf("Chrome diagnostic: %.4096s", log)
				}
			}
		})
		normal = cfg.Profile
	}, "--disable-background-networking")
	defer stop()
	st, err := nativeStatus(dir)
	if err != nil || !st.NoSave || !strings.HasPrefix(st.Downloads, runtime+"/session-") {
		t.Fatalf("disposable host status: %+v %v", st, err)
	}
	if _, err := os.Stat(normal); !os.IsNotExist(err) {
		t.Fatalf("ordinary profile was used: %v", err)
	}
	if _, err := os.Stat(st.Downloads); err != nil {
		t.Fatalf("default download directory: %v", err)
	}
	allowed.Store(false)
	deadline := time.Now().Add(15 * time.Second)
	for time.Now().Before(deadline) {
		if _, err := nativeStatus(dir); err != nil {
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatal("disposable host still serving after rule changed")
}

func nativeStatus(dir string) (Status, error) {
	var st Status
	res, err := ControlClient(dir).Get("http://browser" + StatusPath)
	if err != nil {
		return st, err
	}
	defer res.Body.Close()
	return st, json.NewDecoder(res.Body).Decode(&st)
}

func nativePost(t *testing.T, dir, path, body string) {
	t.Helper()
	req, _ := http.NewRequest(http.MethodPost, "http://browser"+path, strings.NewReader(body))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := ControlClient(dir).Do(req)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(res.Body)
	res.Body.Close()
	if res.StatusCode >= 300 {
		t.Fatalf("%s: %d %s", path, res.StatusCode, b)
	}
}

func waitStatus(t *testing.T, dir string, what string, ok func(Status) bool) Status {
	t.Helper()
	deadline := time.Now().Add(30 * time.Second)
	for {
		st, err := nativeStatus(dir)
		if err == nil && ok(st) {
			return st
		}
		if time.Now().After(deadline) {
			t.Fatalf("%s: last status %+v (%v)", what, st, err)
		}
		time.Sleep(300 * time.Millisecond)
	}
}

// page attaches to the first page and evaluates with a user gesture, as a
// click would.
func nativeEvaluate(t *testing.T, n *nativeCDP, target, expr string) {
	t.Helper()
	var att struct {
		SessionID string `json:"sessionId"`
	}
	_ = json.Unmarshal(n.call("Target.attachToTarget", map[string]any{"targetId": target, "flatten": true}, ""), &att)
	n.call("Runtime.evaluate", map[string]any{"expression": expr, "userGesture": true, "awaitPromise": true}, att.SessionID)
}

func nativeSite() *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		switch r.URL.Path {
		case "/popup":
			io.WriteString(w, `<!doctype html><title>Popup fixture</title><h1>Popup</h1>`)
		case "/signed":
			io.WriteString(w, `<!doctype html><title>`+map[bool]string{true: "Signed in", false: "Signed out"}[cookieSet(r)]+`</title>`)
		default:
			http.SetCookie(w, &http.Cookie{Name: "session", Value: "synthetic", Path: "/"})
			io.WriteString(w, `<!doctype html><title>Main fixture</title><h1>Main</h1>`)
		}
	}))
}

func cookieSet(r *http.Request) bool {
	c, err := r.Cookie("session")
	return err == nil && c.Value == "synthetic"
}

func TestNativeWaitingViewShowsRequestedTabWithoutTakingControl(t *testing.T) {
	dir, stop := nativeHost(t, "")
	defer stop()
	n := dialNative(t, dir)
	defer n.close()
	st, err := nativeStatus(dir)
	if err != nil || len(st.Windows) == 0 {
		t.Fatalf("initial tabs: %+v (%v)", st, err)
	}
	wanted := st.Windows[0].ID
	var foreground struct {
		TargetID string `json:"targetId"`
	}
	_ = json.Unmarshal(n.call("Target.createTarget", map[string]any{"url": "about:blank"}, ""), &foreground)
	if foreground.TargetID == "" {
		t.Fatal("could not open a second tab")
	}
	n.call("Target.activateTarget", map[string]any{"targetId": foreground.TargetID}, "")
	var attachment struct {
		SessionID string `json:"sessionId"`
	}
	_ = json.Unmarshal(n.call("Target.attachToTarget", map[string]any{"targetId": wanted, "flatten": true}, ""), &attachment)
	visibility := func() string {
		var state struct{ Result struct{ Value string } }
		_ = json.Unmarshal(n.call("Runtime.evaluate", map[string]any{"expression": "document.visibilityState", "returnByValue": true}, attachment.SessionID), &state)
		return state.Result.Value
	}
	if got := visibility(); got != "hidden" {
		t.Fatalf("the requested tab was not in the background: %q", got)
	}
	nativePost(t, dir, RequestPath, `{"text":"Sign in","window":"`+wanted+`"}`)
	if got := visibility(); got != "hidden" {
		t.Fatalf("an unpressed request moved the tab: %q", got)
	}
	nativePost(t, dir, ViewerPath, `{"opened":true,"waiting":"`+wanted+`"}`)
	if got := visibility(); got != "visible" {
		t.Fatalf("opening the waiting viewer did not bring the requested tab forward: %q", got)
	}
	st, err = nativeStatus(dir)
	if err != nil || st.Control != "agent" || st.Request == nil || st.Request.Window != wanted {
		t.Fatalf("looking changed control or cleared the request: %+v (%v)", st, err)
	}
}

func TestNativePopupIsMarkedAndFitted(t *testing.T) {
	dir, stop := nativeHost(t, "")
	defer stop()
	site := nativeSite()
	defer site.Close()
	n := dialNative(t, dir)
	st := waitStatus(t, dir, "first page", func(s Status) bool { return len(s.Windows) == 1 })
	main := st.Windows[0].ID
	var att struct {
		SessionID string `json:"sessionId"`
	}
	_ = json.Unmarshal(n.call("Target.attachToTarget", map[string]any{"targetId": main, "flatten": true}, ""), &att)
	n.call("Page.navigate", map[string]any{"url": site.URL + "/"}, att.SessionID)
	waitStatus(t, dir, "main loaded", func(s Status) bool { return len(s.Windows) == 1 && s.Windows[0].Title == "Main fixture" })
	// A feature popup asked for outside the display, and a link's tab.
	n.call("Runtime.evaluate", map[string]any{"expression": `window.open('/popup','flow','popup,width=400,height=300,left=2000,top=900'); window.open('/','_blank');`, "userGesture": true}, att.SessionID)
	n.close()
	st = waitStatus(t, dir, "popup marked", func(s Status) bool {
		popups := 0
		for _, w := range s.Windows {
			if w.Popup {
				popups++
			}
		}
		return len(s.Windows) == 3 && popups == 1
	})
	var popup string
	for _, w := range st.Windows {
		if w.Popup {
			popup = w.ID
			if w.Title != "Popup fixture" {
				t.Fatalf("marked %+v", w)
			}
		} else if w.ID != main && w.Title != "Main fixture" {
			t.Fatalf("unexpected window %+v", w)
		}
	}
	// The host fitted it to the display.
	n = dialNative(t, dir)
	defer n.close()
	var win struct {
		Bounds struct {
			Left, Top, Width, Height int
			WindowState              string
		} `json:"bounds"`
	}
	_ = json.Unmarshal(n.call("Browser.getWindowForTarget", map[string]any{"targetId": popup}, ""), &win)
	b := win.Bounds
	if b.Left != 0 || b.Top != 0 || b.Width < 1270 || b.Height < 790 || b.WindowState != "normal" {
		t.Fatalf("popup not fitted: %+v", b)
	}
	// The window request closes exactly the popup.
	nativePost(t, dir, WindowPath, `{"window":"`+popup+`"}`)
	waitStatus(t, dir, "popup closed", func(s Status) bool {
		for _, w := range s.Windows {
			if w.ID == popup || w.Popup {
				return false
			}
		}
		return len(s.Windows) == 2
	})
}

func TestNativeRelaunchKeepsSignInsTabsAndTheDisplay(t *testing.T) {
	copyDir := os.Getenv("OH_BROWSER_NATIVE_COPY")
	if copyDir == "" {
		t.Skip("set OH_BROWSER_NATIVE_COPY to a writable copy of Chrome's directory")
	}
	program := filepath.Join(copyDir, "chrome")
	settle := relaunchSettle
	relaunchSettle = 0
	defer func() { relaunchSettle = settle }()
	dir, stop := nativeHost(t, program, "--no-sandbox")
	defer stop()
	site := nativeSite()
	defer site.Close()
	n := dialNative(t, dir)
	st := waitStatus(t, dir, "first page", func(s Status) bool { return len(s.Windows) == 1 })
	var att struct {
		SessionID string `json:"sessionId"`
	}
	_ = json.Unmarshal(n.call("Target.attachToTarget", map[string]any{"targetId": st.Windows[0].ID, "flatten": true}, ""), &att)
	// A sign-in (a session cookie) and a second tab.
	n.call("Page.navigate", map[string]any{"url": site.URL + "/"}, att.SessionID)
	waitStatus(t, dir, "signed in", func(s Status) bool { return len(s.Windows) == 1 && s.Windows[0].Title == "Main fixture" })
	n.call("Target.createTarget", map[string]any{"url": site.URL + "/signed"}, "")
	waitStatus(t, dir, "second tab", func(s Status) bool { return len(s.Windows) == 2 })
	n.close()
	// The agent left now: an opening view does not relaunch yet.
	vnc, err := net.Dial("unix", filepath.Join(dir, VNCSocket))
	if err != nil {
		t.Fatal(err)
	}
	defer vnc.Close()
	hello := make([]byte, 12)
	if _, err := io.ReadFull(vnc, hello); err != nil || !bytes.HasPrefix(hello, []byte("RFB ")) {
		t.Fatalf("display %q %v", hello, err)
	}
	before := waitStatus(t, dir, "before", func(Status) bool { return true })

	// A package upgrade replaces the program on disk.
	b, err := os.ReadFile(program)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(program+".dpkg-new", b, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(program+".dpkg-new", program); err != nil {
		t.Fatal(err)
	}
	nativePost(t, dir, ViewerPath, `{"opened":true}`)
	time.Sleep(3 * time.Second)
	if st, _ := nativeStatus(dir); !sameWindows(st, before) {
		t.Fatal("relaunched while the agent had just been working")
	}
	// Once the agent has been away, a viewer opening the view relaunches.
	time.Sleep(relaunchOpening - 3*time.Second + time.Second)
	nativePost(t, dir, ViewerPath, `{"opened":true}`)
	after := waitStatus(t, dir, "relaunched", func(s Status) bool { return len(s.Windows) == 2 && !sameWindows(s, before) })
	titles := map[string]bool{}
	for _, w := range after.Windows {
		titles[w.Title] = true
	}
	// The tabs came back, and the session cookie with them.
	if !titles["Main fixture"] {
		t.Fatalf("tabs after relaunch %+v", after.Windows)
	}
	n = dialNative(t, dir)
	defer n.close()
	for _, w := range after.Windows {
		if w.Title == "Main fixture" {
			continue
		}
		var a struct {
			SessionID string `json:"sessionId"`
		}
		_ = json.Unmarshal(n.call("Target.attachToTarget", map[string]any{"targetId": w.ID, "flatten": true}, ""), &a)
		n.call("Page.reload", map[string]any{}, a.SessionID)
	}
	waitStatus(t, dir, "still signed in", func(s Status) bool {
		for _, w := range s.Windows {
			if w.Title == "Signed in" {
				return true
			}
		}
		return false
	})
	// The viewer's connection to the display stayed open throughout.
	_ = vnc.SetReadDeadline(time.Now().Add(200 * time.Millisecond))
	if _, err := vnc.Read(make([]byte, 1)); err != nil && !os.IsTimeout(err) {
		t.Fatalf("display connection lost: %v", err)
	}
}

func sameWindows(a, b Status) bool {
	ids := map[string]bool{}
	for _, w := range a.Windows {
		ids[w.ID] = true
	}
	for _, w := range b.Windows {
		if !ids[w.ID] {
			return false
		}
	}
	return len(a.Windows) == len(b.Windows)
}
