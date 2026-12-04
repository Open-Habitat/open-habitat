//go:build linux

package cli

import (
	"bufio"
	"encoding/json"
	"errors"
	"html"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
	"github.com/open-habitat/open-habitat/internal/wsframe"
)

func TestBrowserFrameArguments(t *testing.T) {
	id := strings.Repeat("A", 32)
	for _, args := range [][]string{
		{"eval", "document.title", "--tab", id, "--frame", "booking.example"},
		{"text", "--tab", id, "--frame", "1"},
		{"links", "--tab", id, "--frame", id},
		{"click", "#book", "--tab", id, "--frame", "1"},
		{"click", "--text", "Book", "--tab", id, "--frame", "1"},
		{"frames", "--tab", id},
	} {
		a, err := parseBrowserAction(args)
		if err != nil {
			t.Fatalf("%q: %v", args, err)
		}
		if args[0] != "frames" && a.frame == "" {
			t.Fatalf("%q: frame not parsed", args)
		}
	}
	for _, args := range [][]string{
		{"eval", "1", "--tab", id, "--frame", ""},
		{"eval", "1", "--tab", id, "--frame", " "},
		{"eval", "1", "--tab", id, "--frame", "a\nb"},
		{"eval", "1", "--tab", id, "--frame", strings.Repeat("x", 2049)},
		{"eval", "1", "--tab", id, "--frame", "1", "--frame", "2"},
		{"eval", "1", "--tab", id, "--frame"},
		{"goto", "https://example.invalid/", "--frame", "1"},
		{"screenshot", "--tab", id, "--name", "x.png", "--frame", "1"},
		{"download", "https://example.invalid/", "--tab", id, "--name", "x", "--frame", "1"},
		{"close", "--tab", id, "--frame", "1"},
		{"tabs", "--frame", "1"},
		{"frames", "--tab", id, "--frame", "1"},
		{"frames"},
		{"frames", "--tab", id, "extra"},
	} {
		_, err := parseBrowserAction(args)
		if e, ok := err.(*cliError); !ok || e.exit != 1 || e.code != "invalid_arguments" {
			t.Fatalf("%q: expected usage exit 1, got %v", args, err)
		}
	}
}

func TestResolveFrame(t *testing.T) {
	zero, one := 0, 1
	frames := []browserFrame{
		{Index: 0, ID: strings.Repeat("0", 32), URL: "https://shop.example/book"},
		{Index: 1, ID: strings.Repeat("1", 32), Parent: &zero, URL: "https://widget.example/step1"},
		{Index: 2, ID: strings.Repeat("2", 32), Parent: &one, URL: "https://pay.example/card"},
		{Index: 3, ID: strings.Repeat("3", 32), Parent: &zero, URL: "https://widget.example/ads"},
	}
	for i := range frames {
		frames[i].fullURL = frames[i].URL
	}
	for selector, want := range map[string]int{
		"0": 0, "2": 2, strings.Repeat("3", 32): 3, "pay.example": 2, "step1": 1,
		// The main document is reached by index or id, not by URL.
		"shop.example/book": -1, "widget.example": -1, "4": -1, "nothing": -1,
		strings.Repeat("9", 32): -1,
	} {
		f, err := resolveFrame(frames, selector)
		if want < 0 {
			var e *cliError
			if !errors.As(err, &e) || e.code != "browser_action_refused" || e.exit != 1 || !strings.Contains(e.message, "candidates") {
				t.Fatalf("%q: expected refusal with candidates, got %v %v", selector, f, err)
			}
			continue
		}
		if err != nil || f.Index != want {
			t.Fatalf("%q: got %v %v, want %d", selector, f.Index, err, want)
		}
	}
	// Matching sees the whole URL, also past what a listing shows.
	long := append([]browserFrame(nil), frames...)
	long[3].fullURL = "https://widget.example/ads?" + strings.Repeat("x", 3000) + "&step1"
	long[3].URL = truncateBrowserURL(long[3].fullURL)
	if _, err := resolveFrame(long, "step1"); err == nil || !strings.Contains(err.Error(), "matched 2 frames") {
		t.Fatalf("ambiguity past the listed URL: %v", err)
	}
	_, err := resolveFrame(frames, "widget.example")
	if !strings.Contains(err.Error(), "step1") || !strings.Contains(err.Error(), "ads") || strings.Contains(err.Error(), "pay.example") {
		t.Fatalf("ambiguity lists the matching frames only: %v", err)
	}
}

