//go:build linux

package host

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestDoctorObservesConflictingIronWithoutTouchingIt(t *testing.T) {
	root := t.TempDir()
	gw, newIron := filepath.Join(root, "gateway"), filepath.Join(root, "dedicated")
	oldIron := filepath.Join(gw, "iron")
	mustSelector(t, os.MkdirAll(oldIron, 0700))
	if got := inspectDoctorIron(gw, newIron); got.Condition != "iron_state_legacy_location" {
		t.Fatal(got)
	}
	mustSelector(t, os.Mkdir(newIron, 0700))
	for _, dir := range []string{oldIron, newIron} {
		mustSelector(t, os.WriteFile(filepath.Join(dir, "state.json"), []byte(dir), 0600))
	}
	if got := inspectDoctorIron(gw, newIron); got.Outcome != "blocked" || got.Condition != "iron_state_conflict" {
		t.Fatal(got)
	}
	for _, dir := range []string{oldIron, newIron} {
		b, err := os.ReadFile(filepath.Join(dir, "state.json"))
		mustSelector(t, err)
		if string(b) != dir {
			t.Fatal("doctor changed state")
		}
	}
}

func TestDoctorRulesReportRedactsErrorsAndDistinguishesApply(t *testing.T) {
	p := "/etc/open-habitat/site.json"
	report := DoctorReport{Ready: true, Serving: "fenced"}
	report.add(doctorRulesFinding(p, siterules.ErrApplyRequired))
	if !report.Ready || !strings.Contains(report.Findings[0].FixSuggestion, " host apply ") {
		t.Fatalf("catalogue growth should prompt separate apply: %+v", report)
	}
	report.add(doctorRulesFinding(p, errors.New("synthetic-secret-not-for-output")))
	b, err := json.Marshal(report)
	mustSelector(t, err)
	if report.Ready || strings.Contains(string(b), "synthetic-secret") {
		t.Fatalf("unsafe rules failure result: %s", b)
	}
	for _, f := range report.Findings {
		if f.Serving != "fenced" || f.Effect == "" || f.Scope == "" || f.FixSuggestion == "" || !strings.Contains(f.Verification, "doctor --host") {
			t.Fatalf("incomplete finding: %+v", f)
		}
	}
}
