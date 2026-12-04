//go:build linux

package provision

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/livelimits"
)

// Local subjects (ADR 0041) on the broker wire and in its state.
const (
	localSubject  = "local:abcdefghijklmnopqrstuvwxyz"
	localSubject2 = "local:22222222222222222222222222"
)

func localRequest(op string) Request {
	return Request{Version: 1, Operation: op, Provider: "local", ID: localSubject}
}

func TestRequestsCarryLocalSubjects(t *testing.T) {
	for _, input := range []string{
		`{"version":1,"operation":"ensure","provider":"local","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"authorize","provider":"local","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"lookup","provider":"local","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"quota_read","provider":"local","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"quota_set","provider":"local","id":"` + localSubject + `","limit_bytes":1073741824}`,
		`{"version":1,"operation":"access_read","provider":"local","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"live_limit_set","provider":"local","id":"` + localSubject + `","live_limit":3}`,
		`{"version":1,"operation":"live_limit_clear","provider":"local","id":"` + localSubject + `"}`,
		// A local administrator acts on GitHub people and on the site.
		`{"version":1,"operation":"admit","provider":"github","id":"50","login_hint":"a","actor":"` + localSubject + `"}`,
		`{"version":1,"operation":"withdraw","provider":"github","id":"50","actor":"` + localSubject + `"}`,
		`{"version":1,"operation":"forget","provider":"github","id":"50","actor":"` + localSubject + `"}`,
		`{"version":1,"operation":"team_add","provider":"github","id":"900","login_hint":"org","slug":"team","actor":"` + localSubject + `"}`,
		`{"version":1,"operation":"removal_schedule","provider":"github","id":"50","login_hint":"a","actor":"` + localSubject + `","when":"now"}`,
		`{"version":1,"operation":"removal_cancel","provider":"github","id":"50","actor":"` + localSubject + `"}`,
	} {
		r, err := ParseRequest([]byte(input))
		if err != nil {
			t.Errorf("refused %s", input)
			continue
		}
		if _, err = EncodeRequest(r); err != nil {
			t.Errorf("does not encode %s", input)
		}
	}
	for _, input := range []string{
		// The provider is the subject's own source, both ways.
		`{"version":1,"operation":"authorize","provider":"github","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"authorize","provider":"local","id":"42"}`,
		`{"version":1,"operation":"authorize","provider":"oidc","id":"42"}`,
		`{"version":1,"operation":"authorize","provider":"","id":"42"}`,
		`{"version":1,"operation":"quota_read","provider":"github","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"access_read","provider":"github","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"access_read","provider":"local","id":"42"}`,
		`{"version":1,"operation":"live_limit_clear","provider":"github","id":"` + localSubject + `"}`,
		`{"version":1,"operation":"live_limit_clear","provider":"local","id":"42"}`,
		// The id is the whole subject, exactly.
		`{"version":1,"operation":"authorize","provider":"local","id":"abcdefghijklmnopqrstuvwxyz"}`,
		`{"version":1,"operation":"authorize","provider":"local","id":"local:ABCDEFGHIJKLMNOPQRSTUVWXYZ"}`,
		`{"version":1,"operation":"authorize","provider":"local","id":"local:abcdefghijklmnopqrstuvwxy"}`,
		`{"version":1,"operation":"authorize","provider":"local","id":"local:abcdefghijklmnopqrstuvwxy1"}`,
		`{"version":1,"operation":"authorize","provider":"local","id":"github:42"}`,
		`{"version":1,"operation":"authorize","provider":"oidc","id":"oidc:abcdefghijklmnopqrstuvwxyz"}`,
		// A local ensure creates nothing, so it names no account and no limit.
		`{"version":1,"operation":"ensure","provider":"local","id":"` + localSubject + `","candidate":"alice"}`,
		`{"version":1,"operation":"ensure","provider":"local","id":"` + localSubject + `","candidate":""}`,
		`{"version":1,"operation":"ensure","provider":"local","id":"` + localSubject + `","default_limit_bytes":1073741824}`,
		// Site-wide requests stay as they were.
		`{"version":1,"operation":"list","provider":"local","id":"0"}`,
		`{"version":1,"operation":"quota_list","provider":"local","id":"0"}`,
		`{"version":1,"operation":"access_list","provider":"local","id":"0"}`,
		`{"version":1,"operation":"live_limit_list","provider":"local","id":"0"}`,
		`{"version":1,"operation":"list","provider":"github","id":"` + localSubject + `"}`,
		// What only a GitHub person has refuses a local subject.
		`{"version":1,"operation":"admit","provider":"local","id":"` + localSubject + `","login_hint":"a","actor":"42"}`,
		`{"version":1,"operation":"admit","provider":"github","id":"` + localSubject + `","login_hint":"a","actor":"42"}`,
		`{"version":1,"operation":"withdraw","provider":"local","id":"` + localSubject + `","actor":"42"}`,
		`{"version":1,"operation":"withdraw","provider":"github","id":"` + localSubject + `","actor":"42"}`,
		`{"version":1,"operation":"forget","provider":"local","id":"` + localSubject + `","actor":"42"}`,
		`{"version":1,"operation":"team_sign_in","provider":"local","id":"` + localSubject + `","login_hint":"a","teams":[]}`,
		`{"version":1,"operation":"team_sign_in","provider":"github","id":"` + localSubject + `","login_hint":"a","teams":[]}`,
		`{"version":1,"operation":"team_add","provider":"github","id":"` + localSubject + `","login_hint":"org","slug":"team","actor":"42"}`,
		`{"version":1,"operation":"removal_schedule","provider":"local","id":"` + localSubject + `","login_hint":"a","actor":"42","when":"now"}`,
		`{"version":1,"operation":"removal_schedule","provider":"github","id":"` + localSubject + `","login_hint":"a","actor":"42","when":"now"}`,
		`{"version":1,"operation":"removal_cancel","provider":"local","id":"` + localSubject + `","actor":"42"}`,
		// An actor is root or a whole subject.
		`{"version":1,"operation":"withdraw","provider":"github","id":"50","actor":"local:short"}`,
		`{"version":1,"operation":"withdraw","provider":"github","id":"50","actor":"github:42"}`,
	} {
		if _, err := ParseRequest([]byte(input)); err == nil {
			t.Errorf("accepted %s", input)
		}
	}
}

