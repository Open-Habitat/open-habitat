//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const memberConv = "11111111-2222-4333-8444-555555555555"

// membershipFixture is one settled native history in one workspace, owned by
// github:42, with the multiplayer feature on.
func membershipFixture(t *testing.T) (*ConversationController, func(id string, archived bool) (int, string)) {
	t.Helper()
	c, archive := archiveQueueFixture(t, []string{memberConv})
	c.cfg.Provider, c.cfg.Subject = "github", "42"
	if err := savePreferences(c.cfg.Home, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{MultiplayerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	c.fixtureMultiplayer = func(model string) (string, string) { return model, "" }
	if err := saveMultiplayerModel(c.home, memberConv, "gpt-example"); err != nil {
		t.Fatal(err)
	}
	return c, archive
}

// membershipArchiveAttempt archives the fixture conversation with an exact
// sharing agreement, returning the status, decoded reply and raw body.
func membershipArchiveAttempt(t *testing.T, c *ConversationController, id string, archived bool, endSharing []string) (int, map[string]any, string) {
	t.Helper()
	previous := "active"
	if !archived {
		previous = "archived"
	}
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		t.Fatal(err)
	}
	token := ""
	for _, n := range sessions {
		if n.id == id {
			token = archiveObservation(n)
		}
	}
	body, _ := json.Marshal(map[string]any{
		"workspace_id": "ws_12345678", "archived": archived, "previous_archive": previous,
		"observation_token": token, "end_sharing": endSharing,
	})
	req := httptest.NewRequest("POST", "http://unix/archive", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.archive(w, req, id)
	var reply map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &reply)
	return w.Code, reply, w.Body.String()
}

func TestGuestOriginResolutionRunsOutsideMembershipLock(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, ville.DisplayName))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("fixture did not join")
	}
	// Pi may not have written its session yet even though the workspace
	// and browser origin are valid. Authorization must use that fallback.
	if err := os.Remove(filepath.Join(c.home, ".pi", "agent", "sessions", "history-0.jsonl")); err != nil {
		t.Fatal(err)
	}
	owners := filepath.Join(c.home, "pi-owners")
	if err := os.Mkdir(owners, 0700); err != nil {
		t.Fatal(err)
	}
	origin, _ := json.Marshal(browserOrigin{Workspace: "ws_12345678", Cwd: filepath.Join(c.home, "src", "project")})
	if err := os.WriteFile(filepath.Join(owners, memberConv+".lock"), origin, 0600); err != nil {
		t.Fatal(err)
	}
	discover, resolved := c.discover, false
	c.discover = func(cfg transport.Config) Discovery {
		resolved = true
		if !c.memberMu.TryLock() {
			t.Error("resolved a workspace while holding memberMu; workspace admission can take c.mu")
		} else {
			c.memberMu.Unlock()
		}
		return discover(cfg)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, false); !ok || !resolved {
		t.Fatal("browser origin did not authorize the joined guest")
	}
}

func TestLegacyOrdinaryShareIsNotAValidMultiplayerConversation(t *testing.T) {
	c, _ := membershipFixture(t)
	if code, _, raw := memberCall(t, c, "POST", control("invite", ville.Subject, ville.DisplayName)); code != 200 {
		t.Fatalf("fixture invite: %d %s", code, raw)
	}
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("fixture did not join")
	}
	state := filepath.Join(c.home, ".local", "state", "open-habitat")
	if err := os.Rename(filepath.Join(state, membershipFile), filepath.Join(state, "conversation-members.json")); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(filepath.Join(state, "multiplayer-"+memberConv)); err != nil {
		t.Fatal(err)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("legacy guest was authorized in an ordinary conversation")
	}
	if code, _, raw := memberCall(t, c, "POST", control("invite", ville.Subject, ville.DisplayName)); code != 404 {
		t.Fatalf("ordinary conversation accepted an invitation: %d %s", code, raw)
	}
	if _, ok := c.joinMember(memberConv, ville); ok {
		t.Fatal("legacy guest could join an ordinary conversation")
	}
	if shared, problem := c.multiplayerContinuation(context.Background(), memberConv); shared.model != "" || problem != "" {
		t.Fatalf("ordinary owner session was changed: model=%q problem=%q", shared.model, problem)
	}
}

type membersBody struct {
	Generation uint64         `json:"generation"`
	Members    []memberRecord `json:"members"`
	Revocation string         `json:"revocation"`
	Error      struct {
		Code string `json:"code"`
	} `json:"error"`
}

