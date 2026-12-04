//go:build linux

package daemon

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const localMember = "local:abcdefghijklmnopqrstuvwxyz"

// A local person (ADR 0041) is a member like anyone: invited by subject,
// joined, written to the owner's record and read back from it.
func TestMembershipCarriesLocalSubjects(t *testing.T) {
	c, _ := membershipFixture(t)
	guest := guestParticipant{Subject: localMember, DisplayName: "Example Local"}
	code, reply, raw := memberCall(t, c, "POST", control("invite", localMember, "Example Local"))
	if code != 200 || len(reply.Members) != 1 || reply.Members[0].Subject != localMember || reply.Members[0].State != stateInvited {
		t.Fatalf("invite: %d %s", code, raw)
	}
	matchesSchema(t, "conversation-members.schema.json", raw)
	if _, ok := c.joinMember(memberConv, guest); !ok {
		t.Fatal("a local invitee could not join")
	}
	if _, ok := c.authorizeGuest(memberConv, guest, false); !ok {
		t.Fatal("a joined local member was refused")
	}
	if _, ok := c.authorizeGuest(memberConv, guestParticipant{Subject: "local:22222222222222222222222222", DisplayName: "Other"}, true); ok {
		t.Fatal("another local subject was admitted")
	}
	stored, err := os.ReadFile(filepath.Join(c.home, ".local", "state", "open-habitat", membershipFile))
	if err != nil || !strings.Contains(string(stored), `"subject":"`+localMember+`"`) {
		t.Fatalf("record: %s %v", stored, err)
	}
	for _, bad := range []string{"local:short", "local:ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz", "github:" + localMember, "github:042", "github:0", "42", "oidc:abcdefghijklmnopqrstuvwxyz"} {
		if code, _, raw := memberCall(t, c, "POST", control("invite", bad, "Named")); code != 400 {
			t.Errorf("subject %q: %d %s", bad, code, raw)
		}
	}
	// A local owner is themself under the same subject, not a participant.
	c.cfg.Provider, c.cfg.Subject = "local", localMember
	if c.ownerSubject() != localMember {
		t.Fatalf("owner subject %q", c.ownerSubject())
	}
	if code, _, _ := memberCall(t, c, "POST", control("invite", localMember, "Owner")); code != 409 {
		t.Fatalf("a local owner invited themself: %d", code)
	}
	if code, _, raw := memberCall(t, c, "POST", control("invite", "github:1001", "Example Participant")); code != 200 {
		t.Fatalf("a local owner's invitation: %d %s", code, raw)
	}
}

// A record written before local subjects existed reads as it did.
func TestEarlierMembershipRecordStillLoads(t *testing.T) {
	const earlier = `{"schema_version":1,"generation":3,"conversations":{"pi:11111111-2222-4333-8444-555555555555":{"cwd":"/home/example/src/project","members":[` +
		`{"subject":"github:1001","display_name":"Example Participant","role":"full_rights","state":"joined","generation":3,"invited_at":"2026-11-01T10:00:00Z","joined_at":"2026-11-01T10:05:00Z","updated_at":"2026-11-01T10:06:00Z"},` +
		`{"subject":"github:18446744073709551615","display_name":"Other","role":"participant","state":"invited","generation":2,"invited_at":"2026-11-01T10:00:00Z","updated_at":"2026-11-01T10:00:00Z"}],` +
		`"lines":[{"line_id":"22222222-2222-4333-8444-555555555555","event":"joined","subject":"github:1001","display_name":"Example Participant","at":"2026-11-01T10:05:00Z"}]}}}`
	var record membershipRecord
	if err := json.Unmarshal([]byte(earlier), &record); err != nil || !record.valid() {
		t.Fatalf("earlier record refused: %v", err)
	}
	local := strings.Replace(earlier, `"subject":"github:18446744073709551615"`, `"subject":"`+localMember+`"`, 1)
	record = membershipRecord{}
	if err := json.Unmarshal([]byte(local), &record); err != nil || !record.valid() {
		t.Fatalf("record with a local member refused: %v", err)
	}
	for _, bad := range []string{"local:short", "42", "github:01001", "oidc:abcdefghijklmnopqrstuvwxyz"} {
		record = membershipRecord{}
		if err := json.Unmarshal([]byte(strings.Replace(earlier, `"subject":"github:18446744073709551615"`, `"subject":"`+bad+`"`, 1)), &record); err != nil || record.valid() {
			t.Errorf("record naming %q accepted", bad)
		}
	}
}

// What the daemon derives from its person is unchanged for a GitHub person
// and made the same way for a local one, so the gateway's browser identity
// still pairs with the daemon's.
func TestDerivedIdentifiersKeepTheirInputs(t *testing.T) {
	want := func(prefix, input string) string {
		h := sha256.Sum256([]byte(input))
		return prefix + base64.RawURLEncoding.EncodeToString(h[:18])
	}
	github := transport.Config{Provider: "github", Subject: "42"}
	local := transport.Config{Provider: "local", Subject: localMember}
	if got := opaque("wid_", github.QualifiedSubject()); got != want("wid_", "github:42") {
		t.Fatalf("github identity %q", got)
	}
	if got := opaque("wid_", local.QualifiedSubject()); got != want("wid_", localMember) {
		t.Fatalf("local identity %q", got)
	}
	if got := opaque("ws_", github.QualifiedSubject()+":project"); got != want("ws_", "github:42:project") {
		t.Fatalf("github workspace %q", got)
	}
}
