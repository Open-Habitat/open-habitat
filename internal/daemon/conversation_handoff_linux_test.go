//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestHandoffLaunchGuidance(t *testing.T) {
	home := t.TempDir()
	workspace := "ws_example123"
	guidance := "open-habitat agent handoff create --help"
	if strings.Contains(personalHandoffContext(home, workspace, false), guidance) {
		t.Fatal("off by default")
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{HandoffFeature: true}}); err != nil {
		t.Fatal(err)
	}
	personal := personalHandoffContext(home, workspace, false)
	if !strings.HasSuffix(personal, handoffContext+interfaceContext(home)) || !strings.Contains(personal, guidance) {
		t.Fatal("conditional launch is missing the shipped handoff instructions")
	}
	if strings.Contains(personalHandoffContext(home, "", false), guidance) || strings.Contains(personalHandoffContext(home, workspace, true), guidance) {
		t.Fatal("auxiliary or multiplayer launch was taught to offer handoffs")
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{HandoffFeature: false}}); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(personalHandoffContext(home, workspace, false), guidance) {
		t.Fatal("disable did not remove the guidance")
	}
}

func TestHandoffOfferSurvivesPiRestart(t *testing.T) {
	const id = "11111111-1111-4111-8111-111111111111"
	const key = "22222222-2222-4222-8222-222222222222"
	const nextKey = "33333333-3333-4333-8333-333333333333"
	const workspace = "ws_example123"
	home := t.TempDir()
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{HandoffFeature: true}}); err != nil {
		t.Fatal(err)
	}
	controller := func(generation string) *ConversationController {
		s := &conversation{id: id, workspace: workspace, state: "idle", rpc: &piRPC{processGeneration: generation, exited: make(chan struct{})}}
		return &ConversationController{home: home, cfg: transport.Config{UID: os.Geteuid()}, sessions: map[string]*conversation{id: s}}
	}
	const first = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	const second = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
	call := func(c *ConversationController, generation, method, body string, status int, contains string) {
		t.Helper()
		r := httptest.NewRequest(method, fmt.Sprintf("%s?current=true&id=pi:%s&workspace_id=%s&generation=%s", AgentHandoffPath, id, workspace, generation), strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.offerHandoff(w, r)
		if w.Code != status || !strings.Contains(w.Body.String(), contains) {
			t.Fatalf("%s: %d %s; want %d containing %q", method, w.Code, w.Body, status, contains)
		}
	}
	body := func(k, title string) string {
		return fmt.Sprintf(`{"idempotency_key":%q,"title":%q,"preview":"Review the draft","prompt":"Synthetic opening"}`, k, title)
	}
	c := controller(first)
	rule := experimentRule(t, home)
	rule.Store(`[]`)
	call(c, first, "POST", body(key, "Next"), 409, `"code":"capability_off"`)
	rule.Store("")
	call(c, first, "POST", body(key, "Next"), 503, `"code":"site_rules_unavailable"`)
	rule.Store(`"all"`)
	call(c, first, "GET", "", 200, `"reason":"not_offered"`)
	call(c, first, "POST", body(key, "Next"), 200, key)
	s := c.sessions[id]
	close(s.rpc.exited)
	s.state, s.dead = "stopped", true
	s.historyPath = filepath.Join(home, "synthetic.jsonl")
	w := httptest.NewRecorder()
	c.readHandoff(w, id)
	if w.Code != 200 || strings.Contains(w.Body.String(), `"offer"`) {
		t.Fatalf("detached offer shown without readable native proof: %d %s", w.Code, w.Body)
	}
	w = httptest.NewRecorder()
	c.startHandoff(w, t.Context(), id, key)
	if w.Code != 409 || strings.Contains(w.Body.String(), `"transition"`) {
		t.Fatalf("detached offer start without readable native proof: %d %s", w.Code, w.Body)
	}
	header := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", id, home)
	if err := os.WriteFile(s.historyPath, []byte(header), 0600); err != nil {
		t.Fatal(err)
	}
	w = httptest.NewRecorder()
	c.readHandoff(w, id)
	if w.Code != 200 || !strings.Contains(w.Body.String(), "Synthetic opening") {
		t.Fatalf("stopped Pi lost its card: %d %s", w.Code, w.Body)
	}
	// No runtime offer state is carried into this process generation.
	c = controller(second)
	call(c, first, "GET", "", 409, `"current_context_stale"`)
	call(c, second, "GET", "", 200, `"reason":"visible"`)
	call(c, second, "POST", body(key, "Different"), 409, `"idempotency_conflict"`)
	call(c, second, "POST", body(key, "Next"), 200, key)
	call(c, second, "POST", body(nextKey, "Second"), 409, `"code":"handoff_already_offered"`)
	w = httptest.NewRecorder()
	r := httptest.NewRequest("POST", "/", strings.NewReader(fmt.Sprintf(`{"action":"dismiss","offer_id":%q}`, key)))
	r.Header.Set("Content-Type", "application/json")
	c.browserHandoff(w, r, id)
	if w.Code != 200 {
		t.Fatalf("dismiss: %d %s", w.Code, w.Body)
	}
	call(c, second, "GET", "", 200, `"reason":"dismissed"`)
	call(c, second, "POST", body(nextKey, "Second"), 409, `"reason":"dismissed"`)
	c.mu.Lock()
	c.sessions[id].handoffTurnUnknown = true // a previous automatic retirement could not write
	err := c.retireHandoffLocked(id)
	unknown := c.sessions[id].handoffTurnUnknown
	c.mu.Unlock()
	if err != nil || unknown {
		t.Fatalf("durable retirement did not recover the turn fence: %v", err)
	}
	call(c, second, "POST", body(nextKey, "Second"), 200, nextKey)
	call(c, second, "POST", body(key, "Next"), 409, `"code":"handoff_stale"`)
	for _, enabled := range []bool{false, true} {
		if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{HandoffFeature: enabled}}); err != nil {
			t.Fatal(err)
		}
	}
	call(c, second, "GET", "", 200, `"reason":"experiment_reset"`)
	call(c, second, "POST", body(nextKey, "Changed"), 409, `"idempotency_conflict"`)
}