// A release answered with PersonTookControl stops the command before the
// press it was preparing.
func TestBrowserReleaseStopsWhenPersonTookControl(t *testing.T) {
	server, client := net.Pipe()
	defer server.Close()
	defer client.Close()
	go func() {
		r := bufio.NewReader(server)
		for _, message := range []string{browserhost.PersonTookControl, "No object group"} {
			f, err := wsframe.ReadFrame(r, 1<<20, true)
			if err != nil {
				return
			}
			var m struct {
				ID int `json:"id"`
			}
			_ = json.Unmarshal(f.Payload, &m)
			b, _ := json.Marshal(map[string]any{"id": m.ID, "error": map[string]any{"code": -32000, "message": message}})
			_, _ = server.Write(wsframe.AppendFrame(nil, wsframe.OpText, b, false))
		}
	}()
	c := &browserCDP{conn: client, reader: bufio.NewReader(client), loads: map[string]bool{}}
	var ce *cliError
	if err := c.release("g"); !errors.As(err, &ce) || ce.code != "browser_person_took_control" {
		t.Fatalf("release after the person's turn: %v", err)
	}
	if err := c.release("g"); err != nil {
		t.Fatalf("an ordinary release failure is not the command's: %v", err)
	}
}

// After the command has acted, a call held through the person's turn is an
// uncertain outcome, never "not carried out".
func TestBrowserHeldAfterActingIsUncertain(t *testing.T) {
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
	c := &browserCDP{conn: client, reader: bufio.NewReader(client), loads: map[string]bool{}, acted: true}
	err := c.call("Page.getFrameTree", map[string]any{}, nil)
	var ce *cliError
	if err == nil || errors.As(err, &ce) {
		t.Fatalf("held call after acting: %v", err)
	}
}

// browserFrameFixture is a booking-style page whose flow lives in a
// cross-site iframe (127.0.0.1 embeds localhost, separate sites, so Chrome
// runs it out of process), which itself embeds a frame of the first site
// again, beside a same-origin in-process frame.
type browserFrameFixture struct{ origin, cross string }

