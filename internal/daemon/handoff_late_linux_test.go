//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"
)

func TestHandoffLateOpeningFinishesAfterProofDeadline(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	h.setFile("handoff-proof-hold", "1")
	previous := handoffProofTimeout
	handoffProofTimeout = 900 * time.Millisecond
	defer func() { handoffProofTimeout = previous }()
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Fixture: open questions")
	sourcePath := c.nativePathForQuestion(from)
	before, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(before) != 2 {
		t.Fatalf("source questions: %v %+v", ok, before)
	}
	began := time.Now().UTC()
	wake := scheduledWake{ID: "wk_1234567890abcdef", AgentID: "pi:" + from, At: stamp(began.Add(time.Hour)), SetAt: stamp(began.Add(-time.Hour)), SetBy: "agent", Status: "pending", Note: "Synthetic reminder"}
	if err := saveWakes(h.root, wakesFile{SchemaVersion: 1, Wakes: []scheduledWake{wake}}, began); err != nil {
		t.Fatal(err)
	}
	const key = "22222222-2222-4222-8222-222222222233"
	handoffTestOffer(t, h, c, from, key)
	if started := handoffStartRequest(t, c, from, key, nil); started.Code != 200 {
		t.Fatalf("handoff start: %d %s", started.Code, started.Body.String())
	}
	h.eventually("deadline left source kept with its questions", func() bool {
		state, err := loadVisibility(h.root)
		link := handoffAnnotation(state, from)
		c.mu.Lock()
		attempt := c.sessions[from] != nil && c.sessions[from].handoff != nil
		c.mu.Unlock()
		return err == nil && link.To != "" && !link.Archived && !attempt && archiveFact(state, nil, "pi:"+from) == "active"
	})
	if open, ok := openQuestionsAt(sourcePath, c.cfg.UID); !ok || len(open) != 2 {
		t.Fatalf("questions moved before the late opening arrived: %v %+v", ok, open)
	}
	h.setFile("handoff-proof-hold", "")
	h.eventually("late opening finished the handoff", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived" && handoffAnnotation(state, from).Archived
	})
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	to := handoffAnnotation(state, from).To
	destPath := c.nativePathForQuestion(to)
	open, ok := openQuestionsAt(destPath, c.cfg.UID)
	if !ok || len(open) != 2 || open[0].EntryKey != before[0].EntryKey || open[1].EntryKey != before[1].EntryKey {
		t.Fatalf("late opening did not move questions: %v %+v", ok, open)
	}
	wakes, err := readWakes(h.root)
	if err != nil || len(wakes.Wakes) != 1 || wakes.Wakes[0].AgentID != "pi:"+to {
		t.Fatalf("late opening did not move wake: %+v %v", wakes.Wakes, err)
	}
}

func TestHandoffLateOpeningCarriesHeldAnswerToSuccessor(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("background", "1")
	h.setFile("background-state", "finished")
	h.setFile("handoff-proof-hold", "1")
	previous := handoffProofTimeout
	handoffProofTimeout = 900 * time.Millisecond
	defer func() { handoffProofTimeout = previous }()
	c, stop := h.daemon()
	defer stop()
	if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"conversation-handoff": true}}); err != nil {
		t.Fatal(err)
	}
	from, _ := heldSettledSource(t, h, c, "Fixture: open questions")
	sourcePath := c.nativePathForQuestion(from)
	before, ok := openQuestionsAt(sourcePath, c.cfg.UID)
	if !ok || len(before) != 2 {
		t.Fatalf("source questions: %v %+v", ok, before)
	}
	const key = "22222222-2222-4222-8222-222222222235"
	handoffTestOffer(t, h, c, from, key)
	if started := handoffStartRequest(t, c, from, key, nil); started.Code != 200 {
		t.Fatalf("handoff start: %d %s", started.Code, started.Body.String())
	}
	const command = "aaaaaaaa-0000-4000-8000-0000000000d1"
	body, _ := json.Marshal(map[string]any{
		"message": "Tuesday, while the opening is late.", "command_id": command,
		"reply_to": map[string]any{"entry_key": before[0].EntryKey},
	})
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, from, "send") }, string(body)); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"pending"`) {
		t.Fatalf("answer during the opening check was not held: %d %s", w.Code, w.Body.String())
	}
	h.eventually("deadline left source kept with its questions", func() bool {
		state, err := loadVisibility(h.root)
		link := handoffAnnotation(state, from)
		c.mu.Lock()
		attempt := c.sessions[from] != nil && c.sessions[from].handoff != nil
		c.mu.Unlock()
		return err == nil && link.To != "" && !link.Archived && !attempt && archiveFact(state, nil, "pi:"+from) == "active"
	})
	// Repeating the held command before the opening arrives is observed as
	// pending, not admitted to the old agent.
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, from, "send") }, string(body)); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"pending"`) {
		t.Fatalf("repeat of late held answer was not observed as pending: %d %s", w.Code, w.Body.String())
	}
	h.setFile("handoff-proof-hold", "")
	h.eventually("late opening finished the handoff", func() bool {
		state, err := loadVisibility(h.root)
		return err == nil && archiveFact(state, nil, "pi:"+from) == "archived" && handoffAnnotation(state, from).Archived
	})
	state, err := loadVisibility(h.root)
	if err != nil {
		t.Fatal(err)
	}
	to := handoffAnnotation(state, from).To
	destPath := c.nativePathForQuestion(to)
	h.eventually("late held answer reached successor", func() bool {
		b, err := os.ReadFile(destPath)
		return err == nil && strings.Contains(string(b), "Tuesday, while the opening is late.")
	})
	destBytes, _ := os.ReadFile(destPath)
	sourceBytes, _ := os.ReadFile(sourcePath)
	if strings.Count(string(destBytes), "Tuesday, while the opening is late.") != 1 {
		t.Fatalf("successor did not receive the late held answer once: %s", destBytes)
	}
	if strings.Contains(string(sourceBytes), "Tuesday, while the opening is late.") {
		t.Fatalf("source took an answer meant for the late successor: %s", sourceBytes)
	}
}
