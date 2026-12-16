package daemon

import (
	"encoding/json"
	"testing"
)

func TestReplyDisplayBinding(t *testing.T) {
	raw := json.RawMessage(`{"tip":"reply_5","window":5,"trailing_unshown":2}`)
	h := parseReplyDisplay(raw, true, "Can we go ahead?")
	if h == nil || h.Window != 5 || *h.Unshown != 2 {
		t.Fatalf("valid display window: %+v", h)
	}
	base := func() *conversation {
		return &conversation{state: "idle", settled: true, settlement: map[string]string{"state": "settled", "native_key": "reply_5"}}
	}
	if bindReplyDisplay(base(), h) != h {
		t.Fatal("an idle send at the matching reply lost its hint")
	}
	for name, change := range map[string]func(*conversation){
		"stale tip":          func(s *conversation) { s.settlement["native_key"] = "different" },
		"unknown tip":        func(s *conversation) { s.settlement = nil },
		"no reply":           func(s *conversation) { s.settlement["state"] = "no_reply" },
		"running":            func(s *conversation) { s.runActive = true },
		"pending":            func(s *conversation) { s.state = "pending" },
		"queued":             func(s *conversation) { s.queueFollowUp = []string{"waiting"} },
		"joined held prompt": func(s *conversation) { s.held = append(s.held, heldMessage{}) },
	} {
		t.Run(name, func(t *testing.T) {
			s := base()
			change(s)
			if bindReplyDisplay(s, h) != nil {
				t.Fatal("bound an ambiguous hint")
			}
		})
	}
	if parseReplyDisplay(raw, false, "automated or queued") != nil || parseReplyDisplay(raw, true, "/command") != nil {
		t.Fatal("non-ordinary send accepted a display hint")
	}
	for _, invalid := range []string{
		`{"tip":"reply_5","window":5}`, `{"tip":"reply_5","window":0,"trailing_unshown":0}`,
		`{"tip":"reply_5","window":6,"trailing_unshown":0}`, `{"tip":"reply_5","window":1,"trailing_unshown":2}`,
		`{"tip":"reply_5","window":5,"trailing_unshown":2,"shown":[1,3]}`, `{"tip":"other branch","window":5,"trailing_unshown":2}`,
	} {
		if parseReplyDisplay(json.RawMessage(invalid), true, "ordinary text") != nil {
			t.Errorf("invalid snapshot was bound: %s", invalid)
		}
	}
}
