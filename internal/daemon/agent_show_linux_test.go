//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

func TestShowOwnerPromptRejectsScheduleParticipantAndAgent(t *testing.T) {
	now := time.Unix(100, 0).UTC()
	scheduled := scheduleblock.Build(scheduleblock.Run{ScheduleID: "sch_0123456789abcdef", Name: "Daily", N: 1, DueAt: now, StartedAt: now, Trigger: "schedule"}, "Check the workspace.")
	s := &conversation{unsent: &unsentRecord{Messages: []unsentMessage{
		{ID: "owner", Kind: "send", Text: "Show the Browser."},
		{ID: "scheduled", Kind: "send", Text: scheduled},
		{ID: "agent", Kind: "send", Delivery: "send", Text: "Show the Browser."},
		{ID: "participant", Kind: "participant", Guest: &unsentGuest{}, Text: "Show the Browser."},
		{ID: "steer", Kind: "steer", Text: "Show the Browser."},
	}}}
	if !showOwnerPrompt(s, []string{"owner"}) {
		t.Fatal("an admitted owner send should qualify")
	}
	for _, key := range []string{"scheduled", "agent", "participant", "steer", "unknown"} {
		if showOwnerPrompt(s, []string{key}) || showOwnerPrompt(s, []string{"owner", key}) {
			t.Fatalf("qualified %q as owner input", key)
		}
	}
}

func TestShowExperimentDefaultsOff(t *testing.T) {
	c, _, _ := sectionFixture(t, true)
	r := httptest.NewRequest("POST", AgentShowPath+"?current=true&id=pi:"+turnTestID+"&workspace_id=ws_example123&generation="+sectionGeneration,
		strings.NewReader(`{"target":"server-browser","ticket":"11111111111111111111111111111111"}`))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.agentShow(w, r)
	if w.Code != 409 || !strings.Contains(w.Body.String(), `"experiment_off"`) {
		t.Fatalf("experiment off: %d %s", w.Code, w.Body.String())
	}
}

func TestShowNativeRecordDoesNotChangeLegacyHistory(t *testing.T) {
	// The wire endpoint opts into this record; neither the ordinary history
	// page nor the shared event journal gets a new property or event kind.
	raw := json.RawMessage(`{"type":"custom","id":"marker","customType":"oh-agent-show","data":{"id":"11111111-1111-4111-8111-111111111111","target":"attach-file","prompt":"own-message"}}`)
	e := nativeEntry{Type: "custom", ID: "marker", Raw: raw}
	if got := nativeShow(e); got == nil || got.Prompt != "own-message" || got.Target != "attach-file" {
		t.Fatalf("offer projection: %+v", got)
	}
	if row := nativeBlocks(e); row.Kind != "" {
		t.Fatalf("legacy history unexpectedly sees %+v", row)
	}
}

func TestShowHistoryOnlyProjectsTheActiveNativeBranch(t *testing.T) {
	c, _, home := turnFixture(t)
	if err := savePreferences(home, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{agentShowFeature: true}}); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(home, ".pi", "agent", "sessions", "history.jsonl")
	appendNative(t, path, `{"type":"message","id":"root","parentId":null,"message":{"role":"user","content":"Help?"}}`+"\n"+
		`{"type":"message","id":"abandoned","parentId":"root","message":{"role":"user","content":"Where is the browser?"}}`+"\n"+
		`{"type":"custom","id":"old","parentId":"abandoned","customType":"oh-agent-show","data":{"id":"11111111-1111-4111-8111-111111111111","target":"server-browser","prompt":"abandoned"}}`+"\n"+
		`{"type":"message","id":"active","parentId":"root","message":{"role":"user","content":"Where do I attach a file?"}}`+"\n"+
		`{"type":"custom","id":"new","parentId":"active","customType":"oh-agent-show","data":{"id":"22222222-2222-4222-8222-222222222222","target":"attach-file","prompt":"active"}}`+"\n")
	r := httptest.NewRequest("POST", "/api/v1/conversations/"+turnTestID+"/show-history", strings.NewReader(`{"prompts":["abandoned","active"]}`))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.showHistory(w, r, turnTestID)
	if w.Code != 200 {
		t.Fatalf("history: %d %s", w.Code, w.Body.String())
	}
	matchesSchema(t, "agent-show.schema.json", w.Body.String())
	var result struct{ Offers []showOffer }
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil || len(result.Offers) != 1 || result.Offers[0].Prompt != "active" {
		t.Fatalf("bad branch: %s (%v)", w.Body.String(), err)
	}
}