func TestHandoffModelChoice(t *testing.T) {
	for _, tc := range []struct {
		name, request, provider, model, thinking, display, refusal string
	}{
		{name: "inherited", provider: "openai-codex", model: "fake", thinking: "off"},
		{name: "explicit", request: `,"model_choice":{"provider":"anthropic","model":"example","thinking":"high"}`, provider: "anthropic", model: "example", thinking: "high", display: "Synthetic Example"},
		{name: "native thinking", request: `,"model_choice":{"provider":"anthropic","model":"example"}`, provider: "anthropic", model: "example", thinking: "off", display: "Synthetic Example"},
		{name: "same model", request: `,"model_choice":{"provider":"openai-codex","model":"fake"}`, provider: "openai-codex", model: "fake", thinking: "off"},
		{name: "removed", request: `,"model_choice":{"provider":"anthropic","model":"example"}`, display: "Synthetic Example", refusal: "removed"},
		{name: "native fallback", request: `,"model_choice":{"provider":"anthropic","model":"example"}`, display: "Synthetic Example", refusal: "fallback"},
		{name: "new held turn", request: `,"model_choice":{"provider":"anthropic","model":"example"}`, refusal: "held"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("background", "on")
			h.setFile("background-state", "finished")
			c, stop := h.daemon()
			defer stop()
			var available atomic.Bool
			available.Store(true)
			var duringLookup func()
			c.FixtureSetCatalogModel(func(provider, id, thinking string) (string, bool, error) {
				if provider == "openai-codex" && id == "fake" && thinking == "" {
					return "Synthetic Source", true, nil
				}
				if !available.Load() || provider != "anthropic" || id != "example" || thinking != "" && thinking != "high" {
					return "", false, nil
				}
				if duringLookup != nil {
					duringLookup()
				}
				return "Synthetic Example", true, nil
			})
			if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{HandoffFeature: true}}); err != nil {
				t.Fatal(err)
			}
			from := h.create(c)
			c.mu.Lock()
			source := c.sessions[from]
			c.mu.Unlock()
			if w := h.send(c, from, "Synthetic first turn", heldA); w.Code != 200 {
				t.Fatal(w.Code, w.Body)
			}
			h.eventually("source idle with native history", func() bool {
				c.mu.Lock()
				settled := source.settled && handoffIdle(source)
				c.mu.Unlock()
				return settled && h.receipt(c, from, heldA) == "accepted" && c.handoffNativePath(source) != ""
			})
			const key = "22222222-2222-4222-8222-222222222222"
			base := `{"idempotency_key":"` + key + `","title":"Next","preview":"Review the draft","prompt":"Synthetic opening"`
			create := func(choice string) *httptest.ResponseRecorder {
				path := fmt.Sprintf("%s?current=true&id=pi:%s&workspace_id=%s&generation=%s", AgentHandoffPath, from, h.workspace, source.rpc.processGeneration)
				r := httptest.NewRequest("POST", path, strings.NewReader(base+choice+"}"))
				r.Header.Set("Content-Type", "application/json")
				w := httptest.NewRecorder()
				c.offerHandoff(w, r)
				return w
			}
			for _, invalid := range []string{
				`,"model_choice":null`,
				`,"model_choice":{"provider":"anthropic","model":"example","thinking":null}`,
				`,"model_choice":{"model":"example"}`,
				`,"model_choice":{"provider":"anthropic","model":"example","thinking":"turbo"}`,
				`,"model_choice":{"provider":"unknown","model":"example"}`,
			} {
				if w := create(invalid); w.Code != 400 {
					t.Fatalf("malformed choice: %d %s", w.Code, w.Body)
				}
			}
			for _, unavailable := range []string{
				`,"model_choice":{"provider":"anthropic","model":"missing"}`,
				`,"model_choice":{"provider":"anthropic","model":"example","thinking":"max"}`,
			} {
				if w := create(unavailable); w.Code != 409 || !strings.Contains(w.Body.String(), `"code":"handoff_model_unavailable"`) {
					t.Fatalf("unavailable choice: %d %s", w.Code, w.Body)
				}
			}
			if tc.refusal == "held" {
				c.mu.Lock()
				source.compacting = true
				generation := source.turnGeneration
				c.mu.Unlock()
				duringLookup = func() {
					// Simulate message admission while the catalog is being read.
					w := h.send(c, from, "New direction", heldB)
					c.mu.Lock()
					stillSameTurn := generation == source.turnGeneration
					c.mu.Unlock()
					if w.Code != 200 || h.receipt(c, from, heldB) != "held" || !stillSameTurn {
						t.Fatalf("expected a held message before its turn: %d %s", w.Code, w.Body)
					}
				}
				if w := create(tc.request); w.Code != 409 || !strings.Contains(w.Body.String(), `"code":"current_context_stale"`) {
					t.Fatalf("held message did not fence the old offer: %d %s", w.Code, w.Body)
				}
				duringLookup = nil
				for _, choice := range []string{tc.request, ""} {
					if w := create(choice); w.Code != 409 || !strings.Contains(w.Body.String(), `"code":"handoff_busy"`) {
						t.Fatalf("offer after held admission: %d %s", w.Code, w.Body)
					}
				}
				state, err := loadVisibility(h.root)
				offers, readErr := readHandoffOffers(state, from)
				if err != nil || readErr != nil || offers.Offer != nil || len(offers.Spent) != 0 {
					t.Fatal("the stale request committed an offer or spent its key")
				}
				return
			}
			if w := create(tc.request); w.Code != 200 {
				t.Fatalf("offer: %d %s", w.Code, w.Body)
			}
			if w := create(`,"model_choice":{"provider":"anthropic","model":"different"}`); w.Code != 409 || !strings.Contains(w.Body.String(), "idempotency_conflict") {
				t.Fatalf("changed choice under spent key: %d %s", w.Code, w.Body)
			}
			observed := httptest.NewRecorder()
			c.readHandoff(observed, from)
			var read struct{ Offer *handoffOffer }
			if err := json.Unmarshal(observed.Body.Bytes(), &read); err != nil || read.Offer == nil || read.Offer.ModelName != tc.display || (read.Offer.Choice == nil) != (tc.request == "") {
				t.Fatalf("persisted card: %s (%v)", observed.Body, err)
			}
			switch tc.refusal {
			case "removed":
				available.Store(false)
			case "fallback":
				h.setFile("ready-model-fallback", "on")
			}
			w := httptest.NewRecorder()
			c.startHandoff(w, t.Context(), from, key)
			if tc.refusal != "" {
				if w.Code != 409 || !strings.Contains(w.Body.String(), `"code":"handoff_model_unavailable"`) {
					t.Fatalf("continue refusal: %d %s", w.Code, w.Body)
				}
				state, err := loadVisibility(h.root)
				if err != nil || handoffAnnotation(state, from).To != "" || archiveFact(state, err, "pi:"+from) != "active" {
					t.Fatal("refusal moved or retired the source", err)
				}
				if tc.refusal == "removed" && len(h.lines("launches.log")) != 1 {
					t.Fatal("launched a successor after catalog refusal")
				}
				return
			}
			var started struct{ Transition handoffLink }
			if err := json.Unmarshal(w.Body.Bytes(), &started); w.Code != 200 || err != nil || started.Transition.To == "" {
				t.Fatalf("continue: %d %s (%v)", w.Code, w.Body, err)
			}
			c.mu.Lock()
			actual := *c.sessions[started.Transition.To].startupChoice
			c.mu.Unlock()
			if actual.Provider != tc.provider || actual.Model != tc.model || actual.Thinking != tc.thinking {
				t.Fatalf("ready successor choice: %+v", actual)
			}
			h.eventually("source archived after native proof", func() bool {
				state, err := loadVisibility(h.root)
				return err == nil && handoffAnnotation(state, from).Archived
			})
		})
	}
}

