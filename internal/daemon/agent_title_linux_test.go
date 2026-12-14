//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func switchAgentTitles(t *testing.T, home string, enabled bool) {
	t.Helper()
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{AgentTitlesFeature: enabled}}); err != nil {
		t.Fatal(err)
	}
}

func titleSetRequest(id, workspace, generation, title, key string) *http.Request {
	body := fmt.Sprintf(`{"title":%q,"idempotency_key":%q}`, title, key)
	r := httptest.NewRequest("POST", AgentTitlePath+"?current=true&id=pi:"+id+"&workspace_id="+workspace+"&generation="+generation, strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	return r
}

func TestAgentTitleExperimentFencesLegacyWork(t *testing.T) {
	h := newHeldHarness(t)
	namingFakePi(t, h)
	c, stop := h.daemon()
	defer stop()
	entered, release := make(chan struct{}), make(chan struct{})
	var calls atomic.Int32
	c.titleGenerator = func(string) (string, error) {
		if calls.Add(1) == 1 {
			close(entered)
			<-release
		}
		return "Legacy automatic name", nil
	}
	id := h.create(c)
	if w := h.send(c, id, "Investigate the example", heldA); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	select {
	case <-entered:
	case <-time.After(5 * time.Second):
		t.Fatal("default-off did not start legacy generation")
	}
	switchAgentTitles(t, h.root, true)
	if title, source := h.snapshotTitle(c, id); title != "Investigate the example" || source == "native_session" {
		t.Fatalf("fallback without a native name: %q %q", title, source)
	}
	for _, action := range []string{"regenerate_title", "history_title"} {
		for _, agent := range []bool{false, true} {
			path := "/api/v1/conversations/" + id + "/" + action
			if agent {
				path = AgentConversationsPath + "/" + id + "/" + action
			}
			w := httptest.NewRecorder()
			r := httptest.NewRequest("POST", "http://unix"+path, nil)
			r.RequestURI = r.URL.RequestURI()
			if agent {
				c.agentConversations(w, r)
			} else {
				c.ServeHTTP(w, r)
			}
			if w.Code != 409 || !strings.Contains(w.Body.String(), `"title_unavailable"`) {
				t.Fatalf("legacy route %s: %d %s", path, w.Code, w.Body.String())
			}
		}
	}
	onlyExperimental := h.create(c)
	if w := h.send(c, onlyExperimental, "Another example", heldC); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	h.eventually("experimental turn settled without legacy naming", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		s := c.sessions[onlyExperimental]
		return s.settled && !s.naming && !s.automaticFirst
	})
	// Going off again before the old helper returns must not revive its write.
	switchAgentTitles(t, h.root, false)
	close(release)
	h.eventually("legacy title job discarded", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return !c.sessions[id].naming
	})
	if name := h.nativeName(id); name != "" || calls.Load() != 1 {
		t.Fatalf("stale title job: name %q calls %d", name, calls.Load())
	}
	// A different new conversation gets the ordinary generator again when off.
	next := h.create(c)
	if w := h.send(c, next, "New example", heldB); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	h.eventually("legacy title restored", func() bool { return h.named(next, "Legacy automatic name") })
	if calls.Load() != 2 || h.nativeName(id) != "" {
		t.Fatal("switching off retitled a historical conversation or called the generator twice")
	}
}