func memberCall(t *testing.T, c *ConversationController, method string, body any) (int, membersBody, string) {
	t.Helper()
	var reader *bytes.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reader = bytes.NewReader(b)
	} else {
		reader = bytes.NewReader(nil)
	}
	req := httptest.NewRequest(method, "http://unix/api/v1/conversations/"+memberConv+"/members", reader)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	c.members(w, req, memberConv)
	var out membersBody
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out, w.Body.String()
}

func control(action, subject, name string) map[string]string {
	m := map[string]string{"action": action, "subject": subject}
	if name != "" {
		m["display_name"] = name
	}
	return m
}

var ville = guestParticipant{Subject: "github:1001", DisplayName: "Example Participant"}

func TestMembershipLifecycleDecidesEveryGuestAccess(t *testing.T) {
	c, _ := membershipFixture(t)
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("a person with no membership was admitted")
	}
	if _, ok := c.joinMember(memberConv, ville); ok {
		t.Fatal("a person with no invitation joined")
	}
	code, reply, raw := memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if code != 200 || len(reply.Members) != 1 || reply.Members[0].State != stateInvited || reply.Members[0].Role != roleParticipant {
		t.Fatalf("invite: %d %s", code, raw)
	}
	matchesSchema(t, "conversation-members.schema.json", raw)
	info, err := os.Stat(filepath.Join(c.home, ".local", "state", "open-habitat", membershipFile))
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("record mode: %v %v", info, err)
	}
	// An invited person may join and nothing else.
	if _, ok := c.authorizeGuest(memberConv, ville, false); ok {
		t.Fatal("an invited person passed a joined-only check")
	}
	if _, _, ok := c.admitGuestStream(context.Background(), memberConv, ville); ok {
		t.Fatal("an invited person opened a stream")
	}
	if code, _, raw := memberCall(t, c, "POST", control("full_rights", ville.Subject, "")); code != 409 {
		t.Fatalf("full rights for an invitation: %d %s", code, raw)
	}
	// Someone else naming the same conversation stays out.
	if _, ok := c.joinMember(memberConv, guestParticipant{Subject: "github:1002", DisplayName: "Other"}); ok {
		t.Fatal("an uninvited person joined")
	}
	joined, ok := c.joinMember(memberConv, ville)
	if !ok || joined["state"] != stateJoined {
		t.Fatalf("join: %v %v", joined, ok)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, false); !ok {
		t.Fatal("a joined person was refused")
	}
	_, before, _ := memberCall(t, c, "GET", nil)
	code, reply, raw = memberCall(t, c, "POST", control("full_rights", ville.Subject, ""))
	if code != 200 || reply.Members[0].Role != roleFullRights || reply.Generation <= before.Generation || reply.Members[0].Generation != reply.Generation {
		t.Fatalf("full rights: %d %s", code, raw)
	}
	granted := reply.Generation
	code, reply, raw = memberCall(t, c, "POST", control("take_back", ville.Subject, ""))
	if code != 200 || reply.Members[0].Role != roleParticipant || reply.Members[0].State != stateJoined || reply.Generation <= granted || reply.Revocation != "not_running" {
		t.Fatalf("take back: %d %s", code, raw)
	}
	matchesSchema(t, "conversation-members.schema.json", raw)
	if _, ok := c.authorizeGuest(memberConv, ville, false); !ok {
		t.Fatal("taking full rights away removed the person")
	}
	// Every change waits as a Habitat line while Pi is not running.
	record, err := loadMembership(c.home)
	if err != nil {
		t.Fatal(err)
	}
	var events []string
	for _, l := range record.Conversations["pi:"+memberConv].Lines {
		events = append(events, l.Event)
	}
	if want := []string{"joined", "full_rights_given", "full_rights_taken"}; len(events) != len(want) || events[0] != want[0] || events[1] != want[1] || events[2] != want[2] {
		t.Fatalf("lines: %v", events)
	}
	// Removal refuses the next request and ends open streams.
	ctx, release, ok := c.admitGuestStream(context.Background(), memberConv, ville)
	if !ok {
		t.Fatal("a joined person's stream was refused")
	}
	defer release()
	code, reply, raw = memberCall(t, c, "POST", control("remove", ville.Subject, ""))
	if code != 200 || len(reply.Members) != 0 || reply.Revocation != "not_running" {
		t.Fatalf("remove: %d %s", code, raw)
	}
	if ctx.Err() == nil {
		t.Fatal("removal left the person's stream open")
	}
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("a removed person was admitted")
	}
	if _, ok := c.joinMember(memberConv, ville); ok {
		t.Fatal("a removed person joined again")
	}
	if code, _, _ := memberCall(t, c, "POST", control("remove", ville.Subject, "")); code != 404 {
		t.Fatalf("removing twice: %d", code)
	}
}