func TestHandoffLinkCanShareArchiveAnnotation(t *testing.T) {
	home := t.TempDir()
	from := "11111111-1111-4111-8111-111111111111"
	to := "22222222-2222-4222-8222-222222222222"
	state, err := loadVisibility(home)
	if err != nil {
		t.Fatal(err)
	}
	link := handoffLink{From: from, To: to, Key: "33333333-3333-4333-8333-333333333333"}
	if err := putHandoff(state, link); err != nil {
		t.Fatal(err)
	}
	if err := saveVisibility(home, state); err != nil {
		t.Fatal(err)
	}
	after, err := loadVisibility(home)
	if err != nil || archiveFact(after, err, "pi:"+from) != "active" || !handoffAnnotation(after, from).same(link) {
		t.Fatalf("claim broke archive visibility: %v", err)
	}
	raw := map[string]any{"archived_at": "2026-01-01T12:00:00Z"}
	link.Archived = true
	raw[handoffRecordKey] = link
	after.Conversations["pi:"+from], _ = json.Marshal(raw)
	if err := saveVisibility(home, after); err != nil {
		t.Fatal(err)
	}
	after, err = loadVisibility(home)
	if err != nil || archiveFact(after, err, "pi:"+from) != "archived" || !handoffAnnotation(after, from).same(link) {
		t.Fatalf("completed archive and link disagree: %v", err)
	}
}