func TestRepliesCarryLocalSubjects(t *testing.T) {
	for _, input := range []string{
		`{"version":1,"users":[{"id":"42","username":"alice"},{"id":"` + localSubject + `","username":"owner"}],"generation":1,"epoch":1}`,
		`{"version":1,"quotas":{"rows":[{"id":"` + localSubject + `","username":"owner","usage_bytes":0,"limit_bytes":1073741824,"unavailable":false}],"capacity_bytes":2,"free_bytes":1},"generation":1,"epoch":1}`,
		`{"version":1,"live_limits":{"default":0,"people":[{"id":"` + localSubject + `","limit":3}]}}`,
		`{"version":1,"access":{"mode":"allowlist","runtime_admission":true,"rows":[{"id":"` + localSubject + `","source":"operator","state":"joined","username":"owner"}]},"generation":1,"epoch":1}`,
		`{"version":1,"access":{"mode":"allowlist","runtime_admission":true,"rows":[{"id":"50","source":"site_admin","state":"withdrawn","username":"a","login_hint":"a","actor":"` + localSubject + `","at":"2026-10-24T09:30:00Z"}]},"generation":1,"epoch":1}`,
	} {
		if _, err := ParseReply([]byte(input)); err != nil {
			t.Errorf("refused reply %s", input)
		}
	}
	for _, input := range []string{
		`{"version":1,"users":[{"id":"local:short","username":"owner"}],"generation":1,"epoch":1}`,
		`{"version":1,"users":[{"id":"github:42","username":"owner"}],"generation":1,"epoch":1}`,
		`{"version":1,"live_limits":{"default":0,"people":[{"id":"local:","limit":3}]}}`,
		// The runtime and team sources and removal belong to GitHub people.
		`{"version":1,"access":{"mode":"allowlist","runtime_admission":true,"rows":[{"id":"` + localSubject + `","source":"site_admin","state":"withdrawn","username":"a","login_hint":"a","actor":"42","at":"2026-10-24T09:30:00Z"}]},"generation":1,"epoch":1}`,
		`{"version":1,"access":{"mode":"allowlist","runtime_admission":true,"rows":[{"id":"` + localSubject + `","source":"site_admin","state":"removed"}]},"generation":1,"epoch":1}`,
		`{"version":1,"access":{"mode":"allowlist","runtime_admission":true,"rows":[{"id":"` + localSubject + `","source":"team","state":"allowed","login_hint":"a","at":"2026-10-24T09:30:00Z","team_state":"member","teams":["900"]}]},"generation":1,"epoch":1}`,
		`{"version":1,"access":{"mode":"allowlist","runtime_admission":true,"rows":[{"id":"` + localSubject + `","source":"operator","state":"joined","username":"owner","removal":{"stage":"closing","due":"2026-10-24T09:30:00Z","actor":"root","at":"2026-10-24T09:30:00Z"}}]},"generation":1,"epoch":1}`,
	} {
		if _, err := ParseReply([]byte(input)); err == nil {
			t.Errorf("accepted reply %s", input)
		}
	}
}

