//go:build linux

package cli

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"html"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

func TestBrowserUploadReadsFilesAsThePerson(t *testing.T) {
	dir := t.TempDir()
	binary := make([]byte, 256)
	for i := range binary {
		binary[i] = byte(i)
	}
	pdf := filepath.Join(dir, "liite 1.pdf")
	if err := os.WriteFile(pdf, binary, 0600); err != nil {
		t.Fatal(err)
	}
	modified := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	if err := os.Chtimes(pdf, modified, modified); err != nil {
		t.Fatal(err)
	}
	empty := filepath.Join(dir, "empty")
	if err := os.WriteFile(empty, nil, 0600); err != nil {
		t.Fatal(err)
	}
	// A symlink the person can follow keeps its own name, as a chooser would.
	link := filepath.Join(dir, "notes.txt")
	if err := os.Symlink(empty, link); err != nil {
		t.Fatal(err)
	}
	id := strings.Repeat("A", 32)
	a, err := parseBrowserAction([]string{"upload", "--tab", id, "--file", pdf, "input[type=file]", "--file", link, "--file", empty})
	if err != nil {
		t.Fatal(err)
	}
	if a.selector != "input[type=file]" || len(a.files) != 3 {
		t.Fatalf("action = %+v", a)
	}
	first := a.files[0]
	if first.Name != "liite 1.pdf" || first.Type != "application/pdf" || !bytes.Equal(first.data, binary) || first.Modified != modified.UnixMilli() {
		t.Fatalf("first file = %+v", first)
	}
	if a.files[1].Name != "notes.txt" || a.files[1].Type != "text/plain" || len(a.files[1].data) != 0 {
		t.Fatalf("symlinked file = %+v", a.files[1])
	}
	if a.files[2].Name != "empty" || a.files[2].Type != "" {
		t.Fatalf("untyped file = %+v", a.files[2])
	}
}

// Every refusal is the caller's definite invalid_arguments, decided before
// the browser is contacted; none is an uncertain browser outcome.
func TestBrowserUploadRefusesBeforeConnecting(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "ok.txt")
	if err := os.WriteFile(file, []byte("ok"), 0600); err != nil {
		t.Fatal(err)
	}
	fifo := filepath.Join(dir, "fifo")
	if err := syscall.Mkfifo(fifo, 0600); err != nil {
		t.Fatal(err)
	}
	unreadable := filepath.Join(dir, "secret")
	if err := os.WriteFile(unreadable, []byte("x"), 0); err != nil {
		t.Fatal(err)
	}
	dirLink := filepath.Join(dir, "dir-link")
	loop := filepath.Join(dir, "loop")
	dangling := filepath.Join(dir, "dangling")
	for target, name := range map[string]string{dir: dirLink, loop: loop, filepath.Join(dir, "missing"): dangling} {
		if err := os.Symlink(target, name); err != nil {
			t.Fatal(err)
		}
	}
	sparse := func(name string, size int64) string {
		p := filepath.Join(dir, name)
		if err := os.WriteFile(p, nil, 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Truncate(p, size); err != nil {
			t.Fatal(err)
		}
		return p
	}
	oversize := sparse("oversize", browserUploadFileLimit+1)
	full := sparse("full", browserUploadFileLimit)
	many := []string{}
	for range browserUploadMaxFiles + 1 {
		many = append(many, "--file", file)
	}
	id := strings.Repeat("A", 32)
	cases := map[string]struct {
		args   []string
		reason string
	}{
		"no file":      {nil, "at least one --file"},
		"empty path":   {[]string{"--file", ""}, "requires a path"},
		"missing":      {[]string{"--file", filepath.Join(dir, "missing")}, "does not exist"},
		"dangling":     {[]string{"--file", dangling}, "does not exist"},
		"loop":         {[]string{"--file", loop}, "symlink loop"},
		"directory":    {[]string{"--file", dir}, "directory"},
		"dir symlink":  {[]string{"--file", dirLink}, "directory"},
		"fifo":         {[]string{"--file", fifo}, "not a regular file"},
		"device":       {[]string{"--file", "/dev/null"}, "not a regular file"},
		"per file":     {[]string{"--file", oversize}, "exceeds the upload limit"},
		"total":        {[]string{"--file", full, "--file", full, "--file", file}, "exceeds the upload limit"},
		"too many":     {many, "at most"},
		"missing path": {[]string{"--file"}, "invalid browser argument --file"},
	}
	if os.Geteuid() != 0 {
		cases["unreadable"] = struct {
			args   []string
			reason string
		}{[]string{"--file", unreadable}, "not readable as you"}
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := parseBrowserAction(append([]string{"upload", "--tab", id, "--selector", "#f"}, tc.args...))
			e, ok := err.(*cliError)
			if !ok || e.code != "invalid_arguments" || e.exit != 1 || !strings.Contains(e.message, tc.reason) {
				t.Fatalf("got %v; want invalid_arguments containing %q", err, tc.reason)
			}
		})
	}
	for _, args := range [][]string{
		{"click", "--tab", id, "#f", "--file", file},
		{"upload", "--file", file, "#f"},
		{"upload", "--tab", id, "--file", file},
		{"upload", "--tab", id, "--file", file, "#f", "--selector", "#g"},
	} {
		if _, err := parseBrowserAction(args); err == nil {
			t.Fatalf("%q accepted", args)
		}
	}
}

