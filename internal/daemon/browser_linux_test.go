//go:build linux

package daemon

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
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
	"github.com/open-habitat/open-habitat/internal/transport"
	"github.com/open-habitat/open-habitat/internal/wsframe"
)

// standInHost serves a browser host's control and VNC sockets in dir: the
// control socket answers status with what the test sets, and the VNC socket
// echoes what it receives.
type standInHost struct {
	mu      sync.Mutex
	status  browserhost.Status
	picture []byte
	got     []string
	legacy  bool // keep the pre-flag control socket's strict input shapes
}

func (s *standInHost) serve(t *testing.T, dir string) {
	t.Helper()
	control, err := net.Listen("unix", filepath.Join(dir, browserhost.ControlSocket))
	if err != nil {
		t.Fatal(err)
	}
	vnc, err := net.Listen("unix", filepath.Join(dir, browserhost.VNCSocket))
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		s.mu.Lock()
		s.got = append(s.got, r.Method+" "+r.URL.RequestURI()+" "+string(body))
		st, pic := s.status, s.picture
		s.mu.Unlock()
		if !s.legacy && r.Method == http.MethodPost && r.URL.Path == browserhost.RequestPath {
			w.Header().Set(browserhost.WaitFieldsHeader, "1")
			if bytes.Contains(body, []byte(`\u001b`)) {
				w.WriteHeader(400)
				return
			}
			var change browserhost.RequestChange
			if json.Unmarshal(body, &change) == nil && change.Clear && change.IfRequest != "" {
				s.mu.Lock()
				if pending := s.status.Request; pending != nil && pending.ID == change.IfRequest && pending.ConversationID == change.ConversationID {
					s.status.Request = nil
				}
				st = s.status
				s.mu.Unlock()
			}
		}
		if s.legacy && r.Method == http.MethodPost {
			dec := json.NewDecoder(bytes.NewReader(body))
			dec.DisallowUnknownFields()
			var invalid bool
			switch r.URL.Path {
			case browserhost.RequestPath:
				var old struct {
					Window string `json:"window,omitempty"`
					Text   string `json:"text,omitempty"`
					Clear  bool   `json:"clear,omitempty"`
				}
				invalid = dec.Decode(&old) != nil || dec.Decode(new(any)) != io.EOF || (!old.Clear && strings.Trim(old.Text, "\x1b") == "")
			case browserhost.ViewerPath:
				var old struct {
					Opened bool `json:"opened"`
				}
				invalid = len(body) != 0 && (dec.Decode(&old) != nil || dec.Decode(new(any)) != io.EOF)
			}
			if invalid {
				w.WriteHeader(400)
				return
			}
		}
		switch r.URL.Path {
		case browserhost.WindowPath:
			if r.Method == http.MethodGet {
				_, _ = w.Write(pic)
			} else {
				_ = json.NewEncoder(w).Encode(st)
			}
		case browserhost.ViewerPath:
			w.WriteHeader(204)
		default:
			_ = json.NewEncoder(w).Encode(st)
		}
	})}
	go func() { _ = srv.Serve(control) }()
	go func() {
		for {
			c, err := vnc.Accept()
			if err != nil {
				return
			}
			go func() { _, _ = io.Copy(c, c); c.Close() }()
		}
	}()
	t.Cleanup(func() { srv.Close(); vnc.Close() })
}

func (s *standInHost) requests() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return append([]string(nil), s.got...)
}

func browserTestHost(t *testing.T, trustedPeer bool) (*browserHost, http.Handler, string) {
	t.Helper()
	dir, err := os.MkdirTemp("", "ohb")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	h := &browserHost{cfg: transport.Config{Home: dir, Username: "alice", UID: os.Getuid()}, ctx: context.Background(),
		log: slog.New(slog.NewTextHandler(io.Discard, nil)), privateDir: dir, trusted: func(string) bool { return false }}
	return h, h.handler(func(*http.Request) bool { return trustedPeer }), dir
}

func browserGet(t *testing.T, handler http.Handler, method, target string, body string) *httptest.ResponseRecorder {
	t.Helper()
	r := httptest.NewRequest(method, "http://unix"+target, strings.NewReader(body))
	r.Host = "unix"
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	} else {
		r.ContentLength = 0
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	return w
}

