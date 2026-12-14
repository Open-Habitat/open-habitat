//go:build linux

package daemon

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestHandoffLaunchGuidance(t *testing.T) {
	home := t.TempDir()
	workspace := "ws_example123"
	guidance := "open-habitat agent handoff create --current"
	if strings.Contains(personalHandoffContext(home, workspace, false), guidance) {
		t.Fatal("off by default")
	}
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{HandoffFeature: true}}); err != nil {
		t.Fatal(err)
	}
	personal := personalHandoffContext(home, workspace, false)
	if !strings.HasSuffix(personal, handoffContext) || !strings.Contains(personal, guidance) {
		t.Fatal("conditional launch is missing the shipped handoff instructions")
	}
	if strings.Contains(personalHandoffContext(home, "", false), guidance) || strings.Contains(personalHandoffContext(home, workspace, true), guidance) {
		t.Fatal("auxiliary or multiplayer launch was taught to offer handoffs")
	}
	before := handoffEpoch(home)
	if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{HandoffFeature: false}}); err != nil {
		t.Fatal(err)
	}
	if handoffEpoch(home) == before || strings.Contains(personalHandoffContext(home, workspace, false), guidance) {
		t.Fatal("disable did not invalidate offers and remove the guidance")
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
	if err != nil || archiveFact(after, err, "pi:"+from) != "active" || handoffAnnotation(after, from) != link {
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
	if err != nil || archiveFact(after, err, "pi:"+from) != "archived" || handoffAnnotation(after, from) != link {
		t.Fatalf("completed archive and link disagree: %v", err)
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
	for _, item := range []struct {
		records string
		want    bool
	}{{custom, true}, {first + custom, false}, {first, false}} {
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