func TestDetachedHandoffRejectsLaterNativePrompt(t *testing.T) {
	const id = "11111111-1111-4111-8111-111111111111"
	home := t.TempDir()
	path := filepath.Join(home, "synthetic.jsonl")
	now := time.Now().UTC()
	line := func(id, role string, when time.Time) string {
		return fmt.Sprintf(`{"type":"message","id":%q,"timestamp":%q,"message":{"role":%q,"content":"Synthetic"}}`+"\n", id, when.Format(time.RFC3339Nano), role)
	}
	header := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", id, home)
	warming := fmt.Sprintf(`{"type":"usage","id":"warm","kind":"cache_warm","timestamp":%q}`+"\n", now.Add(30*time.Second).Format(time.RFC3339Nano))
	base := header + line("first", "user", now.Add(-time.Minute)) + line("reply", "assistant", now.Add(time.Second)) + warming
	if err := os.WriteFile(path, []byte(base), 0600); err != nil {
		t.Fatal(err)
	}
	if newer, proved := handoffNativeTurnAfter(path, os.Geteuid(), id, now); newer || !proved {
		t.Fatal("the offering turn's answer and cache warming are not new input")
	}
	if err := os.WriteFile(path, []byte(base+line("terminal", "user", now.Add(time.Minute))), 0600); err != nil {
		t.Fatal(err)
	}
	older := now.Add(-time.Minute)
	if err := os.Chtimes(path, older, older); err != nil {
		t.Fatal(err)
	}
	if newer, proved := handoffNativeTurnAfter(path, os.Geteuid(), id, now); !newer || !proved {
		t.Fatal("a later native Pi prompt did not retire the offer")
	}
}