func TestMembershipRefusesOwnerFeatureOffAndBadInput(t *testing.T) {
	c, _ := membershipFixture(t)
	if code, _, _ := memberCall(t, c, "POST", control("invite", "github:42", "Owner")); code != 409 {
		t.Fatalf("the owner invited themself: %d", code)
	}
	for _, bad := range []any{
		control("invite", ville.Subject, ""),
		control("invite", ville.Subject, "two\nlines"),
		control("invite", "alice", "Alice"),
		control("full_rights", ville.Subject, "Named"),
		control("owner", ville.Subject, ""),
		map[string]string{"action": "invite", "subject": ville.Subject, "display_name": "A", "role": "full_rights"},
	} {
		if code, _, raw := memberCall(t, c, "POST", bad); code != 400 {
			t.Fatalf("%v: %d %s", bad, code, raw)
		}
	}
	if err := savePreferences(c.cfg.Home, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{}}); err != nil {
		t.Fatal(err)
	}
	if code, _, _ := memberCall(t, c, "GET", nil); code != 404 {
		t.Fatalf("feature off: %d", code)
	}
	if code, _, _ := memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant")); code != 404 {
		t.Fatalf("feature off invite: %d", code)
	}
}

func TestDamagedRecordAdmitsNobody(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	path := filepath.Join(c.home, ".local", "state", "open-habitat", membershipFile)
	good, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	// Readable by others: not the owner's private record.
	if err := os.Chmod(path, 0644); err != nil {
		t.Fatal(err)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, false); ok {
		t.Fatal("a group-readable record admitted a guest")
	}
	if err := os.Chmod(path, 0600); err != nil {
		t.Fatal(err)
	}
	// A record that names a role the daemon does not know is not read.
	if err := os.WriteFile(path, bytes.Replace(good, []byte(`"role":"participant"`), []byte(`"role":"owner"`), 1), 0600); err != nil {
		t.Fatal(err)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, false); ok {
		t.Fatal("a damaged record admitted a guest")
	}
	// Nor is a file that states nothing: it is damage, not an empty record.
	for _, empty := range []string{"{}", "null", `{"schema_version":1}`} {
		if err := os.WriteFile(path, []byte(empty), 0600); err != nil {
			t.Fatal(err)
		}
		if code, _, _ := memberCall(t, c, "POST", control("invite", "github:1002", "Other")); code != 503 {
			t.Fatalf("%s read as an empty record: %d", empty, code)
		}
	}
	if err := os.WriteFile(path, bytes.Replace(good, []byte(`"role":"participant"`), []byte(`"role":"owner"`), 1), 0600); err != nil {
		t.Fatal(err)
	}
	if code, _, _ := memberCall(t, c, "POST", control("invite", "github:1002", "Other")); code != 503 {
		t.Fatalf("a damaged record was overwritten: %d", code)
	}
	if after, _ := os.ReadFile(path); bytes.Contains(after, []byte("github:1002")) {
		t.Fatal("the damaged record was replaced")
	}
}

func TestArchiveEndsMembershipsForGood(t *testing.T) {
	c, archive := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	ctx, release, ok := c.admitGuestStream(context.Background(), memberConv, ville)
	if !ok {
		t.Fatal("stream refused")
	}
	defer release()
	// Without agreement the archive names the participant and changes nothing.
	code, reply, raw := membershipArchiveAttempt(t, c, memberConv, true, nil)
	refusalCode, details := archiveRefusal(t, raw)
	participants := archiveWorkerWires(t, details, "participants")
	if code != 409 || refusalCode != "sharing_end_required" || len(participants) != 1 ||
		participants[0]["subject"] != ville.Subject || participants[0]["display_name"] != "Example Participant" || participants[0]["state"] != "joined" {
		t.Fatalf("unagreed shared archive: %d %s", code, raw)
	}
	if ctx.Err() != nil {
		t.Fatal("refused archive closed a participant's stream")
	}
	if _, ok := c.authorizeGuest(memberConv, ville, false); !ok {
		t.Fatal("refused archive removed the participant")
	}
	if visibility, err := loadVisibility(c.home); err != nil || archiveFact(visibility, nil, "pi:"+memberConv) != "active" {
		t.Fatalf("refused archive wrote state: %v %v", visibility, err)
	}
	// Agreeing to the person the question named ends sharing and commits.
	code, reply, raw = membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject})
	if code != 200 {
		t.Fatalf("archive: %d %s", code, raw)
	}
	ended, _ := reply["sharing_ended"].([]any)
	if len(ended) != 1 {
		t.Fatalf("archive reply sharing_ended: %v", reply)
	}
	if ctx.Err() == nil {
		t.Fatal("archiving left a participant's stream open")
	}
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("a participant reached an archived conversation")
	}
	if code, body, raw := memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant")); code != 409 || body.Error.Code != "conversation_archived" {
		t.Fatalf("invite into an archived conversation: %d %s", code, raw)
	}
	if code, why := archive(memberConv, false); code != 200 {
		t.Fatalf("restore: %d %s", code, why)
	}
	// Restoring brings back the conversation, not who was in it.
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("restore brought a membership back")
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 0 {
		t.Fatalf("members after restore: %v", body.Members)
	}
}

