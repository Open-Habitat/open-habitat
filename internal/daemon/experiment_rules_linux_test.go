//go:build linux

package daemon

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
)

// experimentRule limits one test home; "" is a rule file that cannot be read.
func experimentRule(t *testing.T, home string) *atomic.Value {
	t.Helper()
	value := &atomic.Value{}
	value.Store(`"all"`)
	FixtureSetHomeRules(home, func() (siterules.Snapshot, error) {
		v := value.Load().(string)
		if v == "" {
			return siterules.Snapshot{}, siterules.ErrUnavailable
		}
		return siterules.Snapshot{Revision: 1, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ExperimentSet}, Value: json.RawMessage(v)}}}}, nil
	})
	t.Cleanup(func() { fixtureHomeRules.Delete(home) })
	return value
}

// A rule over a mixed set: what the person turned on is masked, never rewritten;
// an old tab cannot turn an excluded one on; and lifting the rule opts nobody in.
func TestExperimentRuleMasksSavedChoices(t *testing.T) {
	home := t.TempDir()
	cfg := transport.Config{Home: home, Username: "alice", UID: os.Geteuid(), Provider: "github", Subject: "42"}
	saved := map[string]bool{"site-text": true, "microsoft-folder-pin": true, "microsoft-protected": true, "taskfleet-owner-pi": true, "retired-feature": true}
	if err := savePreferences(home, accountPreferences{Engine: "codemirror6", Experimental: saved}); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(home, ".config", "open-habitat", "preferences.json")
	kept, _ := os.ReadFile(file)
	rule := experimentRule(t, home)
	h := AccountPreferencesHandler(cfg, func(*http.Request) bool { return true })
	type reply struct {
		Experimental map[string]bool `json:"experimental"`
		Paused       map[string]bool `json:"experimental_paused"`
		Error        struct{ Code string }
	}
	call := func(body string) (int, reply) {
		t.Helper()
		method, reader := "GET", io.Reader(http.NoBody)
		if body != "" {
			method, reader = "PUT", strings.NewReader(body)
		}
		r := httptest.NewRequest(method, "http://unix"+AccountPreferencesPath, reader)
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		var out reply
		if json.Unmarshal(w.Body.Bytes(), &out) != nil {
			t.Fatal(w.Body.String())
		}
		if w.Code == 200 {
			validateAgainstSchema(t, "account-preferences.schema.json", "result", w.Body.Bytes())
		}
		return w.Code, out
	}
	if _, got := call(""); !got.Experimental["site-text"] || !got.Experimental["retired-feature"] || got.Paused != nil {
		t.Fatalf("without a limit: %+v", got)
	}

	rule.Store(`["microsoft-folder-pin","microsoft-protected"]`)
	_, got := call("")
	if len(got.Experimental) != 2 || !got.Experimental["microsoft-folder-pin"] || !got.Experimental["microsoft-protected"] {
		t.Fatalf("in effect: %+v", got.Experimental)
	}
	landed := 0
	for _, feature := range experimental.List() {
		if feature.Landed {
			landed++
		} else if _, listed := got.Paused[feature.ID]; listed {
			t.Errorf("release-withheld experiment shown as paused: %s", feature.ID)
		}
	}
	if !got.Paused["taskfleet-owner-pi"] || got.Paused["antigravity-conversations"] || got.Paused["microsoft-folder-pin"] || got.Paused["microsoft-protected"] || len(got.Paused) != landed-2 {
		t.Fatalf("paused: %+v (landed %d)", got.Paused, landed)
	}
	for id, want := range map[string]bool{"microsoft-folder-pin": true, "microsoft-protected": true, "taskfleet-owner-pi": false} {
		if experimentOn(home, id) != want {
			t.Errorf("%s on: %v", id, !want)
		}
	}
	if code, got := call(`{"experimental":{"antigravity-conversations":true}}`); code != 409 || got.Error.Code != siterules.CapabilityOff {
		t.Fatalf("a stale tab: %d %+v", code, got)
	}
	if code, got := call(`{"experimental":{"taskfleet-owner-pi":true}}`); code != 409 || got.Error.Code != siterules.CapabilityOff {
		t.Fatalf("a repeated choice: %d %+v", code, got)
	}
	if now, _ := os.ReadFile(file); string(now) != string(kept) {
		t.Fatalf("the rule rewrote the choices: %s", now)
	}
	if code, got := call(`{"experimental":{"microsoft-protected":true}}`); code != 200 || !got.Experimental["microsoft-protected"] {
		t.Fatalf("an allowed one: %d %+v", code, got)
	}
	// Turning a paused one off is the person's to do, and lasts.
	if code, got := call(`{"experimental":{"taskfleet-owner-pi":false}}`); code != 200 || got.Paused["taskfleet-owner-pi"] {
		t.Fatalf("turning off: %d %+v", code, got)
	}

	rule.Store("")
	if _, got := call(""); len(got.Experimental) != 0 || !got.Paused["microsoft-folder-pin"] {
		t.Fatalf("unreadable rules: %+v", got)
	}
	rule.Store(`"all"`)
	_, got = call("")
	if len(got.Experimental) != 4 || got.Experimental["taskfleet-owner-pi"] || got.Experimental["antigravity-conversations"] || !got.Experimental["site-text"] || !got.Experimental["microsoft-folder-pin"] {
		t.Fatalf("after the rule: %+v", got.Experimental)
	}
}