func (f *browserFrameFixture) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	recorder := `<script>window.events=[];for(const t of ['pointerdown','mousedown','click'])document.addEventListener(t,e=>events.push({type:e.type,trusted:e.isTrusted,target:e.target.id}),true);</script>`
	switch r.URL.Path {
	case "/frames":
		io.WriteString(w, `<!doctype html><title>Frames</title><style>body{margin:0}#top{height:900px}#wrap{position:relative;margin-left:37px}#booking{border:5px solid #888;padding:7px;width:600px;height:420px}#veil{position:absolute;left:0;top:0;width:200px;height:60px;background:#eee}</style>
<div id="top">Shop</div><div id="wrap"><iframe id="booking" name="booking" src="`+html.EscapeString(f.cross)+`/frames-booking"></iframe><div id="veil"></div></div>
<iframe id="local" src="/frames-local"></iframe>`)
	case "/frames-booking":
		io.WriteString(w, `<!doctype html><title>Booking</title><style>body{margin:0}#under-veil{position:absolute;left:5px;top:5px}#form{position:absolute;top:100px;left:220px}#mask{position:absolute;left:0;top:300px;width:200px;height:50px;background:#ddd}#masked{position:absolute;left:10px;top:310px}#leaf{position:absolute;left:20px;top:150px;width:180px;height:100px;border:3px solid #000}#spacer{height:1500px}</style>
<button id="under-veil" onclick="window.underVeil=true">Under</button>
<div id="form"><input name="guest"><div id="note" contenteditable="true">old</div><input type="file" id="doc"><button id="book" onclick="document.querySelector('#out').textContent=document.querySelector('[name=guest]').value;window.activated=navigator.userActivation.isActive">Book</button><p id="out"></p></div>
<button id="masked" onclick="window.maskedClicked=true">Masked</button><div id="mask"></div>
<iframe id="leaf" src="`+html.EscapeString(f.origin)+`/frames-leaf"></iframe>
<div id="spacer"></div><button id="far" onclick="window.farClicked=true">Far</button>`+recorder)
	case "/frames-shadow":
		cross, _ := json.Marshal(f.cross)
		io.WriteString(w, `<!doctype html><title>Shadow</title><style>body{margin:0}</style><div id="plain-host"></div><div id="rot-host"><iframe id="slotted" src="`+html.EscapeString(f.cross)+`/frames-leaf?slotted"></iframe></div>
<script>const cross=`+string(cross)+`;
document.querySelector('#plain-host').attachShadow({mode:'closed'}).innerHTML='<iframe src="'+cross+'/frames-leaf?shadow" style="width:300px;height:120px"></iframe>';
document.querySelector('#rot-host').attachShadow({mode:'closed'}).innerHTML='<div style="transform:rotate(180deg);width:320px"><slot></slot></div>';</script>`)
	case "/frames-leaf":
		io.WriteString(w, `<!doctype html><title>Leaf</title><style>body{margin:0}</style><button id="leaf-button" style="margin:30px 0 0 40px" onclick="window.leafClicked=true">Confirm</button>`+recorder)
	case "/frames-local":
		io.WriteString(w, `<!doctype html><title>Local</title><p>Local frame</p><a href="/frames-local-next">Local link</a>`)
	default:
		w.WriteHeader(404)
	}
}