func TestArchiveCommitFailureRestoresSharing(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	previous := archiveSaveVisibility
	archiveSaveVisibility = func(string, workspaceVisibility) error { return errors.New("synthetic commit failure") }
	defer func() { archiveSaveVisibility = previous }()
	code, _, raw := membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject})
	if code == 200 {
		t.Fatalf("commit failure archived sharing: %s", raw)
	}
	archiveSaveVisibility = previous
	if _, ok := c.authorizeGuest(memberConv, ville, true); !ok {
		t.Fatal("failed archive left sharing ended")
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 1 {
		t.Fatalf("failed archive lost the member record: %v", body.Members)
	}
	visibility, err := loadVisibility(c.home)
	if err != nil || archiveFact(visibility, nil, "pi:"+memberConv) != "active" {
		t.Fatalf("failed archive wrote state: %v %v", visibility, err)
	}
}

func TestArchiveCommitFailureKeepsSharingEndedWhenArchiveLanded(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	previous := archiveSaveVisibility
	archiveSaveVisibility = func(home string, state workspaceVisibility) error {
		if err := saveVisibility(home, state); err != nil {
			return err
		}
		return errors.New("synthetic directory sync failure")
	}
	defer func() { archiveSaveVisibility = previous }()
	code, _, raw := membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject})
	if code != 200 {
		t.Fatalf("landed archive after directory sync failure: %d %s", code, raw)
	}
	archiveSaveVisibility = previous
	visibility, err := loadVisibility(c.home)
	if err != nil || archiveFact(visibility, nil, "pi:"+memberConv) != "archived" {
		t.Fatalf("archive did not land before directory sync error: %v %v", visibility, err)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("archived conversation admitted a participant")
	}
	if code, _, raw := membershipArchiveAttempt(t, c, memberConv, false, nil); code != 200 {
		t.Fatalf("restore: %d %s", code, raw)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("restore brought sharing back after landed archive")
	}
}

func TestArchiveMembershipWriteErrorRestoresSharing(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	failed := false
	writeMembership = func(home, name string, b []byte) error {
		if !failed {
			failed = true
			if err := writeStateFile(home, name, b); err != nil {
				return err
			}
			return errors.New("synthetic directory sync failure after membership write")
		}
		return writeStateFile(home, name, b)
	}
	defer func() { writeMembership = writeStateFile }()
	code, _, raw := membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject})
	if code == 200 {
		t.Fatalf("membership write error archived: %s", raw)
	}
	writeMembership = writeStateFile
	if _, ok := c.authorizeGuest(memberConv, ville, true); !ok {
		t.Fatal("failed membership write left sharing ended")
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 1 {
		t.Fatalf("failed membership write lost the member record: %v", body.Members)
	}
	visibility, err := loadVisibility(c.home)
	if err != nil || archiveFact(visibility, nil, "pi:"+memberConv) != "active" {
		t.Fatalf("failed membership write archived: %v %v", visibility, err)
	}
}

func TestArchiveRefusesUnreadableMembershipRecord(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	path := filepath.Join(c.home, ".local", "state", "open-habitat", membershipFile)
	damaged := []byte(`{"schema_version":1,"generation":1,"conversations":`)
	if err := os.WriteFile(path, damaged, 0600); err != nil {
		t.Fatal(err)
	}
	code, reply, raw := membershipArchiveAttempt(t, c, memberConv, true, nil)
	if code != 503 || reply["error"].(map[string]any)["code"] != "native_source_unavailable" {
		t.Fatalf("unreadable record archive: %d %s", code, raw)
	}
	if after, _ := os.ReadFile(path); !bytes.Equal(after, damaged) {
		t.Fatal("unreadable record archive rewrote the record")
	}
	visibility, err := loadVisibility(c.home)
	if err != nil || archiveFact(visibility, nil, "pi:"+memberConv) != "active" {
		t.Fatalf("unreadable record archive committed: %v %v", visibility, err)
	}
}

