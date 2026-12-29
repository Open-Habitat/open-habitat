//go:build linux

package host

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/provision"
)

func TestHostServiceOutageInBothReports(t *testing.T) {
	for _, state := range []string{"inactive", "active"} {
		t.Run(state, func(t *testing.T) {
			observed := map[string]int{}
			run := func(_ context.Context, args ...string) ([]byte, error) {
				var b strings.Builder
				for _, name := range args[slices.Index(args, "--")+1:] {
					observed[name]++
					a, sub := "active", "running"
					switch {
					case name == "open-habitat-iron.service":
						a = state
					case name == "open-habitat-proc.service":
						sub = "exited"
					case name == "open-habitat-storage.service", strings.Contains(name, "@") && strings.HasSuffix(name, ".service"):
						a, sub = "inactive", "dead"
					case name == "open-habitat-guest@riley.socket":
						a, sub = "inactive", "dead"
					case strings.HasSuffix(name, ".socket"):
						sub = "listening"
					}
					fmt.Fprintf(&b, "Id=%s\nLoadState=loaded\nActiveState=%s\nSubState=%s\n\n", name, a, sub)
				}
				return []byte(b.String()), nil
			}
			installation := provision.InstallationState{Admission: []string{"local:riley"}, BoundAccounts: map[string]string{"local:riley": "riley", "local:revoked": "revoked"}}
			got := observeServiceHealth(context.Background(), installation, run, map[string]func(context.Context) bool{
				"open-habitat-iron.service": func(context.Context) bool { return false },
			})
			// The optional census has its own advisory checks; it is not a
			// dependency of the mandatory service health report.
			for _, unit := range productUnitFragments {
				if unit == censusService || unit == censusSocket {
					continue
				}
				name := strings.Replace(unit, "@.", "@riley.", 1)
				if count := observed[name]; count != 1 {
					t.Errorf("probed %s %d times, want once", name, count)
				}
				delete(observed, name)
			}
			if len(observed) != 0 || len(got) != 2 {
				t.Fatalf("unexpected probes %v; findings %+v", observed, got)
			}
			command := "start"
			if state == "active" {
				command = "restart"
			}
			if got[0].FixSuggestion != "/usr/bin/systemctl "+command+" 'open-habitat-iron.service'" || !strings.Contains(got[0].Effect, "agent") {
				t.Fatal(got[0])
			}
			if got[1].Scope != "open-habitat-guest@riley.socket" || !strings.Contains(got[1].Effect, "shared") {
				t.Fatal(got[1])
			}
			doctor, check := DoctorReport{Ready: true}, Inspection{Ready: true}
			for _, f := range got {
				doctor.add(f)
				check.addServiceFinding(f)
			}
			if doctor.Ready || check.Ready || !slices.Equal(doctor.Findings, check.ServiceFindings) {
				t.Fatalf("doctor %+v; check %+v", doctor, check)
			}
		})
	}
}
