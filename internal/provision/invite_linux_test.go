//go:build linux

package provision

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func inviteWriter(t *testing.T, enabled bool) (Writer, *fakeHost) {
	t.Helper()
	w, h := grantWriter(t)
	if enabled {
		put(t, w.Dir, "allowlist.json", `{"version":1,"epoch":4,"ids":[{"id":"42"}],"runtime_admission":true}`)
	}
	if r := redeemSetup(w, mint(t, w, "").Secret, localSubject, "owner"); r.Grant == nil {
		t.Fatalf("owner setup: %+v", r)
	}
	return w, h
}

func inviteOp(w Writer, op, actor string, req *InviteRequest) Reply {
	return w.Handle(context.Background(), Request{Version: 1, Operation: op, Provider: "local", ID: actor, Invite: req})
}

func mintInvite(t *testing.T, w Writer, req InviteRequest) InviteReply {
	t.Helper()
	r := inviteOp(w, OpInviteMint, localSubject, &req)
	if r.Invites == nil || !validGrantSecret(r.Invites.Secret) || len(r.Invites.Rows) != 1 {
		t.Fatalf("mint: %v", r.Failure)
	}
	return *r.Invites
}

func TestInviteManagementAndExpiry(t *testing.T) {
	w, _ := inviteWriter(t, true)
	if r := inviteOp(w, OpInviteMint, localSubject2, &InviteRequest{}); r.Failure != Denied {
		t.Fatal(r.Failure)
	}
	for i := 0; i < MaxInvites; i++ {
		made := mintInvite(t, w, InviteRequest{Note: strings.Repeat("<", 120), Administrator: i == 0})
		id := made.Rows[0].ID
		if made.Rows[0].Actor != localSubject || made.Rows[0].Expires != stamp(grantClock.Add(72*time.Hour)) {
			t.Fatal(made.Rows)
		}
		data := mustRead(t, w.Dir, inviteState)
		if strings.Contains(string(data), made.Secret) {
			t.Fatal("secret was persisted")
		}
		if i == 0 {
			if r := inviteOp(w, OpInviteRevoke, localSubject, &InviteRequest{ID: id}); r.Invites == nil || r.Invites.Rows[0].State != "revoked" {
				t.Fatal(r.Failure)
			}
			if r := redeemSetup(w, made.Secret, localSubject2, "invitee"); r.Failure != GrantRevoked {
				t.Fatal(r.Failure)
			}
		}
		if i == MaxInvites-1 {
			list := inviteOp(w, OpInviteList, localSubject, nil)
			if list.Invites == nil || len(list.Invites.Rows) != MaxInvites || list.Invites.Secret != "" {
				t.Fatal(list.Failure)
			}
			if r := inviteOp(w, OpInviteMint, localSubject, &InviteRequest{}); r.Failure != InviteFull {
				t.Fatal(r.Failure)
			}
			w.Now = func() time.Time { return grantClock.Add(72 * time.Hour) }
			if r := redeemSetup(w, made.Secret, localSubject2, "invitee"); r.Failure != GrantExpired {
				t.Fatal(r.Failure)
			}
			if r := inviteOp(w, OpInviteList, localSubject, nil); r.Invites == nil || len(r.Invites.Rows) != 0 {
				t.Fatal(r.Failure)
			}
			for range MaxInvites {
				mintInvite(t, w, InviteRequest{Note: strings.Repeat("<", 120)})
			}
			if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, made.Secret)); r.Failure != GrantExpired {
				t.Fatal("renewing the list hid a recent expiry", r.Failure)
			}
			if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, strings.Repeat("A", 43))); r.Failure != GrantInvalid {
				t.Fatal("an unused random secret was not rejected", r.Failure)
			}
		}
	}
}