func TestArchiveAsksForAPendingInvitationToo(t *testing.T) {
	c, archive := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	code, _, raw := membershipArchiveAttempt(t, c, memberConv, true, nil)
	refusalCode, details := archiveRefusal(t, raw)
	participants := archiveWorkerWires(t, details, "participants")
	if code != 409 || refusalCode != "sharing_end_required" || len(participants) != 1 || participants[0]["state"] != "invited" {
		t.Fatalf("pending invitation refusal: %d %s", code, raw)
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 1 {
		t.Fatalf("refused archive removed the invitation: %v", body.Members)
	}
	code, reply, raw := membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject})
	if code != 200 || reply["sharing_ended"] == nil {
		t.Fatalf("agreed pending invitation archive: %d %s", code, raw)
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 0 {
		t.Fatalf("archive kept the invitation: %v", body.Members)
	}
	if code, why := archive(memberConv, false); code != 200 {
		t.Fatalf("restore: %d %s", code, why)
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 0 {
		t.Fatalf("restore brought the invitation back: %v", body.Members)
	}
}

func TestArchiveAsksAgainForAParticipantAddedAfterTheQuestion(t *testing.T) {
	c, archive := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	code, _, raw := membershipArchiveAttempt(t, c, memberConv, true, nil)
	if refusalCode, _ := archiveRefusal(t, raw); code != 409 || refusalCode != "sharing_end_required" {
		t.Fatalf("first question: %d %s", code, raw)
	}
	memberCall(t, c, "POST", control("invite", "github:1002", "Second Example"))
	// The agreement names only the first person the question showed.
	code, _, raw = membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject})
	refusalCode, details := archiveRefusal(t, raw)
	participants := archiveWorkerWires(t, details, "participants")
	if code != 409 || refusalCode != "sharing_end_required" || len(participants) != 2 {
		t.Fatalf("added person not asked about: %d %s", code, raw)
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 2 {
		t.Fatalf("refused archive changed members: %v", body.Members)
	}
	code, reply, raw := membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject, "github:1002"})
	if code != 200 || reply["sharing_ended"] == nil {
		t.Fatalf("agreed both people: %d %s", code, raw)
	}
	if code, why := archive(memberConv, false); code != 200 {
		t.Fatalf("restore: %d %s", code, why)
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 0 {
		t.Fatalf("restore brought people back: %v", body.Members)
	}
}

func TestMovedOrDeletedWorkspaceAdmitsNobody(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	cwd := filepath.Join(c.home, "src", "project")
	if err := os.Rename(cwd, cwd+"-gone"); err != nil {
		t.Fatal(err)
	}
	if _, ok := c.authorizeGuest(memberConv, ville, false); ok {
		t.Fatal("a guest reached a conversation whose workspace is gone")
	}
	// The owner can still take everyone out.
	if code, _, raw := memberCall(t, c, "POST", control("remove", ville.Subject, "")); code != 200 {
		t.Fatalf("remove after the workspace went: %d %s", code, raw)
	}
	if err := os.Rename(cwd+"-gone", cwd); err != nil {
		t.Fatal(err)
	}
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if err := c.endMemberships(func(_ string, conv *membershipSettings) bool { return conv.Cwd == cwd }); err != nil {
		t.Fatal(err)
	}
	if _, body, _ := memberCall(t, c, "GET", nil); len(body.Members) != 0 {
		t.Fatalf("deleting the workspace kept memberships: %v", body.Members)
	}
}

