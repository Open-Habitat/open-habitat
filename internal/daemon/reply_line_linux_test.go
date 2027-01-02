//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/user"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

func TestReplyFirstLine(t *testing.T) {
	long := strings.Repeat("ä", 150)
	for _, tc := range []struct {
		name, text, want string
	}{
		{"plain first line", "First line.\nSecond line.", "First line."},
		{"whitespace collapsed", "  Hello   world\tagain  \nnext", "Hello world again"},
		{"heading marks", "# Heading\nbody", "Heading"},
		{"closed heading marks", "## Heading ##\nbody", "Heading"},
		{"list mark", "- item one\n- item two", "item one"},
		{"ordered list mark", "1. ordered item", "ordered item"},
		{"task list marks", "- [x] done item", "done item"},
		{"quote mark", "> quoted line", "quoted line"},
		{"inline markup", "**Bold** and _italic_ and `code`", "Bold and italic and code"},
		{"link target removed", "See [the docs](https://example.invalid/x) now", "See the docs now"},
		{"autolink target removed", "before <https://example.invalid> after", "before after"},
		{"horizontal rule skipped", "---\nReal line", "Real line"},
		{"code fence has no line", "```go\nfmt.Println()\n```\nafter", ""},
		{"tilde fence has no line", "~~~\ncode\n~~~", ""},
		{"table has no line", "| a | b |\n| --- | --- |\n| 1 | 2 |", ""},
		{"plain table has no line", "a | b\n--- | ---\n1 | 2", ""},
		{"markup only line skipped", "- \nNext line", "Next line"},
		{"cut by characters", long, strings.Repeat("ä", maxReplyLineCharacters-1) + "…"},
	} {
		if got := replyFirstLine(tc.text); got != tc.want {
			t.Errorf("%s: %q, want %q", tc.name, got, tc.want)
		}
	}
	cut := replyFirstLine(long)
	if utf8.RuneCountInString(cut) != maxReplyLineCharacters || len(cut) <= maxReplyLineCharacters {
		t.Fatalf("cut line %q: %d runes, %d bytes", cut, utf8.RuneCountInString(cut), len(cut))
	}
}