func TestExperimentRuleReachesTheAgentsSwitches(t *testing.T) {
	home := t.TempDir()
	rule := experimentRule(t, home)
	rule.Store(`["microsoft-folder-pin"]`)
	w := httptest.NewRecorder()
	if !refuseExperiment(w, home, map[string]bool{"taskfleet-owner-pi": true}) || w.Code != 409 || !strings.Contains(w.Body.String(), siterules.CapabilityOff) {
		t.Fatalf("turned on: %d", w.Code)
	}
	if refuseExperiment(httptest.NewRecorder(), home, map[string]bool{"taskfleet-owner-pi": false}) || refuseExperiment(httptest.NewRecorder(), home, map[string]bool{"microsoft-folder-pin": true}) {
		t.Fatal("refused what the rule allows")
	}
	rule.Store("")
	w = httptest.NewRecorder()
	if !refuseExperiment(w, home, map[string]bool{"taskfleet-owner-pi": true}) || w.Code != 503 || !strings.Contains(w.Body.String(), "site_rules_unavailable") {
		t.Fatalf("unreadable rules were not distinguished: %d %s", w.Code, w.Body)
	}
	if refuseExperiment(httptest.NewRecorder(), home, map[string]bool{"taskfleet-owner-pi": false}) {
		t.Fatal("an unreadable rule blocked turning an experiment off")
	}
}

// The experiments rule no longer reaches shared conversations; the
// shared_conversations rule is their own limit.
func TestExperimentRuleDoesNotReachSharedConversations(t *testing.T) {
	c, _, _ := joinedGuest(t)
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join")
	}
	c.siteRules = func() (siterules.Snapshot, error) {
		return siterules.Snapshot{Revision: 1, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ExperimentSet}, Value: json.RawMessage(`["site-text"]`)}}}}, nil
	}
	if _, ok := c.authorizeGuest(memberConv, ville, false); !ok {
		t.Fatal("the experiments rule closed a shared conversation")
	}
	if code, _, body := memberCall(t, c, "GET", nil); code != 200 || strings.Contains(body, `"site_rule"`) {
		t.Fatalf("the owner's record: %d %s", code, body)
	}
}

// An active experiment under a rule: the turn in progress ends as its person
// decides, nothing new starts, the session then closes with its history, and
// lifting the rule opens it again.
func TestExperimentRuleLetsAnAntigravityTurnEnd(t *testing.T) {
	h := newHeldHarness(t)
	binary, err := filepath.Abs("../../test/fixtures/fake-acp.py")
	if err != nil {
		t.Fatal(err)
	}
	if err := savePreferences(h.root, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{acpFeature: true}}); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(h.root, ".fake-acp"), 0700); err != nil {
		t.Fatal(err)
	}
	rule := experimentRule(t, h.root)
	c, stop := h.daemon()
	defer stop()
	c.FixtureSetAGY(binary)
	workspace := map[string]string{"workspace_id": h.workspace}
	var opened struct{ Session acpListing }
	if err := json.Unmarshal(acpPost(t, c, acpPath, workspace, 200).Body.Bytes(), &opened); err != nil {
		t.Fatal(err)
	}
	path := acpPath + "/" + opened.Session.ID
	s := acpSessionAt(t, c, opened.Session.ID)
	prompt := func() map[string]string {
		id, _ := uuid()
		return map[string]string{"command_id": id, "message": "approve", "instance": s.view.Instance}
	}
	acpPost(t, c, path+"/prompt", prompt(), 200)
	asked := awaitACP(t, s, "waiting", "")

	rule.Store(`["microsoft-folder-pin"]`)
	c.experimentsChanged()
	acpPost(t, c, acpPath, workspace, 409)
	acpPost(t, c, path+"/prompt", prompt(), 409)
	acpPost(t, c, path+"/open", workspace, 200) // a reloaded page attaches
	acpPost(t, c, path+"/permission", map[string]string{"token": asked.Permission.Token, "decision": "allow"}, 200)
	blocks := len(awaitACP(t, s, "idle", "").Blocks)
	c.stopACPIfDisabled()
	awaitACP(t, s, "closed", "")
	<-s.released
	acpPost(t, c, path+"/open", workspace, 409)

	rule.Store(`"all"`)
	acpPost(t, c, path+"/open", workspace, 200)
	if got := awaitACP(t, acpSessionAt(t, c, opened.Session.ID), "idle", ""); len(got.Blocks) < blocks {
		t.Fatalf("history after the rule: %d blocks, had %d", len(got.Blocks), blocks)
	}
	// The person's own switch does not wait for a turn.
	s = acpSessionAt(t, c, opened.Session.ID)
	long := prompt()
	long["message"] = "timeout"
	acpPost(t, c, path+"/prompt", long, 200)
	awaitACP(t, s, "working", "")
	if err := savePreferences(h.root, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{}}); err != nil {
		t.Fatal(err)
	}
	c.experimentsChanged()
	awaitACP(t, s, "interrupted", "acp_interrupted")
}