// A running Pi is told of a revoked grant before the owner's reply, and
// pending lines reach it only while it is idle, each once.
func TestMembershipTellsRunningPi(t *testing.T) {
	c, _ := membershipFixture(t)
	var mu sync.Mutex
	var grants []map[string]any
	var lines []string
	busy, failGrant := true, false
	p := testProcessPeer(t, os.Getpid(), func(conn net.Conn) {
		var q map[string]any
		if json.NewDecoder(conn).Decode(&q) != nil {
			return
		}
		mu.Lock()
		defer mu.Unlock()
		reply := map[string]any{"ok": true}
		switch q["op"] {
		case "grant":
			if failGrant {
				reply = map[string]any{"ok": false, "error": "invalid_request"}
				break
			}
			grants = append(grants, q["grant"].(map[string]any))
			reply["data"] = map[string]any{"told": true}
		case "conversation_line":
			if busy {
				reply["data"] = map[string]any{"written": false, "reason": "busy"}
				break
			}
			lines = append(lines, q["line"].(map[string]any)["event"].(string))
			reply["data"] = map[string]any{"written": true}
		}
		_ = json.NewEncoder(conn).Encode(reply)
	})
	s := &conversation{id: memberConv, rpc: p, state: "idle"}
	c.sessions[memberConv] = s
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	memberCall(t, c, "POST", control("full_rights", ville.Subject, ""))
	code, reply, raw := memberCall(t, c, "POST", control("take_back", ville.Subject, ""))
	if code != 200 || reply.Revocation != "delivered" {
		t.Fatalf("take back: %d %s", code, raw)
	}
	mu.Lock()
	if len(grants) != 1 || grants[0]["subject"] != ville.Subject || grants[0]["role"] != roleParticipant || grants[0]["removed"] != false || uint64(grants[0]["generation"].(float64)) != reply.Generation {
		t.Fatalf("grant told: %v", grants)
	}
	failGrant = true
	mu.Unlock()
	if code, reply, raw := memberCall(t, c, "POST", control("remove", ville.Subject, "")); code != 200 || reply.Revocation != "failed" {
		t.Fatalf("remove with an unreachable companion: %d %s", code, raw)
	}
	// A busy Pi keeps every line in the record.
	c.deliverMemberLines(s)
	record, _ := loadMembership(c.home)
	if n := len(record.Conversations["pi:"+memberConv].Lines); n != 4 {
		t.Fatalf("pending lines while busy: %d", n)
	}
	mu.Lock()
	busy = false
	mu.Unlock()
	c.deliverMemberLines(s)
	c.deliverMemberLines(s)
	mu.Lock()
	defer mu.Unlock()
	if want := []string{"joined", "full_rights_given", "full_rights_taken", "removed"}; len(lines) != 4 || lines[0] != want[0] || lines[3] != want[3] {
		t.Fatalf("lines written: %v", lines)
	}
	record, _ = loadMembership(c.home)
	if conv := record.Conversations["pi:"+memberConv]; conv == nil || len(conv.Lines) != 0 || len(conv.Members) != 0 {
		t.Fatalf("after delivery: %+v", conv)
	}
}

// An archive whose memberships cannot be ended does not commit, so a later
// restore cannot bring them back.
func TestArchiveRefusedWhenMembershipsCannotEnd(t *testing.T) {
	c, _ := membershipFixture(t)
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}
	writeMembership = func(string, string, []byte) error { return os.ErrPermission }
	defer func() { writeMembership = writeStateFile }()
	if code, _, raw := membershipArchiveAttempt(t, c, memberConv, true, []string{ville.Subject}); code == 200 {
		t.Fatalf("archive committed although its memberships could not end: %s", raw)
	}
	writeMembership = writeStateFile
	visibility, err := loadVisibility(c.home)
	if err != nil || archiveFact(visibility, nil, "pi:"+memberConv) != "active" {
		t.Fatalf("archive state after refusal: %v %v", archiveFact(visibility, nil, "pi:"+memberConv), err)
	}
}