func TestHandoffOpeningProjection(t *testing.T) {
	const prompt = "The prepared opening.\n\nSecond paragraph."
	const preamble = "[Open Habitat] The person chose to open a fresh conversation. Model-only context."
	for _, tc := range []struct {
		content string
		display bool
		want    string
	}{
		{preamble + "\n\n" + prompt, true, prompt},
		{preamble + "\n\n" + prompt, false, ""},
		{preamble, true, ""},
	} {
		raw, _ := json.Marshal(map[string]any{"type": "custom_message", "customType": "oh-conversation-handoff", "display": tc.display, "content": tc.content})
		e := nativeBlocks(nativeEntry{ID: "opening", Type: "custom_message", Raw: raw})
		inline(nil, &e)
		chunk, ok := nativeBlockChunk(raw, 0, 0, 16384)
		if tc.want == "" {
			if e.Kind != "" || ok {
				t.Fatalf("unprojectable opening was exposed: %+v, %v", e, chunk)
			}
		} else if e.EntryType != "handoff_opening" || e.Content.Text != prompt || len(e.Blocks) != 0 || ok {
			t.Fatalf("opening must expose only the prompt: %+v, %v", e, chunk)
		}
	}
}

func TestHandoffNativeProofNamesFirstMessage(t *testing.T) {
	id := "11111111-1111-4111-8111-111111111111"
	key := "22222222-2222-4222-8222-222222222222"
	dir := t.TempDir()
	path := filepath.Join(dir, "test.jsonl")
	header, _ := json.Marshal(map[string]any{"type": "session", "version": 3, "id": id, "cwd": dir})
	custom := `{"type":"custom_message","id":"input","parentId":null,"customType":"oh-conversation-handoff","display":true,"content":"Synthetic handoff","details":{"id":"` + key + `"}}` + "\n"
	first := `{"type":"message","id":"other","parentId":null,"message":{"role":"user","content":"Different opening"}}` + "\n"
	providerPrefix := `{"type":"model_change","id":"model","parentId":null,"provider":"claude-bridge","modelId":"synthetic"}
{"type":"thinking_level_change","id":"thinking","parentId":"model","thinkingLevel":"high"}
{"type":"session_info","id":"name","parentId":"thinking","name":"Synthetic successor"}
{"type":"message","id":"system","parentId":"name","message":{"role":"system","content":"Synthetic provider section"}}
`
	longPrefix := strings.Replace(providerPrefix, "Synthetic provider section", strings.Repeat("a", 132200), 1)
	opening := strings.Replace(custom, `"parentId":null`, `"parentId":"system"`, 1)
	bookkeeping := strings.Repeat(`{"type":"custom_message","customType":"other-extension","details":[1]}`+"\n", 70)
	for _, item := range []struct {
		records string
		want    bool
	}{
		{custom, true},
		{providerPrefix + opening, true},
		{longPrefix + opening, true},
		{bookkeeping + longPrefix + opening, true},
		{longPrefix + first + opening, false},
		{longPrefix + strings.TrimSuffix(opening, "\n"), false},
		{longPrefix + strings.Replace(opening, key, id, 1) + opening, false},
		{strings.Replace(first, `"user"`, `"assistant"`, 1) + custom, false},
		{first, false},
	} {
		if err := os.WriteFile(path, append(append([]byte{}, header...), []byte("\n"+item.records)...), 0600); err != nil {
			t.Fatal(err)
		}
		if got := confirmedHandoff(path, os.Geteuid(), id, key); got != item.want {
			t.Fatalf("native opening proof: got %t, want %t", got, item.want)
		}
		if confirmedHandoff(path, os.Geteuid(), key, key) {
			t.Fatal("accepted the wrong native session")
		}
	}
}

