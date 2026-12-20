package daemon

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSilentTurnActiveBranch(t *testing.T) {
	const id = "11111111-1111-4111-8111-111111111111"
	// The production rewind and turn-snapshot extensions write their records
	// as the agent starts answering the owner, and as the run settles.
	const checkpoint = `{"type":"custom","id":"ck","parentId":"u2","customType":"oh-rewind-checkpoint","data":{"version":1,"kind":"snapshot","userEntryId":"u2","files":{},"edited":[]}}
{"type":"custom","id":"ts","parentId":"ck","customType":"turn-snapshot","data":{"version":1,"userEntryId":"u2","phase":"start","tree":null}}
`
	const warning = `{"type":"custom","id":"ts","parentId":"u2","customType":"oh-provider-usage-warning","data":{"provider":"claude-bridge","window":"seven_day","percent":84}}` + "\n"
	const warming = `{"type":"usage","id":"ts","parentId":"u2","kind":"cache_warm"}` + "\n"
	const edit = `{"type":"custom","id":"ck","parentId":"u2","customType":"oh-rewind-checkpoint","data":{"version":1,"kind":"update","userEntryId":"u2","files":{},"edited":["a.txt"]}}
{"type":"custom","id":"ts","parentId":"ck","customType":"turn-snapshot","data":{"version":1,"userEntryId":"u2","phase":"start","tree":null}}
`
	history := func(between string) string {
		parent := "u2"
		if between != "" {
			parent = "ts"
		}
		return `{"type":"session","version":3,"id":"` + id + `","cwd":"/work"}
{"type":"message","id":"u1","parentId":null,"message":{"role":"user","content":"first"}}
{"type":"message","id":"a1","parentId":"u1","message":{"role":"assistant","content":[{"type":"text","text":"substantive"}],"stopReason":"stop"}}
{"type":"message","id":"u2","parentId":"a1","timestamp":"2026-10-16T10:00:00Z","message":{"role":"user","content":"thanks"}}
` + between + `{"type":"message","id":"call","parentId":"` + parent + `","message":{"role":"assistant","content":[{"type":"thinking","thinking":"internal"},{"type":"toolCall","id":"c","name":"no_reply","arguments":{}}],"stopReason":"toolUse"}}
{"type":"message","id":"result","parentId":"call","timestamp":"2026-10-16T10:00:01Z","message":{"role":"toolResult","toolName":"no_reply","toolCallId":"c","isError":false,"content":[]}}
`
	}
	const mark = `{"type":"custom","id":"mark","parentId":"result","customType":"oh-no-reply","data":{"schema_version":1,"input":"u2","assistant":"call","result":"result","call":"c"}}` + "\n"
	const settle = `{"type":"custom","id":"te","parentId":"mark","customType":"turn-snapshot","data":{"version":1,"userEntryId":"u2","phase":"end","tree":null}}` + "\n"
	const warmed = `{"type":"usage","id":"warm","parentId":"te","kind":"cache_warm"}` + "\n"
	const rewind = `{"type":"label","id":"rewind","parentId":"result","targetId":"result","label":"rewind"}` + "\n"
	const next = `{"type":"message","id":"u3","parentId":"mark","message":{"role":"user","content":"next"}}
{"type":"message","id":"a3","parentId":"u3","message":{"role":"assistant","content":[{"type":"text","text":"new"}],"stopReason":"stop"}}
`
	for _, tc := range []struct {
		name, between, tail, reply, anchor string
		cut, hidden, ends                  bool
		turns                              int
	}{
		{"verified", "", mark, "a1", "a1", false, true, true, 1},
		{"owner checkpoint", checkpoint, mark, "a1", "a1", false, true, true, 1},
		{"usage warning inside verified silent turn", warning, mark, "a1", "a1", false, true, true, 1},
		{"usage warning without silence proof", warning, "", "", "call", true, false, false, 2},
		{"usage warning under invalid silence proof", warning, strings.Replace(mark, `"input":"u2"`, `"input":"u1"`, 1), "", "call", true, false, false, 2},
		{"settle snapshot after the mark", checkpoint, mark + settle, "a1", "a1", false, true, true, 1},
		{"cache warming during and after a silent turn", warming, mark + settle + warmed, "a1", "a1", false, true, true, 1},
		{"edit checkpoint is work", edit, mark, "", "call", true, false, false, 2},
		{"no evidence", "", "", "", "call", true, false, false, 2},
		{"rewound before mark", "", mark + rewind, "", "call", true, false, false, 2},
		{"later reply", checkpoint, mark + next, "a3", "a3", false, true, false, 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "history.jsonl")
			body := []byte(history(tc.between) + tc.tail)
			if err := os.WriteFile(path, body, 0600); err != nil {
				t.Fatal(err)
			}
			whole := readNativeRetaining(path, os.Geteuid(), retainAll)
			for _, page := range []nativeSession{readNativeWindow(path, os.Geteuid(), "", 20), whole} {
				keys := map[string]bool{}
				for _, e := range page.entries {
					keys[e.Key] = true
				}
				if page.state != "readable" || !keys["u2"] || keys["call"] == tc.hidden || keys["result"] == tc.hidden ||
					tc.between == warning && keys["ts"] == tc.hidden {
					t.Fatalf("bad page: %+v", keys)
				}
			}
			if whole.silentInputs["u2"] != tc.hidden || (whole.silentTail.id == "mark") != tc.ends {
				t.Fatalf("bad silent facts: %+v %+v", whole.silentInputs, whole.silentTail)
			}
			recovery := scanBranch(body)
			if recovery.turnCut != tc.cut || recovery.reply != tc.reply {
				t.Fatalf("bad recovery: %+v", recovery)
			}
			second := 1 // unverified output remains an ordinary conversation entry
			if tc.hidden {
				second = 0 // only the visible input counts toward the activity cutoff
			}
			if recovery.activityAt.IsZero() || recovery.activityAt.Second() != second {
				t.Fatalf("activity at %v, want second %d", recovery.activityAt, second)
			}
			parent := readNativeHeader(path, os.Geteuid())
			if at, proved := readNativeActivity(context.Background(), parent, os.Geteuid()); !proved || !at.Equal(recovery.activityAt) {
				t.Fatalf("tail activity %v (proved %v), want %v", at, proved, recovery.activityAt)
			}
			recap, ok := scanNativeRecap(path, os.Geteuid(), id, "/work", true)
			if !ok || recap.latest.ID != tc.anchor || recap.turns != tc.turns {
				t.Fatalf("bad recap: %+v", recap)
			}
		})
	}
}

