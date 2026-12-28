//go:build linux

package provision

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Root's sign-in grant (ADR 0041): minted beside the broker's state,
// described, name-checked and redeemed on the gateway socket.

var grantClock = time.Date(2026, 12, 4, 9, 0, 0, 0, time.UTC)

func grantWriter(t *testing.T) (Writer, *fakeHost) {
	t.Helper()
	w, h := writerFixture(t)
	put(t, w.Dir, "broker.json", `{"version":1,"gateway_uid":31000,"gateway_gid":31000,"uid_min":2100,"uid_max":2102,"state_dir":"/var/lib/open-habitat/broker","admission":"allowlist"}`)
	w.Now = func() time.Time { return grantClock }
	return w, h
}

func mint(t *testing.T, w Writer, suggested string) SignInGrant {
	t.Helper()
	g, err := signInGrantAt(context.Background(), w.Dir, w.owner, suggested, "", w.Now(), false)
	if err != nil {
		t.Fatal(err)
	}
	return g
}

func grantRequest(op, secret string) Request {
	return Request{Version: 1, Operation: op, Provider: "github", ID: "0", Secret: secret}
}

func redeemSetup(w Writer, secret, id, name string) Reply {
	limit := uint64(1 << 30)
	return w.Handle(context.Background(), Request{Version: 1, Operation: OpGrantRedeem, Provider: "local", ID: id, Secret: secret, Candidate: name, DefaultLimitBytes: &limit})
}

func redeemRecovery(w Writer, secret, id string) Reply {
	return w.Handle(context.Background(), Request{Version: 1, Operation: OpGrantRedeem, Provider: "local", ID: id, Secret: secret})
}

func storedGrant(t *testing.T, w Writer) string {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(w.Dir, grantState))
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestSetupGrantCreatesTheOwner(t *testing.T) {
	w, h := grantWriter(t)
	g := mint(t, w, "admin")
	if g.Kind != GrantSetup || g.Suggested != "admin" || g.Replaced || g.Subject != "" || g.Expires != "2026-12-04T09:30:00Z" || !validGrantSecret(g.Secret) {
		t.Fatalf("minted: %+v", g)
	}
	// Only the hash is stored, in a private file.
	if stored := storedGrant(t, w); strings.Contains(stored, g.Secret) {
		t.Fatal("the grant file holds the secret")
	}
	if st, err := os.Stat(filepath.Join(w.Dir, grantState)); err != nil || st.Mode().Perm() != 0600 {
		t.Fatalf("grant file mode: %v %v", st, err)
	}
	d := w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret))
	if d.Grant == nil || d.Grant.Kind != GrantSetup || d.Grant.Suggested != "admin" || d.Grant.Expires != g.Expires || d.Grant.ID != "" || d.Grant.Redeemed {
		t.Fatalf("describe: %+v %+v", d, d.Grant)
	}
	// Describing, like a link previewer's fetch, uses nothing up.
	if d = w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)); d.Grant == nil {
		t.Fatalf("second describe: %+v", d)
	}
	r := redeemSetup(w, g.Secret, localSubject, "owner")
	if r.Failure != "" || r.Grant == nil || !r.Grant.Redeemed || r.Grant.Kind != GrantSetup || r.Grant.ID != localSubject || r.Grant.Username != "owner" || r.Route != nil {
		t.Fatalf("redeem: %+v %+v", r, r.Grant)
	}
	if _, err := EncodeReply(r); err != nil {
		t.Fatal(err)
	}
	// The account was made exactly as a first GitHub sign-in makes one,
	// under the local provider, and nothing was started.
	want := []hostCall{}
	for _, c := range provisionCalls(localSubject, "owner", 2100) {
		c.provider = "local"
		want = append(want, c)
	}
	assertCalls(t, h, want[:len(want)-1]...)
	if len(h.readyCalls) != 0 {
		t.Fatalf("redeem started a socket: %+v", h.readyCalls)
	}
	a, l, err := readState(w.Dir, w.owner)
	if err != nil || len(l.Bindings) != 1 || l.Bindings[0].ID != localSubject || l.Bindings[0].Username != "owner" || l.Bindings[0].UID != 2100 || l.Generation != 8 {
		t.Fatalf("ledger: %+v %v", l, err)
	}
	if len(a.Link) != 1 || a.Link[0].ID != localSubject || a.Link[0].At != "2026-12-04T09:00:00Z" || a.Epoch != 5 || !a.admits(localSubject) {
		t.Fatalf("admission: %+v", a)
	}
	if !fileAbsent(filepath.Join(w.Dir, "pending.json")) {
		t.Fatal("journal left")
	}
	// The owner now signs in through ensure like anyone, and is listed as
	// root's own.
	if e := w.Handle(context.Background(), localRequest("ensure")); e.Route == nil || e.Created || e.Route.Username != "owner" {
		t.Fatalf("ensure after redeem: %+v", e)
	}
	if row := w.Handle(context.Background(), localRequest("access_read")); row.Access == nil || len(row.Access.Rows) != 1 || row.Access.Rows[0].Source != SourceOperator || row.Access.Rows[0].State != StateJoined || row.Access.Rows[0].Username != "owner" {
		t.Fatalf("access_read: %+v", row)
	}
	if list := w.Handle(context.Background(), Request{Version: 1, Operation: "access_list", Provider: "github", ID: "0"}); list.Access == nil || len(list.Access.Rows) != 2 {
		t.Fatalf("access_list: %+v", list.Access)
	}
}

