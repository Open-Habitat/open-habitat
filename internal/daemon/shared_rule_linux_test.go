//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"

	"github.com/open-habitat/open-habitat/internal/guestmessage"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

type sharingRule struct{ mode atomic.Value }

func (s *sharingRule) read() (siterules.Snapshot, error) {
	mode, _ := s.mode.Load().(string)
	if mode == "unreadable" {
		return siterules.Snapshot{}, siterules.ErrUnavailable
	}
	return siterules.Snapshot{Revision: 1, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.SharedConversations}, Value: json.RawMessage(`"` + mode + `"`)}}}}, nil
}

func ruledBy(c *ConversationController) *sharingRule {
	rule := &sharingRule{}
	rule.mode.Store("full")
	c.siteRules = rule.read
	return rule
}

func recordBytes(t *testing.T, c *ConversationController) string {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(c.home, ".local", "state", "open-habitat", membershipFile))
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

// The owner's daemon reads the rule itself on every participant operation, and
// never rewrites the membership record for it.
func TestSharedRuleLimitsWhatTheRecordGives(t *testing.T) {
	c, h, header := joinedGuest(t)
	rule := ruledBy(c)
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join")
	}
	if code, _, body := memberCall(t, c, "POST", control("full_rights", ville.Subject, "")); code != 200 {
		t.Fatal("full rights", code, body)
	}
	kept := recordBytes(t, c)
	role := func() string {
		t.Helper()
		member, ok := c.authorizeGuest(memberConv, ville, false)
		if !ok {
			return "refused"
		}
		return member.Role
	}
	for mode, want := range map[string]string{"full": roleFullRights, "talk": roleParticipant, "off": "refused", "unreadable": "refused"} {
		rule.mode.Store(mode)
		if got := role(); got != want {
			t.Fatalf("%s: %s, want %s", mode, got, want)
		}
	}
	rule.mode.Store("talk")
	if code, _, _ := memberCall(t, c, "POST", control("full_rights", ville.Subject, "")); code != 409 {
		t.Fatal("full rights given under talk", code)
	}
	if code, _ := guestDo(t, h, "GET", guestPrefix+memberConv+"/state", "", header); code != 200 {
		t.Fatal("reading under talk", code)
	}
	rule.mode.Store("off")
	for op := range guestOperations(c, guestIdentity(func(*http.Request) bool { return true })) {
		method, body := "GET", ""
		switch op {
		case "join", "abort":
			method = "POST"
		case "send":
			method, body = "POST", `{"text":"hi"}`
		case "cancel":
			method, body = "POST", `{"message_id":"00000000-0000-4000-8000-000000000011"}`
		case "presence":
			method, body = "POST", `{"state":"present"}`
		case "blocks":
			op += "/e_1/0?revision=r&offset=0&limit_bytes=1"
		case "events":
			op += "?after=ev1:00000000-0000-4000-8000-000000000099:7"
		}
		if code, got := guestDo(t, h, method, guestPrefix+memberConv+"/"+op, body, header); code != 404 {
			t.Fatalf("%s under off: %d %s", op, code, got)
		}
	}
	if code, _, _ := memberCall(t, c, "POST", control("invite", "github:2002", "Example Second")); code != 409 {
		t.Fatal("invited under off", code)
	}
	// The owner still reads who is in it.
	code, _, body := memberCall(t, c, "GET", nil)
	if code != 200 {
		t.Fatal("owner's record under off", code)
	}
	validateAgainstSchema(t, "conversation-members.schema.json", "", []byte(body))
	w := httptest.NewRecorder()
	c.sharedState(w, httptest.NewRequest("GET", "http://unix/api/v1/conversations/"+memberConv+"/shared", nil), memberConv)
	if w.Code != 200 {
		t.Fatal("owner's facts under off", w.Code)
	}
	if recordBytes(t, c) != kept {
		t.Fatal("the rule rewrote the membership record")
	}
	rule.mode.Store("full")
	if role() != roleFullRights {
		t.Fatal("lifting the rule did not restore the role")
	}
	rule.mode.Store("off")
	if code, _, _ := memberCall(t, c, "POST", control("remove", ville.Subject, "")); code != 200 {
		t.Fatal("removing under off", code)
	}
}

