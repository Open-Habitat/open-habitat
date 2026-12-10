package daemon

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSilentTurnActiveBranch(t *testing.T) {
	const id = "11111111-1111-4111-8111-111111111111"
	const history = `{"type":"session","version":3,"id":"` + id + `","cwd":"/work"}
{"type":"message","id":"u1","parentId":null,"message":{"role":"user","content":"first"}}
{"type":"message","id":"a1","parentId":"u1","message":{"role":"assistant","content":[{"type":"text","text":"substantive"}],"stopReason":"stop"}}
{"type":"message","id":"u2","parentId":"a1","message":{"role":"user","content":"thanks"}}
{"type":"message","id":"call","parentId":"u2","message":{"role":"assistant","content":[{"type":"thinking","thinking":"internal"},{"type":"toolCall","id":"c","name":"no_reply","arguments":{}}],"stopReason":"toolUse"}}
{"type":"message","id":"result","parentId":"call","message":{"role":"toolResult","toolName":"no_reply","toolCallId":"c","isError":false,"content":[]}}
`
	const mark = `{"type":"custom","id":"mark","parentId":"result","customType":"oh-no-reply","data":{"schema_version":1,"input":"u2","assistant":"call","result":"result","call":"c"}}` + "\n"
	const rewind = `{"type":"label","id":"rewind","parentId":"result","targetId":"result","label":"rewind"}` + "\n"
	const next = `{"type":"message","id":"u3","parentId":"mark","message":{"role":"user","content":"next"}}
{"type":"message","id":"a3","parentId":"u3","message":{"role":"assistant","content":[{"type":"text","text":"new"}],"stopReason":"stop"}}
`
	for _, tc := range []struct {
		name, tail, reply, anchor string
		cut, hidden               bool
		turns                     int
	}{
		{"verified", mark, "", "a1", false, true, 1},
		{"no evidence", "", "", "call", true, false, 2},
		{"rewound before mark", mark + rewind, "", "call", true, false, 2},
		{"later reply", mark + next, "a3", "a3", false, true, 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "history.jsonl")
			body := []byte(history + tc.tail)
			if err := os.WriteFile(path, body, 0600); err != nil {
				t.Fatal(err)
			}
			for _, page := range []nativeSession{readNativeWindow(path, os.Geteuid(), "", 20), readNativeRetaining(path, os.Geteuid(), retainAll)} {
				keys := map[string]bool{}
				for _, e := range page.entries {
					keys[e.Key] = true
				}
				if page.state != "readable" || !keys["u2"] || keys["call"] == tc.hidden || keys["result"] == tc.hidden {
					t.Fatalf("bad page: %+v", keys)
				}
			}
			recovery := scanBranch(body)
			if recovery.turnCut != tc.cut || recovery.reply != tc.reply {
				t.Fatalf("bad recovery: %+v", recovery)
			}
			recap, ok := scanNativeRecap(path, os.Geteuid(), id, "/work", true)
			if !ok || recap.latest.ID != tc.anchor || recap.turns != tc.turns {
				t.Fatalf("bad recap: %+v", recap)
			}
		})
	}
}