func TestBrowserIsUnavailableWithoutItsProgramsAndRefusesOtherPeers(t *testing.T) {
	h, handler, _ := browserTestHost(t, true)
	h.self = "/usr/bin/true"
	w := browserGet(t, handler, "GET", BrowserPath, "")
	var v browserView
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &v) != nil || v.State != "unavailable" {
		t.Fatalf("status %d %s", w.Code, w.Body)
	}
	if w := browserGet(t, handler, "POST", BrowserStartPath, ""); w.Code != 404 || !strings.Contains(w.Body.String(), "browser_unavailable") {
		t.Fatalf("start %d %s", w.Code, w.Body)
	}
	// A status read, start, or handover request all give the same condition.
	for _, route := range []struct{ method, path, body string }{
		{"GET", AgentBrowserPath, ""},
		{"POST", AgentBrowserStartPath, "{}"},
		{"POST", AgentBrowserRequestPath, `{"text":"Please sign in"}`},
	} {
		w := browserGet(t, h.agentRoutes(nil)[route.path], route.method, route.path, route.body)
		if w.Code != 404 || !strings.Contains(w.Body.String(), `"browser_unavailable"`) {
			t.Fatalf("%s: %d %s", route.path, w.Code, w.Body)
		}
	}
	_, other, _ := browserTestHost(t, false)
	if w := browserGet(t, other, "GET", BrowserPath, ""); w.Code != 403 {
		t.Fatalf("other peer %d", w.Code)
	}
}

func TestBrowserKeepsRunningWhenThePackageIsBeingReplaced(t *testing.T) {
	h, handler, dir := browserTestHost(t, true)
	h.self = "/usr/bin/true"
	// Use the production branch with an executable temporarily unavailable,
	// but preserve the previously launched browser's own control socket.
	if h.available() {
		t.Fatal("fixture must refuse new browser launches")
	}
	running := &standInHost{status: browserhost.Status{Control: "person", Windows: []browserhost.Window{}}}
	running.serve(t, dir)
	for _, tc := range []struct {
		method, path, body string
		handler            http.Handler
	}{
		{"GET", BrowserPath, "", handler},
		{"GET", AgentBrowserPath, "", h.agentRoutes(nil)[AgentBrowserPath]},
		{"POST", AgentBrowserStartPath, "{}", h.agentRoutes(nil)[AgentBrowserStartPath]},
	} {
		w := browserGet(t, tc.handler, tc.method, tc.path, tc.body)
		var state struct{ State string }
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &state) != nil || state.State != "running" {
			t.Fatalf("%s: %d %s", tc.path, w.Code, w.Body)
		}
	}
}

func TestBrowserStatusPassesOnlyKnownShapesFromTheHost(t *testing.T) {
	h, handler, dir := browserTestHost(t, true)
	h.start = func(string) error { return nil }
	ok := strings.Repeat("A", 32)
	host := &standInHost{status: browserhost.Status{Control: "person", Agent: true, Windows: []browserhost.Window{
		{ID: ok, Title: strings.Repeat("ö", 250), Origin: "https://login.example.invalid", Agent: true},
		{ID: "not-a-target", Title: "x"},
		{ID: strings.Repeat("B", 32), Title: "y", Origin: "javascript:alert(1)", Popup: true},
	}, Pointer: &browserhost.Pointer{Window: ok, X: 2, Y: 0.5}, Request: &browserhost.Request{Window: ok, Text: "Syötä koodi"}}}
	host.serve(t, dir)
	w := browserGet(t, handler, "GET", BrowserPath, "")
	var v browserView
	if err := json.Unmarshal(w.Body.Bytes(), &v); err != nil || v.State != "running" || v.Control != "person" || !v.AgentConnected {
		t.Fatalf("status %s", w.Body)
	}
	if len(v.Windows) != 2 || len([]rune(v.Windows[0].Title)) != 200 || v.Windows[1].Origin != "" {
		t.Fatalf("windows %+v", v.Windows)
	}
	// The host's popup mark reaches the app; a tab carries none.
	if v.Windows[0].Popup || !v.Windows[1].Popup || bytes.Count(w.Body.Bytes(), []byte(`"popup"`)) != 1 {
		t.Fatalf("popup marks %s", w.Body)
	}
	if v.Pointer != nil {
		t.Fatalf("a pointer outside its window passed: %+v", v.Pointer)
	}
	if v.Request == nil || v.Request.Text != "Syötä koodi" {
		t.Fatalf("request %+v", v.Request)
	}
	// The browser contract accepts what the daemon sends.
	b, _ := json.Marshal(v)
	if bytes.Contains(b, []byte("javascript")) {
		t.Fatal("an origin that is not http(s) passed")
	}
}