// The take-back card's stop names the participant whose request started the
// process; the daemon writes the Habitat line from its own inventory and
// record, and only for someone the record still names.
func TestProcessStopForParticipantWritesTheLine(t *testing.T) {
	c, _ := membershipFixture(t)
	var mu sync.Mutex
	var lines []map[string]any
	stops := 0
	p := testProcessPeer(t, os.Getpid(), func(conn net.Conn) {
		var q map[string]any
		if json.NewDecoder(conn).Decode(&q) != nil {
			return
		}
		mu.Lock()
		defer mu.Unlock()
		reply := map[string]any{"ok": true}
		switch q["op"] {
		case "grant":
			reply["data"] = map[string]any{"told": true}
		case "list":
			reply["data"] = map[string]any{"protocol": 1, "records": []any{
				map[string]any{"id": "proc_abcd", "name": "preview", "command": "TOKEN=secret npm run preview", "startTime": 1000, "endTime": nil, "status": "running", "exitCode": nil, "signal": nil, "endReason": nil, "wakes_agent": false, "run_ids": []string{}, "last_output_at": 1500},
				map[string]any{"id": "proc_beef", "name": "w", "command": "w", "startTime": 2000, "endTime": nil, "status": "running", "exitCode": nil, "signal": nil, "endReason": nil, "wakes_agent": false, "run_ids": []string{}, "last_output_at": 10},
			}}
		case "stop":
			stops++
			reply["data"] = map[string]any{"result": "killed"}
		case "conversation_line":
			lines = append(lines, q["line"].(map[string]any))
			reply["data"] = map[string]any{"written": true}
		}
		_ = json.NewEncoder(conn).Encode(reply)
	})
	c.sessions[memberConv] = &conversation{id: memberConv, rpc: p, state: "idle"}
	memberCall(t, c, "POST", control("invite", ville.Subject, "Example Participant"))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join failed")
	}

	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	inv := p.inventory(ctx)
	if inv.Processes[0].LastOutput == nil || *inv.Processes[0].LastOutput != 1500 || inv.Processes[1].LastOutput != nil {
		t.Fatalf("last output: %+v", inv.Processes)
	}

	stop := func(path, body string) int {
		req := httptest.NewRequest("POST", "http://unix/api/v1/conversations/"+memberConv+"/processes/"+path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.RequestURI = req.URL.RequestURI()
		w := httptest.NewRecorder()
		c.processRoutes(w, req, append([]string{memberConv, "processes"}, strings.Split(path, "/")...))
		return w.Code
	}
	body := func(who string) string {
		return fmt.Sprintf(`{"owner_generation":%q,"process_token":"pt_1000","force":false,"for_participant":%q}`, p.processGeneration, who)
	}
	if code := stop("proc_abcd/stop", body("someone")); code != 400 {
		t.Fatalf("malformed participant: %d", code)
	}
	if code := stop("clear-finished", fmt.Sprintf(`{"owner_generation":%q,"for_participant":%q}`, p.processGeneration, ville.Subject)); code != 400 {
		t.Fatalf("clearing names nobody: %d", code)
	}
	// Someone the record does not name: the stop happens, no line.
	if code := stop("proc_abcd/stop", body("github:9999")); code != 200 {
		t.Fatalf("stop for a stranger: %d", code)
	}
	if code := stop("proc_abcd/stop", body(ville.Subject)); code != 200 {
		t.Fatalf("stop: %d", code)
	}
	var got map[string]any
	deadline := time.Now().Add(3 * time.Second)
	for got == nil && time.Now().Before(deadline) {
		mu.Lock()
		for _, l := range lines {
			if l["kind"] == "process_stopped" {
				got = l
			}
		}
		mu.Unlock()
		time.Sleep(10 * time.Millisecond)
	}
	mu.Lock()
	defer mu.Unlock()
	if stops != 2 || got == nil {
		t.Fatalf("stops %d, lines %v", stops, lines)
	}
	// The command is the daemon's redacted preview, the name the record's.
	if got["command"] != "TOKEN=••• npm run preview" || got["display_name"] != "Example Participant" || got["subject"] != ville.Subject || got["event"] != nil {
		t.Fatalf("line: %v", got)
	}
	n := 0
	for _, l := range lines {
		if l["kind"] == "process_stopped" {
			n++
		}
	}
	if n != 1 {
		t.Fatalf("lines for the stranger too: %v", lines)
	}
}