// A message accepted before the rule waits for it, without holding the owner's
// own messages, and a person removed meanwhile is not heard.
func TestSharedRuleHoldsAcceptedMessages(t *testing.T) {
	f := newGuestTurnFixture(t)
	rule := ruledBy(f.c)
	busy := func(on bool) { f.c.mu.Lock(); f.s.runActive = on; f.c.mu.Unlock() }
	busy(true)
	if _, status, code := f.c.holdParticipantMessage(memberConv, ville, guestmessage.Send{Text: "before"}); status != 0 {
		t.Fatal(status, code)
	}
	rule.mode.Store("off")
	busy(false)
	f.deliver(t)
	parked := func() int { f.c.mu.Lock(); defer f.c.mu.Unlock(); return len(f.c.guestParked[memberConv]) }
	if len(f.seen()) != 0 || len(f.held()) != 0 || parked() != 1 {
		t.Fatalf("under the rule: seen %v held %v parked %d", f.seen(), f.held(), parked())
	}
	if f.c.resumeParked(memberConv) {
		t.Fatal("resumed while the rule holds")
	}
	rule.mode.Store("talk")
	busy(true)
	if !f.c.resumeParked(memberConv) || parked() != 0 || len(f.held()) != 1 {
		t.Fatalf("after the rule: held %v parked %d", f.held(), parked())
	}
	busy(false)
	f.deliver(t)
	if seen := f.seen(); len(seen) != 1 || seen[0]["message"].(map[string]any)["text"] != "before" {
		t.Fatalf("delivered %v", seen)
	}

	// Once more, from a person with full rights: an old request starts no tools.
	busy(true)
	memberCall(t, f.c, "POST", control("full_rights", ville.Subject, ""))
	rule.mode.Store("full")
	memberCall(t, f.c, "POST", control("full_rights", ville.Subject, ""))
	f.c.holdParticipantMessage(memberConv, ville, guestmessage.Send{Text: "old request"})
	rule.mode.Store("off")
	busy(false)
	f.deliver(t)
	rule.mode.Store("full")
	f.c.resumeParked(memberConv)
	f.deliver(t)
	if seen := f.seen(); len(seen) != 2 || seen[1]["message"].(map[string]any)["role"] != roleParticipant {
		t.Fatalf("delivered with %v", f.seen())
	}

	busy(true)
	f.c.holdParticipantMessage(memberConv, ville, guestmessage.Send{Text: "second"})
	rule.mode.Store("off")
	busy(false)
	f.deliver(t)
	memberCall(t, f.c, "POST", control("remove", ville.Subject, ""))
	rule.mode.Store("full")
	f.c.resumeParked(memberConv)
	if len(f.held()) != 0 || len(f.seen()) != 2 {
		t.Fatal("a person removed while paused is heard")
	}
}

// A message that meets a Pi that is stopping when the rule is lifted, or a rule
// that closes while it is being delivered, waits on.
func TestSharedRuleKeepsMessagesThroughARestart(t *testing.T) {
	f := newGuestTurnFixture(t)
	rule := &sharingRule{}
	rule.mode.Store("full")
	var delivering atomic.Bool
	var looks atomic.Int32
	// Enqueue can launch delivery itself, so install the reader before enqueue.
	f.c.siteRules = func() (siterules.Snapshot, error) {
		if delivering.Load() && looks.Add(1) == 2 {
			rule.mode.Store("off")
		}
		return rule.read()
	}
	set := func(change func()) { f.c.mu.Lock(); change(); f.c.mu.Unlock() }
	set(func() { f.s.runActive = true })
	if _, status, code := f.c.holdParticipantMessage(memberConv, ville, guestmessage.Send{Text: "kept"}); status != 0 {
		t.Fatal(status, code)
	}
	set(func() {
		// Open at the first look of the delivery, closed at the next.
		delivering.Store(true)
		f.s.runActive = false
	})
	f.deliver(t)
	delivering.Store(false)
	parked := func() (n int) { set(func() { n = len(f.c.guestParked[memberConv]) }); return n }
	if len(f.seen()) != 0 || parked() != 1 {
		t.Fatalf("closed during delivery: seen %v, parked %d", f.seen(), parked())
	}
	rule.mode.Store("full")
	set(func() { f.s.state = "stopping" })
	if f.c.resumeParked(memberConv) || parked() != 1 {
		t.Fatal("a stopping Pi lost the message")
	}
	set(func() { f.s.state = "idle"; f.s.runActive = true })
	if !f.c.resumeParked(memberConv) || len(f.held()) != 1 || f.held()[0].text != "kept" {
		t.Fatalf("held %v", f.held())
	}
}
