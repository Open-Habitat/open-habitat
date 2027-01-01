package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"image"
	"image/color"
	"image/jpeg"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
)

// fakeBrowser stands in for one person's browser host: its control socket
// answers as the real host does, from state a spec sets through
// /fixture/browser, and its VNC socket is a tiny RFB server whose screen is
// a drawing, counting the input it receives so a spec can tell a look from
// control. Nothing runs Chrome or a display.
//
// BROWSER_HOST_REAL_BROWSER=<Xvnc>:<Chrome> runs the real host in-process
// instead (lab evidence on a machine that has both).
type fakeBrowser struct {
	mu       sync.Mutex
	running  bool
	control  string
	agent    bool
	request  *browserhost.Request
	pointer  *browserhost.Pointer
	pointers int
	keys     int
	// keysyms are the key presses (downs) in order; cuts the text the
	// viewer put on the remote clipboard.
	keysyms []uint32
	cuts    []string
	viewers map[*rfbViewer]bool
	stop    func()
	// popup is a sign-in popup in front of the windows, as the real host
	// marks one; closed through the window route.
	popup bool
	// tabs, when set, keeps only the first tabs of the fake windows.
	tabs int
	// closed are the window ids the viewer asked to close.
	closed []string
}

// rfbViewer is one connected viewer; writes to it are serialized so a
// fixture can push a remote copy between framebuffer updates.
type rfbViewer struct {
	mu sync.Mutex
	c  net.Conn
}

func (v *rfbViewer) write(b []byte) error {
	v.mu.Lock()
	defer v.mu.Unlock()
	_, err := v.c.Write(b)
	return err
}

var fakeBrowsers = map[string]*fakeBrowser{}

// browserRuntimeMissing is /fixture/browser?installed=off: the server has no
// TigerVNC or Chrome, so every person's browser is unavailable.
var browserRuntimeMissing atomic.Bool

var fakeWindows = []browserhost.Window{
	{ID: "0A1B2C3D4E5F60718293A4B5C6D7E8F9", Title: "Vahvista uudelleen", Origin: "https://login.example.invalid", Agent: true},
	{ID: "F9E8D7C6B5A4938271605F4E3D2C1B0A", Title: "Kustannuspaikat", Origin: "https://app.example.invalid"},
	{ID: "11223344556677889900AABBCCDDEEFF", Title: "Lasku 48213", Origin: "https://app.example.invalid"},
}

var fakePopup = browserhost.Window{ID: "C0FFEE00C0FFEE00C0FFEE00C0FFEE00", Title: "Vahvista kirjautuminen", Origin: "https://login.example.invalid", Popup: true}

const fakeScreenW, fakeScreenH = 800, 500

func newBrowserStart(tmp, user string) func(dir string) error {
	if real := os.Getenv("BROWSER_HOST_REAL_BROWSER"); real != "" {
		return realBrowserStart(tmp, user, real)
	}
	b := &fakeBrowser{control: "agent"}
	fakeBrowsers[user] = b
	return b.start
}

func realBrowserStart(tmp, user, spec string) func(dir string) error {
	xvnc, chrome, _ := strings.Cut(spec, ":")
	return func(dir string) error {
		home := filepath.Join(tmp, "browser-home-"+user)
		cfg := browserhost.Config{Dir: dir, Xvnc: xvnc, Chrome: chrome, Profile: filepath.Join(home, "profile"), Cache: filepath.Join(home, "cache"),
			Idle: time.Hour, Width: 1280, Height: 800, Env: []string{"HOME=" + home, "LANG=fi_FI.UTF-8", "PATH=/usr/bin:/bin"},
			Log: slog.New(slog.NewTextHandler(os.Stderr, nil))}
		go func() { _ = browserhost.Run(context.Background(), cfg) }()
		return nil
	}
}