func testBrowserFrames(t *testing.T, st browserConnectionInfo, tab string, fixture *browserFrameFixture, run func(browserAction) map[string]any) {
	t.Helper()
	refused := func(a browserAction, want string) {
		t.Helper()
		a.timeout = 10 * time.Second
		_, err := executeBrowserAction(a, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" || cli.exit != 1 || !strings.Contains(cli.message, want) {
			t.Fatalf("%s %s --frame %q: want refusal naming %q, got %v", a.verb, a.selector, a.frame, want, err)
		}
	}
	run(browserAction{verb: "goto", tab: tab, value: fixture.origin + "/frames"})
	// The cross-site frame's own frame loads after the parent's load event.
	run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: `new Promise(r=>{const f=document.querySelector('#leaf');if(f.contentWindow&&document.readyState==='complete')setTimeout(()=>r(true),200);else f.addEventListener('load',()=>r(true),{once:true})})`})
	listed := run(browserAction{verb: "frames", tab: tab})
	b, _ := json.Marshal(listed["frames"])
	var frames []struct {
		Index        int
		ID           string
		Parent       *int
		URL, Origin  string
		Name         string
		OutOfProcess bool `json:"out_of_process"`
	}
	if err := json.Unmarshal(b, &frames); err != nil {
		t.Fatal(err)
	}
	if len(frames) != 4 {
		t.Fatalf("frames: %s", b)
	}
	want := []struct {
		url    string
		parent int
		oop    bool
	}{{fixture.origin + "/frames", -1, false}, {fixture.origin + "/frames-local", 0, false}, {fixture.cross + "/frames-booking", 0, true}, {fixture.origin + "/frames-leaf", 2, true}}
	for i, w := range want {
		f := frames[i]
		parent := -1
		if f.Parent != nil {
			parent = *f.Parent
		}
		if f.Index != i || f.URL != w.url || parent != w.parent || f.OutOfProcess != w.oop || !browserFrameIDPattern.MatchString(f.ID) {
			t.Fatalf("frame %d = %+v, want %+v; all: %s", i, f, w, b)
		}
	}
	if frames[2].Name != "booking" || frames[2].Origin != fixture.cross {
		t.Fatalf("booking frame row: %+v", frames[2])
	}
	if !browserTabHasOutOfProcessFrame(t, st, fixture.cross) {
		t.Fatal("Chrome kept the cross-site frame in process; out-of-process targeting not exercised")
	}
	// Every selector form reaches the frame's main world.
	for _, tc := range []struct{ frame, title string }{
		{"frames-booking", "Booking"}, {"2", "Booking"}, {frames[2].ID, "Booking"},
		{"frames-leaf", "Leaf"}, {"frames-local", "Local"}, {"0", "Frames"},
	} {
		got := run(browserAction{verb: "eval", tab: tab, frame: tc.frame, value: "document.title"})
		if got["value"] != tc.title || got["url"] != fixture.origin+"/frames" || got["title"] != "Frames" {
			t.Fatalf("eval --frame %q: %v", tc.frame, got)
		}
		if frame, ok := got["frame"].(map[string]any); !ok || frame["id"] == "" {
			t.Fatalf("eval --frame %q has no frame in its result: %v", tc.frame, got)
		}
	}
	if got := run(browserAction{verb: "text", tab: tab, frame: "frames-local"}); !strings.Contains(got["value"].(map[string]any)["text"].(string), "Local frame") {
		t.Fatalf("text --frame: %v", got)
	}
	if got := run(browserAction{verb: "links", tab: tab, frame: "frames-local"}); !strings.Contains(func() string { b, _ := json.Marshal(got["value"]); return string(b) }(), "/frames-local-next") {
		t.Fatalf("links --frame: %v", got)
	}
	// The booking flow: fill and submit inside the cross-site frame, with a
	// real press that carries user activation into it.
	run(browserAction{verb: "type", tab: tab, frame: "frames-booking", selector: "input[name=guest]", value: "Synthetic Guest"})
	clicked := run(browserAction{verb: "click", tab: tab, frame: "frames-booking", selector: "#book"})
	point := clicked["point"].(map[string]any)
	if x := point["x"].(float64); x < 37+12+220 || x > 37+12+600 {
		t.Fatalf("click point not translated into the tab's viewport: %v", point)
	}
	got := run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: "({out:document.querySelector('#out').textContent,activated:window.activated,events:events.filter(e=>e.target==='book').map(e=>e.type+':'+e.trusted).join()})"})["value"].(map[string]any)
	if got["out"] != "Synthetic Guest" || got["activated"] != true || got["events"] != "pointerdown:true,mousedown:true,click:true" {
		t.Fatalf("booking frame after type and click: %v", got)
	}
	run(browserAction{verb: "click", tab: tab, frame: "frames-booking", text: "Book"})
	run(browserAction{verb: "type", tab: tab, frame: "frames-booking", selector: "#note", value: "Window seat ä"})
	if got := run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: "document.querySelector('#note').innerText"}); got["value"] != "Window seat ä" {
		t.Fatalf("contenteditable in frame: %v", got)
	}
	// Scrolled inside the frame, and two iframes deep.
	run(browserAction{verb: "click", tab: tab, frame: "frames-booking", selector: "#far"})
	run(browserAction{verb: "eval", tab: tab, value: "scrollTo(0,0)"})
	run(browserAction{verb: "click", tab: tab, frame: "frames-leaf", selector: "#leaf-button"})
	if got := run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: "window.farClicked===true"}); got["value"] != true {
		t.Fatalf("scrolled frame click: %v", got)
	}
	if got := run(browserAction{verb: "eval", tab: tab, frame: "frames-leaf", value: "events.map(e=>e.type+':'+e.trusted+':'+e.target).join()"}); got["value"] != "pointerdown:true:leaf-button,mousedown:true:leaf-button,click:true:leaf-button" {
		t.Fatalf("nested frame click: %v", got)
	}
	// Covered in the tab over the iframe, and covered inside the frame.
	run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: "scrollTo(0,0)"})
	refused(browserAction{verb: "click", tab: tab, frame: "frames-booking", selector: "#under-veil"}, "covered by div#veil")
	refused(browserAction{verb: "click", tab: tab, frame: "frames-booking", selector: "#masked"}, "covered by div#mask")
	if got := run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: "!!(window.underVeil||window.maskedClicked)"}); got["value"] != false {
		t.Fatalf("refused click reached the frame: %v", got)
	}
	// A scaled iframe maps; a rotated one refuses rather than press elsewhere.
	run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: "document.querySelector('#out').textContent=''"})
	run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#booking').style.cssText='transform:scale(0.8);transform-origin:0 0'"})
	run(browserAction{verb: "click", tab: tab, frame: "frames-booking", selector: "#book"})
	if got := run(browserAction{verb: "eval", tab: tab, frame: "frames-booking", value: "document.querySelector('#out').textContent"}); got["value"] != "Synthetic Guest" {
		t.Fatalf("click in a scaled iframe: %v", got)
	}
	for _, style := range []string{"transform:rotate(180deg)", "rotate:90deg", "scale:-1 1", "transform:perspective(500px) rotateY(10deg)"} {
		run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#booking').style.cssText='';document.querySelector('#wrap').style.cssText='position:relative;margin-left:37px;" + style + "'"})
		refused(browserAction{verb: "click", tab: tab, frame: "frames-booking", selector: "#book"}, "rotated, mirrored")
	}
	run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#wrap').style.cssText=''"})
	// Zero or several frames, or no element in the chosen frame.
	refused(browserAction{verb: "eval", tab: tab, frame: "frames-", value: "1"}, "matched 3 frames")
	refused(browserAction{verb: "click", tab: tab, frame: "nothing-here", selector: "#book"}, "matched 0 frames")
	refused(browserAction{verb: "click", tab: tab, frame: "9", selector: "#book"}, "candidates")
	refused(browserAction{verb: "click", tab: tab, frame: "frames-local", selector: "#book"}, "selector matches: 0")
	refused(browserAction{verb: "click", tab: tab, frame: "frames-local", text: "Book"}, "matched 0 visible")
	// A frame in a closed shadow root is clicked into; one slotted under a
	// rotated element of a closed shadow tree refuses.
	run(browserAction{verb: "goto", tab: tab, value: fixture.origin + "/frames-shadow"})
	run(browserAction{verb: "click", tab: tab, frame: "leaf?shadow", selector: "#leaf-button"})
	if got := run(browserAction{verb: "eval", tab: tab, frame: "leaf?shadow", value: "window.leafClicked===true"}); got["value"] != true {
		t.Fatalf("click into a shadow-root frame: %v", got)
	}
	refused(browserAction{verb: "click", tab: tab, frame: "leaf?slotted", selector: "#leaf-button"}, "rotated, mirrored")
	if got := run(browserAction{verb: "eval", tab: tab, frame: "leaf?slotted", value: "!!window.leafClicked"}); got["value"] != false {
		t.Fatalf("refused click reached the slotted frame: %v", got)
	}
	run(browserAction{verb: "goto", tab: tab, value: fixture.origin + "/frames"})
	// upload --frame narrows the search to that frame.
	file := filepath.Join(t.TempDir(), "ticket.txt")
	if err := os.WriteFile(file, []byte("synthetic ticket"), 0600); err != nil {
		t.Fatal(err)
	}
	files, err := readBrowserUploadFiles([]string{file})
	if err != nil {
		t.Fatal(err)
	}
	up := run(browserAction{verb: "upload", tab: tab, frame: "frames-booking", selector: "#doc", files: files})
	if frame, _ := up["frame"].(map[string]any); frame["index"] != float64(2) {
		t.Fatalf("upload --frame: %v", up)
	}
	refused(browserAction{verb: "upload", tab: tab, frame: "frames-local", selector: "#doc", files: files}, "matches: 0 in the --frame frame")
}