// For a local subject ensure never creates a binding, whatever admits it:
// only root's redeemed grant makes one (ADR 0041).
func TestEnsureNeverCreatesLocalBinding(t *testing.T) {
	w, h := writerFixture(t)
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[{"id":"42"},{"id":"`+localSubject+`"}]}`)
	for _, any := range []bool{false, true} {
		w.AdmitAny = any
		for _, op := range []string{"ensure", "authorize", "lookup"} {
			if r := w.Handle(context.Background(), localRequest(op)); r.Failure != Denied {
				t.Fatalf("any=%v %s of an unbound local subject: %+v", any, op, r)
			}
		}
		// Not operator-listed either: the open test admission creates nobody.
		other := Request{Version: 1, Operation: "ensure", Provider: "local", ID: localSubject2}
		if r := w.Handle(context.Background(), other); r.Failure != Denied && !(r.Failure == Denied) {
			t.Fatalf("any=%v unlisted local ensure: %+v", any, r)
		}
		if r := evaluate(w.Dir, uint32(os.Getuid()), localRequest("ensure")); r.Failure != Denied {
			t.Fatalf("evaluate: %+v", r)
		}
	}
	w.AdmitAny = false
	assertCalls(t, h)
	if !fileAbsent(w.Dir + "/pending.json") {
		t.Fatal("a local ensure left a journal")
	}
	if _, l, err := readState(w.Dir, w.owner); err != nil || len(l.Bindings) != 0 || l.Generation != 7 {
		t.Fatalf("ledger changed: %+v %v", l, err)
	}
	// The GitHub person beside it is created as before.
	if r := handle(w, "ensure", "42", "carol"); r.Route == nil || !r.Created || r.Route.UID != 2100 {
		t.Fatalf("github ensure: %+v", r)
	}
}

// A committed local binding routes, verifies and is administered as a
// GitHub one is, under its own provider.
func TestCommittedLocalBindingRoutes(t *testing.T) {
	w, h := writerFixture(t)
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[{"id":"`+localSubject+`"}]}`)
	put(t, w.Dir, "bindings.json", `{"version":1,"generation":7,"bindings":[{"id":"`+localSubject+`","uid":2100,"username":"owner"}]}`)
	h.occupied["owner"], h.uids[2100] = true, true
	r := w.Handle(context.Background(), localRequest("ensure"))
	if r.Route == nil || r.Created || r.Route.UID != 2100 || r.Route.Username != "owner" || r.Generation != 7 {
		t.Fatalf("ensure: %+v", r)
	}
	for _, c := range h.calls {
		if c.provider != "local" || c.id != localSubject || c.username != "owner" || c.uid != 2100 {
			t.Fatalf("executor identity: %+v", c)
		}
	}
	if len(h.calls) == 0 {
		t.Fatal("binding not verified")
	}
	if r = w.Handle(context.Background(), localRequest("authorize")); r.Route == nil || r.Route.UID != 2100 {
		t.Fatalf("authorize: %+v", r)
	}
	if r = w.Handle(context.Background(), localRequest("lookup")); r.Users == nil || len(*r.Users) != 1 || (*r.Users)[0].ID != localSubject {
		t.Fatalf("lookup: %+v", r)
	}
	if r = w.Handle(context.Background(), localRequest("quota_read")); r.Quota == nil || r.Quota.LimitBytes != 1<<30 {
		t.Fatalf("quota_read: %+v", r)
	}
	if r = w.Handle(context.Background(), localRequest("access_read")); r.Access == nil || len(r.Access.Rows) != 1 || r.Access.Rows[0].ID != localSubject || r.Access.Rows[0].Source != SourceOperator || r.Access.Rows[0].State != StateJoined {
		t.Fatalf("access_read: %+v", r)
	}
	list := w.Handle(context.Background(), Request{Version: 1, Operation: "list", Provider: "github", ID: "0"})
	if list.Users == nil || len(*list.Users) != 1 || (*list.Users)[0].ID != localSubject {
		t.Fatalf("list: %+v", list)
	}
	if _, err := EncodeReply(list); err != nil {
		t.Fatal(err)
	}
	// Root dropping the subject from site.json denies it like anyone.
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":5,"ids":[]}`)
	put(t, w.Dir, "head.json", `{"version":1,"epoch":5,"generation":7}`)
	if r = w.Handle(context.Background(), localRequest("authorize")); r.Failure != Denied {
		t.Fatalf("revoked local subject: %+v", r)
	}
}