// A participant removed while their request waits leaves the request with
// the owner: the record keeps the conversation named, with nobody in it, so
// the owner's facts still show the request to release or decline. The kept
// entry admits nobody, gives way to a newly shared conversation when the
// record is full, and takes the history's new place at the next invitation.
func TestRemovedParticipantsRequestStillWaits(t *testing.T) {
	c, _ := membershipFixture(t)
	path := filepath.Join(c.home, ".pi", "agent", "sessions", "history-0.jsonl")
	content, _ := json.Marshal("[Open Habitat] \"Example Participant\", a participant in the owner's conversation, writes.\nYou have no tools on this turn.\n\nPlease run the tests")
	waiting := []string{
		`{"type":"custom","id":"tm1","customType":"oh-turn-mode","data":{"schema_version":1,"mode":"text_only","by":"participant","covers":0,"subject":"github:1001","request":"` + guestMsgA + `"}}`,
		`{"type":"custom_message","id":"p1","customType":"oh-participant-message","display":true,"content":` + string(content) + `,"details":{"schema_version":1,"message_id":"` + guestMsgA + `","subject":"github:1001","display_name":"Example Participant","role":"participant","generation":2,"at":"2026-11-21T10:00:00Z"}}`,
		`{"type":"message","id":"a1","message":{"role":"assistant","content":[{"type":"text","text":"I would run the tests; the owner can let me continue."}]}}`,
	}
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.WriteString(strings.Join(waiting, "\n") + "\n"); err != nil {
		t.Fatal(err)
	}
	f.Close()
	shared := func() (int, string) {
		w := httptest.NewRecorder()
		c.sharedState(w, httptest.NewRequest("GET", "/api/v1/conversations/"+memberConv+"/shared", nil), memberConv)
		return w.Code, w.Body.String()
	}
	// A conversation never shared is not read for facts.
	if code, raw := shared(); code != 200 || !strings.Contains(raw, `"waiting_requests":[]`) {
		t.Fatal("never shared", code, raw)
	}
	memberCall(t, c, "POST", control("invite", ville.Subject, ville.DisplayName))
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join")
	}
	if code, _, raw := memberCall(t, c, "POST", control("remove", ville.Subject, "")); code != 200 {
		t.Fatal("remove", code, raw)
	}
	// Pi is not running: the removed line waits in the record. Once it is
	// written the entry still names the conversation, with nobody in it.
	record, _ := loadMembership(c.home)
	conv := record.Conversations["pi:"+memberConv]
	if conv == nil || len(conv.Members) != 0 {
		t.Fatalf("record after removal: %+v", conv)
	}
	conv.Lines = nil
	if err := saveMembership(c.home, record); err != nil {
		t.Fatal(err)
	}
	code, raw := shared()
	if code != 200 || !strings.Contains(raw, `"waiting_requests":[{"request":"`+guestMsgA+`","subject":"github:1001","display_name":"Example Participant","entry_key":"p1"}]`) {
		t.Fatal("removed participant's request", code, raw)
	}
	validateAgainstSchema(t, "conversation-guest.schema.json", "ownerShared", []byte(raw))
	if _, ok := c.authorizeGuest(memberConv, ville, true); ok {
		t.Fatal("a removed person was admitted by the kept entry")
	}
	if code, body, raw := memberCall(t, c, "GET", nil); code != 200 || len(body.Members) != 0 {
		t.Fatal("members", code, raw)
	}

	// The history moved since: nobody's sharing moves with it, so the next
	// invitation takes the new place instead of refusing.
	moved := filepath.Join(c.home, "src", "moved")
	if err := os.MkdirAll(moved, 0700); err != nil {
		t.Fatal(err)
	}
	record, _ = loadMembership(c.home)
	record.Conversations["pi:"+memberConv].Cwd = moved
	if err := saveMembership(c.home, record); err != nil {
		t.Fatal(err)
	}
	if code, _, raw := memberCall(t, c, "POST", control("invite", ville.Subject, ville.DisplayName)); code != 200 {
		t.Fatal("invite after the history moved", code, raw)
	}
	record, _ = loadMembership(c.home)
	if record.Conversations["pi:"+memberConv].Cwd == moved {
		t.Fatal("the kept entry kept its old place")
	}
	memberCall(t, c, "POST", control("remove", ville.Subject, ""))

	// A full record makes room for a newly shared conversation by dropping
	// an entry that names nobody, but never one whose request still waits,
	// nor one that still names someone.
	const other = "22222222-3333-4444-8555-666666666666"
	record, _ = loadMembership(c.home)
	cwd := record.Conversations["pi:"+memberConv].Cwd
	if err := os.WriteFile(filepath.Join(c.home, ".pi", "agent", "sessions", "history-1.jsonl"), []byte(fmt.Sprintf("{\"type\":\"session\",\"version\":3,\"id\":%q,\"cwd\":%q}\n", other, cwd)+`{"type":"message","id":"m1","message":{"role":"user","content":"saved"}}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	for i := 0; len(record.Conversations) < maxSharedConversations; i++ {
		key := fmt.Sprintf("pi:aaaaaaaa-bbbb-4ccc-8ddd-%012d", i)
		record.Conversations[key] = &membershipSettings{Cwd: cwd, Members: []memberRecord{{Subject: "github:7", DisplayName: "Someone", Role: roleParticipant, State: stateInvited, Generation: 1, InvitedAt: "2026-11-21T10:00:00Z", UpdatedAt: "2026-11-21T10:00:00Z"}}}
	}
	if err := saveMembership(c.home, record); err != nil {
		t.Fatal(err)
	}
	invite := memberControl{Action: "invite", Subject: ville.Subject, DisplayName: ville.DisplayName}
	if _, _, status, code := c.changeMember(other, invite); status != 409 || code != "membership_full" {
		t.Fatal("a waiting request's conversation gave way", status, code)
	}
	if code, raw := shared(); code != 200 || !strings.Contains(raw, guestMsgA) {
		t.Fatal("request lost at capacity", code, raw)
	}
	declined := `{"type":"custom_message","id":"l1","customType":"oh-conversation-line","display":true,"content":"[Open Habitat] declined","details":{"schema_version":1,"line_id":"` + guestLine + `","kind":"declined","request":"` + guestMsgA + `","subject":"github:1001","display_name":"Example Participant","at":"2026-11-21T10:01:00Z"}}`
	if f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0); err != nil {
		t.Fatal(err)
	} else {
		_, _ = f.WriteString(declined + "\n")
		f.Close()
	}
	if _, _, status, code := c.changeMember(other, invite); status != 0 {
		t.Fatal("invite once the request was settled", status, code)
	}
	record, _ = loadMembership(c.home)
	if record.Conversations["pi:"+memberConv] != nil || record.Conversations["pi:"+other] == nil || len(record.Conversations) != maxSharedConversations {
		t.Fatal("the settled entry was not the one dropped")
	}
}