func (b *fakeBrowser) start(dir string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.running {
		return nil
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	var listeners []net.Listener
	for _, name := range []string{browserhost.ControlSocket, browserhost.VNCSocket} {
		p := filepath.Join(dir, name)
		_ = os.Remove(p)
		l, err := net.Listen("unix", p)
		if err != nil {
			return err
		}
		_ = os.Chmod(p, 0600)
		listeners = append(listeners, l)
	}
	srv := &http.Server{Handler: http.HandlerFunc(b.serveControl)}
	go func() { _ = srv.Serve(listeners[0]) }()
	go func() {
		for {
			c, err := listeners[1].Accept()
			if err != nil {
				return
			}
			go b.serveRFB(c)
		}
	}()
	b.running = true
	b.stop = func() {
		_ = srv.Close()
		_ = listeners[1].Close()
	}
	return nil
}

func (b *fakeBrowser) status() browserhost.Status {
	windows := append([]browserhost.Window{}, fakeWindows...)
	if b.tabs > 0 && b.tabs < len(windows) {
		windows = windows[:b.tabs]
	}
	if b.popup {
		windows = append([]browserhost.Window{fakePopup}, windows...)
	}
	st := browserhost.Status{Control: b.control, Agent: b.agent, Windows: windows, Request: b.request, Pointer: b.pointer}
	return st
}

func (b *fakeBrowser) serveControl(w http.ResponseWriter, r *http.Request) {
	reply := func() {
		b.mu.Lock()
		st := b.status()
		b.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(st)
	}
	switch r.URL.Path {
	case browserhost.StatusPath:
		reply()
	case browserhost.WindowPath:
		if r.Method == http.MethodPost {
			// The real host takes control and closes exactly that window.
			var body struct {
				Window string `json:"window"`
			}
			_ = json.NewDecoder(r.Body).Decode(&body)
			b.mu.Lock()
			if !b.popup || body.Window != fakePopup.ID {
				b.mu.Unlock()
				w.WriteHeader(409)
				return
			}
			b.popup = false
			b.control = "person"
			b.closed = append(b.closed, body.Window)
			b.mu.Unlock()
			reply()
			return
		}
		id := r.URL.Query().Get("id")
		for i, win := range fakeWindows {
			if win.ID == id {
				w.Header().Set("Content-Type", "image/jpeg")
				_, _ = w.Write(fakePicture(i))
				return
			}
		}
		w.WriteHeader(404)
	case browserhost.ControlPath:
		var body struct {
			Control string `json:"control"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		b.mu.Lock()
		b.control = body.Control
		if body.Control == "agent" {
			b.request = nil
		}
		b.mu.Unlock()
		reply()
	case browserhost.RequestPath:
		var body browserhost.RequestChange
		_ = json.NewDecoder(r.Body).Decode(&body)
		b.mu.Lock()
		if body.Clear {
			b.request = nil
		} else {
			if body.Window == "" {
				body.Window = fakeWindows[0].ID
			}
			b.request = &browserhost.Request{Window: body.Window, Text: body.Text, ConversationID: body.ConversationID, ID: time.Now().UTC().Format(time.RFC3339Nano)}
		}
		b.mu.Unlock()
		reply()
	case browserhost.ViewerPath:
		w.WriteHeader(204)
	case browserhost.StopPath:
		w.WriteHeader(204)
		go func() {
			b.mu.Lock()
			defer b.mu.Unlock()
			if b.running {
				b.stop()
				b.running = false
			}
		}()
	default:
		w.WriteHeader(400)
	}
}

// fakeBrowserFixture is /fixture/browser: ?installed=on|off, ?agent=on|off, ?request=TEXT
// (&window=N), ?clear=1, ?pointer=X,Y (fractions, window 0), ?pointer=off,
// ?cut=TEXT (the remote page copies Latin-1 TEXT: a ServerCutText to every
// viewer), ?popup=on|off (a sign-in popup in front), ?tabs=N (only the
// first N windows), ?exit=1 (Chrome exits,
// as when its last tab closes: the host stops) and ?input=1, which answers
// whether the host runs, the input the RFB server has seen and the windows
// the viewer closed.
func fakeBrowserFixture(w http.ResponseWriter, r *http.Request, user string) {
	if q := r.URL.Query(); q.Has("installed") {
		browserRuntimeMissing.Store(q.Get("installed") == "off")
		w.WriteHeader(204)
		return
	}
	b := fakeBrowsers[user]
	if b == nil {
		http.Error(w, "no fake browser", 404)
		return
	}
	q := r.URL.Query()
	b.mu.Lock()
	defer b.mu.Unlock()
	switch {
	case q.Get("input") == "1":
		keysyms, cuts := b.keysyms, b.cuts
		if keysyms == nil {
			keysyms = []uint32{}
		}
		if cuts == nil {
			cuts = []string{}
		}
		closed := b.closed
		if closed == nil {
			closed = []string{}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"running": b.running, "pointer_events": b.pointers, "key_events": b.keys, "keysyms": keysyms, "cuts": cuts, "closed": closed})
		return
	case q.Has("popup"):
		b.popup = q.Get("popup") == "on"
	case q.Has("tabs"):
		b.tabs, _ = strconv.Atoi(q.Get("tabs"))
	case q.Get("exit") == "1":
		if b.running {
			b.stop()
			b.running = false
			b.control, b.request, b.popup = "agent", nil, false
		}
	case q.Has("cut"):
		var latin []byte
		for _, r := range q.Get("cut") {
			if r > 0xff {
				r = '?'
			}
			latin = append(latin, byte(r))
		}
		msg := []byte{3, 0, 0, 0}
		msg = binary.BigEndian.AppendUint32(msg, uint32(len(latin)))
		msg = append(msg, latin...)
		for v := range b.viewers {
			go func() { _ = v.write(msg) }()
		}
	case q.Has("agent"):
		b.agent = q.Get("agent") == "on"
	case q.Has("request"):
		i, _ := strconv.Atoi(q.Get("window"))
		if i < 0 || i >= len(fakeWindows) {
			i = 0
		}
		b.request = &browserhost.Request{Window: fakeWindows[i].ID, Text: q.Get("request"), ConversationID: q.Get("conversation"), ID: time.Now().UTC().Format(time.RFC3339Nano)}
	case q.Has("clear"):
		b.request = nil
	case q.Get("pointer") == "off":
		b.pointer = nil
	case q.Has("pointer"):
		var x, y float64
		for i, c := range q.Get("pointer") {
			if c == ',' {
				x, _ = strconv.ParseFloat(q.Get("pointer")[:i], 64)
				y, _ = strconv.ParseFloat(q.Get("pointer")[i+1:], 64)
			}
		}
		b.pointer = &browserhost.Pointer{Window: fakeWindows[0].ID, X: x, Y: y, Clicks: []browserhost.Click{{X: x, Y: y}}}
	}
	w.WriteHeader(204)
}

func fakePicture(i int) []byte {
	img := image.NewRGBA(image.Rect(0, 0, 320, 200))
	bg := []color.RGBA{{235, 240, 245, 255}, {250, 250, 250, 255}, {80, 84, 88, 255}}[i%3]
	for y := 0; y < 200; y++ {
		for x := 0; x < 320; x++ {
			c := bg
			if y < 16 {
				c = color.RGBA{220, 224, 228, 255}
			} else if x > 100 && x < 220 && y > 50 && y < 150 {
				c = color.RGBA{255, 255, 255, 255}
			}
			img.Set(x, y, c)
		}
	}
	var buf bytes.Buffer
	_ = jpeg.Encode(&buf, img, &jpeg.Options{Quality: 70})
	return buf.Bytes()
}

// serveRFB speaks just enough RFB 3.8 for noVNC: no security, one raw
// framebuffer update per full request, and a count of input events.
func (b *fakeBrowser) serveRFB(conn net.Conn) {
	defer conn.Close()
	v := &rfbViewer{c: conn}
	c := writerFunc(v.write)
	b.mu.Lock()
	if b.viewers == nil {
		b.viewers = map[*rfbViewer]bool{}
	}
	b.viewers[v] = true
	b.mu.Unlock()
	defer func() {
		b.mu.Lock()
		delete(b.viewers, v)
		b.mu.Unlock()
	}()
	r := bufio.NewReader(conn)
	if _, err := io.WriteString(c, "RFB 003.008\n"); err != nil {
		return
	}
	version := make([]byte, 12)
	if _, err := io.ReadFull(r, version); err != nil {
		return
	}
	if _, err := c.Write([]byte{1, 1}); err != nil {
		return
	}
	choice := make([]byte, 1)
	if _, err := io.ReadFull(r, choice); err != nil || choice[0] != 1 {
		return
	}
	_, _ = c.Write([]byte{0, 0, 0, 0})
	if _, err := io.ReadFull(r, choice); err != nil { // ClientInit
		return
	}
	name := "Open Habitat"
	init := binary.BigEndian.AppendUint16(nil, fakeScreenW)
	init = binary.BigEndian.AppendUint16(init, fakeScreenH)
	// 32 bpp, depth 24, little-endian, true colour, 255 max, shifts 16/8/0.
	init = append(init, 32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0)
	init = binary.BigEndian.AppendUint32(init, uint32(len(name)))
	init = append(init, name...)
	if _, err := c.Write(init); err != nil {
		return
	}
	bigEndian := false
	rs, gs, bs := uint(16), uint(8), uint(0)
	for {
		kind, err := r.ReadByte()
		if err != nil {
			return
		}
		switch kind {
		case 0: // SetPixelFormat
			pf := make([]byte, 19)
			if _, err := io.ReadFull(r, pf); err != nil {
				return
			}
			bigEndian = pf[5] != 0
			rs, gs, bs = uint(pf[13]), uint(pf[14]), uint(pf[15])
		case 2: // SetEncodings
			head := make([]byte, 3)
			if _, err := io.ReadFull(r, head); err != nil {
				return
			}
			n := int(binary.BigEndian.Uint16(head[1:]))
			if _, err := io.ReadFull(r, make([]byte, 4*n)); err != nil {
				return
			}
		case 3: // FramebufferUpdateRequest
			req := make([]byte, 9)
			if _, err := io.ReadFull(r, req); err != nil {
				return
			}
			if req[0] != 0 {
				continue
			}
			out := []byte{0, 0, 0, 1}
			out = binary.BigEndian.AppendUint16(out, 0)
			out = binary.BigEndian.AppendUint16(out, 0)
			out = binary.BigEndian.AppendUint16(out, fakeScreenW)
			out = binary.BigEndian.AppendUint16(out, fakeScreenH)
			out = binary.BigEndian.AppendUint32(out, 0)
			for y := 0; y < fakeScreenH; y++ {
				for x := 0; x < fakeScreenW; x++ {
					cr, cg, cb := uint32(240), uint32(243), uint32(246)
					if y < 40 {
						cr, cg, cb = 222, 226, 230
					} else if x > 250 && x < 550 && y > 150 && y < 350 {
						cr, cg, cb = 255, 255, 255
					}
					px := cr<<rs | cg<<gs | cb<<bs
					if bigEndian {
						out = binary.BigEndian.AppendUint32(out, px)
					} else {
						out = binary.LittleEndian.AppendUint32(out, px)
					}
				}
			}
			if _, err := c.Write(out); err != nil {
				return
			}
		case 4: // KeyEvent
			ev := make([]byte, 7)
			if _, err := io.ReadFull(r, ev); err != nil {
				return
			}
			b.mu.Lock()
			b.keys++
			if ev[0] != 0 {
				b.keysyms = append(b.keysyms, binary.BigEndian.Uint32(ev[3:]))
			}
			b.mu.Unlock()
		case 5: // PointerEvent
			if _, err := io.ReadFull(r, make([]byte, 5)); err != nil {
				return
			}
			b.mu.Lock()
			b.pointers++
			b.mu.Unlock()
		case 6: // ClientCutText
			head := make([]byte, 7)
			if _, err := io.ReadFull(r, head); err != nil {
				return
			}
			n := binary.BigEndian.Uint32(head[3:])
			if n > 1<<20 {
				return
			}
			text := make([]byte, n)
			if _, err := io.ReadFull(r, text); err != nil {
				return
			}
			// Standard ClientCutText is Latin-1.
			runes := make([]rune, len(text))
			for i, ch := range text {
				runes[i] = rune(ch)
			}
			b.mu.Lock()
			b.cuts = append(b.cuts, string(runes))
			b.mu.Unlock()
		default:
			return
		}
	}
}

type writerFunc func([]byte) error

func (f writerFunc) Write(b []byte) (int, error) {
	if err := f(b); err != nil {
		return 0, err
	}
	return len(b), nil
}