// State written before local subjects existed reads exactly as it did:
// every source, a revocation, a removal and a recorded companion.
func TestEarlierGitHubStateStillLoads(t *testing.T) {
	dir := fixture(t)
	put(t, dir, "allowlist.json", `{"version":1,"epoch":9,"ids":[{"id":"42"},{"id":"43","alternate":"carol"},{"id":"18446744073709551615"}],"runtime_admission":true,`+
		`"runtime":[{"id":"50","state":"admitted","login_hint":"dave","actor":"42","at":"2026-10-24T09:30:00Z"},{"id":"51","state":"withdrawn","login_hint":"erin","actor":"root","at":"2026-10-24T09:30:00Z"}],`+
		`"teams":[{"org_id":"900","org":"example","slug":"core","team_id":"901","actor":"42","at":"2026-10-24T09:30:00Z"}],`+
		`"members":[{"id":"60","login_hint":"frank","teams":["901"],"state":"member","at":"2026-10-24T09:30:00Z"}],`+
		`"revoked":["70"],`+
		`"removals":[{"id":"51","uid":1003,"username":"erin","due":"2026-11-24T09:30:00Z","actor":"42","at":"2026-10-24T09:30:00Z","stage":"closing"}]}`)
	put(t, dir, "bindings.json", `{"version":1,"generation":12,"bindings":[{"id":"42","uid":1001,"username":"alice","companion_uid":990},{"id":"50","uid":1002,"username":"dave"},{"id":"51","uid":1003,"username":"erin"},{"id":"70","uid":1004,"username":"gina"}]}`)
	a, l, err := readState(dir, uint32(os.Getuid()))
	if err != nil {
		t.Fatal(err)
	}
	if len(a.IDs) != 3 || a.IDs[1].Alternate != "carol" || len(a.Runtime) != 2 || len(a.Teams) != 1 || len(a.Members) != 1 || len(a.Revoked) != 1 || len(a.Removals) != 1 || len(l.Bindings) != 4 || l.Bindings[0].CompanionUID != 990 {
		t.Fatalf("state: %+v %+v", a, l)
	}
	for _, b := range l.Bindings {
		if i := b.identity(); i.Provider() != "github" || i.ID() != b.ID || !i.person() {
			t.Fatalf("identity of %s: %+v", b.ID, i)
		}
	}
	for id, uid := range map[string]uint32{"42": 1001, "50": 1002} {
		if r := result(t, dir, request("authorize", id, "")); r.Route == nil || r.Route.UID != uid || r.Generation != 12 || r.Epoch != 9 {
			t.Fatalf("authorize %s: %+v", id, r)
		}
	}
	if r := result(t, dir, request("authorize", "51", "")); r.Failure != Denied {
		t.Fatalf("withdrawn subject: %+v", r)
	}
}