// A participant's message the agent let pass in silence asks nothing of the
// owner; one it answered still waits for the owner's decision.
func TestSilentParticipantRaisesNoWaitingRequest(t *testing.T) {
	const id = "11111111-1111-4111-8111-111111111111"
	participant := func(entry, parent, message string) string {
		return `{"type":"custom_message","id":"` + entry + `","parentId":"` + parent + `","customType":"oh-participant-message","display":true,"content":"[Open Habitat] guest writes.\n\nhi","details":{"schema_version":1,"message_id":"` + message + `","subject":"github:4242","display_name":"Example Guest","role":"participant","generation":3}}` + "\n"
	}
	body := `{"type":"session","version":3,"id":"` + id + `","cwd":"/work"}
{"type":"message","id":"u1","parentId":null,"message":{"role":"user","content":"first"}}
{"type":"message","id":"a1","parentId":"u1","message":{"role":"assistant","content":[{"type":"text","text":"substantive"}],"stopReason":"stop"}}
` + participant("p1", "a1", "22222222-2222-4222-8222-222222222222") +
		`{"type":"message","id":"call","parentId":"p1","message":{"role":"assistant","content":[{"type":"toolCall","id":"c","name":"no_reply","arguments":{}}],"stopReason":"toolUse"}}
{"type":"message","id":"result","parentId":"call","message":{"role":"toolResult","toolName":"no_reply","toolCallId":"c","isError":false,"content":[]}}
{"type":"custom","id":"mark","parentId":"result","customType":"oh-no-reply","data":{"schema_version":1,"input":"p1","assistant":"call","result":"result","call":"c"}}
`
	for _, tc := range []struct {
		name, tail string
		waiting    []string
	}{
		{"silent", "", nil},
		{"answered later", participant("p2", "mark", "33333333-3333-4333-8333-333333333333") +
			`{"type":"message","id":"a2","parentId":"p2","message":{"role":"assistant","content":[{"type":"text","text":"answer"}],"stopReason":"stop"}}` + "\n",
			[]string{"33333333-3333-4333-8333-333333333333"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "history.jsonl")
			if err := os.WriteFile(path, []byte(body+tc.tail), 0600); err != nil {
				t.Fatal(err)
			}
			facts, ok := readSharedFacts(path, os.Geteuid())
			if !ok {
				t.Fatal("unreadable")
			}
			var got []string
			for _, w := range facts.Waiting {
				got = append(got, w.Request)
			}
			if strings.Join(got, ",") != strings.Join(tc.waiting, ",") {
				t.Fatalf("waiting = %v, want %v", got, tc.waiting)
			}
		})
	}
}