// browserUploadFixture is a form whose multi-file inputs sit in a dialog in
// a same-origin iframe and in a cross-site (out-of-process) iframe. Each
// frame reports what its change listener received, hashed in the page.
type browserUploadFixture struct {
	cross    string
	received map[string]chan string
}

func newBrowserUploadFixture() *browserUploadFixture {
	return &browserUploadFixture{received: map[string]chan string{"docs": make(chan string, 4), "cross": make(chan string, 4)}}
}

func (f *browserUploadFixture) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("id")
	switch r.URL.Path {
	case "/upload":
		io.WriteString(w, `<!doctype html><title>Upload</title><input type=file id=one><input type=file id=off disabled><fieldset disabled><input type=file id=fenced></fieldset><div inert><input type=file id=inert></div><p id=para>text</p><iframe src="/upload-frame?id=docs"></iframe><iframe src="`+html.EscapeString(f.cross)+`/upload-frame?id=cross"></iframe>`)
	case "/upload-churn":
		// A rerendering form: the input is replaced faster than a
		// multichunk transfer completes.
		io.WriteString(w, `<!doctype html><title>Churn</title><form><input type=file id=churn></form><script>setInterval(()=>{const e=document.getElementById('churn');e.replaceWith(e.cloneNode())},2)</script>`)
	case "/upload-frame":
		if f.received[id] == nil {
			w.WriteHeader(404)
			return
		}
		io.WriteString(w, `<!doctype html><title>Frame</title><dialog open><form><input type=file multiple id=`+id+`></form></dialog><script>
const e=document.getElementById('`+id+`'), seen=[];
e.addEventListener('input',ev=>seen.push('input:'+ev.bubbles));
document.addEventListener('change',async()=>{seen.push('change');
const files=await Promise.all([...e.files].map(async f=>{const d=new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()));return {name:f.name,type:f.type,size:f.size,lastModified:f.lastModified,sha256:[...d].map(b=>b.toString(16).padStart(2,'0')).join('')}}));
fetch('/got?id=`+id+`',{method:'POST',body:JSON.stringify({seen,files})})});
</script>`)
	case "/got":
		b, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		if ch := f.received[id]; ch != nil {
			ch <- string(b)
		}
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.WriteHeader(204)
	}
}