func TestShowNativePiHandsTicketToForegroundBash(t *testing.T) {
	home, cwd := toolOrderHome(t)
	companion, err := installProcessExtension(home)
	if err != nil {
		t.Fatal(err)
	}
	order, err := installToolOrderExtension(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	// Use the pinned Pi's own bash factory. The fixture supplies the caller
	// PID directly to the trusted side of the bridge; ServeAgent obtains the
	// real CLI's PID from Unix credentials instead.
	command := `hold='printf "%s\n%s\n" "$$" "$OPEN_HABITAT_SHOW_TICKET" > "$1.pending" && mv "$1.pending" "$1"; for _ in {1..100}; do test -e done && exit 0; sleep 0.04; done; exit 1'
setsid bash -c "$hold" fixture detached &
timeout 5s bash -c "$hold" fixture foreground
wait`
	calls := []toolOrderCall{{"show", "bash", toolOrderJSON(map[string]string{"command": command})}}
	result := runNativeToolTurn(t, home, cwd, []string{companion, order}, calls, func(p *piRPC, id string) {
		defer func() { _ = os.WriteFile(filepath.Join(cwd, "done"), nil, 0600) }()
		ready, err := p.requestQueue("get_state", "", 10*time.Second)
		if err != nil || !ready.Accepted {
			t.Fatalf("Pi not ready: %+v %v", ready, err)
		}
		reply, err := p.requestReceiptWithContext("prompt", "Show the Browser.", 10*time.Second, true, nil, promptReplyDisplay{}, id)
		if err != nil || !reply.Accepted {
			t.Fatalf("native prompt: %+v %v", reply, err)
		}
		request := func(fixture string) (out struct{ Prompt, Reason string }) {
			t.Helper()
			var proof []byte
			for until := time.Now().Add(3 * time.Second); time.Now().Before(until); time.Sleep(10 * time.Millisecond) {
				if proof, err = os.ReadFile(filepath.Join(cwd, fixture)); err == nil {
					break
				}
			}
			fields := strings.Split(string(proof), "\n")
			if len(fields) != 3 || !showTicket.MatchString(fields[1]) {
				t.Fatalf("%s did not get the native shell's ticket", fixture)
			}
			pid, err := strconv.Atoi(fields[0])
			if err != nil || pid <= 1 {
				t.Fatal("bash did not provide its process ID")
			}
			ctx, cancel := context.WithTimeout(context.Background(), time.Second)
			defer cancel()
			if err := p.processRequest(ctx, map[string]any{"op": "show_offer", "session_id": id, "generation": p.processGeneration,
				"id": "11111111-1111-4111-8111-111111111111", "target": "server-browser", "ticket": fields[1], "pid": pid}, &out); err != nil {
				t.Fatal(err)
			}
			return out
		}
		if out := request("detached"); out.Reason != "owner_turn_required" || out.Prompt != "" {
			t.Fatalf("a detached shell was not refused: %+v", out)
		}
		if out := request("foreground"); !entryIDPattern.MatchString(out.Prompt) {
			t.Fatalf("foreground wrapper and timeout were not accepted: %+v", out)
		}
	})
	if result["show"].isError {
		t.Fatal("foreground bash did not finish normally")
	}
}

func TestShowOfferChoosesOnlyOneRecentWindowOfThisConversation(t *testing.T) {
	now := time.Unix(100, 0)
	tabs := showTabs{}
	tabs.report("other", "tab-other", now, 0)
	tabs.report("here", "tab-first", now, time.Second)
	tabs.report("here", "tab-second", now, time.Second)
	offer := showOffer{ID: "offer", Target: "server-browser", Prompt: "message"}
	if !tabs.deliver("here", now, offer) {
		t.Fatal("no window chosen")
	}
	if got := tabs.report("other", "tab-other", now, 0); got != nil {
		t.Fatalf("another conversation received %+v", got)
	}
	if got := tabs.report("here", "tab-second", now, 0); got != nil {
		t.Fatalf("second window received %+v", got)
	}
	if got := tabs.report("here", "tab-first", now, 0); got == nil || *got != offer {
		t.Fatalf("chosen window received %+v", got)
	}
	if got := tabs.report("here", "tab-first", now, 0); got != nil {
		t.Fatalf("replayed %+v", got)
	}
	if tabs.deliver("here", now.Add(time.Minute), offer) {
		t.Fatal("chosen stale window")
	}
}

func TestShowOfferDropsDeliveryWhenChosenTabMoves(t *testing.T) {
	now := time.Unix(100, 0)
	tabs := showTabs{}
	tabs.report("here", "tab", now, 0)
	tabs.deliver("here", now, showOffer{ID: "offer", Target: "attach-file", Prompt: "message"})
	if got := tabs.report("moved", "tab", now, 0); got != nil {
		t.Fatal("delivered after navigation")
	}
	if got := tabs.report("here", "tab", now, 0); got != nil {
		t.Fatal("replayed after returning")
	}
}