func TestGrantIsSingleUse(t *testing.T) {
	w, _ := grantWriter(t)
	g := mint(t, w, "")
	if r := redeemSetup(w, g.Secret, localSubject, "owner"); r.Grant == nil {
		t.Fatalf("redeem: %+v", r)
	}
	for _, r := range []Reply{
		w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)),
		redeemSetup(w, g.Secret, localSubject2, "second"),
		redeemSetup(w, g.Secret, localSubject, "owner"),
	} {
		if r.Failure != GrantUsed {
			t.Fatalf("used grant: %+v", r)
		}
	}
	if _, l, _ := readState(w.Dir, w.owner); len(l.Bindings) != 1 {
		t.Fatalf("a used grant bound someone: %+v", l)
	}
	// A broker that stopped after committing the owner and before recording
	// the use left a grant that still looks unused. The owner spends it.
	fresh := mint(t, w, "")
	if fresh.Kind != GrantRecovery {
		t.Fatalf("grant after setup: %+v", fresh)
	}
	stale := grantFile{Version: 1, Kind: GrantSetup, Hash: grantHash(make([]byte, grantSecretBytes)), Created: "2026-12-04T09:00:00Z", Expires: "2026-12-04T09:30:00Z"}
	put(t, w.Dir, grantState, string(marshal(stale)))
	zero := strings.Repeat("A", 43)
	if r := redeemSetup(w, zero, localSubject2, "second"); r.Failure != GrantUsed {
		t.Fatalf("setup grant beside an owner: %+v", r)
	}
}

func TestGrantExpires(t *testing.T) {
	w, h := grantWriter(t)
	g := mint(t, w, "")
	w.Now = func() time.Time { return grantClock.Add(GrantLifetime - time.Second) }
	if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)); r.Grant == nil {
		t.Fatalf("a second before expiry: %+v", r)
	}
	w.Now = func() time.Time { return grantClock.Add(GrantLifetime) }
	for _, r := range []Reply{
		w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)),
		w.Handle(context.Background(), Request{Version: 1, Operation: OpGrantNameCheck, Provider: "github", ID: "0", Secret: g.Secret, Candidate: "owner"}),
		redeemSetup(w, g.Secret, localSubject, "owner"),
	} {
		if r.Failure != GrantExpired {
			t.Fatalf("expired grant: %+v", r)
		}
	}
	assertCalls(t, h)
	if h.nameProbes != 0 {
		t.Fatal("an expired grant probed the host")
	}
}

func TestNewGrantReplacesTheUnusedOne(t *testing.T) {
	w, _ := grantWriter(t)
	first := mint(t, w, "")
	second := mint(t, w, "")
	if !second.Replaced || second.Secret == first.Secret {
		t.Fatalf("second: %+v", second)
	}
	if r := redeemSetup(w, first.Secret, localSubject, "owner"); r.Failure != GrantInvalid {
		t.Fatalf("replaced grant: %+v", r)
	}
	if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, second.Secret)); r.Grant == nil {
		t.Fatalf("live grant: %+v", r)
	}
	// An expired or used grant is not "replaced": nothing live went away.
	later := grantClock.Add(time.Hour)
	third, err := signInGrantAt(context.Background(), w.Dir, w.owner, "", "", later, false)
	if err != nil || third.Replaced {
		t.Fatalf("third: %+v %v", third, err)
	}
	// A staging file from an interrupted grant write blocks neither the
	// next link nor the broker.
	put(t, w.Dir, grantState+".next", `{"half":`)
	if _, err = signInGrantAt(context.Background(), w.Dir, w.owner, "", "", later, false); err != nil {
		t.Fatal(err)
	}
	if r := handle(w, "authorize", "42", ""); r.Failure != Denied {
		t.Fatalf("broker after grant staging: %+v", r)
	}
}