func testBrowserUpload(t *testing.T, st browserConnectionInfo, tab, origin string, fixture *browserUploadFixture, run func(browserAction) map[string]any) {
	t.Helper()
	dir := t.TempDir()
	big := make([]byte, 2*browserUploadChunk+12345)
	for i := range big {
		big[i] = byte(i*7 + i>>9)
	}
	paths := []string{filepath.Join(dir, "liite.pdf"), filepath.Join(dir, "kuitti ä.txt")}
	if err := os.WriteFile(paths[0], big, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(paths[1], []byte("synthetic receipt\n"), 0600); err != nil {
		t.Fatal(err)
	}
	files, err := readBrowserUploadFiles(paths)
	if err != nil {
		t.Fatal(err)
	}
	run(browserAction{verb: "goto", tab: tab, value: origin + "/upload"})
	type report struct {
		Seen  []string
		Files []struct {
			Name, Type, Sha256 string
			Size, LastModified int64
		}
	}
	expect := func(id string, want []browserUploadFile) {
		t.Helper()
		var got report
		select {
		case raw := <-fixture.received[id]:
			if err := json.Unmarshal([]byte(raw), &got); err != nil {
				t.Fatal(err)
			}
		case <-time.After(10 * time.Second):
			t.Fatalf("frame %s reported no change", id)
		}
		if strings.Join(got.Seen, " ") != "input:true change" || len(got.Files) != len(want) {
			t.Fatalf("frame %s received %+v", id, got)
		}
		for i, w := range want {
			sum := sha256.Sum256(w.data)
			g := got.Files[i]
			if g.Name != w.Name || g.Type != w.Type || g.Size != int64(len(w.data)) || g.LastModified != w.Modified || g.Sha256 != hex.EncodeToString(sum[:]) {
				t.Fatalf("frame %s file %d = %+v; want %s %s %d bytes", id, i, g, w.Name, w.Type, len(w.data))
			}
		}
	}
	docs := run(browserAction{verb: "upload", tab: tab, selector: "#docs", files: files})
	if !strings.HasSuffix(docs["frame"].(map[string]any)["url"].(string), "/upload-frame?id=docs") || docs["url"] != origin+"/upload" || len(docs["files"].([]any)) != 2 {
		t.Fatalf("upload result: %v", docs)
	}
	expect("docs", files)
	cross := run(browserAction{verb: "upload", tab: tab, selector: "#cross", files: files[1:]})
	if !strings.HasPrefix(cross["frame"].(map[string]any)["url"].(string), fixture.cross+"/") {
		t.Fatalf("cross-site upload result: %v", cross)
	}
	expect("cross", files[1:])
	if !browserTabHasOutOfProcessFrame(t, st, fixture.cross) {
		t.Fatal("Chrome kept the cross-site frame in process; out-of-process discovery not exercised")
	}
	for _, c := range []struct {
		selector, want string
		files          []browserUploadFile
	}{
		{"#one", "single_file_input", files},
		{"input[multiple]", "matches: 2", files[1:]},
		{"#para", "expected_file_input", files[1:]},
		{"#off", "disabled", files[1:]},
		{"#fenced", "disabled", files[1:]},
		{"#inert", "disabled", files[1:]},
		{"#absent", "matches: 0", files[1:]},
		{"input[", "invalid_selector", files[1:]},
	} {
		_, err := executeBrowserAction(browserAction{verb: "upload", tab: tab, selector: c.selector, files: c.files, timeout: 5 * time.Second}, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" || !strings.Contains(cli.message, c.want) {
			t.Fatalf("upload %s: want refusal naming %q, got %v", c.selector, c.want, err)
		}
	}
	for _, id := range []string{"docs", "cross"} {
		select {
		case raw := <-fixture.received[id]:
			t.Fatalf("refused upload reached frame %s: %s", id, raw)
		default:
		}
	}
	run(browserAction{verb: "upload", tab: tab, selector: "#one", files: files[1:]})
	if got := run(browserAction{verb: "eval", tab: tab, value: "[...document.querySelector('#one').files].map(f=>f.name).join()"}); got["value"] != "kuitti ä.txt" {
		t.Fatalf("main-document upload: %v", got)
	}
	run(browserAction{verb: "goto", tab: tab, value: origin + "/upload-churn"})
	_, err = executeBrowserAction(browserAction{verb: "upload", tab: tab, selector: "#churn", files: files[:1], timeout: 10 * time.Second}, st)
	var replaced *cliError
	if !errors.As(err, &replaced) || replaced.code != "browser_action_refused" || !strings.Contains(replaced.message, "input_replaced_by_page") {
		t.Fatalf("upload into a replaced input: %v", err)
	}
}

// browserTabHasOutOfProcessFrame reports whether Chrome runs a frame of the
// given origin as its own target, which is what the cross-site case needs to
// prove discovery through auto-attached sessions.
func browserTabHasOutOfProcessFrame(t *testing.T, st browserConnectionInfo, origin string) bool {
	t.Helper()
	c, err := dialBrowserCDP(t.Context(), st.Socket, st.Path)
	for deadline := time.Now().Add(5 * time.Second); errors.Is(err, errBrowserCDPBusy) && time.Now().Before(deadline); {
		time.Sleep(50 * time.Millisecond)
		c, err = dialBrowserCDP(t.Context(), st.Socket, st.Path)
	}
	if err != nil {
		t.Fatal(err)
	}
	defer c.conn.Close()
	var out struct {
		Targets []struct{ Type, URL string } `json:"targetInfos"`
	}
	if err := c.call("Target.getTargets", map[string]any{}, &out); err != nil {
		t.Fatal(err)
	}
	for _, target := range out.Targets {
		if target.Type == "iframe" && strings.HasPrefix(target.URL, origin+"/") {
			return true
		}
	}
	return false
}
