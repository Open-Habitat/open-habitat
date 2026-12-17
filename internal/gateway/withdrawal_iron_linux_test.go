//go:build linux

package gateway

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

// ironFor gives person 43 a token and an own key behind a fake iron, and
// returns the token and a way to see whether iron's current rules route it.
func ironFor(t *testing.T, x *accessHarness) (string, func() bool) {
	t.Helper()
	iron := newFakeIron(t, filepath.Join(x.dir, "iron"))
	ctx := context.Background()
	store := ironproxy.NewMirroringStore(filepath.Join(x.dir, "iron"), x.dir)
	token, err := store.Token(ctx, "43")
	if err != nil {
		t.Fatal(err)
	}
	if err = store.SetOwn(ctx, "43", ironproxy.Search, "BOB-OWN-KEY-012345678"); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(iron.last(), token) {
		t.Fatal("iron does not route a person's token before any withdrawal")
	}
	return token, func() bool { return strings.Contains(iron.last(), token) }
}

// A withdrawn person's token reaches nothing in iron from the moment the
// withdrawal is accepted, whatever the broker later answers; restoring them
// brings back the same token and their own key.
func TestWithdrawalStopsIronHonouringTheToken(t *testing.T) {
	x := newAccessHarness(t)
	token, routed := ironFor(t, x)
	ctx := context.Background()
	x.broker.onWithdraw = func() {
		if routed() {
			t.Error("the broker was asked while iron still honoured the token")
		}
	}
	if _, err := x.auth.withdrawAccess(ctx, "42", "43", false); err != nil {
		t.Fatal(err)
	}
	if routed() {
		t.Fatal("iron still routes a withdrawn person's token")
	}
	if got, err := ironproxy.NewMirroringStore(filepath.Join(x.dir, "iron"), x.dir).TokenIfAny("43"); err != nil || got != token {
		t.Fatalf("the token should stay on file for a restore: %q %v", got, err)
	}
	if len(x.broker.kept) != 1 || x.broker.kept[0] {
		t.Fatalf("withdrawal asked the broker to keep the account: %v", x.broker.kept)
	}
	// Repeating changes nothing and the person stays out.
	if _, err := x.auth.withdrawAccess(ctx, "42", "43", false); err != nil || routed() {
		t.Fatal("repeat", err, routed())
	}
	if _, err := x.auth.admitAccess(ctx, "42", "43"); err != nil {
		t.Fatal(err)
	}
	if !routed() {
		t.Fatal("restoring the person did not bring their token back")
	}
	if got, _ := ironproxy.NewMirroringStore(filepath.Join(x.dir, "iron"), x.dir).TokenIfAny("43"); got != token {
		t.Fatal("restore changed the person's token")
	}
}

func TestWithdrawalKeepAccountReachesTheBroker(t *testing.T) {
	x := newAccessHarness(t)
	if _, err := x.auth.withdrawAccess(context.Background(), "42", "43", true); err != nil {
		t.Fatal(err)
	}
	if len(x.broker.kept) != 1 || !x.broker.kept[0] {
		t.Fatalf("keepAccount was lost: %v", x.broker.kept)
	}
}

// A broker that definitely refuses withdrew nobody, so iron serves the
// person again; one that does not answer leaves them out until a repeat.
func TestRefusedWithdrawalResumesIronAndUncertainOneDoesNot(t *testing.T) {
	x := newAccessHarness(t)
	_, routed := ironFor(t, x)
	ctx := context.Background()
	x.broker.refuse = ErrAccessRefused
	if _, err := x.auth.withdrawAccess(ctx, "42", "43", false); !errors.Is(err, ErrAccessRefused) {
		t.Fatal(err)
	}
	if !routed() {
		t.Fatal("a refused withdrawal left the person without iron")
	}
	x.broker.refuse = ErrAccessUncertain
	if _, err := x.auth.withdrawAccess(ctx, "42", "43", false); !errors.Is(err, ErrAccessUncertain) && err == nil {
		t.Fatal(err)
	}
	if routed() {
		t.Fatal("an unconfirmed withdrawal left iron honouring the token")
	}
}

// Root's revocation through site.json names nobody; the gateway suspends
// the token of every holder the broker no longer admits at all, and leaves
// admitted people alone.
func TestRevocationStopSuspendsIronOfPeopleNoLongerAdmitted(t *testing.T) {
	x := newAccessHarness(t)
	token, routed := ironFor(t, x)
	if _, err := ironproxy.NewMirroringStore(filepath.Join(x.dir, "iron"), x.dir).Token(context.Background(), "42"); err != nil {
		t.Fatal(err)
	}
	ctl := func() {
		t.Helper()
		if _, err := x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_stop_revoked"}`)); err != nil {
			t.Fatal(err)
		}
	}
	ctl()
	if !routed() {
		t.Fatal("an admitted person lost iron at a revocation sweep")
	}
	delete(x.broker.runtime, "43")
	ctl()
	if routed() {
		t.Fatal("a person no admission names kept iron")
	}
	if got, _ := ironproxy.NewMirroringStore(filepath.Join(x.dir, "iron"), x.dir).TokenIfAny("43"); got != token {
		t.Fatal("the sweep dropped the token instead of suspending it")
	}
}

