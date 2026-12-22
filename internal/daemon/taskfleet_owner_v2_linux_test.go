//go:build linux

package daemon

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestTaskfleetOwnerV2Exchange(t *testing.T) {
	// Examples from Taskfleet v0.34.0 contracts/pi-conversation-v2/exchange.json.
	raw, err := os.ReadFile("testdata/taskfleet-pi-v2-exchange.json")
	if err != nil {
		t.Fatal(err)
	}
	var fixtures map[string]jsontext.Value
	if err := json.Unmarshal(raw, &fixtures); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"preview", "old_preview", "unqualified_preview"} {
		caps, err := decodeTaskfleetCapabilities(fixtures[name], "chat")
		if err != nil || taskfleetOwnerV2(caps.ConversationVersion) != (name == "preview") {
			t.Fatalf("%s: %v", name, err)
		}
	}
	const home = "/home/alice"
	route := taskfleetOwnerRoute{Run: "01j00000000000000000000001", Checkout: taskfleetOwnerCheckout{Path: home + "/workspace", Device: 2049, Inode: 12346, BirthSeconds: 1767261600, BirthNanos: 123456789}}
	digest := sha256.Sum256([]byte(filepath.Join(home, ".taskfleet/formats/5")))
	frame := func(name string) string {
		return strings.ReplaceAll(string(fixtures[name]), strings.Repeat("b", 64), hex.EncodeToString(digest[:]))
	}
	w, err := decodeTaskfleetOwnerWindow([]byte(frame("ready_window")), route, home)
	if err != nil || !w.readable() || !*w.Proof.Ready {
		t.Fatalf("ready window: %v", err)
	}
	next := *w.Proof.Target
	next.Revision++ // The cursor is still ahead, but cannot prove this revision.
	if w.boundTo(next) {
		t.Fatal("history cursor substituted for the conversation target")
	}
	w, err = decodeTaskfleetOwnerWindow([]byte(frame("unsafe_window")), route, home)
	if err != nil || w.readable() {
		t.Fatalf("unsafe window: %v", err)
	}
	for name, body := range map[string]string{
		"malformed":        frame("malformed_window"),
		"other checkout":   strings.Replace(frame("ready_window"), "123456789Z", "123456788Z", 1),
		"null version":     strings.Replace(frame("ready_window"), `"conversation_contract_version": 2`, `"conversation_contract_version": null`, 1),
		"unknown version":  strings.Replace(frame("ready_window"), `"conversation_contract_version": 2`, `"conversation_contract_version": 3`, 1),
		"unknown recovery": strings.Replace(frame("ready_window"), `"same_live_invocation"`, `"unknown_recovery"`, 1),
		"missing attempt":  strings.Replace(frame("ready_window"), `"node_id": "n-0001",`+"\n            \"attempt\": 0,", `"node_id": "n-0001",`, 1),
	} {
		if _, err := decodeTaskfleetOwnerWindow([]byte(body), route, home); err == nil {
			t.Errorf("accepted %s", name)
		}
	}
}
