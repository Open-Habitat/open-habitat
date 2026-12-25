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
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func titleSetRequest(id, workspace, generation, title, key string) *http.Request {
	body := fmt.Sprintf(`{"title":%q,"idempotency_key":%q}`, title, key)
	r := httptest.NewRequest("POST", AgentTitlePath+"?current=true&id=pi:"+id+"&workspace_id="+workspace+"&generation="+generation, strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	return r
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
	if !strings.Contains(personalHandoffContext(home, workspace, false), "title_given") || strings.Contains(personalHandoffContext(home, "", false), "title set") {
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
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{"agent-titles": true}}); err != nil {
		t.Fatal(err)
	}
	c, s = launch()
	gen = s.rpc.processGeneration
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