// Nobody without the secret learns anything, whatever the grant's state.
func TestGrantNeedsItsSecret(t *testing.T) {
	w, h := grantWriter(t)
	other := strings.Repeat("B", 42) + "A"
	check := func(stage string) {
		t.Helper()
		for _, r := range []Reply{
			w.Handle(context.Background(), grantRequest(OpGrantDescribe, other)),
			w.Handle(context.Background(), Request{Version: 1, Operation: OpGrantNameCheck, Provider: "github", ID: "0", Secret: other, Candidate: "root"}),
			redeemSetup(w, other, localSubject, "owner"),
			redeemRecovery(w, other, localSubject),
		} {
			if r.Failure != GrantInvalid || r.Grant != nil || r.Name != "" {
				t.Fatalf("%s: %+v", stage, r)
			}
		}
		if h.nameProbes != 0 {
			t.Fatalf("%s: probed the host without a grant", stage)
		}
	}
	// Root's publication is one epoch ahead of what the broker has
	// observed; a caller without the secret does not make it record that.
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":5,"ids":[{"id":"42"}]}`)
	headBefore, _ := os.ReadFile(filepath.Join(w.Dir, "head.json"))
	defer func() {
		if now, _ := os.ReadFile(filepath.Join(w.Dir, "head.json")); string(now) != string(headBefore) {
			t.Errorf("a request without the secret wrote the watermark: %s", now)
		}
	}()
	check("no grant")
	g := mint(t, w, "admin")
	check("live grant")
	w.Now = func() time.Time { return grantClock.Add(time.Hour) }
	check("expired grant")
	w.Now = func() time.Time { return grantClock }
	put(t, w.Dir, grantState, `{"version":1,"hash":"zz"}`)
	if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)); r.Failure != GrantInvalid {
		t.Fatalf("unreadable grant: %+v", r)
	}
	assertCalls(t, h)
}