func TestStateCarriesLocalSubjectsOnlyWhereTheyBelong(t *testing.T) {
	bound := `{"version":1,"generation":7,"bindings":[{"id":"42","uid":1001,"username":"alice"},{"id":"` + localSubject + `","uid":1002,"username":"owner","companion_uid":990}]}`
	for _, tc := range []struct {
		name, allow, bindings string
		ok                    bool
	}{
		{"operator and binding", `{"version":1,"epoch":4,"ids":[{"id":"42"},{"id":"` + localSubject + `"}]}`, bound, true},
		{"revoked", `{"version":1,"epoch":4,"ids":[{"id":"42"}],"revoked":["` + localSubject + `"]}`, bound, true},
		{"actor", `{"version":1,"epoch":4,"ids":[{"id":"42"}],"runtime":[{"id":"50","state":"admitted","login_hint":"dave","actor":"` + localSubject + `","at":"2026-10-24T09:30:00Z"}]}`, bound, true},
		{"duplicate", `{"version":1,"epoch":4,"ids":[{"id":"` + localSubject + `"},{"id":"` + localSubject + `"}]}`, bound, false},
		{"malformed", `{"version":1,"epoch":4,"ids":[{"id":"local:abc"}]}`, bound, false},
		{"qualified github", `{"version":1,"epoch":4,"ids":[{"id":"github:42"}]}`, bound, false},
		{"alternate", `{"version":1,"epoch":4,"ids":[{"id":"` + localSubject + `","alternate":"carol"}]}`, bound, false},
		{"runtime entry", `{"version":1,"epoch":4,"ids":[],"runtime":[{"id":"` + localSubject + `","state":"admitted","login_hint":"dave","actor":"42","at":"2026-10-24T09:30:00Z"}]}`, bound, false},
		{"team member", `{"version":1,"epoch":4,"ids":[],"members":[{"id":"` + localSubject + `","login_hint":"dave","teams":["901"],"state":"member","at":"2026-10-24T09:30:00Z"}]}`, bound, false},
		{"removal", `{"version":1,"epoch":4,"ids":[],"removals":[{"id":"` + localSubject + `","uid":1002,"username":"owner","due":"2026-11-24T09:30:00Z","actor":"42","at":"2026-10-24T09:30:00Z","stage":"closing"}]}`, bound, false},
		{"malformed binding", `{"version":1,"epoch":4,"ids":[]}`, `{"version":1,"generation":7,"bindings":[{"id":"local:ABCDEFGHIJKLMNOPQRSTUVWXYZ","uid":1002,"username":"owner"}]}`, false},
		{"duplicate binding", `{"version":1,"epoch":4,"ids":[]}`, `{"version":1,"generation":7,"bindings":[{"id":"` + localSubject + `","uid":1002,"username":"owner"},{"id":"` + localSubject + `","uid":1003,"username":"other"}]}`, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dir := fixture(t)
			put(t, dir, "allowlist.json", tc.allow)
			put(t, dir, "bindings.json", tc.bindings)
			_, l, err := readState(dir, uint32(os.Getuid()))
			if (err == nil) != tc.ok {
				t.Fatalf("readState: %v", err)
			}
			if tc.ok {
				if i := l.Bindings[1].identity(); i.Provider() != "local" || !i.person() {
					t.Fatalf("identity: %+v", i)
				}
			}
		})
	}
}

func TestOperatorDeclarationsCarryLocalSubjects(t *testing.T) {
	ids := []string{"42", localSubject}
	if !validAdmission(ids) || validAdmission([]string{"local:short"}) || validAdmission([]string{localSubject, localSubject}) {
		t.Fatal("admission list")
	}
	// An account name is what a GitHub person's first sign-in creates.
	if !validAccountNames(ids, map[string]string{"42": "carol"}) || validAccountNames(ids, map[string]string{localSubject: "carol"}) {
		t.Fatal("account names")
	}
	// The largest login-shell declaration of local subjects fits its file.
	subjects := []string{}
	for i := 0; i < MaxLoginShellSubjects; i++ {
		subjects = append(subjects, fmt.Sprintf("local:%s%s", strings.Repeat("a", 23), base32Triple(i)))
	}
	f := loginShellFile{Version: 1, Shell: "/" + strings.Repeat("s", 127), Subjects: subjects}
	b := marshal(f)
	if int64(len(b)) > fileLimit(loginShellState) || len(b) <= MaxMessage {
		t.Fatalf("declaration of %d bytes against a bound of %d", len(b), fileLimit(loginShellState))
	}
	if got, err := parseLoginShells(b); err != nil || len(got.Subjects) != MaxLoginShellSubjects || got.shellFor(subjects[5]) != f.Shell || got.shellFor("42") != nologin {
		t.Fatalf("parse: %v", err)
	}
}

// base32Triple is three sortable lowercase base32 characters for n.
func base32Triple(n int) string {
	const alphabet = "234567abcdefghijklmnopqrstuvwxyz"
	return string([]byte{alphabet[n/1024%32], alphabet[n/32%32], alphabet[n%32]})
}

