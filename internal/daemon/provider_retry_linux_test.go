//go:build linux

package daemon

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestProviderRetryProjectionAcrossReaders(t *testing.T) {
	const header = `{"type":"session","version":3,"id":"11111111-1111-4111-8111-111111111111","cwd":"/synthetic"}`
	const unrelated = `{"type":"message","id":"unrelated","parentId":null,"message":{"role":"assistant","provider":"anthropic","stopReason":"error","errorMessage":"429 Too Many Requests","content":[]}}`
	const warning = `{"type":"custom","id":"warning","parentId":"unrelated","customType":"oh-provider-usage-warning","data":{"provider":"claude-bridge","window":"5h","percent":95,"resetsAt":1800000000}}`
	const first = `{"type":"message","id":"first","parentId":"warning","message":{"role":"assistant","provider":"anthropic","stopReason":"error","errorMessage":"429 Too Many Requests","content":[]}}`
	const omit = `{"type":"context_edit","id":"omit","parentId":"first","targetId":"first","replacement":null}`
	const reply = `{"type":"message","id":"reply","parentId":"omit","message":{"role":"assistant","provider":"anthropic","stopReason":"stop","content":[{"type":"text","text":"Recovered."}]}}`
	const proof = `{"type":"custom","id":"proof","parentId":"reply","customType":"oh-provider-retry","data":{"reply":"reply","attempts":["first"]}}`
	limitedReply := strings.Replace(reply, `"stopReason":"stop","content":[{"type":"text","text":"Recovered."}]`, `"stopReason":"error","errorMessage":"429 Too Many Requests; resets at 2027-01-15T08:00:00Z","content":[]`, 1)
	for _, tc := range []struct {
		name              string
		tail              []string
		limitKeys         []string
		supersededByReply bool
	}{
		{"recovered", []string{reply, proof}, []string{"unrelated", "warning"}, true},
		{"exhausted", []string{limitedReply, proof}, []string{"unrelated", "warning", "reply"}, true},
		{"retry still waiting", nil, []string{"unrelated", "warning", "first"}, false},
		{"no prompt before independent success", []string{reply}, []string{"unrelated", "warning", "first"}, false},
		{"aborted retry", []string{strings.Replace(reply, `"stopReason":"stop"`, `"stopReason":"aborted"`, 1), proof}, []string{"unrelated", "warning", "first"}, false},
		{"unrelated retry error", []string{strings.Replace(reply, `"stopReason":"stop"`, `"stopReason":"error","errorMessage":"network timeout"`, 1), proof}, []string{"unrelated", "warning", "first"}, false},
		{"unreadable proof", []string{reply, strings.Replace(proof, `["first"]`, `["reply"]`, 1)}, []string{"unrelated", "warning", "first"}, false},
		{"reply on abandoned branch", []string{reply, proof, strings.ReplaceAll(reply, `"reply"`, `"later"`)}, []string{"unrelated", "warning", "first"}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "session.jsonl")
			data := strings.Join(append([]string{header, unrelated, warning, first, omit}, tc.tail...), "\n") + "\n"
			if err := os.WriteFile(path, []byte(data), 0600); err != nil {
				t.Fatal(err)
			}
			forward, _ := readNativeForward(path, -1, "", 25)
			for _, s := range []nativeSession{readNativeWindow(path, -1, "", 25), forward} {
				if s.state != "readable" {
					t.Fatalf("unreadable history: %+v", s)
				}
				var limits []string
				foundFirst := false
				for _, e := range s.entries {
					if e.Key == "first" && e.StopReason == "error" {
						foundFirst = true
					}
					if e.ProviderLimit != nil {
						limits = append(limits, e.Key)
						if e.Key == "reply" && e.ProviderLimit.ResetsAt != "2027-01-15T08:00:00Z" {
							t.Fatalf("terminal reset time changed: %+v", e.ProviderLimit)
						}
					}
					if e.Key == "reply" {
						wire, _ := json.Marshal(nativeEntryPayload(e))
						if got := strings.Contains(string(wire), `"provider_limit_supersedes":["first"]`); got != tc.supersededByReply {
							t.Fatalf("wrong journal projection: %s", wire)
						}
					}
				}
				if !foundFirst || !reflect.DeepEqual(limits, tc.limitKeys) {
					t.Fatalf("lost native attempt or wrong limits: got %v, want %v", limits, tc.limitKeys)
				}
			}
			older := readNativeWindow(path, -1, "first", 1)
			if !older.boundaryFound || len(older.entries) != 2 || older.entries[1].Key != "first" || (older.entries[1].ProviderLimit == nil) != tc.supersededByReply {
				t.Fatalf("limit depends on newer entries being part of the page: %+v", older.entries)
			}
		})
	}
}