func TestAgentTitleNativePersistenceAndManualPrecedence(t *testing.T) {
	device, home := piFixture(t)
	cwd := filepath.Join(home, "src", "example")
	if err := os.MkdirAll(cwd, 0700); err != nil {
		t.Fatal(err)
	}
	cfg := transport.Config{Home: home, UID: os.Geteuid()}
	id := ownershipTestID
	workspace := "ws_example123"
	owner, err := acquirePiOwnership(home, id)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	if err := owner.markBrowser(workspace, cwd); err != nil {
		t.Fatal(err)
	}
	ws, err := os.Open(cwd)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	// Seed a settled session using the same offline Pi writer as production.
	const seed = `
import { pathToFileURL } from 'node:url';
const [entry, id, cwd, dir] = process.argv.slice(-4);
const {SessionManager} = await import(new URL('./core/session-manager.js', pathToFileURL(entry)).href);
const s = SessionManager.create(cwd, dir, {id});
s.appendMessage({role:'user', content:'Inspect the sample', timestamp:1});
s.appendMessage({role:'assistant', content:[{type:'text', text:'Example reply'}], provider:'openai', model:'fixture', stopReason:'stop', timestamp:2});
console.log(s.getSessionFile());`
	cmd := exec.Command(device.Node, "--input-type=module", "-e", seed, device.Entry, id, cwd, filepath.Join(home, historyRoot))
	cmd.Env = []string{"HOME=" + home, "PI_OFFLINE=1", "PATH=/usr/bin:/bin"}
	out, err := cmd.Output()
	if err != nil {
		t.Fatalf("seed native session: %v", err)
	}
	path := strings.TrimSpace(string(out))
	cli := filepath.Join(filepath.Dir(device.Entry), "bundle", "cli.js")
	launch := func() (*ConversationController, *conversation) {
		t.Helper()
		p, err := launchPiRPCSession(device.Node, []string{cli}, home, cwd, []string{"PATH=/usr/bin:/bin", "PI_OFFLINE=1"}, owner, ws, path, workspace)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = p.close() })
		if ok, err := p.request("get_state", "", 15*time.Second); err != nil || !ok {
			t.Fatalf("Pi startup: %t %v", ok, err)
		}
		s := &conversation{id: id, cwd: cwd, rpc: p, workspace: workspace, state: "idle"}
		c := &ConversationController{home: home, cfg: cfg, sessions: map[string]*conversation{id: s}, runtime: &core.PiRuntimeConfig{Node: device.Node, Entry: device.Entry, Manifest: device.Manifest}}
		return c, s
	}
	set := func(c *ConversationController, generation, title, key string, status int, outcome, expectedTitle string) {
		t.Helper()
		w := httptest.NewRecorder()
		c.agentTitleSet(w, titleSetRequest(id, workspace, generation, title, key))
		var reply struct {
			Title   string                `json:"title"`
			Outcome string                `json:"outcome"`
			By      string                `json:"set_by"`
			Error   struct{ Code string } `json:"error"`
		}
		if w.Code != status || json.Unmarshal(w.Body.Bytes(), &reply) != nil {
			t.Fatalf("title set: %d %s", w.Code, w.Body.String())
		}
		if status != 200 {
			if reply.Error.Code != outcome {
				t.Fatalf("wrong refusal: %s", w.Body.String())
			}
			return
		}
		by := "agent"
		if outcome == "title_given" {
			by = "person"
		}
		if reply.Outcome != outcome || reply.Title != expectedTitle || reply.By != by {
			t.Fatalf("wrong result: %s", w.Body.String())
		}
	}
	content := func() string {
		t.Helper()
		b, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	const title = "Sample review"
	c, s := launch()
	firstGen := s.rpc.processGeneration
	set(c, firstGen, title, heldA, 409, "title_unavailable", "")
	if strings.Contains(launchContext(home, workspace), "title set") {
		t.Fatal("opted-out launch got title guidance")
	}
	switchAgentTitles(t, home, true)
	if !strings.Contains(launchContext(home, workspace), "title_given") || strings.Contains(launchContext(home, ""), "title set") {
		t.Fatal("title guidance reached the wrong launches")
	}
	set(c, heldD, title, heldA, 409, "current_context_stale", "")
	s.scheduledModel = true
	set(c, firstGen, title, heldA, 409, "title_unavailable", "")
	s.scheduledModel = false
	set(c, firstGen, title, heldA, 200, "set", title)
	before := content()
	set(c, firstGen, title, heldA, 200, "set", title)
	set(c, firstGen, "Different request", heldA, 409, "idempotency_conflict", "")
	if content() != before {
		t.Fatal("retry or conflict appended native history")
	}
	if !strings.Contains(before, `"customType":"habitat-title-source"`) {
		t.Fatal("agent title lacks native provenance")
	}
	_ = s.rpc.close()
	c, s = launch()
	gen := s.rpc.processGeneration
	set(c, firstGen, title, heldA, 409, "current_context_stale", "")
	set(c, gen, title, heldA, 200, "set", title)
	set(c, gen, "New subject", heldB, 200, "set", "New subject")
	// An identical unattributed rename uses Pi's native setter, just like /name.
	if ok, err := s.rpc.request("set_session_name", "New subject", 4*time.Second); !ok || err != nil {
		t.Fatalf("native rename: %t %v", ok, err)
	}
	before = content()
	set(c, gen, "Must not stick", heldC, 200, "title_given", "New subject")
	if content() != before {
		t.Fatal("title_given wrote to native history")
	}
	_ = s.rpc.close()
	switchAgentTitles(t, home, false)
	c, s = launch()
	gen = s.rpc.processGeneration
	set(c, gen, "Must not stick", heldC, 409, "title_unavailable", "")
	switchAgentTitles(t, home, true)
	set(c, gen, "Must not stick", heldC, 200, "title_given", "New subject")
	if failure, _ := c.nameLive(s, "Given live"); failure != "" {
		t.Fatal(failure)
	}
	set(c, gen, "Must not stick", heldC, 200, "title_given", "New subject") // first result for the key
	set(c, gen, "Another request", heldC, 409, "idempotency_conflict", "")
	_ = s.rpc.close()
	if err := c.nameSettled(path, id, cwd, "Given while settled", owner, ws); err != nil {
		t.Fatal(err)
	}
	c, s = launch()
	set(c, s.rpc.processGeneration, "Still not mine", heldD, 200, "title_given", "Given while settled")
	if n := strings.Count(content(), `"by":"person"`); n != 2 {
		t.Fatalf("expected source entries for both live and settled renames, got %d", n)
	}
}
