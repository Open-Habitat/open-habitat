//go:build linux

package provision

import (
	"bytes"
	"context"
	"log/slog"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func inviteGuest(t *testing.T, w Writer, id, name string) {
	t.Helper()
	invitation := mintInvite(t, w, InviteRequest{})
	if r := redeemSetup(w, invitation.Secret, id, name); r.Grant == nil || r.Grant.ID != id || r.Grant.Username != name {
		t.Fatalf("invitee setup: %v", r.Failure)
	}
}

func namedLink(w Writer, name string, dry bool) (SignInGrant, error) {
	return signInGrantAt(context.Background(), w.Dir, w.owner, "", name, w.Now(), dry)
}

func mustNamedLink(t *testing.T, w Writer, name string) SignInGrant {
	t.Helper()
	g, err := namedLink(w, name, false)
	if err != nil || g.Kind != GrantRecovery || g.Account != name || !validGrantSecret(g.Secret) {
		t.Fatalf("named link for %s: %v", name, err)
	}
	return g
}

func TestInviteeRecoveryIsBoundSingleUseAndIndependent(t *testing.T) {
	w, h := inviteWriter(t, true)
	const otherID = "local:bbbbbbbbbbbbbbbbbbbbbbbbba"
	inviteGuest(t, w, localSubject2, "example-guest")
	inviteGuest(t, w, otherID, "example-other")
	invite := mintInvite(t, w, InviteRequest{})
	owner := mint(t, w, "")
	first := mustNamedLink(t, w, "example-guest")
	other := mustNamedLink(t, w, "example-other")
	if first.Replaced || other.Replaced || first.Subject != localSubject2 || other.Subject != otherID || first.Expires != stamp(grantClock.Add(GrantLifetime)) {
		t.Fatal("new links did not name the intended committed accounts")
	}
	read := func() []byte { return mustRead(t, w.Dir, inviteeRecoveryState) }
	before := read()
	if st, err := os.Stat(filepath.Join(w.Dir, inviteeRecoveryState)); err != nil || st.Mode().Perm() != 0600 || bytes.Contains(before, []byte(first.Secret)) || bytes.Contains(before, []byte(other.Secret)) {
		t.Fatal("recovery records are not private or contain a link secret")
	}
	preview, err := namedLink(w, "example-guest", true)
	if err != nil || preview.Subject != localSubject2 || !preview.Replaced || preview.Secret != "" || !bytes.Equal(before, read()) {
		t.Fatal("preview did not identify only the intended replacement without writing")
	}
	next := mustNamedLink(t, w, "example-guest")
	if !next.Replaced || next.Secret == first.Secret {
		t.Fatal("did not replace the first link")
	}
	describe := func(secret string) Reply {
		return w.Handle(context.Background(), grantRequest(OpGrantDescribe, secret))
	}
	if r := describe(first.Secret); r.Failure != GrantInvalid {
		t.Fatalf("superseded link: %v", r.Failure)
	}
	for _, tc := range []struct{ secret, kind, id string }{
		{next.Secret, GrantRecovery, localSubject2}, {other.Secret, GrantRecovery, otherID},
		{owner.Secret, GrantRecovery, localSubject}, {invite.Secret, GrantInvite, ""},
	} {
		if r := describe(tc.secret); r.Grant == nil || r.Grant.Kind != tc.kind || r.Grant.ID != tc.id {
			t.Fatalf("describe %s for %s: %v", tc.kind, tc.id, r.Failure)
		}
	}
	if r := redeemRecovery(w, next.Secret, localSubject); r.Failure != Denied {
		t.Fatalf("redeem for another subject: %v", r.Failure)
	}
	if r := redeemSetup(w, next.Secret, localSubject2, "example-other"); r.Failure != Invalid {
		t.Fatalf("redeem with another account name: %v", r.Failure)
	}
	allow := mustRead(t, w.Dir, "allowlist.json")
	bindings := mustRead(t, w.Dir, "bindings.json")
	calls := len(h.calls)
	var audit bytes.Buffer
	logged := loggedBrokerHandler(w.Handle, slog.New(slog.NewJSONHandler(&audit, nil)))
	start := make(chan struct{})
	results := make(chan Reply, 2)
	for range 2 {
		go func() {
			<-start
			results <- logged(context.Background(), Request{Version: 1, Operation: OpGrantRedeem, Provider: "local", ID: localSubject2, Secret: next.Secret})
		}()
	}
	close(start)
	r, lost := <-results, <-results
	if r.Grant == nil {
		r, lost = lost, r
	}
	if r.Grant == nil || !r.Grant.Redeemed || r.Grant.Username != "example-guest" || lost.Failure != GrantUsed || describe(next.Secret).Failure != GrantUsed {
		t.Fatalf("concurrent redemption results: %v %v", r.Failure, lost.Failure)
	}
	if bytes.Count(audit.Bytes(), []byte(`"user":"example-guest"`)) != 1 || !bytes.Contains(audit.Bytes(), []byte(`"grant":"recovery"`)) || bytes.Contains(audit.Bytes(), []byte(next.Secret)) {
		t.Fatal("redemption audit must name only the confirmed recovery, without its secret")
	}
	if len(h.calls) != calls || !bytes.Equal(allow, mustRead(t, w.Dir, "allowlist.json")) || !bytes.Equal(bindings, mustRead(t, w.Dir, "bindings.json")) {
		t.Fatal("recovery changed admission, bindings or the Linux account")
	}
	if r := describe(other.Secret); r.Grant == nil || r.Grant.ID != otherID {
		t.Fatal("one redemption used someone else's link")
	}
	w.Now = func() time.Time { return grantClock.Add(GrantLifetime) }
	if r := redeemRecovery(w, other.Secret, otherID); r.Failure != GrantExpired {
		t.Fatalf("redemption at the expiry boundary: %v", r.Failure)
	}
}

func TestInviteeRecoveryRechecksAdmissionAndRemoval(t *testing.T) {
	w, h := inviteWriter(t, true)
	inviteGuest(t, w, localSubject2, "example-guest")
	if _, err := namedLink(w, "example-missing", false); err != ErrRecoveryPersonNotFound {
		t.Fatalf("unknown account: %v", err)
	}
	// Turning new invitations off does not suspend an existing invitee.
	a := allowState(t, w.Dir)
	a.RuntimeAdmission = false
	a.Epoch++
	put(t, w.Dir, "allowlist.json", string(marshal(a)))
	g := mustNamedLink(t, w, "example-guest")
	if r := handle(w, "ensure", "42", "example-forge"); r.Route == nil {
		t.Fatalf("non-local fixture binding: %v", r.Failure)
	}
	if _, err := namedLink(w, "example-forge", false); err != ErrRecoveryPersonNotLocal {
		t.Fatalf("non-local account: %v", err)
	}
	a.Runtime[0].State = "withdrawn"
	a.Epoch++
	put(t, w.Dir, "allowlist.json", string(marshal(a)))
	if _, err := namedLink(w, "example-guest", true); err != ErrRecoveryPersonSuspended {
		t.Fatalf("suspended account preview: %v", err)
	}
	if r := redeemRecovery(w, g.Secret, localSubject2); r.Failure != GrantInvalid {
		t.Fatalf("redeem after withdrawal: %v", r.Failure)
	}
	w.RemovalHost = &fakeRemoval{host: h, fail: map[string]int{}}
	r := w.Handle(context.Background(), Request{Version: 1, Operation: OpRemovalSchedule, Provider: "local", ID: localSubject2, LoginHint: "example-guest", Actor: "root", When: RemovalNow})
	if row := accessRow(t, r); row.State != StateWithdrawn {
		t.Fatal(row)
	}
	if _, err := namedLink(w, "example-guest", false); err != ErrRecoveryPersonRemoving {
		t.Fatalf("scheduled removal: %v", err)
	}
	w.RunRemovals(context.Background())
	if _, err := namedLink(w, "example-guest", false); err != ErrRecoveryPersonNotFound {
		t.Fatalf("after removal: %v", err)
	}
	if r := redeemRecovery(w, g.Secret, localSubject2); r.Failure != GrantInvalid {
		t.Fatalf("redeem after removal: %v", r.Failure)
	}
	a = allowState(t, w.Dir)
	a.RuntimeAdmission = true
	a.Epoch++
	put(t, w.Dir, "allowlist.json", string(marshal(a)))
	const replacementID = "local:bbbbbbbbbbbbbbbbbbbbbbbbba"
	inviteGuest(t, w, replacementID, "example-guest")
	if r := redeemRecovery(w, g.Secret, replacementID); r.Failure != GrantInvalid {
		t.Fatalf("redeem after account name reuse: %v", r.Failure)
	}
}

func TestInviteeRecoveryWriteFailureKeepsEarlierLinkAndRetries(t *testing.T) {
	w, _ := inviteWriter(t, true)
	inviteGuest(t, w, localSubject2, "example-guest")
	first := mustNamedLink(t, w, "example-guest")
	staging := filepath.Join(w.Dir, inviteeRecoveryState+".next")
	if err := os.Mkdir(staging, 0700); err != nil {
		t.Fatal(err)
	}
	if g, err := namedLink(w, "example-guest", false); err != ErrGrantWrite || g.Secret != "" {
		t.Fatal("an unconfirmed write printed a new secret")
	}
	describe := func(secret string) Reply {
		return w.Handle(context.Background(), grantRequest(OpGrantDescribe, secret))
	}
	if r := describe(first.Secret); r.Grant == nil || r.Grant.ID != localSubject2 {
		t.Fatalf("failed staging changed the live link: %v", r.Failure)
	}
	if err := os.Remove(staging); err != nil {
		t.Fatal(err)
	}
	put(t, w.Dir, inviteeRecoveryState+".next", `{"interrupted":true}`)
	second := mustNamedLink(t, w, "example-guest")
	if !second.Replaced || describe(first.Secret).Failure != GrantInvalid || describe(second.Secret).Grant == nil {
		t.Fatal("an interrupted staging file prevented a successful replacement")
	}
}

func TestCorruptInviteeRecoveryStoreOpensNothingAndLeavesOtherGrantsAlone(t *testing.T) {
	w, _ := inviteWriter(t, true)
	inviteGuest(t, w, localSubject2, "example-guest")
	owner := mint(t, w, "")
	invite := mintInvite(t, w, InviteRequest{})
	guest := mustNamedLink(t, w, "example-guest")
	put(t, w.Dir, inviteeRecoveryState, `[null]`)
	if _, err := namedLink(w, "example-guest", false); err != ErrRecoveryState {
		t.Fatalf("mint with corrupt recovery store: %v", err)
	}
	if r := redeemRecovery(w, guest.Secret, localSubject2); r.Failure != GrantInvalid {
		t.Fatalf("redeem with corrupt recovery store: %v", r.Failure)
	}
	if r := redeemRecovery(w, owner.Secret, localSubject); r.Grant == nil || r.Grant.ID != localSubject {
		t.Fatalf("corrupt invitee recovery store stopped owner recovery: %v", r.Failure)
	}
	if r := redeemSetup(w, invite.Secret, "local:bbbbbbbbbbbbbbbbbbbbbbbbba", "example-other"); r.Grant == nil || r.Grant.Username != "example-other" {
		t.Fatalf("corrupt invitee recovery store stopped an invitation: %v", r.Failure)
	}
}

func TestNamedOwnerRecoveryUsesTheOwnerSlot(t *testing.T) {
	w, _ := inviteWriter(t, true)
	owner := mint(t, w, "")
	next := mustNamedLink(t, w, "owner")
	if !next.Replaced || next.Subject != localSubject {
		t.Fatal("explicit owner did not replace the owner's link")
	}
	if r := redeemRecovery(w, owner.Secret, localSubject); r.Failure != GrantInvalid {
		t.Fatalf("first owner link: %v", r.Failure)
	}
	if r := redeemRecovery(w, next.Secret, localSubject); r.Grant == nil || !r.Grant.Redeemed {
		t.Fatalf("next owner link: %v", r.Failure)
	}
}