func TestReplyLineCacheReadsTailOnce(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "session.jsonl")
	body := strings.Join([]string{
		`{"type":"session","version":3,"id":"11111111-1111-4111-8111-111111111111","cwd":"/synthetic/project"}`,
		`{"type":"message","id":"m1","parentId":null,"message":{"role":"user","content":"Question"}}`,
		`{"type":"message","id":"a1","parentId":"m1","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"## Result\n**Ready** to [merge](https://example.invalid/x)."}]}}`,
	}, "\n") + "\n"
	if err := os.WriteFile(path, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	facts := newReplyLineFacts()
	if got := facts.firstLine(path, os.Geteuid(), "a1"); got != "Result" {
		t.Fatalf("first line %q", got)
	}
	// The resolved line is remembered by reply ID: removing the file does not
	// cause another read on the next snapshot.
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if got := facts.firstLine(path, os.Geteuid(), "a1"); got != "Result" {
		t.Fatalf("cached first line %q", got)
	}
	// A new reply ID is a new read, and a reply that begins with code has no
	// line, remembered as empty.
	path2 := filepath.Join(dir, "code.jsonl")
	if err := os.WriteFile(path2, []byte(`{"type":"session","version":3,"id":"22222222-2222-4222-8222-222222222222","cwd":"/synthetic/project"}`+"\n"+`{"type":"message","id":"a2","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"`+"```\ncode\n```"+`"}]}}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if got := facts.firstLine(path2, os.Geteuid(), "a2"); got != "" {
		t.Fatalf("code reply line %q", got)
	}
	if err := os.Remove(path2); err != nil {
		t.Fatal(err)
	}
	if got := facts.firstLine(path2, os.Geteuid(), "a2"); got != "" {
		t.Fatalf("cached empty line %q", got)
	}
}

func (h *heldHarness) snapshotAgentWithHeaders(c *ConversationController, id string, headers map[string]string) map[string]any {
	h.t.Helper()
	handler := snapshotHandlerWithController(h.cfg, func(*http.Request) bool { return true },
		func(transport.Config) Discovery { return scan(h.root, h.cfg.UID, unix.Openat2, false) },
		observeNativeSessions, h.root, unknownGitHub, c.journal, c)
	r := httptest.NewRequest("GET", "http://unix/api/v1/snapshot", nil)
	r.RequestURI = SnapshotPath
	for k, v := range headers {
		r.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	var doc struct {
		Agents []map[string]any `json:"agents"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &doc) != nil {
		h.t.Fatalf("snapshot: %d %s", w.Code, w.Body.String())
	}
	if got := strings.Join(w.Header().Values("Vary"), ","); !strings.Contains(got, replyLineHeader) || !strings.Contains(got, questionBeforeTurnHeader) || !strings.Contains(got, questionAnswerPendingHeader) {
		h.t.Fatalf("Vary %q lacks a snapshot opt-in header", got)
	}
	for _, a := range doc.Agents {
		if a["agent_id"] == "pi:"+id {
			return a
		}
	}
	h.t.Fatalf("snapshot lacks %s", id)
	return nil
}

func (h *heldHarness) snapshotAgentWithReplyLine(c *ConversationController, id string, optIn bool) map[string]any {
	h.t.Helper()
	headers := map[string]string{}
	if optIn {
		headers[replyLineHeader] = "1"
	}
	return h.snapshotAgentWithHeaders(c, id, headers)
}

func TestSnapshotLastReplyFirstLineNeedsOptInAndSurvivesRestart(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	id := h.create(c)
	h.converse(c, id, "Eka", activityCommand(1))
	h.quiescent(c, id)

	plain := h.snapshotAgentWithReplyLine(c, id, false)
	if _, ok := plain["last_reply"].(map[string]any)["first_line"]; ok {
		t.Fatalf("old client got first_line: %v", plain["last_reply"])
	}
	opted := h.snapshotAgentWithReplyLine(c, id, true)
	reply := opted["last_reply"].(map[string]any)
	if reply["first_line"] != "ok" {
		t.Fatalf("settled first_line %v", reply)
	}
	stop()

	// A new daemon has nothing in memory: the reply finished before it started
	// and is read from the session file's end once.
	c2, stop2 := h.daemon()
	defer stop2()
	h.expectRest(c2, id, "restart", false)
	after := h.snapshotAgentWithReplyLine(c2, id, true)
	if got := after["last_reply"].(map[string]any)["first_line"]; got != "ok" {
		t.Fatalf("restored first_line %v", got)
	}
}

// A participant's guest routes carry no snapshot field, and a person who is
// not a member gets the same not-found answer as an unknown conversation, with
// no part of the reply line.
func TestGuestWithoutMembershipGetsNoReplyLine(t *testing.T) {
	c, _ := membershipFixture(t)
	secret := "Synthetic reply line never for strangers"
	path := filepath.Join(c.home, ".pi", "agent", "sessions", "history-0.jsonl")
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	_, err = f.WriteString(`{"type":"message","id":"synthetic-a1","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"` + secret + `"}]}}` + "\n")
	_ = f.Close()
	if err != nil {
		t.Fatal(err)
	}
	h := guestHandlerFor(c, func(*http.Request) bool { return true })
	header := strangerHeader(t)
	for _, op := range []string{"state", "history?messages=50"} {
		code, body := guestDo(t, h, "GET", "/guest/v1/conversations/"+memberConv+"/"+op, "", header)
		if code != 404 || strings.Contains(body, secret) || strings.Contains(body, "first_line") {
			t.Fatalf("%s: %d %s", op, code, body)
		}
	}
	// A participant's socket never serves the owner's snapshot at all, even
	// with the reply-line opt-in header.
	if code, _, raw := memberCall(t, c, "POST", control("invite", ville.Subject, ville.DisplayName)); code != 200 {
		t.Fatalf("invite: %d %s", code, raw)
	}
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join")
	}
	req := httptest.NewRequest("GET", "http://unix/api/v1/snapshot", nil)
	req.Header.Set(GuestParticipantHeader, villeHeader(t))
	req.Header.Set(replyLineHeader, "1")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != 404 || strings.Contains(w.Body.String(), secret) || strings.Contains(w.Body.String(), "first_line") {
		t.Fatalf("participant snapshot: %d %s", w.Code, w.Body.String())
	}
}