func TestBrowserControlNamesAWindowOnlyWhenThePersonTakesIt(t *testing.T) {
	h, handler, dir := browserTestHost(t, true)
	h.start = func(string) error { return nil }
	host := &standInHost{status: browserhost.Status{Control: "agent", Windows: []browserhost.Window{}}}
	host.serve(t, dir)
	win := strings.Repeat("C", 32)
	for _, bad := range []string{`{"control":"agent","window":"` + win + `"}`, `{"control":"person","window":"x"}`, `{"control":"nobody"}`, `{"control":"person","extra":1}`} {
		if w := browserGet(t, handler, "POST", BrowserControlPath, bad); w.Code != 400 {
			t.Errorf("%s: %d", bad, w.Code)
		}
	}
	if w := browserGet(t, handler, "POST", BrowserControlPath, `{"control":"person","window":"`+win+`"}`); w.Code != 200 {
		t.Fatalf("control %d %s", w.Code, w.Body)
	}
	got := host.requests()
	if last := got[len(got)-1]; !strings.Contains(last, browserhost.ControlPath) || !strings.Contains(last, win) {
		t.Fatalf("host got %v", got)
	}
}

func TestBrowserStatusKeepsWindowsBeyondThumbnailCount(t *testing.T) {
	h, _, _ := browserTestHost(t, true)
	st := browserhost.Status{Control: "person"}
	for i := 0; i < 30; i++ {
		st.Windows = append(st.Windows, browserhost.Window{ID: fmt.Sprintf("%032X", i)})
	}
	if got := h.fromHost(st, false); len(got.Windows) != 30 {
		t.Fatalf("hidden windows: %d", len(got.Windows))
	}
}

func TestBrowserCloseWindowValidatesBeforeForwarding(t *testing.T) {
	_, handler, dir := browserTestHost(t, true)
	host := &standInHost{status: browserhost.Status{Control: "person", Windows: []browserhost.Window{}}}
	host.serve(t, dir)
	id := strings.Repeat("D", 32)
	for _, bad := range []string{`{}`, `{"window":"x"}`, `{"window":"` + id + `","owner":"bob"}`, `{"window":"` + id + `"} {}`} {
		if w := browserGet(t, handler, "POST", BrowserWindowPath, bad); w.Code != 400 {
			t.Fatalf("%s: %d", bad, w.Code)
		}
	}
	if got := host.requests(); len(got) != 0 {
		t.Fatalf("invalid requests reached host: %v", got)
	}
	if w := browserGet(t, handler, "POST", BrowserWindowPath, `{"window":"`+id+`"}`); w.Code != 200 {
		t.Fatalf("close: %d %s", w.Code, w.Body)
	}
	got := host.requests()
	if len(got) != 1 || got[0] != `POST /window {"window":"`+id+`"}` {
		t.Fatalf("host got %v", got)
	}
	_, denied, _ := browserTestHost(t, false)
	if w := browserGet(t, denied, "POST", BrowserWindowPath, `{"window":"`+id+`"}`); w.Code != 403 {
		t.Fatalf("foreign peer: %d", w.Code)
	}
}

func TestBrowserWindowPictureMustBeAJPEG(t *testing.T) {
	h, handler, dir := browserTestHost(t, true)
	h.start = func(string) error { return nil }
	host := &standInHost{picture: []byte("<html>not a picture</html>")}
	host.serve(t, dir)
	id := strings.Repeat("D", 32)
	if w := browserGet(t, handler, "GET", BrowserWindowPath+"?id="+id, ""); w.Code != 404 {
		t.Fatalf("non-JPEG relayed: %d", w.Code)
	}
	host.mu.Lock()
	host.picture = []byte{0xff, 0xd8, 0xff, 0xe0, 1, 2, 3}
	host.mu.Unlock()
	w := browserGet(t, handler, "GET", BrowserWindowPath+"?id="+id, "")
	if w.Code != 200 || w.Header().Get("Content-Type") != "image/jpeg" || w.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("picture %d %v", w.Code, w.Header())
	}
	if w := browserGet(t, handler, "GET", BrowserWindowPath+"?id="+id+"&x=1", ""); w.Code != 400 {
		t.Fatalf("extra query %d", w.Code)
	}
}