func TestGrantNameCheck(t *testing.T) {
	w, h := grantWriter(t)
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[{"id":"42","alternate":"reserved"}]}`)
	put(t, w.Dir, "bindings.json", `{"version":1,"generation":7,"bindings":[{"id":"7","uid":2101,"username":"bound"}]}`)
	h.occupied["admin"], h.occupied["admin-habitat"], h.occupied["bound"], h.uids[2101] = true, true, true, true
	g := mint(t, w, "admin")
	check := func(name string) *NameCheck {
		t.Helper()
		r := w.Handle(context.Background(), Request{Version: 1, Operation: OpGrantNameCheck, Provider: "github", ID: "0", Secret: g.Secret, Candidate: name})
		if r.Grant == nil || r.Grant.Name == nil {
			t.Fatalf("name check %q: %+v", name, r)
		}
		if _, err := EncodeReply(r); err != nil {
			t.Fatalf("name check %q does not encode: %+v", name, r.Grant.Name)
		}
		return r.Grant.Name
	}
	for name, want := range map[string]string{
		"owner":                 NameFree,
		"admin":                 NameTaken, // a host account
		"bound":                 NameTaken, // another person's account
		"bound-secrets":         NameInvalid,
		"reserved":              NameTaken, // an operator's declared name
		"Owner":                 NameInvalid,
		"0wner":                 NameInvalid,
		"a b":                   NameInvalid,
		"x-secrets":             NameInvalid,
		strings.Repeat("a", 33): NameInvalid,
	} {
		if got := check(name); got.State != want || want != NameTaken && len(got.Alternatives) != 0 {
			t.Errorf("%q: %+v, want %s", name, got, want)
		}
	}
	// Alternatives are free names only, <name>-habitat first when it is.
	if got := check("admin"); len(got.Alternatives) != 2 || got.Alternatives[0] != "admin-web" || got.Alternatives[1] != "admin2" {
		t.Errorf("admin alternatives: %+v", got)
	}
	if got := check("bound"); len(got.Alternatives) != 2 || got.Alternatives[0] != "bound-habitat" || got.Alternatives[1] != "bound-web" {
		t.Errorf("bound alternatives: %+v", got)
	}
	// A name too long to extend has none.
	long := strings.Repeat("a", 32)
	h.occupied[long] = true
	if got := check(long); got.State != NameTaken || len(got.Alternatives) != 0 {
		t.Errorf("long: %+v", got)
	}
	assertCalls(t, h)
}

// A refused redemption changes nothing and leaves the link usable; a taken
// name is never adopted.
func TestRefusedRedemptionKeepsTheGrant(t *testing.T) {
	w, h := grantWriter(t)
	put(t, w.Dir, "bindings.json", `{"version":1,"generation":7,"bindings":[{"id":"7","uid":2101,"username":"bound"}]}`)
	h.occupied["admin"], h.occupied["bound"], h.uids[2101] = true, true, true
	g := mint(t, w, "admin")
	before := storedGrant(t, w)
	allow, _ := os.ReadFile(filepath.Join(w.Dir, "allowlist.json"))
	for _, name := range []string{"admin", "bound", "bound-secrets"} {
		r := redeemSetup(w, g.Secret, localSubject, name)
		if name == "bound-secrets" {
			// Not an account name at all: the request is refused as one.
			if r.Failure != Invalid {
				t.Fatalf("%s: %+v", name, r)
			}
			continue
		}
		if r.Failure != NameCollision || r.Name != name || r.Grant != nil {
			t.Fatalf("%s: %+v", name, r)
		}
		if _, err := EncodeReply(r); err != nil {
			t.Fatal(err)
		}
	}
	// Under user quotas an account needs its limit.
	if r := w.Handle(context.Background(), Request{Version: 1, Operation: OpGrantRedeem, Provider: "local", ID: localSubject, Secret: g.Secret, Candidate: "owner"}); r.Failure != Invalid {
		t.Fatalf("no limit: %+v", r)
	}
	assertCalls(t, h)
	if now, _ := os.ReadFile(filepath.Join(w.Dir, "allowlist.json")); string(now) != string(allow) {
		t.Fatalf("a refused redemption changed admission: %s", now)
	}
	if storedGrant(t, w) != before || !fileAbsent(filepath.Join(w.Dir, "pending.json")) {
		t.Fatal("a refused redemption changed the grant or left a journal")
	}
	if _, l, _ := readState(w.Dir, w.owner); len(l.Bindings) != 1 {
		t.Fatalf("ledger: %+v", l)
	}
	// Neither does a full identity pool or a filesystem without quotas,
	// which are found before admission is written.
	for n := uint32(2100); n <= 2102; n++ {
		h.uids[n] = true
	}
	if r := redeemSetup(w, g.Secret, localSubject, "owner"); r.Failure != UIDsExhausted {
		t.Fatalf("full pool: %+v", r)
	}
	h.uids = map[uint32]bool{2101: true}
	w.QuotaEnabled = func() error { return ErrInvalid }
	if r := redeemSetup(w, g.Secret, localSubject, "owner"); r.Failure != StateUnavailable {
		t.Fatalf("no quota support: %+v", r)
	}
	w.QuotaEnabled = func() error { return nil }
	assertCalls(t, h)
	if now, _ := os.ReadFile(filepath.Join(w.Dir, "allowlist.json")); string(now) != string(allow) || storedGrant(t, w) != before {
		t.Fatalf("a refused redemption changed admission or the grant: %s", now)
	}
	// A subject that already has an account is not this grant's to bind.
	put(t, w.Dir, "bindings.json", `{"version":1,"generation":7,"bindings":[{"id":"`+localSubject2+`","uid":2101,"username":"bound"}]}`)
	if r := redeemSetup(w, g.Secret, localSubject2, "owner"); r.Failure != Denied {
		t.Fatalf("bound subject: %+v", r)
	}
	put(t, w.Dir, "bindings.json", `{"version":1,"generation":7,"bindings":[{"id":"7","uid":2101,"username":"bound"}]}`)
	// The same link then works with a free name.
	if r := redeemSetup(w, g.Secret, localSubject, "owner"); r.Grant == nil || !r.Grant.Redeemed {
		t.Fatalf("redeem after refusals: %+v", r)
	}
	if _, l, _ := readState(w.Dir, w.owner); len(l.Bindings) != 2 || l.Bindings[1].Username != "owner" || l.Bindings[1].UID != 2100 {
		t.Fatalf("ledger: %+v", l)
	}
}

// A setup that stops while the account is being made leaves the journal
// that closes the broker, as an interrupted first sign-in does, and an
// admission entry that admits nobody.
func TestInterruptedSetupLeavesNoOwner(t *testing.T) {
	w, h := grantWriter(t)
	g := mint(t, w, "")
	h.fail = "home"
	if r := redeemSetup(w, g.Secret, localSubject, "owner"); r.Failure != Drift {
		t.Fatalf("failed step: %+v", r)
	}
	if fileAbsent(filepath.Join(w.Dir, "pending.json")) {
		t.Fatal("no journal")
	}
	if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)); r.Failure != StateUnavailable {
		t.Fatalf("grant beside a journal: %+v", r)
	}
	if _, err := signInGrantAt(context.Background(), w.Dir, w.owner, "", "", grantClock, false); err == nil {
		t.Fatal("minted beside a journal")
	}
	// Once the operator has reconciled the host and removed the journal,
	// the entry without a binding admits and routes nobody, the grant is
	// unused, and the next link is a setup link again.
	if err := os.Remove(filepath.Join(w.Dir, "pending.json")); err != nil {
		t.Fatal(err)
	}
	h.fail = ""
	delete(h.occupied, "owner")
	delete(h.uids, 2100)
	a := allowState(t, w.Dir)
	if len(a.Link) != 1 || a.Link[0].ID != localSubject || a.owner(ledgerFile{}) != nil {
		t.Fatalf("admission: %+v", a)
	}
	for _, op := range []string{"ensure", "authorize", "lookup"} {
		if r := w.Handle(context.Background(), localRequest(op)); r.Failure != Denied {
			t.Fatalf("%s of an unbound link entry: %+v", op, r)
		}
	}
	if row := w.Handle(context.Background(), localRequest("access_read")); row.Access == nil || len(row.Access.Rows) != 0 {
		t.Fatalf("row for an unbound link entry: %+v", row.Access)
	}
	if again := mint(t, w, ""); again.Kind != GrantSetup {
		t.Fatalf("grant after an unfinished setup: %+v", again)
	} else if r := redeemSetup(w, again.Secret, localSubject2, "owner"); r.Grant == nil {
		t.Fatalf("second setup: %+v", r)
	}
	// The unfinished entry is gone; the owner is the one who finished.
	a = allowState(t, w.Dir)
	if len(a.Link) != 1 || a.Link[0].ID != localSubject2 {
		t.Fatalf("admission after the second setup: %+v", a)
	}
}

// Recovery is only for the owner's committed, admitted binding. It creates
// and renames nothing.
func TestRecoveryGrant(t *testing.T) {
	w, h := grantWriter(t)
	setup := mint(t, w, "")
	if r := redeemSetup(w, setup.Secret, localSubject, "owner"); r.Grant == nil {
		t.Fatalf("setup: %+v", r)
	}
	calls, probes := len(h.calls), h.nameProbes
	state := func() string {
		a, _ := os.ReadFile(filepath.Join(w.Dir, "allowlist.json"))
		l, _ := os.ReadFile(filepath.Join(w.Dir, "bindings.json"))
		return string(a) + string(l)
	}
	before := state()
	g := mint(t, w, "ignored")
	if g.Kind != GrantRecovery || g.Subject != localSubject || g.Account != "owner" || g.Suggested != "" {
		t.Fatalf("minted: %+v", g)
	}
	d := w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret))
	if d.Grant == nil || d.Grant.Kind != GrantRecovery || d.Grant.ID != localSubject || d.Grant.Username != "owner" || d.Grant.Suggested != "" {
		t.Fatalf("describe: %+v %+v", d, d.Grant)
	}
	// It names its account: another subject, a name or a limit is refused
	// and uses nothing up.
	if r := redeemRecovery(w, g.Secret, localSubject2); r.Failure != Denied {
		t.Fatalf("other subject: %+v", r)
	}
	if r := redeemSetup(w, g.Secret, localSubject, "renamed"); r.Failure != Invalid {
		t.Fatalf("recovery with a name: %+v", r)
	}
	if r := w.Handle(context.Background(), Request{Version: 1, Operation: OpGrantNameCheck, Provider: "github", ID: "0", Secret: g.Secret, Candidate: "renamed"}); r.Failure != Invalid {
		t.Fatalf("name check of a recovery grant: %+v", r)
	}
	r := redeemRecovery(w, g.Secret, localSubject)
	if r.Grant == nil || !r.Grant.Redeemed || r.Grant.Kind != GrantRecovery || r.Grant.ID != localSubject || r.Grant.Username != "owner" {
		t.Fatalf("redeem: %+v %+v", r, r.Grant)
	}
	if _, err := EncodeReply(r); err != nil {
		t.Fatal(err)
	}
	if r = redeemRecovery(w, g.Secret, localSubject); r.Failure != GrantUsed {
		t.Fatalf("second redeem: %+v", r)
	}
	if state() != before || len(h.calls) != calls || h.nameProbes != probes {
		t.Fatalf("recovery changed the host or the ledger: %+v", h.calls[calls:])
	}

	// A grant minted for a binding that is no longer the committed,
	// admitted one recovers nothing: admission ended, ...
	g = mint(t, w, "")
	a := allowState(t, w.Dir)
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":`+uintString(a.Epoch+1)+`,"ids":[{"id":"42"}]}`)
	put(t, w.Dir, "head.json", `{"version":1,"epoch":`+uintString(a.Epoch+1)+`,"generation":8}`)
	for _, reply := range []Reply{w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)), redeemRecovery(w, g.Secret, localSubject)} {
		if reply.Failure != GrantInvalid {
			t.Fatalf("recovery of an unadmitted binding: %+v", reply)
		}
	}
	// ... and with no owner the next link sets one up instead.
	if next := mint(t, w, ""); next.Kind != GrantSetup {
		t.Fatalf("grant with no owner: %+v", next)
	}
	// ... or the account under another name (which the broker never does).
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":`+uintString(a.Epoch+2)+`,"ids":[],"link":[{"id":"`+localSubject+`","at":"2026-12-04T09:00:00Z"}]}`)
	put(t, w.Dir, "head.json", `{"version":1,"epoch":`+uintString(a.Epoch+2)+`,"generation":8}`)
	g = mint(t, w, "")
	if g.Kind != GrantRecovery {
		t.Fatalf("minted: %+v", g)
	}
	put(t, w.Dir, "bindings.json", `{"version":1,"generation":8,"bindings":[{"id":"`+localSubject+`","uid":2100,"username":"other"}]}`)
	if reply := redeemRecovery(w, g.Secret, localSubject); reply.Failure != GrantInvalid {
		t.Fatalf("recovery of a renamed binding: %+v", reply)
	}
	// An owner outside the identity pool gets no link at all.
	put(t, w.Dir, "bindings.json", `{"version":1,"generation":8,"bindings":[{"id":"`+localSubject+`","uid":5000,"username":"owner"}]}`)
	if _, err := signInGrantAt(context.Background(), w.Dir, w.owner, "", "", grantClock, false); err != ErrGrantOwnerDrift {
		t.Fatalf("mint for a drifted owner: %v", err)
	}
}

