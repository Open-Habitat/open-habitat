//go:build linux

package host

import (
	"context"
	"encoding/json"
	"os"
	"testing"

	"github.com/open-habitat/open-habitat/internal/provision"
)

func accountNamesCheckOf(t *testing.T, site string, src inspectSources) (Check, bool) {
	t.Helper()
	r, e := inspect(context.Background(), site, src)
	if e != nil {
		t.Fatal(e)
	}
	for _, c := range r.Checks {
		if c.Code == "identities.account_names" {
			if c.Status != "pass" && r.Ready {
				t.Fatal("failing account-name check left the host ready", c)
			}
			return c, true
		}
	}
	return Check{}, false
}

// A declared name is converged like admission, refused before apply when it
// would rename a person's account or is another's, and checked against the
// host's accounts while nobody has it yet, including before the broker
// exists (the guided first install).
func TestAccountNamesPlanAndCheck(t *testing.T) {
	site, src, s := inspectionFixture(t)
	if _, declared := accountNamesCheckOf(t, site, src); declared {
		t.Fatal("check reported without a declaration")
	}
	s.Identities.AccountNames = map[string]string{"123456": "admin_oh"}
	b, _ := json.Marshal(s)
	if e := os.WriteFile(site, b, 0600); e != nil {
		t.Fatal(e)
	}
	occupied := map[string]bool{}
	src.accountOccupied = func(_ context.Context, uid, gid uint32, name string) (bool, error) {
		if uid != s.Gateway.UID || gid != s.Gateway.GID {
			t.Fatal("occupancy probe without the site's gateway identity")
		}
		return occupied[name], nil
	}
	state, _ := src.broker(context.Background())
	state.Admission = append([]string{}, s.Identities.Admission...)
	src.broker = func(context.Context) (provision.InstallationState, error) { return state, nil }

	p, e := buildPlan(context.Background(), site, src)
	if e != nil || p.Actions[1].Reason != "admission_change_required" {
		t.Fatal("unpublished name planned as no change", p.Actions, e)
	}
	state.AccountNames = map[string]string{"123456": "admin_oh"}
	if p, e = buildPlan(context.Background(), site, src); e != nil || p.Actions[1].Status != "no_change" {
		t.Fatal(p.Actions, e)
	}
	if c, _ := accountNamesCheckOf(t, site, src); c.Status != "pass" {
		t.Fatal(c)
	}

	occupied["admin_oh"] = true
	if c, _ := accountNamesCheckOf(t, site, src); c.Reason != "account_name_occupied" {
		t.Fatal(c)
	}
	// The person's own account under the declared name is not a collision.
	state.BoundAccounts = map[string]string{"123456": "admin_oh"}
	if c, _ := accountNamesCheckOf(t, site, src); c.Status != "pass" {
		t.Fatal(c)
	}
	state.BoundAccounts = map[string]string{"123456": "admin"}
	if c, _ := accountNamesCheckOf(t, site, src); c.Reason != "account_name_bound" {
		t.Fatal(c)
	}
	state.BoundAccounts = map[string]string{"777": "admin_oh"}
	if c, _ := accountNamesCheckOf(t, site, src); c.Reason != "account_name_taken" {
		t.Fatal(c)
	}

	// Removing a bound person's published name is a rename too.
	s.Identities.AccountNames = nil
	b, _ = json.Marshal(s)
	if e := os.WriteFile(site, b, 0600); e != nil {
		t.Fatal(e)
	}
	state.BoundAccounts = map[string]string{"123456": "admin_oh"}
	if c, declared := accountNamesCheckOf(t, site, src); !declared || c.Reason != "account_name_bound" {
		t.Fatal(c)
	}

	// No broker yet: only the host's accounts can be checked.
	s.Identities.AccountNames = map[string]string{"123456": "admin_oh"}
	b, _ = json.Marshal(s)
	if e := os.WriteFile(site, b, 0600); e != nil {
		t.Fatal(e)
	}
	src.broker = func(context.Context) (provision.InstallationState, error) {
		return provision.InstallationState{}, os.ErrNotExist
	}
	if c, _ := accountNamesCheckOf(t, site, src); c.Reason != "account_name_occupied" {
		t.Fatal(c)
	}
	src.accountOccupied = func(context.Context, uint32, uint32, string) (bool, error) {
		return false, os.ErrPermission
	}
	if c, _ := accountNamesCheckOf(t, site, src); c.Status != "unavailable" {
		t.Fatal(c)
	}
}