func TestBrowserViewRelaysBinaryFramesToTheDisplay(t *testing.T) {
	for _, legacy := range []bool{false, true} {
		t.Run(fmt.Sprintf("legacy=%t", legacy), func(t *testing.T) { testBrowserViewRelay(t, legacy) })
	}
}

func testBrowserViewRelay(t *testing.T, legacy bool) {
	t.Helper()
	h, handler, dir := browserTestHost(t, true)
	h.start = func(string) error { return nil }
	host := &standInHost{legacy: legacy}
	host.serve(t, dir)
	srv := httptest.NewUnstartedServer(handler)
	srv.Config.ConnContext = nil
	srv.Start()
	defer srv.Close()
	conn, err := net.Dial("tcp", strings.TrimPrefix(srv.URL, "http://"))
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	key, _ := wsframe.NewKey()
	const waiting = "0A1B2C3D4E5F60718293A4B5C6D7E8F9"
	_, _ = io.WriteString(conn, "GET "+BrowserViewPath+"?waiting="+waiting+" HTTP/1.1\r\nHost: unix\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: "+key+"\r\n\r\n")
	br := bufio.NewReader(conn)
	res, err := http.ReadResponse(br, nil)
	if err != nil || !wsframe.ValidResponse(res, key) {
		t.Fatalf("upgrade %v %v", res, err)
	}
	_, _ = conn.Write(wsframe.AppendFrame(nil, wsframe.OpBinary, []byte("RFB 003.008\n"), true))
	_ = conn.SetReadDeadline(time.Now().Add(3 * time.Second))
	var got []byte
	for len(got) < 12 {
		f, err := wsframe.ReadFrame(br, 1<<16, false)
		if err != nil {
			t.Fatal(err)
		}
		if f.Op == wsframe.OpBinary {
			got = append(got, f.Payload...)
		}
	}
	if string(got) != "RFB 003.008\n" {
		t.Fatalf("display echoed %q", got)
	}
	// Opening the view tells the host once, so an updated Chrome may be
	// relaunched before the person uses it.
	want := []string{`POST /viewer {"opened":true,"waiting":"` + waiting + `"}`}
	if legacy {
		want = append(want, `POST /viewer {"opened":true}`)
	}
	if got := host.requests(); !slices.Equal(got, want) {
		t.Fatalf("viewer touches %q, want %q", got, want)
	}
}

func TestAgentBrowserRoutesGiveTheAddressAndRespectTheSwitch(t *testing.T) {
	h, _, dir := browserTestHost(t, true)
	h.start = func(string) error { return nil }
	host := &standInHost{status: browserhost.Status{Control: "agent", Windows: []browserhost.Window{}}}
	host.serve(t, dir)
	routes := h.agentRoutes(nil)
	call := func(path, method, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://unix"+path, strings.NewReader(body))
		if body == "" {
			r.ContentLength = 0
		}
		w := httptest.NewRecorder()
		routes[path].ServeHTTP(w, r)
		return w
	}
	w := call(AgentBrowserPath, "GET", "")
	var st struct {
		State        string `json:"state"`
		CDPEndpoint  string `json:"cdp_endpoint"`
		SocketPath   string `json:"socket_path"`
		WSPath       string `json:"ws_path"`
		SkillCommand string `json:"skill_command"`
		Downloads    string `json:"default_download_directory"`
	}
	if json.Unmarshal(w.Body.Bytes(), &st) != nil || st.State != "running" || st.CDPEndpoint != "ws+unix://"+filepath.Join(dir, "cdp.sock")+":/devtools/browser" {
		t.Fatalf("agent status %s", w.Body)
	}
	if st.SocketPath != filepath.Join(dir, "cdp.sock") || st.WSPath != "/devtools/browser" || st.SkillCommand != "open-habitat skill print browser" || st.Downloads != filepath.Join(h.cfg.Home, ".local/share/open-habitat/browser/profile/Downloads") {
		t.Fatalf("agent tool discovery %s", w.Body)
	}
	if w := call(AgentBrowserStartPath, "POST", ""); w.Code != 200 {
		t.Fatalf("start without opt-in: %d %s", w.Code, w.Body)
	}
	for _, bad := range []string{`{}`, `{"text":""}`, `{"text":"` + strings.Repeat("a", 301) + `"}`, `{"clear":true,"text":"x"}`, `{"text":"x","window":"nope"}`} {
		if w := call(AgentBrowserRequestPath, "POST", bad); w.Code != 400 {
			t.Errorf("%s: %d", bad, w.Code)
		}
	}
	if w := call(AgentBrowserRequestPath, "POST", `{"text":"Syötä koodi"}`); w.Code != 200 {
		t.Fatalf("request %d %s", w.Code, w.Body)
	}
}