func uintString(n uint64) string { return string(marshal(n)) }

// Host apply publishes the operator source and carries the link source
// over, so the owner stays admitted through any site.json change.
func TestHostPublicationKeepsTheLinkSource(t *testing.T) {
	p, owner, policy := installFixture(t)
	ctx := context.Background()
	if _, e := initializeBroker(ctx, p, "broker", policy, []string{"123"}, owner, nil); e != nil {
		t.Fatal(e)
	}
	dir := filepath.Join(p, "broker")
	put(t, dir, "allowlist.json", `{"version":1,"epoch":2,"ids":[{"id":"123"}],"link":[{"id":"`+localSubject+`","at":"2026-12-04T09:00:00Z"}]}`)
	put(t, dir, "bindings.json", `{"version":1,"generation":2,"bindings":[{"id":"`+localSubject+`","uid":32000,"username":"owner"}]}`)
	put(t, dir, "head.json", `{"version":1,"epoch":2,"generation":2}`)
	g, e := signInGrantAt(ctx, dir, owner, "", "", grantClock, false)
	if e != nil || g.Kind != GrantRecovery {
		t.Fatalf("%+v %v", g, e)
	}
	s, e := inspectInstallation(ctx, dir, owner)
	if e != nil || !s.Admits(localSubject) || !s.RuntimeAdmits(localSubject) || len(s.Link) != 1 || s.Link[0].Account != "owner" || s.Link[0].At != "2026-12-04T09:00:00Z" {
		t.Fatalf("%+v %v", s, e)
	}
	// What root may read of the grant: never its hash.
	if s.SignInGrant == nil || s.SignInGrant.Kind != GrantRecovery || s.SignInGrant.Account != "owner" || s.SignInGrant.Expires != g.Expires || s.SignInGrant.Redeemed != "" {
		t.Fatalf("grant state: %+v", s.SignInGrant)
	}
	n, e := publishAdmission(ctx, dir, owner, s.Token, []string{"456"}, nil, true, false)
	if e != nil {
		t.Fatal(e)
	}
	if !n.Admits(localSubject) || n.Admits("123") || len(n.Link) != 1 || n.Link[0].ID != localSubject || n.Epoch != 3 {
		t.Fatalf("publication changed the link source: %+v", n)
	}
	a := allowState(t, dir)
	if len(a.Link) != 1 || len(a.Revoked) != 0 || !a.admits(localSubject) {
		t.Fatalf("published file: %+v", a)
	}
	// The grant is not part of what host apply compares or publishes.
	if n.SignInGrant == nil || n.SignInGrant.Created != g.Created {
		t.Fatalf("publication touched the grant: %+v", n.SignInGrant)
	}
	put(t, dir, "head.json", `{"version":1,"epoch":3,"generation":2}`)
	if n, e = inspectInstallation(ctx, dir, owner); e != nil {
		t.Fatal(e)
	}
	again, e := signInGrantAt(ctx, dir, owner, "", "", grantClock.Add(time.Minute), false)
	if e != nil {
		t.Fatal(e)
	}
	if now, e := inspectInstallation(ctx, dir, owner); e != nil || now.Token != n.Token || now.SignInGrant.Created != again.Created {
		t.Fatalf("a new grant changed the publication token: %v", e)
	}
	// Root listing the owner in site.json and taking them out again leaves
	// the link source admitting them.
	n, e = publishAdmission(ctx, dir, owner, n.Token, []string{localSubject}, nil, true, false)
	if e != nil {
		t.Fatal(e)
	}
	put(t, dir, "head.json", `{"version":1,"epoch":4,"generation":2}`)
	n, _ = inspectInstallation(ctx, dir, owner)
	if n, e = publishAdmission(ctx, dir, owner, n.Token, []string{}, nil, true, false); e != nil || !n.Admits(localSubject) {
		t.Fatalf("%+v %v", n, e)
	}
	if a = allowState(t, dir); len(a.Revoked) != 0 {
		t.Fatalf("the owner was recorded as revoked: %+v", a)
	}
}