func TestInviteSingleUseAcrossConcurrentRedemption(t *testing.T) {
	w, _ := inviteWriter(t, true)
	made := mintInvite(t, w, InviteRequest{Administrator: true})
	for range 2 {
		r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, made.Secret))
		if r.Grant == nil || !r.Grant.Administrator || r.Grant.Kind != GrantInvite {
			t.Fatal(r.Failure)
		}
	}
	if r := redeemSetup(w, made.Secret, localSubject2, "owner"); r.Failure != NameCollision {
		t.Fatal(r.Failure)
	}
	results := make(chan Reply, 2)
	for i, id := range []string{localSubject2, "local:bbbbbbbbbbbbbbbbbbbbbbbbbb"} {
		go func() { results <- redeemSetup(w, made.Secret, id, []string{"invitee", "other"}[i]) }()
	}
	first, second := <-results, <-results
	if first.Grant == nil {
		first, second = second, first
	}
	if first.Grant == nil || first.Grant.Actor != localSubject || !first.Grant.Administrator || second.Failure != GrantUsed {
		t.Fatalf("redeem results: %v, %v", first.Failure, second.Failure)
	}
	a, l, err := readState(w.Dir, w.owner)
	if err != nil || len(l.Bindings) != 2 || a.owner(l).ID != localSubject || len(a.Link) != 1 || len(a.Runtime) != 1 || a.Runtime[0].ID != first.Grant.ID {
		t.Fatalf("admission: %+v %v", a, err)
	}
	list := w.Handle(context.Background(), Request{Version: 1, Operation: "access_list", Provider: "github", ID: "0"})
	if list.Access == nil || !slices.ContainsFunc(list.Access.Rows, func(row AccessRow) bool {
		return row.ID == first.Grant.ID && row.Source == SourceSiteAdmin && row.State == StateJoined && row.Actor == localSubject
	}) {
		t.Fatalf("access list did not attribute the joined invitee to its inviter: %+v (%v)", list.Access, list.Failure)
	}
	invites := inviteOp(w, OpInviteList, localSubject, nil)
	if invites.Invites == nil || len(invites.Invites.Rows) != 1 || invites.Invites.Rows[0].State != "used" {
		t.Fatalf("invite list did not show the redeemed invitation as used: %+v (%v)", invites.Invites, invites.Failure)
	}
	if g := mint(t, w, ""); g.Kind != GrantRecovery || g.Subject != localSubject {
		t.Fatal("root’s command did not remain owner-only")
	}
}

func TestInviteOptInAndProtectedOwner(t *testing.T) {
	w, h := inviteWriter(t, true)
	made := mintInvite(t, w, InviteRequest{})
	a := allowState(t, w.Dir)
	a.RuntimeAdmission = false
	a.Epoch++
	put(t, w.Dir, "allowlist.json", string(marshal(a)))
	if r := inviteOp(w, OpInviteMint, localSubject, &InviteRequest{}); r.Failure != RuntimeDisabled {
		t.Fatal(r.Failure)
	}
	if r := redeemSetup(w, made.Secret, localSubject2, "invitee"); r.Failure != RuntimeDisabled {
		t.Fatal(r.Failure)
	}
	w.RemovalHost = &fakeRemoval{host: h, fail: map[string]int{}}
	if r := w.Handle(context.Background(), Request{Version: 1, Operation: OpRemovalSchedule, Provider: "local", ID: localSubject, LoginHint: "owner", Actor: "root", When: RemovalNow}); r.Failure != OperatorOwned {
		t.Fatal(r.Failure)
	}
	if r := w.Handle(context.Background(), Request{Version: 1, Operation: "admit", Provider: "local", ID: localSubject2, LoginHint: "invitee", Actor: localSubject}); r.Failure != Denied {
		t.Fatal(r.Failure)
	}
}

func TestInviteCommittedBeforeUseMarkerRemainsSpentAfterRemoval(t *testing.T) {
	w, h := inviteWriter(t, true)
	made := mintInvite(t, w, InviteRequest{})
	blocked := filepath.Join(w.Dir, inviteState+".next")
	w.Published = func(string) {
		if err := os.Mkdir(blocked, 0700); err != nil {
			t.Fatal(err)
		}
	}
	if r := redeemSetup(w, made.Secret, localSubject2, "invitee"); r.Grant == nil {
		t.Fatal(r.Failure)
	}
	if strings.Contains(string(mustRead(t, w.Dir, inviteState)), `"used":true`) {
		t.Fatal("did not simulate loss of the use marker")
	}
	if err := os.Remove(blocked); err != nil {
		t.Fatal(err)
	}
	if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, made.Secret)); r.Failure != GrantUsed {
		t.Fatal(r.Failure)
	}
	w.RemovalHost = &fakeRemoval{host: h, fail: map[string]int{}}
	r := w.Handle(context.Background(), Request{Version: 1, Operation: OpRemovalSchedule, Provider: "local", ID: localSubject2, LoginHint: "invitee", Actor: localSubject, When: RemovalNow})
	if row := accessRow(t, r); row.State != StateWithdrawn {
		t.Fatal(row)
	}
	w.RunRemovals(context.Background())
	_, l, err := readState(w.Dir, w.owner)
	if err != nil || grantBinding(l, localSubject2) {
		t.Fatalf("binding not dropped: %v", err)
	}
	if r := w.Handle(context.Background(), grantRequest(OpGrantDescribe, made.Secret)); r.Failure != GrantUsed {
		t.Fatal(r.Failure)
	}
}