func TestBrowserRequestUsesLiveLaunch(t *testing.T) {
	h, handler, dir := browserTestHost(t, true)
	const id = "00000000-0000-4000-8000-000000000001"
	const generation = "00000000-0000-4000-8000-000000000002"
	const window = "0A1B2C3D4E5F60718293A4B5C6D7E8F9"
	const requestID = "2027-01-01T10:00:00Z"
	c := &ConversationController{sessions: map[string]*conversation{id: {id: id, workspace: "ws_example123", rpc: &piRPC{processGeneration: generation, exited: make(chan struct{})}}}}
	host := &standInHost{status: browserhost.Status{
		Control: "agent", Windows: []browserhost.Window{{ID: window}},
		Request: &browserhost.Request{Window: window, Text: "Sign in", ID: requestID, ConversationID: "pi:" + id},
	}}
	host.serve(t, dir)
	route := h.agentRoutes(c)[AgentBrowserRequestPath]
	path := AgentBrowserRequestPath + "?current=true&id=pi:" + id + "&workspace_id=ws_example123&generation="
	if w := browserGet(t, route, "POST", path+id, `{"text":"Sign in"}`); w.Code != 409 || len(host.requests()) != 0 {
		t.Fatalf("stale launch: %d %q %v", w.Code, w.Body, host.requests())
	}
	if w := browserGet(t, route, "POST", path+generation, `{"text":"Sign in"}`); w.Code != 200 {
		t.Fatalf("live launch: %d %q", w.Code, w.Body)
	}
	if got := host.requests(); len(got) == 0 || got[0] != `POST /request {"text":"Sign in","conversation_id":"pi:`+id+`"}` {
		t.Fatalf("request sent to browser host: %v", got)
	}
	w := browserGet(t, handler, "GET", BrowserPath, "")
	var view browserView
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &view) != nil || view.Request == nil || view.Request.ConversationID != "pi:"+id || view.Request.ID != requestID {
		t.Fatalf("fresh browser status: %d %q", w.Code, w.Body)
	}
	before := len(host.requests())
	if w := browserGet(t, route, "POST", path+generation, `{"text":"\u001b"}`); w.Code != 400 || len(host.requests()) != before+1 {
		t.Fatalf("modern host's 400 was not passed through: %d %s %q", w.Code, w.Body, host.requests()[before:])
	}
}

func TestBrowserRequestWorksThroughUpgrade(t *testing.T) {
	h, _, dir := browserTestHost(t, true)
	const id = "00000000-0000-4000-8000-000000000001"
	const generation = "00000000-0000-4000-8000-000000000002"
	const window = "0A1B2C3D4E5F60718293A4B5C6D7E8F9"
	c := &ConversationController{sessions: map[string]*conversation{id: {id: id, workspace: "ws_example123", rpc: &piRPC{processGeneration: generation, exited: make(chan struct{})}}}}
	host := &standInHost{legacy: true, status: browserhost.Status{
		Control: "agent", Windows: []browserhost.Window{{ID: window}},
		Request: &browserhost.Request{Window: window, Text: "Sign in"},
	}}
	host.serve(t, dir)
	route := h.agentRoutes(c)[AgentBrowserRequestPath]
	path := AgentBrowserRequestPath + "?current=true&id=pi:" + id + "&workspace_id=ws_example123&generation=" + generation
	var view struct{ Request *browserhost.Request }
	if w := browserGet(t, route, "POST", path, `{"text":"Sign in"}`); w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &view) != nil || view.Request == nil || view.Request.ConversationID != "" {
		t.Fatalf("legacy request: %d %s; host calls %q", w.Code, w.Body, host.requests())
	}
	if w := browserGet(t, route, "POST", path, `{"clear":true,"if_request":"2027-01-01T10:00:00Z"}`); w.Code != 200 {
		t.Fatalf("legacy conditional clear: %d %s", w.Code, w.Body)
	}
	// The legacy host cannot have emitted the ID, so a conditional clear
	// must not clear its anonymous request.
	if w := browserGet(t, route, "POST", path, `{"text":"\u001b"}`); w.Code != 400 {
		t.Fatalf("bad text: want 400 from legacy host, got %d %s", w.Code, w.Body)
	}
	if w := browserGet(t, route, "POST", path, `{"clear":true}`); w.Code != 200 {
		t.Fatalf("legacy explicit clear: %d %s", w.Code, w.Body)
	}
	want := []string{
		`POST /request {"text":"Sign in","conversation_id":"pi:` + id + `"}`, `POST /request {"text":"Sign in"}`, "GET /status ",
		`POST /request {"clear":true,"if_request":"2027-01-01T10:00:00Z","conversation_id":"pi:` + id + `"}`, "GET /status ",
		`POST /request {"text":"\u001b","conversation_id":"pi:` + id + `"}`, `POST /request {"text":"\u001b"}`,
		`POST /request {"clear":true,"conversation_id":"pi:` + id + `"}`, `POST /request {"clear":true}`, "GET /status ",
	}
	if got := host.requests(); !slices.Equal(got, want) {
		t.Fatalf("host calls %q, want %q", got, want)
	}
}