func TestGrantProtocol(t *testing.T) {
	secret := strings.Repeat("A", 43)
	for _, input := range []string{
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0","secret":"` + secret + `"}`,
		`{"version":1,"operation":"grant_name_check","provider":"github","id":"0","secret":"` + secret + `","candidate":"Not A Name"}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `"}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","candidate":"owner"}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","candidate":"owner","default_limit_bytes":1073741824}`,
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
		// Every grant operation carries a whole secret in its one encoding.
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0"}`,
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0","secret":""}`,
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0","secret":"` + secret[:42] + `"}`,
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0","secret":"` + secret + `="}`,
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0","secret":"` + secret[:42] + `B"}`,
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0","secret":"` + secret[:42] + `+"}`,
		// Describe and name check name nobody.
		`{"version":1,"operation":"grant_describe","provider":"local","id":"` + localSubject + `","secret":"` + secret + `"}`,
		`{"version":1,"operation":"grant_describe","provider":"github","id":"0","secret":"` + secret + `","candidate":"owner"}`,
		`{"version":1,"operation":"grant_name_check","provider":"github","id":"0","secret":"` + secret + `"}`,
		`{"version":1,"operation":"grant_name_check","provider":"github","id":"0","secret":"` + secret + `","candidate":""}`,
		`{"version":1,"operation":"grant_name_check","provider":"github","id":"0","secret":"` + secret + `","candidate":"` + strings.Repeat("a", 65) + `"}`,
		`{"version":1,"operation":"grant_name_check","provider":"github","id":"0","secret":"` + secret + `","candidate":"a","default_limit_bytes":1073741824}`,
		// Redeem binds a local subject only, under an account name.
		`{"version":1,"operation":"grant_redeem","provider":"github","id":"42","secret":"` + secret + `","candidate":"owner"}`,
		`{"version":1,"operation":"grant_redeem","provider":"github","id":"` + localSubject + `","secret":"` + secret + `"}`,
		`{"version":1,"operation":"grant_redeem","provider":"github","id":"0","secret":"` + secret + `"}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","candidate":"Owner"}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","candidate":"owner-secrets"}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","default_limit_bytes":1073741824}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","candidate":"owner","default_limit_bytes":5}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","actor":"root"}`,
		`{"version":1,"operation":"grant_redeem","provider":"local","id":"` + localSubject + `","secret":"` + secret + `","login_hint":"a"}`,
		// No other operation takes a secret.
		`{"version":1,"operation":"ensure","provider":"local","id":"` + localSubject + `","secret":"` + secret + `"}`,
		`{"version":1,"operation":"authorize","provider":"github","id":"42","secret":"` + secret + `"}`,
		`{"version":1,"operation":"access_list","provider":"github","id":"0","secret":"` + secret + `"}`,
		`{"version":1,"operation":"removal_cancel","provider":"github","id":"50","actor":"root","secret":"` + secret + `"}`,
		`{"version":1,"operation":"live_limit_list","provider":"github","id":"0","secret":"` + secret + `"}`,
	} {
		if _, err := ParseRequest([]byte(input)); err == nil {
			t.Errorf("accepted %s", input)
		}
	}
	for _, input := range []string{
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z"}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","suggested":"admin","name":{"state":"taken","alternatives":["admin-habitat","admin-web"]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","name":{"state":"free","alternatives":[]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","id":"` + localSubject + `","username":"owner","redeemed":true}}`,
		`{"version":1,"grant":{"kind":"recovery","expires":"2026-12-04T09:30:00Z","id":"` + localSubject + `","username":"owner"}}`,
		`{"version":1,"grant":{"kind":"recovery","expires":"2026-12-04T09:30:00Z","id":"` + localSubject + `","username":"owner","redeemed":true}}`,
		`{"version":1,"failure":"grant_invalid"}`,
		`{"version":1,"failure":"grant_expired"}`,
		`{"version":1,"failure":"grant_used"}`,
	} {
		if _, err := ParseReply([]byte(input)); err != nil {
			t.Errorf("refused reply %s", input)
		}
	}
	for _, input := range []string{
		`{"version":1,"grant":null}`,
		`{"version":1,"grant":{"kind":"other","expires":"2026-12-04T09:30:00Z"}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"soon"}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","hash":"00"}}`,
		// A grant names an account exactly when it is for one.
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","id":"` + localSubject + `","username":"owner"}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","redeemed":true}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","redeemed":false}}`,
		`{"version":1,"grant":{"kind":"recovery","expires":"2026-12-04T09:30:00Z"}}`,
		`{"version":1,"grant":{"kind":"recovery","expires":"2026-12-04T09:30:00Z","id":"42","username":"owner"}}`,
		`{"version":1,"grant":{"kind":"recovery","expires":"2026-12-04T09:30:00Z","id":"` + localSubject + `","username":"owner-secrets"}}`,
		`{"version":1,"grant":{"kind":"recovery","expires":"2026-12-04T09:30:00Z","id":"` + localSubject + `","username":"owner","suggested":"admin"}}`,
		`{"version":1,"grant":{"kind":"recovery","expires":"2026-12-04T09:30:00Z","id":"` + localSubject + `","username":"owner","name":{"state":"free","alternatives":[]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","suggested":"Not A Name"}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","name":{"state":"maybe","alternatives":[]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","name":{"state":"free","alternatives":["owner2"]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","name":{"state":"taken","alternatives":["a","b","c"]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","name":{"state":"taken","alternatives":["a","a"]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","name":{"state":"taken","alternatives":["A"]}}}`,
		`{"version":1,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z","name":{"state":"taken"}}}`,
		// A grant reply is nothing else, and a failure carries no grant.
		`{"version":1,"generation":8,"epoch":4,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z"}}`,
		`{"version":1,"route":{"uid":2100,"username":"owner","socket":"/run/open-habitat/users/owner/daemon.sock"},"generation":8,"epoch":4,"grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z"}}`,
		`{"version":1,"failure":"grant_used","grant":{"kind":"setup","expires":"2026-12-04T09:30:00Z"}}`,
		`{"version":1,"failure":"grant_secret"}`,
	} {
		if _, err := ParseReply([]byte(input)); err == nil {
			t.Errorf("accepted reply %s", input)
		}
	}
}

