//go:build linux

package provision

import (
	"context"
	"errors"
	"slices"
	"testing"
)

var exampleDeclaredTeam = DeclaredTeam{Provider: "github", OrgID: "700", Org: "Example-Org", Slug: "habitat", TeamID: "900"}

func TestDeclaredTeamAdmissionWithRuntimeOff(t *testing.T) {
	ctx := context.Background()
	w, _ := runtimeWriter(t, true)
	policy := Initialization{GatewayUID: 2000, GatewayGID: 2000, UIDMin: w.UIDMin, UIDMax: w.UIDMax}
	put(t, w.Dir, "broker.json", string(marshal(initializationConfig(policy))))
	if r := teamOp(w, OpTeamAdd, "701", "Other-Org", "ops", "42"); r.Failure != "" {
		t.Fatal(r)
	}
	other := TeamObservation{OrgID: "701", Slug: "ops", TeamID: "901", State: "active"}
	signInTeams(w, "70", "prior", other)
	ids := []string{"42", "64"}
	before, _, err := previewAdmission(ctx, w.Dir, w.owner, ids, nil, false, false, []DeclaredTeam{exampleDeclaredTeam})
	if err != nil {
		t.Fatal(err)
	}
	published, err := publishAdmission(ctx, w.Dir, w.owner, before.Token, ids, nil, false, false, exampleDeclaredTeam)
	if err != nil || published.RuntimeAdmission || !slices.Equal(published.DeclaredTeams, []DeclaredTeam{exampleDeclaredTeam}) || published.ObservedEpoch >= published.Epoch {
		t.Fatalf("publication: %+v %v", published, err)
	}
	if r := teamOp(w, OpTeamList, "0", "", "", ""); r.Failure != "" || len(r.Access.Teams) != 2 || !r.Access.Teams[0].OperatorOwned || r.Access.Teams[1].OperatorOwned {
		t.Fatal(r)
	}
	if r := teamOp(w, OpTeamRemove, "700", "", "habitat", "root"); r.Failure != OperatorOwned {
		t.Fatal(r)
	}
	if r := teamOp(w, OpTeamAdd, "702", "another", "team", "42"); r.Failure != RuntimeDisabled {
		t.Fatal(r)
	}
	if r := admit(w, "80", "outsider", "42"); r.Failure != RuntimeDisabled {
		t.Fatal(r)
	}
	if r := accessRow(t, signInTeams(w, "70", "prior", obs("none", "900"), other)); r.State != StateAllowed {
		t.Fatal(r)
	}
	unknownOther := other
	unknownOther.State = "unknown"
	if r := accessRow(t, signInTeams(w, "70", "prior", obs("active", "900"), unknownOther)); !slices.Equal(r.Teams, []string{"900"}) {
		t.Fatal("an unconfirmed runtime team must not admit", r)
	}
	if r := accessRow(t, signInTeams(w, "70", "prior", obs("none", "900"), other)); !slices.Equal(r.Teams, []string{"901"}) || r.State != StateAllowed {
		t.Fatal("an unknown answer must not erase the existing runtime membership", r)
	}
	noRow(t, signInTeams(w, "80", "outsider", obs("active", "999"), other))
	if r := handle(w, "ensure", "80", "outsider"); r.Failure != Denied {
		t.Fatal(r)
	}
	for _, person := range []struct{ id, login string }{{"61", "member"}, {"64", "both"}, {"65", "unconfirmed"}} {
		row := accessRow(t, signInTeams(w, person.id, person.login, obs("active", "900"), other))
		if !slices.Equal(row.Teams, []string{"900"}) || handle(w, "ensure", person.id, person.login).Route == nil {
			t.Fatal(row)
		}
	}
	other.State = "none"
	if r := accessRow(t, signInTeams(w, "61", "member", obs("none", "900"), other)); r.State != StateLeft {
		t.Fatal(r)
	}
	if r := accessRow(t, signInTeams(w, "61", "member", obs("active", "900"), other)); r.State != StateJoined {
		t.Fatal(r)
	}

	// A person whose admission already ended at a prior sign-in is not
	// dropped by this publication; it does not retroactively revoke them.
	if r := accessRow(t, signInTeams(w, "65", "unconfirmed", obs("unknown", "900"), other)); r.State != StateUnconfirmed {
		t.Fatal(r)
	}
	if r := handle(w, OpSessionRecheck, "65", ""); r.Failure != AdmissionUnconfirmed {
		t.Fatal(r)
	}
	before, drop, err := previewAdmission(ctx, w.Dir, w.owner, ids, nil, false, false, nil)
	if err != nil || !slices.Equal(drop, []string{"61"}) {
		t.Fatalf("revocation preview: %v %v", drop, err)
	}
	// The preview token is not permission to publish a different observation.
	signInTeams(w, "61", "member-renamed", obs("active", "900"))
	if _, err := publishAdmission(ctx, w.Dir, w.owner, before.Token, ids, nil, false, false); err == nil {
		t.Fatal("accepted stale revocation preview")
	}
	before, drop, err = previewAdmission(ctx, w.Dir, w.owner, ids, nil, false, false, nil)
	if err != nil || !slices.Equal(drop, []string{"61"}) {
		t.Fatalf("revocation preview: %v %v", drop, err)
	}
	if _, err = publishAdmission(ctx, w.Dir, w.owner, before.Token, ids, nil, false, false); err != nil {
		t.Fatal(err)
	}
	if a := allowState(t, w.Dir); !slices.Equal(a.Revoked, []string{"61"}) || a.member("61") != nil || a.member("65") != nil || a.admits("65") || !a.admits("64") || !a.admits("70") {
		t.Fatalf("wrong sources after removal: %+v", a)
	}
	if r := handle(w, OpSessionRecheck, "65", ""); r.Failure != Denied {
		t.Fatal("the gateway recheck must see a definite denial after the declaration is gone", r)
	}
}

func TestDeclaredTeamPromotionAndConflictingPin(t *testing.T) {
	w, _ := teamWriter(t, true)
	signInTeams(w, "61", "member", obs("active", "900"))
	a := allowState(t, w.Dir)
	bad := exampleDeclaredTeam
	bad.TeamID = "901"
	if _, err := operatorPublication(a, []string{"42"}, nil, false, false, nil, bad); !errors.Is(err, ErrDeclaredTeamsConflict) {
		t.Fatal(err)
	}
	next, err := operatorPublication(a, []string{"42"}, nil, false, false, nil, exampleDeclaredTeam)
	if err != nil || len(next.Teams) != 1 || !next.Teams[0].OperatorOwned || !next.teamAdmits("61") {
		t.Fatalf("promotion: %+v %v", next, err)
	}
	gone, err := operatorPublication(next, []string{"42"}, nil, false, false, nil)
	if err != nil || len(gone.Teams) != 0 || gone.teamAdmits("61") {
		t.Fatalf("removed source reappeared: %+v %v", gone, err)
	}
}