func TestSnapshotHundredConversationsFirstLine(t *testing.T) {
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	uid, _ := strconv.Atoi(u.Uid)
	home := t.TempDir()
	repo := filepath.Join(home, "src", "repo")
	sessionsDir := filepath.Join(home, ".pi", "agent", "sessions")
	owners := filepath.Join(home, "pi-owners")
	for _, dir := range []string{repo, sessionsDir, owners} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	cfg := transport.Config{GatewayUID: uid, UID: uid, Username: u.Username, Home: home, Provider: "github", Subject: "42", Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock"}
	trusted := func(*http.Request) bool { return true }
	status := func(context.Context) string { return "unknown" }
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	controller := newConversationController(ctx, cfg, nil, trusted, status)
	handler := snapshotHandlerWithController(cfg, trusted, func(transport.Config) Discovery { return scan(home, uid, unix.Openat2, false) }, observeNativeSessions, home, unknownGitHub, nil, controller)
	request := func(optIn bool) ([]byte, time.Duration) {
		t.Helper()
		r := httptest.NewRequest("GET", "http://unix/api/v1/snapshot", nil)
		r.RequestURI = SnapshotPath
		if optIn {
			r.Header.Set(replyLineHeader, "1")
		}
		w := httptest.NewRecorder()
		start := time.Now()
		handler.ServeHTTP(w, r)
		elapsed := time.Since(start)
		if w.Code != 200 {
			t.Fatalf("snapshot %d: %s", w.Code, w.Body.String())
		}
		return w.Body.Bytes(), elapsed
	}
	// Discover the workspace ID the origin files must name.
	first, _ := request(false)
	var doc struct {
		Workspaces []struct {
			WorkspaceID string `json:"workspace_id"`
		} `json:"workspaces"`
	}
	if err := json.Unmarshal(first, &doc); err != nil || len(doc.Workspaces) == 0 {
		t.Fatalf("first snapshot: %v", err)
	}
	wsID := doc.Workspaces[0].WorkspaceID
	origin, _ := json.Marshal(browserOrigin{Workspace: wsID, Cwd: repo})
	for i := 0; i < 100; i++ {
		id := fmt.Sprintf("%08x-0000-4000-8000-%012x", i+1, i+1)
		body := strings.Join([]string{
			`{"type":"session","version":3,"id":"` + id + `","cwd":` + strconv.Quote(repo) + `}`,
			`{"type":"message","id":"u1","parentId":null,"timestamp":"2026-12-26T10:00:00Z","message":{"role":"user","content":"Question"}}`,
			`{"type":"message","id":"a1","parentId":"u1","timestamp":"2026-12-26T10:00:01Z","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"## Reply ` + strconv.Itoa(i) + `: the build passed and the branch is ready to review.\n**Ready** to [merge](https://example.invalid/` + strconv.Itoa(i) + `)."}]}}`,
		}, "\n") + "\n"
		if err := os.WriteFile(filepath.Join(sessionsDir, id+".jsonl"), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(owners, id+".lock"), origin, 0600); err != nil {
			t.Fatal(err)
		}
	}
	// Warm the legacy shape and the branch scans, then measure five runs.
	average := func(optIn bool) ([]byte, time.Duration) {
		t.Helper()
		var body []byte
		var total time.Duration
		for i := 0; i < 5; i++ {
			var elapsed time.Duration
			body, elapsed = request(optIn)
			total += elapsed
		}
		return body, total / 5
	}
	legacy, legacyElapsed := average(false)
	cold, coldElapsed := request(true)
	warm, warmElapsed := average(true)
	var shaped struct {
		Agents []struct {
			LastReply struct {
				FirstLine string `json:"first_line"`
			} `json:"last_reply"`
		} `json:"agents"`
	}
	if err := json.Unmarshal(warm, &shaped); err != nil {
		t.Fatal(err)
	}
	lines := 0
	for _, a := range shaped.Agents {
		if a.LastReply.FirstLine != "" {
			lines++
			if utf8.RuneCountInString(a.LastReply.FirstLine) > maxReplyLineCharacters {
				t.Fatalf("over-long line %q", a.LastReply.FirstLine)
			}
		}
	}
	if lines != 100 {
		t.Fatalf("first lines %d of 100", lines)
	}
	if strings.Contains(string(legacy), "first_line") {
		t.Fatal("legacy response carried first_line")
	}
	t.Logf("snapshot with 100 conversations: legacy %d bytes in %s, opt-in %d bytes (+%d) cold %s, warm %s; cold/warm body delta %d", len(legacy), legacyElapsed, len(warm), len(warm)-len(legacy), coldElapsed, warmElapsed, len(cold)-len(warm))
}
