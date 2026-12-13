//go:build linux

package host

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/provision"
)

func TestApplyApprovalAndNoWrite(t *testing.T) {
	site, src, s := inspectionFixture(t)
	observe := func(ctx context.Context, path string) (Plan, error) { return buildPlan(ctx, path, src) }
	p, err := observe(context.Background(), site)
	if err != nil {
		t.Fatal(err)
	}
	before := snapshot(t, filepath.Dir(site))
	for _, dry := range []bool{false, true} {
		r, err := qualifyApply(context.Background(), ApplyRequest{SitePath: site, ApprovedPlan: p.PlanID, DryRun: dry}, observe)
		if !errors.Is(err, ErrApplyBlocked) || r.Outcome != "blocked" || r.DryRun != dry || r.Plan.Protocol != ApplyProtocol || len(r.Would) == 0 {
			t.Fatal(r, err)
		}
	}
	if snapshot(t, filepath.Dir(site)) != before {
		t.Fatal("blocked apply wrote host state")
	}
	// Even a caller presenting the exact old fingerprint cannot approve changed
	// desired state. Approval is compared to a fresh trusted observation.
	limit := s.Storage.DefaultLimit() + 1024
	s.Storage.DefaultLimitBytes = &limit
	b, _ := json.Marshal(s)
	if err := os.WriteFile(site, b, 0600); err != nil {
		t.Fatal(err)
	}
	for _, dry := range []bool{false, true} {
		_, err := qualifyApply(context.Background(), ApplyRequest{SitePath: site, ApprovedPlan: p.PlanID, DryRun: dry}, observe)
		if !errors.Is(err, ErrStalePlan) {
			t.Fatal(err)
		}
	}
}

func TestApplyChecksNewInputsBeforeBeginning(t *testing.T) {
	refused := errors.New("synthetic prospective input refusal")
	for _, tc := range []struct {
		name string
		want error
	}{
		{"refused", refused},
		{"changed during check", ErrStalePlan},
	} {
		t.Run(tc.name, func(t *testing.T) {
			planID := strings.Repeat("a", 64)
			binding := "approved-inputs"
			dir := filepath.Join(t.TempDir(), "operation")
			d := applyDriver{
				journal: dir, owner: uint32(os.Geteuid()), now: time.Now,
				observe: func(context.Context, string) (Plan, error) {
					return Plan{PlanID: planID, Approvable: true}, nil
				},
				binding:  func(context.Context, string) (string, error) { return binding, nil },
				complete: func(context.Context) (bool, error) { return false, nil },
				checkNewInputs: func(context.Context) error {
					if tc.want == refused {
						return refused
					}
					binding = "changed-inputs"
					return nil
				},
				fence: func(context.Context) error { t.Fatal("fenced for a preflight failure"); return nil },
			}
			if _, err := executeApply(t.Context(), ApplyRequest{SitePath: "/site.json", ApprovedPlan: planID}, d); !errors.Is(err, tc.want) {
				t.Fatalf("got %v, want %v", err, tc.want)
			}
			if _, err := os.Stat(filepath.Join(dir, "active.json")); !errors.Is(err, os.ErrNotExist) {
				t.Fatalf("preflight wrote an active operation: %v", err)
			}
		})
	}
}

func TestApplyRejectsBeforeObservation(t *testing.T) {
	called := false
	observe := func(context.Context, string) (Plan, error) { called = true; return Plan{}, nil }
	for _, r := range []ApplyRequest{
		{SitePath: "relative", DryRun: true}, {SitePath: "/site.json"}, {SitePath: "/site.json", ApprovedPlan: "SECRET_SENTINEL", DryRun: true},
	} {
		if _, err := qualifyApply(context.Background(), r, observe); !errors.Is(err, ErrSite) || called {
			t.Fatal("observed invalid request", err)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := qualifyApply(ctx, ApplyRequest{SitePath: "/site.json", DryRun: true}, observe); !errors.Is(err, context.Canceled) || called {
		t.Fatal(err)
	}

}

func TestApplyRecoveryAndImmutableRefusals(t *testing.T) {
	site, src, s := inspectionFixture(t)
	observe := func(ctx context.Context, path string) (Plan, error) { return buildPlan(ctx, path, src) }
	l, err := openOperationLock(context.Background(), src.journal, src.owner, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = l.Begin("apply", strings.Repeat("a", 64), s.Release); err != nil {
		t.Fatal(err)
	}
	if err := l.Close(); err != nil {
		t.Fatal(err)
	}
	before := snapshot(t, filepath.Dir(site))
	for _, dry := range []bool{false, true} {
		p, err := observe(context.Background(), site)
		if err != nil {
			t.Fatal(err)
		}
		_, err = qualifyApply(context.Background(), ApplyRequest{SitePath: site, ApprovedPlan: p.PlanID, DryRun: dry}, observe)
		if !errors.Is(err, ErrRecovery) {
			t.Fatal("interruption must not become new mutation authorization", err)
		}
	}
	if snapshot(t, filepath.Dir(site)) != before {
		t.Fatal("recovery changed evidence")
	}
	// Use a separate fresh fixture: recovery is not a repair/reset permission.
	site, src, _ = inspectionFixture(t)
	oldBroker := src.broker
	src.broker = func(ctx context.Context) (provision.InstallationState, error) {
		s, err := oldBroker(ctx)
		s.Policy.GatewayUID++
		return s, err
	}
	p, err := observe(context.Background(), site)
	if err != nil {
		t.Fatal(err)
	}
	_, err = qualifyApply(context.Background(), ApplyRequest{SitePath: site, ApprovedPlan: p.PlanID, DryRun: false}, observe)
	if !errors.Is(err, ErrImmutable) {
		t.Fatal("identity migration accepted", err)
	}
}