func TestHandoffClaimAfterDaemonRestartKeepsSourceUntilArchive(t *testing.T) {
	home := t.TempDir()
	const from = "11111111-1111-4111-8111-111111111111"
	const to = "22222222-2222-4222-8222-222222222222"
	const key = "33333333-3333-4333-8333-333333333333"
	state, err := loadVisibility(home)
	link := handoffLink{From: from, To: to, Key: key}
	if err != nil || putHandoff(state, link) != nil || saveVisibility(home, state) != nil {
		t.Fatalf("persist claim: %v", err)
	}
	root := filepath.Join(home, historyRoot, "workspace")
	if err := os.MkdirAll(root, 0700); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(root, "2026-01-01T10-00-00-000Z_"+to+".jsonl")
	header := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n", to, home)
	if err := os.WriteFile(path, []byte(header), 0600); err != nil {
		t.Fatal(err)
	}
	// No runtime handoff attempt survives a daemon restart; the native file
	// gives a link, not proof it is safe to replay or archive the source.
	c := &ConversationController{home: home, cfg: transport.Config{UID: os.Geteuid()}}
	read := func(id string, want ...string) {
		t.Helper()
		w := httptest.NewRecorder()
		c.readHandoff(w, id)
		for _, field := range want {
			if w.Code != 200 || !strings.Contains(w.Body.String(), field) {
				t.Fatalf("want %s in %d %s", field, w.Code, w.Body)
			}
		}
	}
	read(from, `"transition_state":"source_kept"`, `"next_available":true`)
	read(to, `"previous_state":"source_kept"`, `"previous":"pi:`+from+`"`, `"ancestors":[]`)
	// The opening is only given while this daemon's own attempt owns the
	// switch; a link alone does not tell what the successor was sent.
	absent := func() {
		t.Helper()
		w := httptest.NewRecorder()
		c.readHandoff(w, to)
		if strings.Contains(w.Body.String(), `"opening":{`) {
			t.Fatalf("opening without its own live attempt: %s", w.Body)
		}
	}
	absent()
	offer := handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: key, Title: "Jatko", Preview: "Esikatselu", Prompt: "Avaava viesti"}}
	c.sessions = map[string]*conversation{from: {id: from, handoff: &handoffAttempt{handoffOffer: offer, starting: true, claimed: true}}}
	read(to, `"previous_state":"opening"`, `"opening":{"prompt":"Avaava viesti","title":"Jatko"}`)
	c.sessions[from].handoff.Key = "44444444-4444-4444-8444-444444444444"
	absent()
	c.sessions = nil
	w := httptest.NewRecorder()
	c.startHandoff(w, t.Context(), from, key)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"source_kept"`) {
		t.Fatalf("claim did not replay safely: %d %s", w.Code, w.Body)
	}
	if putHandoffField(state, from, "archived_at", json.RawMessage(`"2026-01-01T12:00:00Z"`)) != nil || saveVisibility(home, state) != nil {
		t.Fatal("save archive annotation")
	}
	read(from, `"transition_state":"archived"`)
	read(to, `"previous_state":"archived"`, `"ancestors":[]`)
}

func TestHandoffWakeTransferKeepsOneOwnerAndOriginalTime(t *testing.T) {
	home := t.TempDir()
	from := "pi:11111111-1111-4111-8111-111111111111"
	to := "pi:22222222-2222-4222-8222-222222222222"
	began := time.Now().UTC()
	wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: from, At: stamp(began.Add(time.Second)), SetAt: stamp(began.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	value := wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}
	if !wakesCanFollow(value, from, began) || wakesCanFollow(value, from, began.Add(2*time.Second)) {
		t.Fatal("a future wake may follow; a previously due wake is ambiguous")
	}
	if err := saveWakes(home, value, began); err != nil {
		t.Fatal(err)
	}
	undo, err := transferPendingWakes(home, began.Add(2*time.Second), value, from, to)
	if err != nil {
		t.Fatal(err)
	}
	moved, err := readWakes(home)
	if err != nil || len(moved.Wakes) != 1 {
		t.Fatalf("wake did not have one owner: %v", err)
	}
	want := wake
	want.AgentID, want.OriginAgentID = to, from
	if moved.Wakes[0] != want {
		t.Fatalf("transfer changed the wake: %+v", moved.Wakes[0])
	}
	undo()
	original, err := readWakes(home)
	if err != nil || len(original.Wakes) != 1 || original.Wakes[0] != wake {
		t.Fatalf("rollback changed the wake: %v", err)
	}
}

func TestHandoffMovesStoppedWaitWorkers(t *testing.T) {
	c, home := takeoverFixture(t)
	c.cfg.UID = os.Geteuid()
	c.discover = func(transport.Config) Discovery { return Discovery{State: "absent"} }
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{HandoffFeature: true}}); err != nil {
		t.Fatal(err)
	}
	link := handoffLink{From: takeoverOld, To: turnTestID, Key: "33333333-3333-4333-8333-333333333333"}
	o := &handoffAttempt{handoffOffer: handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: link.Key, Title: "Next phase"}}, starting: true, claimed: true}
	state, err := loadVisibility(home)
	if err != nil || putHandoff(state, link) != nil || putHandoffOffers(state, link.From, handoffOffers{Offer: &o.handoffOffer}) != nil || saveVisibility(home, state) != nil {
		t.Fatalf("persist claim: %v", err)
	}
	source, dest := c.sessions[link.From], c.sessions[link.To]
	source.cwd = filepath.Join(home, "src", "conductor")
	dest.cwd = source.cwd
	source.state = "idle"
	source.handoff = o
	source.rpc = testProcessPeer(t, os.Getpid(), func(conn net.Conn) {
		var q map[string]any
		if json.NewDecoder(conn).Decode(&q) != nil || q["op"] != "list" {
			return
		}
		_ = json.NewEncoder(conn).Encode(map[string]any{"ok": true, "data": map[string]any{"protocol": 1, "records": []any{map[string]any{
			"id": "proc_abcd", "name": "wait", "command": "taskfleet run wait " + takeoverWorker, "startTime": 1000, "endTime": 2000, "status": "killed",
		}}}})
	})
	dest.historyPath = filepath.Join(home, "successor.jsonl")
	opening := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`+"\n"+
		`{"type":"message","id":"system","message":{"role":"system","content":%q}}`+"\n"+
		`{"type":"custom_message","id":"opening","parentId":"system","customType":"oh-conversation-handoff","details":{"id":%q}}`+"\n", link.To, dest.cwd, strings.Repeat("a", 132200), link.Key)
	if err := os.WriteFile(dest.historyPath, []byte(opening), 0600); err != nil {
		t.Fatal(err)
	}
	workers, code := c.handoffWorkers(t.Context(), link)
	if code != "" || len(workers) != 2 {
		t.Fatalf("worker selection: %q %+v", code, workers)
	}
	for _, worker := range workers {
		if worker.SourceRepo == "" || worker.SourceRepo == source.cwd {
			t.Fatalf("expected a cross-repository worker, got %q", worker.SourceRepo)
		}
	}
	// Even another proved handoff may not refill a conversation that
	// is itself retiring. Once the attempt is gone, the move may proceed.
	dest.handoff = &handoffAttempt{starting: true}
	if c.transferHandoffWorkers(source, dest, o, link, workers) {
		t.Fatal("moved workers into a retiring successor")
	}
	dest.handoff = nil
	began := time.Now()
	if code := c.handoffWork(t.Context(), source, began); code != "" {
		t.Fatalf("a stopped wait must not block handoff: %s", code)
	}
	// The source has no archivable native history in this fixture. The
	// stored opening means the successor still gets the workers.
	c.finishHandoff(source, dest, o, link, nativeSession{}, began, workers)
	for _, id := range []string{takeoverWorker, takeoverSecond} {
		if got := owner(t, c, home, id); got != link.To {
			t.Fatalf("worker %s belongs to %q, want successor", id, got)
		}
	}
	got, err := loadVisibility(home)
	if archiveFact(got, err, "pi:"+link.From) != "active" || handoffAnnotation(got, link.From).ContinuedTitle != o.Title {
		t.Fatal("source must stay open with a pointer when archive cannot be proved safe")
	}
	marks, err := readTurnMarks(home)
	if choice := marks.Sections["pi:"+link.From]; err != nil || choice.Section != "quiet" {
		t.Fatalf("source was not quieted: choice=%+v err=%v", choice, err)
	}
}

// A claimed opening whose turn never began (an undelivered or lost dispatch)
// stops being shown as working once the switch is no longer awaited.
func TestHandoffUndeliveredSuccessorStopsWorking(t *testing.T) {
	const from = "11111111-1111-4111-8111-111111111111"
	const to = "22222222-2222-4222-8222-222222222222"
	c := &ConversationController{home: t.TempDir(), closed: true}
	o := &handoffAttempt{handoffOffer: handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: "33333333-3333-4333-8333-333333333333"}}, starting: true, claimed: true}
	source := &conversation{id: from, handoff: o}
	dest := &conversation{id: to, handoffStarting: true}
	c.sessions = map[string]*conversation{from: source, to: dest}
	if !dest.shownActive() {
		t.Fatal("a successor waiting for its opening is shown working")
	}
	c.finishHandoff(source, dest, o, handoffLink{From: from, To: to, Key: o.Key}, nativeSession{}, time.Now(), nil)
	if dest.shownActive() || source.handoff != nil {
		t.Fatalf("still working after the switch ended: starting=%v", dest.handoffStarting)
	}
}