func TestArchiveClearsOnlyItsBrowserRequest(t *testing.T) {
	const owner = "00000000-0000-4000-8000-000000000001"
	const other = "00000000-0000-4000-8000-000000000002"
	c, archive := archiveQueueFixture(t, []string{owner, other})
	h, _, dir := browserTestHost(t, true)
	c.browser = h
	pending := &browserhost.Request{ID: "2027-01-01T10:00:00Z", ConversationID: "pi:" + owner, AgeMS: (8 * time.Hour).Milliseconds()}
	host := &standInHost{status: browserhost.Status{Request: pending}}
	host.serve(t, dir)

	if code, reason := archive(other, true); code != 200 {
		t.Fatalf("archiving other conversation: %d %s", code, reason)
	}
	if st, err := h.hostStatus(context.Background()); err != nil || st.Request == nil || st.Request.ID != pending.ID {
		t.Fatalf("archiving another conversation lost the wait: %+v (%v)", st.Request, err)
	}
	if code, reason := archive(owner, true); code != 200 {
		t.Fatalf("archiving waiting conversation: %d %s", code, reason)
	}
	if st, err := h.hostStatus(context.Background()); err != nil || st.Request != nil {
		t.Fatalf("archived conversation still has a wait: %+v (%v)", st.Request, err)
	}
}

func TestWorkspaceDeleteClearsItsConversationBrowserRequest(t *testing.T) {
	const owner = "00000000-0000-4000-8000-000000000001"
	f := newTrashFixture(t)
	root := filepath.Join(f.cfg.Home, historyRoot)
	for _, dir := range []string{root, f.src("project")} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	history := fmt.Sprintf("{\"type\":\"session\",\"version\":3,\"id\":%q,\"cwd\":%q}\n", owner, f.src("project"))
	if err := os.WriteFile(filepath.Join(root, "history.jsonl"), []byte(history), 0600); err != nil {
		t.Fatal(err)
	}
	h, _, dir := browserTestHost(t, true)
	f.c.browser = h
	host := &standInHost{status: browserhost.Status{Request: &browserhost.Request{ID: "2027-01-01T10:00:00Z", ConversationID: "pi:" + owner}}}
	host.serve(t, dir)
	if code, body := f.remove("project", "trash"); code != 200 || body["state"] != "trashed" {
		t.Fatalf("workspace not removed: %d %v", code, body)
	}
	if st, err := h.hostStatus(context.Background()); err != nil || st.Request != nil {
		t.Fatalf("deleted conversation still has a wait: %+v (%v)", st.Request, err)
	}
}

func TestBrowserHostIsToldNotToOpenTheSiteAddress(t *testing.T) {
	for origin, want := range map[string]string{
		"https://habitat.example:8443": "--block-host habitat.example",
		"https://[2001:db8::1]":        "--block-host [2001:db8::1]",
		"":                             "",
	} {
		got := strings.Join(blockHostArgs(origin), " ")
		if got != want || strings.Contains(got, "8443") {
			t.Fatalf("%q gave %q", origin, got)
		}
	}
	h, _, dir := browserTestHost(t, false)
	old := siteOriginPath
	t.Cleanup(func() { siteOriginPath = old })
	siteOriginPath = filepath.Join(dir, "absent.json")
	if strings.Contains(strings.Join(h.args(dir), " "), "--block-host") {
		t.Fatal("a block without a site address")
	}
}
