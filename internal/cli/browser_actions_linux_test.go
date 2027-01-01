//go:build linux

package cli

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
	"github.com/open-habitat/open-habitat/internal/wsframe"
)

func TestBrowserActionLeavesWaitDuringInspection(t *testing.T) {
	r := &browserhost.Request{ID: "2027-01-01T10:00:00Z", ConversationID: "pi:first"}
	for _, verb := range []string{"eval", "text", "links", "frames", "screenshot", "tabs"} {
		if resumesBrowserRequest(verb, r, r.ConversationID) {
			t.Errorf("%s would withdraw the wait during inspection", verb)
		}
	}
	if resumesBrowserRequest("goto", r, "pi:second") || !resumesBrowserRequest("goto", r, r.ConversationID) {
		t.Fatal("resumption must belong to the conversation that asked")
	}
}

func TestBrowserActionValidationBeforeConnection(t *testing.T) {
	id := strings.Repeat("A", 32)
	for _, args := range [][]string{
		{"text"}, {"goto", "--tab", ""}, {"click", "--tab", id, "--selector", " "},
		{"text", "--tab", id, "--tab", id}, {"text", "--tab", id, "--timeout-seconds", "0"},
		{"tabs", "--tab", id}, {"close", "--tab", "bad"}, {"download", "--tab", id, "--name", "../secret"},
		{"screenshot", "--tab", id, "--name", ".."}, {"type", "--tab", id, "--selector", "input"},
	} {
		if _, err := parseBrowserAction(args); err == nil {
			t.Errorf("accepted %v", args)
		}
	}
	for _, args := range [][]string{{"goto", "file:///etc/passwd"}, {"download", "https://user:secret@example.invalid"}, {"eval", " "}} {
		if _, err := agentBrowserAction(args); err == nil {
			t.Errorf("accepted %v", args)
		}
	}
}