// Whoever signs in is admitted, so a suspension left from an earlier
// withdrawal (a person root admitted again) ends with the sign-in.
func TestSignInResumesIron(t *testing.T) {
	x := newAccessHarness(t)
	_, routed := ironFor(t, x)
	if err := ironproxy.NewMirroringStore(filepath.Join(x.dir, "iron"), x.dir).Suspend(context.Background(), "43"); err != nil || routed() {
		t.Fatal(err, routed())
	}
	if x.login("43", "bob") == nil {
		t.Fatal("login")
	}
	if !routed() {
		t.Fatal("sign-in did not resume the token")
	}
}

// The browser's remove route takes keep_account, and only there.
func TestKeepAccountOnlyOnTheRemoveRoute(t *testing.T) {
	x := newAccessHarness(t)
	if _, err := x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_add","subject":"44","keep_account":true}`)); err == nil {
		t.Fatal("keep_account accepted on add")
	}
	if _, err := x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_remove","subject":"43","keep_account":true}`)); err != nil {
		t.Fatal(err)
	}
	if len(x.broker.kept) != 1 || !x.broker.kept[0] {
		t.Fatal(x.broker.kept)
	}
}

// Scheduling a removal ends the token at once, not at the due time, and a
// cancelled removal does not bring it back: only an admission does.
func TestScheduledRemovalSuspendsIronAtOnce(t *testing.T) {
	x := newAccessHarness(t)
	_, routed := ironFor(t, x)
	ctx := context.Background()
	if _, err := x.auth.removePerson(ctx, "42", "43", "BOB", "grace"); err != nil {
		t.Fatal(err)
	}
	if routed() {
		t.Fatal("iron honoured a token during the removal's grace period")
	}
	if _, err := x.auth.cancelPersonRemoval(ctx, "42", "43"); err != nil || routed() {
		t.Fatal("cancelling restored the token without an admission", err)
	}
	if _, err := x.auth.admitAccess(ctx, "42", "43"); err != nil || !routed() {
		t.Fatal("admission after a cancelled removal", err, routed())
	}
}

// A sign-in that began before a withdrawal must not give the withdrawn
// person their token back: the deny is looked at again under the lock.
func TestSignInDoesNotResumeAWithdrawnPerson(t *testing.T) {
	x := newAccessHarness(t)
	_, routed := ironFor(t, x)
	ctx := context.Background()
	if _, err := x.auth.withdrawAccess(ctx, "42", "43", false); err != nil {
		t.Fatal(err)
	}
	x.auth.resumeIronAtSignIn(ctx, "43")
	if routed() {
		t.Fatal("a stale sign-in resumed a withdrawn person's token")
	}
}

// A sweep that could not settle every holder says so, so root's apply asks
// again; a holder the broker cannot be asked about is left as it is.
func TestRevocationSweepReportsWhatItCouldNotSettle(t *testing.T) {
	x := newAccessHarness(t)
	_, routed := ironFor(t, x)
	x.broker.readFails = true
	_, err := x.auth.AdminControl(context.Background(), []byte(`{"operation":"access_stop_revoked"}`))
	if AdminControlError(err) != "outcome_uncertain" {
		t.Fatal("an incomplete sweep reported success:", err)
	}
	if !routed() {
		t.Fatal("an unreadable holder lost iron")
	}
}

// A removal the broker definitely refuses leaves an admitted person admitted,
// and iron serves them again.
func TestRefusedRemovalResumesIron(t *testing.T) {
	x := newAccessHarness(t)
	_, routed := ironFor(t, x)
	x.broker.refuseSchedule = ErrAccessFull
	if _, err := x.auth.removePerson(context.Background(), "42", "43", "BOB", "grace"); !errors.Is(err, ErrAccessFull) {
		t.Fatal(err)
	}
	if !routed() {
		t.Fatal("a refused removal left an admitted person without iron")
	}
}

// A person root revoked was suspended by the sweep; withdrawing them
// afterwards (the broker answers that nothing is left) must not give the
// token back.
func TestWithdrawingARevokedPersonDoesNotResumeIron(t *testing.T) {
	x := newAccessHarness(t)
	_, routed := ironFor(t, x)
	ctx := context.Background()
	delete(x.broker.runtime, "43")
	if err := x.auth.suspendRevokedIron(ctx); err != nil || routed() {
		t.Fatal("sweep", err, routed())
	}
	row, err := x.auth.withdrawAccess(ctx, "42", "43", false)
	if err != nil || row.State != "removed" {
		t.Fatal(row, err)
	}
	if routed() {
		t.Fatal("withdrawing a revoked person resumed their token")
	}
}