// State written before the link source existed loads as it did, and a link
// entry is a local subject, once.
func TestLinkSourceState(t *testing.T) {
	w, _ := grantWriter(t)
	for _, bad := range []string{
		`[{"id":"42","at":"2026-12-04T09:00:00Z"}]`,
		`[{"id":"` + localSubject + `","at":"yesterday"}]`,
		`[{"id":"` + localSubject + `"}]`,
		`[{"id":"` + localSubject + `","at":"2026-12-04T09:00:00Z","actor":"root"}]`,
		`[{"id":"` + localSubject + `","at":"2026-12-04T09:00:00Z"},{"id":"` + localSubject + `","at":"2026-12-04T09:00:00Z"}]`,
		`{}`,
	} {
		put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[],"link":`+bad+`}`)
		if _, _, err := readState(w.Dir, w.owner); err == nil {
			t.Errorf("accepted link %s", bad)
		}
		if r := handle(w, "authorize", "42", ""); r.Failure != StateUnavailable {
			t.Errorf("served beside link %s: %+v", bad, r)
		}
	}
	put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[{"id":"42"}]}`)
	if a, _, err := readState(w.Dir, w.owner); err != nil || a.Link != nil || a.owner(ledgerFile{}) != nil {
		t.Fatalf("%+v %v", a, err)
	}
}