func TestBrowserActionsRespectFeatureAndPersonControl(t *testing.T) {
	for _, tc := range []struct {
		st   browserConnectionInfo
		code string
	}{
		{browserConnectionInfo{State: "stopped"}, "browser_not_running"},
		{browserConnectionInfo{State: "running", Control: "person"}, "browser_person_control"},
	} {
		_, err := executeBrowserAction(browserAction{verb: "tabs"}, tc.st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != tc.code {
			t.Fatalf("got %v, want %s before any connection", err, tc.code)
		}
	}
}

func TestBrowserFilesNeverOverwrite(t *testing.T) {
	dir := t.TempDir()
	if _, err := saveBrowserFile(dir, "original.pdf", []byte("original")); err != nil {
		t.Fatal(err)
	}
	if _, err := saveBrowserFile(dir, "original.pdf", []byte("replacement")); err == nil {
		t.Fatal("overwrote existing file")
	}
	if err := os.Symlink("original.pdf", filepath.Join(dir, "link.pdf")); err != nil {
		t.Fatal(err)
	}
	if _, err := saveBrowserFile(dir, "link.pdf", []byte("replacement")); err == nil {
		t.Fatal("followed output symlink")
	}
	b, _ := os.ReadFile(filepath.Join(dir, "original.pdf"))
	if string(b) != "original" {
		t.Fatalf("changed %s", b)
	}
	st, _ := os.Stat(filepath.Join(dir, "original.pdf"))
	if st.Mode().Perm() != 0600 {
		t.Fatal(st.Mode())
	}
}

func TestBrowserOutputCollisionBeforeConnection(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "existing"), []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(dir, "directory"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink("missing", filepath.Join(dir, "dangling")); err != nil {
		t.Fatal(err)
	}
	for _, verb := range []string{"screenshot", "download"} {
		for _, name := range []string{"existing", "directory", "dangling"} {
			t.Run(verb+"/"+name, func(t *testing.T) {
				// No CDP listener: reaching the connection would fail differently.
				_, err := executeBrowserAction(browserAction{verb: verb, name: name, timeout: time.Second}, browserConnectionInfo{
					State: "running", Control: "agent", Socket: filepath.Join(dir, "no.sock"), Path: "/devtools/browser", Downloads: dir,
				})
				var cli *cliError
				if !errors.As(err, &cli) || cli.code != "invalid_arguments" || cli.exit != 1 || !strings.Contains(cli.message, filepath.Join(dir, name)) || !strings.Contains(cli.message, "--name") {
					t.Fatalf("expected actionable collision before connection: %v", err)
				}
			})
		}
	}
	if err := checkBrowserOutput(filepath.Join(dir, "new-directory"), "fresh.png"); err != nil {
		t.Fatal(err)
	}
	// The final exclusive create also classifies a late collision correctly.
	_, err := saveBrowserFile(dir, "existing", []byte("replacement"))
	var cli *cliError
	if !errors.As(err, &cli) || cli.code != "invalid_arguments" || cli.exit != 1 {
		t.Fatalf("late collision: %v", err)
	}
	b, _ := os.ReadFile(filepath.Join(dir, "existing"))
	if string(b) != "keep" {
		t.Fatalf("changed existing bytes: %q", b)
	}
}

func TestBrowserSkillPrintInstall(t *testing.T) {
	var raw, stderr bytes.Buffer
	if code := Run([]string{"skill", "print", "browser"}, &raw, &stderr); code != 0 {
		t.Fatal(code, stderr.String())
	}
	target := t.TempDir()
	if code, _, msg := call(t, "skill", "install", "browser", "--target", target, "--json"); code != 0 {
		t.Fatal(code, msg)
	}
	for _, path := range []string{".claude/skills/browser/SKILL.md", ".pi/agent/skills/browser/SKILL.md", ".codex/skills/browser/SKILL.md"} {
		b, err := os.ReadFile(filepath.Join(target, path))
		if err != nil || string(b) != raw.String() {
			t.Fatal(path, err)
		}
	}
}

// Opt-in native evidence: the production browser host/multiplexer and CLI action
// implementations, a synthetic signed-in site, and real sandboxed Chromium.
// The display stand-in is sufficient because Chrome runs headless; this proves
// CDP, load waits and original downloads, not VNC or installed UID isolation.
func TestBrowserActionsNative(t *testing.T) {
	ctx, st, dir, headlessShell := startBrowserActionsNative(t)
	testBrowserActionsNative(t, ctx, st, dir, headlessShell)
}

func startBrowserActionsNative(t *testing.T) (context.Context, browserConnectionInfo, string, bool) {
	t.Helper()
	chrome := os.Getenv("OH_BROWSER_ACTION_CHROME")
	if chrome == "" {
		t.Skip("set OH_BROWSER_ACTION_CHROME to a sandboxed Chromium executable")
	}
	chromeName := filepath.Base(chrome)
	headlessShell := chromeName == "chrome-headless-shell" || chromeName == "headless_shell"
	chromeArgs := []string{"--headless=new", "--site-per-process"}
	root := t.TempDir()
	display := filepath.Join(root, "display")
	if err := os.WriteFile(display, []byte("#!/usr/bin/python3\nimport os,socket,sys,time\ns=socket.socket(socket.AF_UNIX)\ns.bind(sys.argv[sys.argv.index('-rfbunixpath')+1])\ns.listen()\nos.write(3,b'99\\n')\ntime.sleep(120)\n"), 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	dir := filepath.Join(root, "host")
	done := make(chan error, 1)
	go func() {
		done <- browserhost.Run(ctx, browserhost.Config{Dir: dir, Xvnc: display, Xkbcomp: "/usr/bin/true", Chrome: chrome, Profile: filepath.Join(root, "profile"), Cache: filepath.Join(root, "cache"), Idle: time.Hour, Width: 1280, Height: 800, Env: os.Environ(), ChromeArgs: chromeArgs, Log: slog.New(slog.NewTextHandler(io.Discard, nil))})
	}()
	t.Cleanup(func() {
		cancel()
		select {
		case <-done:
		case <-time.After(5 * time.Second):
			t.Error("browser did not stop")
		}
	})
	st := browserConnectionInfo{State: "running", Control: "agent", Socket: filepath.Join(dir, browserhost.CDPSocket), Path: "/devtools/browser", Downloads: filepath.Join(root, "profile", "Downloads")}
	// Readiness polling observes a socket, never substitutes for navigation load.
	for {
		if _, err := os.Stat(st.Socket); err == nil {
			break
		}
		select {
		case err := <-done:
			done <- err
			t.Fatal(err)
		case <-ctx.Done():
			t.Fatal(ctx.Err())
		case <-time.After(20 * time.Millisecond):
		}
	}
	return ctx, st, dir, headlessShell
}

func testBrowserActionsNative(t *testing.T, ctx context.Context, st browserConnectionInfo, dir string, headlessShell bool) {
	uploadFixture := newBrowserUploadFixture()
	frameFixture := &browserFrameFixture{}
	release := make(chan struct{})
	requested := make(chan struct{}, 1)
	clickRelease := make(chan struct{})
	clickRequested := make(chan struct{}, 2)
	stalledDownloadCanceled := make(chan struct{}, 1)
	pdf := append([]byte("%PDF-1.4\n"), bytes.Repeat([]byte{0, 1, 127, 128, 255, '\n'}, 40000)...)
	pdf = append(pdf, []byte("\n%%EOF\n")...)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/":
			http.SetCookie(w, &http.Cookie{Name: "signed", Value: "yes", Path: "/"})
			io.WriteString(w, `<!doctype html><title>Fixture</title><a id="next" href="/redirect">Next</a><a id="receipt" href="/receipt.pdf">Receipt</a><svg><a href="/receipt.pdf"><text>SVG receipt</text></a></svg><input name="query"><input type="number" value="42"><button id="apply" onclick="document.querySelector('#result').textContent=document.querySelector('input').value;window.activated=navigator.userActivation.isActive">Apply</button><p id="result"></p><img src="/held">`+editableFixture)
		case "/redirect":
			io.WriteString(w, `<!doctype html><script>location.replace('/final')</script><img src="/never">`)
		case "/never":
			<-r.Context().Done()
		case "/final":
			io.WriteString(w, `<!doctype html><title>Redirected</title><p>Final page</p><img src="/click-held">`)
		case "/click-held":
			clickRequested <- struct{}{}
			select {
			case <-clickRelease:
			case <-r.Context().Done():
			}
			w.WriteHeader(204)
		case "/listbox":
			io.WriteString(w, listboxFixture)
		case "/canvas-click", "/canvas-frame":
			if r.URL.Path == "/canvas-click" {
				// No doctype: verify bounds on a tall quirks-mode page.
				io.WriteString(w, canvasClickFixture+`<div style="height:4000px"></div><iframe style="position:fixed;left:300px;top:200px;border:5px solid;width:200px;height:120px" src="/canvas-frame"></iframe>`)
			} else {
				io.WriteString(w, `<!doctype html>`+canvasClickFixture)
			}
		case "/shadow-download":
			io.WriteString(w, `<!doctype html><button>Duplicate</button><button id="noop">No download</button><a href="/stall-download" download="stalled.pdf">Stalled download</a><div id="outer"></div><div id="closed"></div><script>
			async function receipt() {
			  const url=URL.createObjectURL(await (await fetch('/receipt.pdf')).blob());
			  const a=document.createElement('a'); a.href=url; a.download='generated.pdf'; document.body.append(a); a.click(); a.remove();
			}
			const shadow=outer.attachShadow({mode:'open'}); shadow.innerHTML='<div id="inner"></div>';
			shadow.querySelector('#inner').attachShadow({mode:'open'}).innerHTML='<a href="javascript:void receipt()">Generate receipt</a> <span role="button" aria-label="Duplicate">Other control</span><button aria-label="Shadow only" onclick="window.shadowClicks=(window.shadowClicks||0)+1">Open</button>';
			closed.attachShadow({mode:'closed'}).innerHTML='<button>Closed only</button>';
			</script><style>button,span{display:inline-block;min-width:40px;min-height:20px}</style>`)
		case "/dialog-nav":
			io.WriteString(w, dialogNavFixture)
		case "/dialog-nav-target":
			io.WriteString(w, `<!doctype html><title>Target</title><p>Target page</p>`)
		case "/text-click":
			io.WriteString(w, textClickFixture)
		case "/scroll-layout":
			io.WriteString(w, `<!doctype html><style>html { overflow-anchor:none }</style>
			<div id="spacer" style="height:1800px"></div>
			<button id="target" onclick="window.clickedAt=event.clientY">Continue</button>
			<div style="height:1800px"></div>
			<script>addEventListener('scroll', () => {
			  document.querySelector('#spacer').style.height='1920px';
			}, {once:true});</script>`)
		case "/upload", "/upload-frame", "/upload-churn", "/got":
			uploadFixture.ServeHTTP(w, r)
		case "/frames", "/frames-booking", "/frames-leaf", "/frames-local", "/frames-shadow":
			frameFixture.ServeHTTP(w, r)
		case "/held":
			requested <- struct{}{}
			select {
			case <-release:
			case <-r.Context().Done():
			}
			w.WriteHeader(204)
		case "/stall-download":
			w.Header().Set("Content-Type", "application/pdf")
			w.Write(pdf)
			w.(http.Flusher).Flush()
			<-r.Context().Done()
			stalledDownloadCanceled <- struct{}{}
		case "/receipt.pdf":
			cookie, err := r.Cookie("signed")
			if err != nil || cookie.Value != "yes" {
				w.WriteHeader(401)
				return
			}
			w.Header().Set("Content-Type", "application/pdf")
			w.Write(pdf)
		default:
			w.WriteHeader(404)
		}
	}))
	defer server.Close()
	_, port, _ := net.SplitHostPort(server.Listener.Addr().String())
	uploadFixture.cross = "http://localhost:" + port
	frameFixture.origin, frameFixture.cross = server.URL, "http://localhost:"+port
	run := func(a browserAction) map[string]any {
		t.Helper()
		a.timeout = 10 * time.Second
		out, err := executeBrowserAction(a, st)
		if err != nil {
			t.Fatal(a.verb, err)
		}
		b, _ := json.Marshal(out)
		var env struct {
			Data struct {
				Result map[string]any `json:"result"`
			}
		}
		if err := json.Unmarshal(b, &env); err != nil {
			t.Fatal(err)
		}
		result := env.Data.Result
		if a.verb != "tabs" {
			if _, ok := result["url"].(string); !ok || result["browser_action"] != a.verb {
				t.Fatalf("missing page metadata: %v", result)
			}
			if _, ok := result["title"].(string); !ok {
				t.Fatalf("missing page title: %v", result)
			}
		}
		return result
	}
	type answer struct {
		out any
		err error
	}
	nav := make(chan answer, 1)
	go func() {
		out, err := executeBrowserAction(browserAction{verb: "goto", value: server.URL, timeout: 10 * time.Second}, st)
		nav <- answer{out, err}
	}()
	select {
	case <-requested:
	case a := <-nav:
		t.Fatalf("returned before held resource: %v (%v)", a.out, a.err)
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	select {
	case a := <-nav:
		t.Fatalf("returned before load: %+v", a)
	default:
	}
	close(release)
	a := <-nav
	if a.err != nil {
		t.Fatal(a.err)
	}
	b, _ := json.Marshal(a.out)
	var env struct {
		Data struct{ Result struct{ Tab string } }
	}
	json.Unmarshal(b, &env)
	tab := env.Data.Result.Tab
	if tab == "" {
		t.Fatalf("no tab: %s", b)
	}
	text := run(browserAction{verb: "text", tab: tab})
	b, _ = json.Marshal(text)
	if !bytes.Contains(b, []byte("Receipt")) {
		t.Fatalf("missing text %s", b)
	}
	links := run(browserAction{verb: "links", tab: tab})
	b, _ = json.Marshal(links)
	if !bytes.Contains(b, []byte("/receipt.pdf")) {
		t.Fatalf("missing link %s", b)
	}
	run(browserAction{verb: "type", tab: tab, selector: "input[name=query]", value: "synthetic value"})
	run(browserAction{verb: "click", tab: tab, selector: "#apply"})
	v := run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#result').textContent"})
	if v["value"] != "synthetic value" {
		t.Fatal(v)
	}
	if got := run(browserAction{verb: "eval", tab: tab, value: "window.activated"}); got["value"] != true {
		t.Fatalf("click lacked activation: %v", got)
	}
	for _, refused := range []browserAction{
		{verb: "click", tab: tab, selector: "#missing"},
		{verb: "click", tab: tab, selector: "input"},
		{verb: "type", tab: tab, selector: "input[type=number]", value: "abc"},
	} {
		refused.timeout = 5 * time.Second
		_, err := executeBrowserAction(refused, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" {
			t.Fatalf("expected definite guard refusal: %v", err)
		}
	}
	if got := run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('input[type=number]').value"}); got["value"] != "42" {
		t.Fatalf("rejected value changed input: %v", got)
	}
	for _, tc := range []struct{ selector, host, text string }{
		{"#rich-child", "rich", "<b>plain text</b> ä 🦊\nsecond line"},
		{"#rich", "rich", "replacement, not appended"},
		{"#rich", "rich", ""},
		{"#plain", "plain", "plain-only ä\nsecond line"},
	} {
		run(browserAction{verb: "eval", tab: tab, value: "window.editEvents=[]"})
		run(browserAction{verb: "type", tab: tab, selector: tc.selector, value: tc.text})
		host, _ := json.Marshal(tc.host)
		got := run(browserAction{verb: "eval", tab: tab, value: `(()=>{const e=document.getElementById(` + string(host) + `);return {text:e.innerText,markup:!!e.querySelector('b'),events:window.editEvents}})()`})["value"].(map[string]any)
		// An emptied editing host may retain a browser-created line break.
		text := got["text"].(string)
		if tc.text == "" {
			text = strings.TrimSuffix(text, "\n")
		}
		if text != tc.text || got["markup"] != false {
			t.Fatalf("contenteditable replacement %q: %v", tc.selector, got)
		}
		events := got["events"].([]any)
		if len(events) < 2 {
			t.Fatalf("missing native editing events: %v", got)
		}
		for _, raw := range events {
			event := raw.(map[string]any)
			if event["trusted"] != true || event["target"] != tc.host {
				t.Fatalf("not native host input: %v", event)
			}
		}
		if events[0].(map[string]any)["type"] != "beforeinput" || events[len(events)-1].(map[string]any)["type"] != "input" {
			t.Fatalf("missing beforeinput/input: %v", events)
		}
	}
	run(browserAction{verb: "type", tab: tab, selector: "#empty-editor", value: ""})
	if got := run(browserAction{verb: "eval", tab: tab, value: "window.emptyBackspaces"}); got["value"] != float64(0) {
		t.Fatalf("empty clear sent a destructive key: %v", got)
	}
	_, cancelledErr := executeBrowserAction(browserAction{verb: "type", tab: tab, selector: "#cancelled-editor", value: "new", timeout: 5 * time.Second}, st)
	var cancelledCLI *cliError
	if !errors.As(cancelledErr, &cancelledCLI) || cancelledCLI.code != "browser_action_uncertain" {
		t.Fatalf("cancelled native edit reported success: %v", cancelledErr)
	}
	if got := run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#cancelled-editor').textContent"}); got["value"] != "old" {
		t.Fatalf("fixture did not cancel edit: %v", got)
	}
	for _, selector := range []string{"#locked-child", "#ordinary", "#hidden-editor"} {
		_, err := executeBrowserAction(browserAction{verb: "type", tab: tab, selector: selector, value: "must not type", timeout: 5 * time.Second}, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" || !strings.Contains(cli.message, "matches: 1") {
			t.Fatalf("expected noneditable/hidden refusal for %s: %v", selector, err)
		}
	}
	if got := run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#locked').textContent"}); got["value"] != "keep locked" {
		t.Fatalf("noneditable content changed: %v", got)
	}
	shot := run(browserAction{verb: "screenshot", tab: tab, name: "page.png"})
	png, _ := os.ReadFile(shot["path"].(string))
	if !bytes.HasPrefix(png, []byte("\x89PNG\r\n\x1a\n")) {
		t.Fatal("not a PNG")
	}
	download := run(browserAction{verb: "download", tab: tab, value: server.URL + "/receipt.pdf", name: "receipt.pdf"})
	if download["file_name"] != "receipt.pdf" || download["target_folder"] != st.Downloads || download["url"] != server.URL+"/" || download["title"] != "Fixture" {
		t.Fatalf("incorrect download metadata: %v", download)
	}
	saved, _ := os.ReadFile(download["path"].(string))
	if !bytes.Equal(saved, pdf) {
		t.Fatalf("not original bytes: %q", saved)
	}
	for _, collision := range []browserAction{
		{verb: "screenshot", tab: tab, name: "page.png"},
		{verb: "download", tab: tab, value: server.URL + "/receipt.pdf", name: "receipt.pdf"},
	} {
		collision.timeout = time.Second
		_, err := executeBrowserAction(collision, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "invalid_arguments" || cli.exit != 1 {
			t.Fatalf("collision: %v", err)
		}
	}
	if after, _ := os.ReadFile(shot["path"].(string)); !bytes.Equal(after, png) {
		t.Fatal("existing screenshot changed")
	}
	if after, _ := os.ReadFile(download["path"].(string)); !bytes.Equal(after, pdf) {
		t.Fatal("existing download changed")
	}
	{
		run(browserAction{verb: "goto", tab: tab, value: server.URL + "/shadow-download"})
		for label, count := range map[string]string{"Duplicate": "2", "Closed only": "0"} {
			_, err := executeBrowserAction(browserAction{verb: "click", tab: tab, text: label, timeout: 5 * time.Second}, st)
			if err == nil || !strings.Contains(err.Error(), "matched "+count+" visible") {
				t.Fatalf("%q: %v", label, err)
			}
		}
		run(browserAction{verb: "click", tab: tab, text: "Shadow only"})
		if got := run(browserAction{verb: "eval", tab: tab, value: "window.shadowClicks"})["value"]; got != float64(1) {
			t.Fatal(got)
		}
		failedCapture := func(text, name, want string) {
			t.Helper()
			out, err := executeBrowserAction(browserAction{verb: "click", tab: tab, text: text, name: name, expectDownload: true, timeout: 3 * time.Second}, st)
			if out != nil || err == nil || !strings.Contains(err.Error(), want) {
				t.Fatalf("%q: wanted no result and %q, got %v (%v)", text, want, out, err)
			}
		}
		assertNotPublished := func(names ...string) {
			t.Helper()
			for _, name := range names {
				if _, err := os.Lstat(filepath.Join(st.Downloads, name)); !errors.Is(err, os.ErrNotExist) {
					t.Fatalf("unconfirmed download published as %q: stat error %v", name, err)
				}
			}
		}
		failedCapture("No download", "absent.pdf", "no download from the selected frame before timeout")
		if headlessShell {
			// The runtime page reader's shell denies native downloads under
			// CDP's default policy. Exercise that failure without overriding
			// the policy; the installed server browser is full Chrome.
			failedCapture("Generate receipt", "captured.pdf", "Chrome canceled or interrupted the download")
			assertNotPublished("absent.pdf", "captured.pdf", "generated.pdf")
		} else {
			for _, tc := range []struct{ name, want string }{{"", "generated.pdf"}, {"captured.pdf", "captured.pdf"}} {
				got := run(browserAction{verb: "click", tab: tab, text: "Generate receipt", expectDownload: true, name: tc.name})
				path := filepath.Join(st.Downloads, tc.want)
				if got["path"] != path || got["bytes"] != float64(len(pdf)) || got["mime_type"] != "application/pdf" {
					t.Fatalf("capture metadata: %v", got)
				}
				if data, err := os.ReadFile(path); err != nil || !bytes.Equal(data, pdf) {
					t.Fatalf("download content: %d bytes, %v", len(data), err)
				}
			}
			failedCapture("Generate receipt", "captured.pdf", "already exists; choose an unused --name")
			failedCapture("Stalled download", "absent.pdf", "download did not complete before timeout")
			select {
			case <-stalledDownloadCanceled:
			case <-time.After(3 * time.Second):
				t.Fatal("Chrome did not cancel the stalled transfer")
			}
			// Chrome owns its intermediate files and may remove them after
			// cancellation returns. Neither final name may be published.
			assertNotPublished("absent.pdf", "stalled.pdf")
		}
	}
	run(browserAction{verb: "goto", tab: tab, value: server.URL})
	tabs := run(browserAction{verb: "tabs"})
	b, _ = json.Marshal(tabs)
	if bytes.Contains(b, []byte(`"url"`)) {
		t.Fatalf("all-tabs listing leaked full URLs: %s", b)
	}
	// Host window marking survives each short CLI connection.
	resp, err := browserhost.ControlClient(dir).Get("http://browser" + browserhost.StatusPath)
	if err != nil {
		t.Fatal(err)
	}
	var status browserhost.Status
	json.NewDecoder(resp.Body).Decode(&status)
	resp.Body.Close()
	marked := false
	for _, w := range status.Windows {
		if w.ID == tab && w.Agent {
			marked = true
		}
	}
	if !marked {
		t.Fatalf("agent tab not marked: %+v", status)
	}
	go func() {
		out, err := executeBrowserAction(browserAction{verb: "click", tab: tab, selector: "#next", timeout: 10 * time.Second}, st)
		nav <- answer{out, err}
	}()
	select {
	case <-clickRequested:
	case a := <-nav:
		t.Fatalf("click returned before redirected load: %v (%v)", a.out, a.err)
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	select {
	case a := <-nav:
		t.Fatalf("click returned before held load: %+v", a)
	default:
	}
	close(clickRelease)
	clicked := <-nav
	if clicked.err != nil {
		t.Fatal(clicked.err)
	}
	b, _ = json.Marshal(clicked.out)
	var clickEnv struct {
		Data struct {
			Result struct{ URL, Title, Selector string }
		}
	}
	json.Unmarshal(b, &clickEnv)
	if clickEnv.Data.Result.URL != server.URL+"/final" || clickEnv.Data.Result.Title != "Redirected" || clickEnv.Data.Result.Selector != "#next" {
		t.Fatalf("click metadata not settled: %s", b)
	}
	if got := run(browserAction{verb: "goto", tab: tab, value: server.URL + "/redirect"}); got["url"] != server.URL+"/final" || got["title"] != "Redirected" {
		t.Fatalf("goto metadata not settled: %v", got)
	}
	if got := run(browserAction{verb: "eval", tab: tab, value: "document.title"}); got["value"] != "Redirected" {
		t.Fatalf("did not follow redirect: %v", got)
	}
	// A feature popup is a page target too: existing agent commands must
	// list and close it without closing or severing its opener.
	run(browserAction{verb: "eval", tab: tab, value: "window.popup = window.open('about:blank', 'flow', 'popup,width=400,height=300'); popup.document.title = 'Popup fixture'; 'opened'"})
	popupID := ""
	for _, raw := range run(browserAction{verb: "tabs"})["tabs"].([]any) {
		page := raw.(map[string]any)
		if page["title"] == "Popup fixture" {
			popupID = page["id"].(string)
		}
	}
	if popupID == "" || popupID == tab {
		t.Fatal("popup absent from agent tabs")
	}
	run(browserAction{verb: "close", tab: popupID})
	if got := run(browserAction{verb: "eval", tab: tab, value: "popup.closed && document.title === 'Redirected'"}); got["value"] != true {
		t.Fatalf("opener after popup close: %v", got)
	}
	// A React-style listbox selects on pointerdown/mousedown and ignores a
	// synthetic element.click(); the option starts below the fold.
	run(browserAction{verb: "goto", tab: tab, value: server.URL + "/listbox"})
	run(browserAction{verb: "click", tab: tab, selector: "#fruit"})
	picked := run(browserAction{verb: "click", tab: tab, selector: "[role=option][data-value=pear]"})
	if point, ok := picked["point"].(map[string]any); !ok || point["x"] == nil || point["y"] == nil {
		t.Fatalf("click did not report its point: %v", picked)
	}
	if got := run(browserAction{verb: "eval", tab: tab, value: "[document.querySelector('#fruit').textContent, window.events.join(' ')]"}); fmt.Sprint(got["value"]) != "[pear pointerdown mousedown pointerup mouseup click]" {
		t.Fatalf("listbox option not selected by a real pointer click: %v", got["value"])
	}
	for _, c := range []struct{ selector, want string }{
		{"#covered", "covered by div#veil"},
		{"#hidden", "not_visible"},
		{"#empty", "not_visible"},
	} {
		_, err := executeBrowserAction(browserAction{verb: "click", tab: tab, selector: c.selector, timeout: 5 * time.Second}, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" || !strings.Contains(cli.message, c.want) {
			t.Fatalf("click %s: want refusal naming %q, got %v", c.selector, c.want, err)
		}
	}
	if got := run(browserAction{verb: "eval", tab: tab, value: "window.coveredClicks"}); got["value"] != float64(0) {
		t.Fatalf("refused click reached the page: %v", got)
	}
	for i, click := range []browserAction{
		{verb: "click", tab: tab, selector: "#target"},
		{verb: "click", tab: tab, text: "Continue"},
	} {
		run(browserAction{verb: "goto", tab: tab, value: fmt.Sprintf("%s/scroll-layout?case=%d", server.URL, i)})
		run(click)
		got := run(browserAction{verb: "eval", tab: tab, value: `(() => {
			const r = document.querySelector('#target').getBoundingClientRect();
			return document.querySelector('#spacer').offsetHeight === 1920 &&
			  Math.abs(window.clickedAt - (r.top + r.height / 2)) <= 1;
		})()`})
		if got["value"] != true {
			t.Fatalf("click did not reach the centre after the layout update (selector %q, text %q)", click.selector, click.text)
		}
	}
	run(browserAction{verb: "goto", tab: tab, value: server.URL + "/text-click"})
	testBrowserTextClicks(t, st, tab, run)
	testBrowserClickAfterDialog(t, st, tab, server.URL, run)
	run(browserAction{verb: "goto", tab: tab, value: server.URL + "/canvas-click"})
	testBrowserCoordinateClicks(t, st, tab, run)
	testBrowserUpload(t, st, tab, server.URL, uploadFixture, run)
	testBrowserFrames(t, st, tab, frameFixture, run)
	// Do not rely on Chrome creating a spare tab at startup.
	run(browserAction{verb: "goto", value: server.URL + "/listbox"})
	if !headlessShell {
		// Closing must still work when a modal dialog prevents evaluation.
		// The headless shell does not leave a modal open here.
		if _, err := executeBrowserAction(browserAction{verb: "eval", tab: tab, value: "alert('synthetic dialog')", timeout: time.Second}, st); err == nil {
			t.Fatal("dialog unexpectedly allowed eval to complete")
		}
	}
	run(browserAction{verb: "close", tab: tab})
	last := run(browserAction{verb: "tabs"})["tabs"].([]any)
	for len(last) > 1 {
		run(browserAction{verb: "close", tab: last[0].(map[string]any)["id"].(string)})
		last = run(browserAction{verb: "tabs"})["tabs"].([]any)
	}
	if len(last) != 1 {
		t.Fatalf("expected final tab: %v", last)
	}
	_, err = executeBrowserAction(browserAction{verb: "close", tab: last[0].(map[string]any)["id"].(string), timeout: 5 * time.Second}, st)
	var cli *cliError
	if !errors.As(err, &cli) || cli.code != "browser_action_refused" {
		t.Fatalf("last tab not protected: %v", err)
	}
	if len(run(browserAction{verb: "tabs"})["tabs"].([]any)) != 1 {
		t.Fatal("last tab disappeared")
	}
	t.Log("native browser actions: held load and redirect, cookie-authenticated multichunk PDF bytes, SVG links, form activation, pointer-click listbox selection, definite guard refusals, screenshot, tabs, marker, close and last-tab protection passed")
}

// A command the host held while the person drove comes back as its own
// error, not as a generic refusal, so the agent knows the page may have
// changed under it.
func TestHeldCommandFailsAsPersonTookControl(t *testing.T) {
	server, client := net.Pipe()
	defer server.Close()
	defer client.Close()
	go func() {
		r := bufio.NewReader(server)
		f, err := wsframe.ReadFrame(r, 1<<20, true)
		if err != nil {
			return
		}
		var m struct {
			ID int `json:"id"`
		}
		_ = json.Unmarshal(f.Payload, &m)
		b, _ := json.Marshal(map[string]any{"id": m.ID, "error": map[string]any{"code": -32000, "message": browserhost.PersonTookControl}})
		_, _ = server.Write(wsframe.AppendFrame(nil, wsframe.OpText, b, false))
	}()
	c := &browserCDP{conn: client, reader: bufio.NewReader(client)}
	err := c.call("Input.dispatchMouseEvent", map[string]any{}, nil)
	var ce *cliError
	if !errors.As(err, &ce) || ce.code != "browser_person_took_control" {
		t.Fatalf("held command error %v", err)
	}
}

const editableFixture = `
<div id="rich" contenteditable="true">old <b id="rich-child">nested content</b></div>
<div id="plain" contenteditable="plaintext-only">old plain text</div>
<div id="locked" contenteditable="true"><span id="locked-child" contenteditable="false">keep locked</span></div>
<div id="ordinary">not editable</div>
<div id="empty-editor" contenteditable="true" onkeydown="if(event.key==='Backspace')window.emptyBackspaces++"></div>
<div id="cancelled-editor" contenteditable="true" onbeforeinput="event.preventDefault()">old</div>
<div id="hidden-editor" contenteditable="true" style="display:none">hidden</div>
<script>
window.editEvents=[];
window.emptyBackspaces=0;
for(const type of ['beforeinput','input']) document.addEventListener(type,e=>window.editEvents.push({type:e.type,trusted:e.isTrusted,target:e.target.id}));
</script>`

const listboxFixture = `<!doctype html><title>Listbox</title>
<style>body{margin:0}#spacer{height:1600px}#veil{position:fixed;left:0;top:0;width:300px;height:60px;background:#eee}#covered{position:fixed;left:10px;top:10px}</style>
<button id="covered" onclick="window.coveredClicks++">Covered</button><div id="veil"></div>
<div id="hidden" style="display:none">Hidden</div><span id="empty"></span>
<div id="spacer"></div>
<button id="fruit" role="combobox" aria-expanded="false" aria-controls="fruits"></button>
<ul id="fruits" role="listbox" hidden><li role="option" data-value="apple">Apple</li><li role="option" data-value="pear">Pear</li></ul>
<script>
window.coveredClicks = 0;
window.events = [];
const box = document.querySelector('#fruit'), list = document.querySelector('#fruits');
box.addEventListener('click', () => { list.hidden = false; box.setAttribute('aria-expanded', 'true'); });
for (const o of list.querySelectorAll('[role=option]')) {
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) o.addEventListener(type, () => window.events.push(type));
  // Like many React selects: choose on pointerdown, keep focus by cancelling mousedown.
  o.addEventListener('pointerdown', () => { box.textContent = o.dataset.value; });
  o.addEventListener('mousedown', e => e.preventDefault());
}
</script>`
