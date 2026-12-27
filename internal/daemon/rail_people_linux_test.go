//go:build linux

package daemon

import (
	"strings"
	"testing"
)

func journalKinds(c *ConversationController) []string {
	c.journal.mu.Lock()
	defer c.journal.mu.Unlock()
	kinds := []string{}
	for _, f := range c.journal.frames {
		for _, k := range []string{"members.changed", "presence.changed"} {
			if strings.Contains(string(f), `"kind":"`+k+`"`) {
				kinds = append(kinds, k)
			}
		}
	}
	return kinds
}

func lastFrame(c *ConversationController) string {
	c.journal.mu.Lock()
	defer c.journal.mu.Unlock()
	return string(c.journal.frames[len(c.journal.frames)-1])
}

// The owner's rail learns who is in each shared conversation and who is here
// now from the snapshot's people and two events, and nobody else's stream
// carries them.
func TestRailPeopleSnapshotAndEvents(t *testing.T) {
	c, h, header := joinedGuest(t)
	c.journal = newEventJournal()
	base := "/guest/v1/conversations/" + memberConv + "/"
	// The invitation is already in the record: listed, not here.
	if got := c.railPeopleByAgent()["pi:"+memberConv]; len(got) != 1 || got[0]["state"] != "invited" || got[0]["here"] != false {
		t.Fatalf("invited person: %v", got)
	}
	// Joining makes the invited person a joined one, told as members.changed.
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join")
	}
	people := c.railPeopleByAgent()["pi:"+memberConv]
	if len(people) != 1 || people[0]["subject"] != ville.Subject || people[0]["state"] != "joined" || people[0]["here"] != false || people[0]["typing"] != false {
		t.Fatalf("people after join: %v", people)
	}
	frame := lastFrame(c)
	if !strings.Contains(frame, `"kind":"members.changed"`) || !strings.Contains(frame, `"state":"joined"`) {
		t.Fatal("join not published", frame)
	}
	validateAgainstSchema(t, "event.schema.json", "", []byte(frame))
	if guestFrame("pi:"+memberConv, []byte(frame)) != nil {
		t.Fatal("a participant's stream carries members.changed")
	}
	// Presence and typing are in the snapshot's list.
	if code, _ := guestDo(t, h, "POST", base+"presence", `{"state":"typing"}`, header); code != 200 {
		t.Fatal("presence")
	}
	people = c.railPeopleByAgent()["pi:"+memberConv]
	if len(people) != 1 || people[0]["here"] != true || people[0]["typing"] != true {
		t.Fatalf("people with presence: %v", people)
	}
	// Removing the last person empties the list, in the snapshot and as an event.
	memberCall(t, c, "POST", control("remove", ville.Subject, ""))
	if got := c.railPeopleByAgent(); len(got) != 0 {
		t.Fatalf("people after removal: %v", got)
	}
	frames := journalKinds(c)
	if last := frames[len(frames)-1]; last != "presence.changed" && last != "members.changed" {
		t.Fatal(frames)
	}
	if !strings.Contains(strings.Join(frames, " "), "members.changed") {
		t.Fatal("removal not published", frames)
	}
}

// An archive ends the memberships and the rail is told they are gone.
func TestRailPeopleEndWithTheMemberships(t *testing.T) {
	c, _, _ := joinedGuest(t)
	c.journal = newEventJournal()
	if got := c.railPeopleByAgent(); len(got) != 1 || got["pi:"+memberConv][0]["state"] != "invited" {
		t.Fatalf("invited person not listed: %v", got)
	}
	if err := c.endConversationMemberships("pi:" + memberConv); err != nil {
		t.Fatal(err)
	}
	if got := c.railPeopleByAgent(); len(got) != 0 {
		t.Fatalf("people after the memberships ended: %v", got)
	}
	frame := lastFrame(c)
	if !strings.Contains(frame, `"kind":"members.changed"`) || !strings.Contains(frame, `"members":[]`) {
		t.Fatal("end not published", frame)
	}
	validateAgainstSchema(t, "event.schema.json", "", []byte(frame))
}

// An absent retired multiplayer experimental choice no longer hides people.
func TestRailPeopleIgnoreRetiredFeatureChoice(t *testing.T) {
	c, _, _ := joinedGuest(t)
	if err := savePreferences(c.cfg.Home, accountPreferences{Engine: "codemirror6"}); err != nil {
		t.Fatal(err)
	}
	got := c.railPeopleByAgent()
	if people := got["pi:"+memberConv]; len(people) != 1 || people[0]["state"] != "invited" {
		t.Fatalf("people without the retired choice: %v", got)
	}
}