// Full pages of the longest rows a local subject or actor can make still
// fit one broker frame.
func TestPagesOfLocalSubjectsFitFrame(t *testing.T) {
	local := func(i int) string { return "local:" + strings.Repeat("z", 23) + base32Triple(i) }
	teams := []string{}
	for i := 0; i < MaxTeams; i++ {
		teams = append(teams, "1234567890123456789"+string(rune('1'+i)))
	}
	// A row has a member record's teams or a removal, never both: scheduling
	// a removal drops the member record.
	rows, removals := []AccessRow{}, []AccessRow{}
	for i := 0; i < AccessPageSize; i++ {
		row := AccessRow{ID: "1234567890123456789" + string(rune('1'+i)), Source: SourceSiteAdmin, State: StateJoined, Username: strings.Repeat("u", 32), LoginHint: strings.Repeat("l", 39), Actor: local(i), At: "2026-10-24T09:00:00Z", TeamState: "member", Teams: teams}
		rows = append(rows, row)
		row.State, row.TeamState, row.Teams = StateWithdrawn, "", nil
		row.Removal = &RemovalState{Stage: RemovalRemoving, Due: "2026-10-24T09:00:00Z", Actor: local(i), At: "2026-10-24T09:00:00Z", Reason: RemovalFilesRemain}
		removals = append(removals, row)
	}
	access := Reply{Version: 1, Access: &AccessPage{Mode: "allowlist", RuntimeAdmission: true, Rows: rows}, Generation: 1 << 62, Epoch: 1 << 62, Next: "9999"}
	removing := Reply{Version: 1, Access: &AccessPage{Mode: "allowlist", RuntimeAdmission: true, Rows: removals}, Generation: 1 << 62, Epoch: 1 << 62, Next: "9999"}
	users := []BoundUser{}
	for i := 0; i < 30; i++ {
		users = append(users, BoundUser{ID: local(i), Username: strings.Repeat("u", 32)})
	}
	bound := Reply{Version: 1, Users: &users, Generation: 1 << 62, Epoch: 1 << 62, Next: "9999"}
	quotas := []QuotaRow{}
	for i := 0; i < QuotaPageSize; i++ {
		quotas = append(quotas, QuotaRow{BoundUser: BoundUser{ID: local(i), Username: strings.Repeat("u", 32)}, UsageBytes: 1 << 50, LimitBytes: 1 << 50})
	}
	quota := Reply{Version: 1, Quotas: &QuotaPage{Rows: quotas, CapacityBytes: 1 << 62, FreeBytes: 1 << 62}, Generation: 1 << 62, Epoch: 1 << 62, Next: "9999"}
	people := []LiveLimitPerson{}
	for i := 0; i < livelimits.MaxPeople; i++ {
		people = append(people, LiveLimitPerson{ID: local(i), Limit: livelimits.Max})
	}
	live := Reply{Version: 1, LiveLimits: &LiveLimitPage{Default: livelimits.Max, People: people}}
	for name, reply := range map[string]Reply{"access": access, "removals": removing, "users": bound, "quotas": quota, "live limits": live} {
		b, err := EncodeReply(reply)
		if err != nil {
			b, _ = json.Marshal(reply)
			t.Errorf("%s page of %d bytes: %v", name, len(b), err)
		}
		if name != "live limits" && len(b) > MaxMessage || len(b) > MaxReply {
			t.Errorf("%s page of %d bytes exceeds its frame", name, len(b))
		}
		t.Logf("%s page: %d bytes", name, len(b))
	}
}

// A fresh broker takes the largest admission list of local subjects, which
// is more than one protocol message.
func TestInitializationTakesFullLocalAdmission(t *testing.T) {
	p, owner, policy := installFixture(t)
	ids := []string{}
	for i := 0; i < 128; i++ {
		ids = append(ids, "local:"+strings.Repeat("a", 23)+base32Triple(i))
	}
	if _, e := initializeBroker(context.Background(), p, "broker", policy, ids, owner, nil); e != nil {
		t.Fatal(e)
	}
	a, l, e := readState(p+"/broker", owner)
	if e != nil || len(a.IDs) != 128 || len(l.Bindings) != 0 {
		t.Fatalf("state: %d ids, %v", len(a.IDs), e)
	}
	b, e := os.ReadFile(p + "/broker/allowlist.json")
	if e != nil || len(b) <= MaxMessage {
		t.Fatalf("admission file of %d bytes does not exercise the bound: %v", len(b), e)
	}
}
