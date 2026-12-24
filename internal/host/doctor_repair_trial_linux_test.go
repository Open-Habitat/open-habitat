//go:build linux && newest_release_trial

package host

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"
)

func TestDoctorClosureUsesSocketAndProcessEvidence(t *testing.T) {
	header := "Num RefCount Protocol Flags Type St Inode Path\n"
	row := "000: 00000002 00000000 00010000 0001 01 00000001 "
	if !doctorSocketsClosed(header+row+"/run/unrelated.sock\n") || doctorSocketsClosed(header+row+"/var/run/open-habitat/users/example/agent.sock\n") || doctorSocketsClosed(header+row+"/run/open-habitat/broker.sock\n") || doctorSocketsClosed("garbled\n") {
		t.Fatal("socket closure used something other than kernel endpoint evidence")
	}
	if !cgroupHasUnit("0::/user.slice/user-1234.slice/open-habitat-daemon@example.service/children\n", "open-habitat-daemon@example.service") || cgroupHasUnit("0::/other.slice/other-open-habitat-daemon@example.service\n", "open-habitat-daemon@example.service") {
		t.Fatal("writer closure did not use the exact cgroup unit")
	}
}

func TestDoctorAcceptedRecoveryUsesOnlyCurrentAdmissions(t *testing.T) {
	current := []upgradeUser{{Name: "withdrawn", UID: 12345}, {Name: "current", UID: 12346, Admitted: true}}
	got := admittedUpgradeUsers(current)
	if len(got) != 1 || got[0].Name != "current" || !slices.EqualFunc(current, []string{"withdrawn", "current"}, func(u upgradeUser, name string) bool { return u.Name == name }) {
		t.Fatalf("recovery altered the census or included a withdrawn account: %+v %+v", current, got)
	}
}

func TestDoctorRepairReadbackAndSameOwnerRetry(t *testing.T) {
	for _, caseName := range []string{"interrupted repair", "wrong readback", "unknown policy", "healthy no-op", "unavailable rules"} {
		t.Run(caseName, func(t *testing.T) {
			ctx := t.Context()
			d, req, events, owner := upgradeTestDriver(t)
			state := Finding{Outcome: "repairable", Condition: "managed_policy_legacy"}
			if caseName == "unknown policy" {
				state = Finding{Outcome: "blocked", Condition: "local_policy_difference"}
			}
			if caseName == "healthy no-op" {
				state = Finding{}
				d.noChange = func(UpgradePlan) bool { return true }
			}
			observed := func(context.Context) Finding { return state }
			started := 0
			stopped := errors.New("synthetic repair interruption")
			d.steps[1].run = func(ctx context.Context, _ *Lock, _ Operation) error {
				return runDoctorRepair(ctx, observed, func(context.Context) error {
					started++
					if started == 1 && caseName == "interrupted repair" {
						// Bytes made durable; systemd has not read them yet.
						state.Condition = "managed_policy_reload_pending"
						return stopped
					}
					if caseName != "wrong readback" {
						state = Finding{}
					}
					return nil
				}, func() error {
					if caseName == "unavailable rules" {
						return stopped
					}
					return nil
				})
			}
			r, err := executeUpgrade(ctx, req, d)
			if caseName == "healthy no-op" {
				if err != nil || len(*events) != 0 || r.Outcome != "no_change" || r.Operation != nil || started != 0 {
					t.Fatalf("no-op touched the site: %+v %v %v", r, err, *events)
				}
				return
			}
			if err == nil || r.EntryClosure != "verified_closed" || r.Operation == nil || strings.Contains(strings.Join(*events, ","), "verified") {
				t.Fatalf("repair failure did not leave entry closed: %+v %v %v", r, err, *events)
			}
			if (caseName == "unknown policy" || caseName == "unavailable rules") && started != 0 {
				t.Fatal("doctor overwrote unknown input")
			}
			if caseName != "interrupted repair" {
				return
			}
			wrongPlan := req
			wrongPlan.ApprovedPlan = strings.Repeat("d", 64)
			if _, err := executeUpgrade(ctx, wrongPlan, d); err == nil || started != 1 {
				t.Fatal("competing plan attempted repair")
			}
			*owner = false
			if _, err := executeUpgrade(ctx, req, d); !errors.Is(err, ErrUpgradeOwner) || started != 1 {
				t.Fatalf("competing owner attempted repair: %v", err)
			}
			*owner = true
			resumed, err := executeUpgrade(ctx, req, d)
			if err != nil || resumed.Operation.ID != r.Operation.ID || started != 2 || state.Outcome != "" {
				t.Fatalf("same owner failed to resume: %+v %v", resumed, err)
			}
		})
	}
}
