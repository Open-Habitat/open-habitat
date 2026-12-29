package host

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestCensusReaderUIDMustBeDedicated(t *testing.T) {
	const account = "open-habitat-procreader:x:997:997::/nonexistent:/usr/sbin/nologin\n"
	const other = "other:x:998:998::/nonexistent:/usr/sbin/nologin\n"
	if !uniqueReaderAccountID([]byte(other+account), []byte(account), "997") {
		t.Fatal("unique account refused")
	}
	if uniqueReaderAccountID([]byte(account+strings.Replace(other, "998:", "997:", 1)), []byte(account), "997") {
		t.Fatal("duplicate native UID trusted")
	}
}

// Use the approval executors and their production preflight check handling.
// Systemd, release and unit-file observations are supplied by the fixture.
func TestCensusTransitionPreflights(t *testing.T) {
	upgrade, upgradeReq, _, _ := upgradeTestDriver(t)
	warn := Check{"server.census", "warning", "census_policy_not_converged"}
	foreign := Check{"installation.units", "fail", "foreign_unit_policy"}
	var installed []policyFile
	predecessor, successor := censusPolicies("997"), censusPolicies("997")
	predecessor[1].Content += "\n# Predecessor unit fixture\n"
	apply := func(desired []policyFile, approval string, release Release, checkForeign bool) {
		t.Helper()
		plan := Plan{Protocol: ApplyProtocol, PlanID: approval, Approvable: true, Inspection: Inspection{Ready: true, Target: release}}
		checks := []Check{warn}
		d := applyDriver{
			journal: upgrade.journal, owner: upgrade.owner, now: upgrade.now,
			observe:    func(context.Context, string) (Plan, error) { return plan, nil },
			binding:    func(context.Context, string) (string, error) { return approval, nil },
			revalidate: func(context.Context, string) error { return revalidateApplyChecks(checks) },
			complete:   func(context.Context) (bool, error) { return slices.Equal(installed, desired), nil },
			steps: []applyStep{{"activating", func(context.Context) error {
				installed = desired
				return nil
			}}},
		}
		req := ApplyRequest{SitePath: upgradeReq.SitePath, DryRun: true}
		preview, err := executeApply(t.Context(), req, d)
		if err != nil || !preview.Plan.Approvable {
			t.Fatalf("preview: %+v, %v", preview, err)
		}
		req.DryRun, req.ApprovedPlan = false, preview.Plan.PlanID
		if checkForeign {
			checks = append(checks, foreign) // Notice a foreign unit under the lock after approval.
			r, err := executeApply(t.Context(), req, d)
			if !errors.Is(err, ErrApplyBlocked) || r.Operation != nil || len(installed) != 0 {
				t.Fatalf("foreign unit passed preflight: %+v, %v", r, err)
			}
			if _, err := os.Stat(filepath.Join(d.journal, "active.json")); !errors.Is(err, os.ErrNotExist) {
				t.Fatalf("refusal created an active operation: %v", err)
			}
			checks = checks[:1]
		}
		r, err := executeApply(t.Context(), req, d)
		if err != nil || r.Outcome != "applied" || !slices.Equal(installed, desired) {
			t.Fatalf("apply (enabled=%t): %+v, %v", len(desired) != 0, r, err)
		}
	}
	originalPlan := upgrade.plan
	p, err := originalPlan(t.Context(), upgradeReq.SitePath)
	if err != nil {
		t.Fatal(err)
	}
	apply(predecessor, strings.Repeat("1", 64), p.Predecessor, true)
	upgrade.plan = func(ctx context.Context, path string) (UpgradePlan, error) {
		p, err := originalPlan(ctx, path)
		// Current policy sees old bytes as different; the upgrade qualifies
		// the serving predecessor against its archived bytes instead.
		if !slices.Equal(installed, successor) {
			p.addInspectionChecks([]Check{foreign, warn})
		}
		if !slices.Equal(installed, predecessor) {
			p.Approvable = false
		}
		return p, err
	}
	upgrade.steps[1].run = func(context.Context, *Lock, Operation) error {
		installed = successor
		return nil
	}
	if r, err := executeUpgrade(t.Context(), upgradeReq, upgrade); err != nil || r.Outcome != "upgraded" || !slices.Equal(installed, successor) {
		t.Fatalf("upgrade with reader on: %+v, %v", r, err)
	}
	apply(nil, strings.Repeat("2", 64), p.Target, false)
}

func TestCensusPredecessorTemplatesAreOptionalButExact(t *testing.T) {
	s := Site{}
	base := append(preparePolicies(s), applyUnitPolicies(s)...)
	if _, err := predecessorPoliciesForSite(s, base); err != nil {
		t.Fatalf("pre-census predecessor rejected: %v", err)
	}
	archived := censusPolicies("997")
	archived[1].Content = strings.Replace(archived[1].Content, "CPUQuota=50%", "CPUQuota=30%", 1)
	saved := append(append([]policyFile{}, base...), archived...)
	if projected, err := predecessorPoliciesForSite(s, append([]policyFile{}, saved...)); err != nil || len(projected) != len(base) {
		t.Fatalf("dormant templates became a serving prerequisite: %v", err)
	}
	s.ServerCensus = true
	if _, err := predecessorPoliciesForSite(s, base); err == nil {
		t.Fatal("enabled predecessor omitted its actual reader policy")
	}
	approved, err := predecessorPoliciesForSite(s, saved)
	if err != nil {
		t.Fatal(err)
	}
	want := censusPolicies("997")[1]
	if !recognizedCensusBytes(want, archived[1].Content, approved) || recognizedCensusBytes(want, archived[1].Content, nil) || recognizedCensusBytes(want, archived[1].Content+"User=root\n", approved) {
		t.Fatal("upgrade did not distinguish archived reader bytes from foreign policy")
	}
}