// A preview says what the next link would be and writes nothing.
func TestGrantPreview(t *testing.T) {
	w, _ := grantWriter(t)
	p, err := signInGrantAt(context.Background(), w.Dir, w.owner, "admin", "", grantClock, true)
	if err != nil || p.Kind != GrantSetup || p.Suggested != "admin" || p.Secret != "" || p.Replaced || !fileAbsent(filepath.Join(w.Dir, grantState)) {
		t.Fatalf("%+v %v", p, err)
	}
	// Root is never a person's own name, so it is no suggestion.
	if p, err = signInGrantAt(context.Background(), w.Dir, w.owner, "root", "", grantClock, true); err != nil || p.Suggested != "" {
		t.Fatalf("%+v %v", p, err)
	}
	if g := mint(t, w, "root"); g.Suggested != "" {
		t.Fatalf("%+v", g)
	}
	g := mint(t, w, "admin")
	before := storedGrant(t, w)
	if p, err = signInGrantAt(context.Background(), w.Dir, w.owner, "admin", "", grantClock, true); err != nil || !p.Replaced || p.Secret != "" || storedGrant(t, w) != before {
		t.Fatalf("%+v %v", p, err)
	}
	if r := redeemSetup(w, g.Secret, localSubject, "owner"); r.Grant == nil {
		t.Fatalf("redeem: %+v", r)
	}
	if p, err = signInGrantAt(context.Background(), w.Dir, w.owner, "admin", "", grantClock, true); err != nil || p.Kind != GrantRecovery || p.Account != "owner" || p.Replaced || p.Suggested != "" {
		t.Fatalf("%+v %v", p, err)
	}
}

// A broker that stopped after writing the admission entry and before the
// account's journal left an entry that admits nobody and a grant that still
// works: for the same subject without another admission write, for another
// by replacing the entry.
func TestSetupResumesAfterAStopBeforeTheJournal(t *testing.T) {
	for _, subject := range []string{localSubject, localSubject2} {
		w, _ := grantWriter(t)
		g := mint(t, w, "")
		put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":5,"ids":[{"id":"42"}],"link":[{"id":"`+localSubject+`","at":"2026-12-04T08:59:00Z"}]}`)
		put(t, w.Dir, "head.json", `{"version":1,"epoch":5,"generation":7}`)
		if d := w.Handle(context.Background(), grantRequest(OpGrantDescribe, g.Secret)); d.Grant == nil || d.Grant.Kind != GrantSetup {
			t.Fatalf("describe beside an unfinished entry: %+v", d)
		}
		if again := mint(t, w, ""); again.Kind != GrantSetup {
			t.Fatalf("mint beside an unfinished entry: %+v", again)
		} else {
			g = again
		}
		if r := redeemSetup(w, g.Secret, subject, "owner"); r.Grant == nil || r.Grant.ID != subject {
			t.Fatalf("redeem: %+v", r)
		}
		a, l, err := readState(w.Dir, w.owner)
		if err != nil || len(a.Link) != 1 || a.Link[0].ID != subject || len(l.Bindings) != 1 || l.Bindings[0].ID != subject {
			t.Fatalf("%+v %+v %v", a, l, err)
		}
		if same := subject == localSubject; same != (a.Epoch == 5) || same != (a.Link[0].At == "2026-12-04T08:59:00Z") {
			t.Fatalf("admission write for %s: %+v", subject, a)
		}
	}
}
