//go:build linux

package host

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/open-habitat/open-habitat/internal/bootguard"
	"github.com/open-habitat/open-habitat/internal/entryfence"
	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"golang.org/x/sys/unix"
)

// Finding describes observed state, not permission to repair it. Evidence is
// deliberately categorical: never include file contents or command stderr.
type Finding struct {
	Outcome       string `json:"outcome"`
	Condition     string `json:"condition,omitempty"`
	Reason        string `json:"reason,omitempty"`
	Scope         string `json:"scope,omitempty"`
	Serving       string `json:"serving,omitempty"`
	Effect        string `json:"effect,omitempty"`
	FixSuggestion string `json:"fix_suggestion,omitempty"`
	Verification  string `json:"verification,omitempty"`
}

type DoctorReport struct {
	Serving  string    `json:"serving"`
	Ready    bool      `json:"ready"`
	Findings []Finding `json:"findings"`

	storageIdentity string
}

const doctorBinary = "/opt/open-habitat/current/open-habitat"
const doctorJournalScope = "host operation journal"

func doctorCommandFor(path string) string {
	return doctorBinary + " doctor --host --site " + shellWord(path) + " --json"
}

func shellWord(s string) string { return "'" + strings.ReplaceAll(s, "'", "'\"'\"'") + "'" }

func (r *DoctorReport) add(f Finding) {
	f.Serving = r.Serving
	r.Findings = append(r.Findings, f)
	if f.Outcome == "blocked" {
		r.Ready = false
	}
}

// Doctor reads the native sources directly. It does not take the operation
// lock, connect to socket-activated services, source files, or invoke a repair.
func Doctor(ctx context.Context, path string) (DoctorReport, error) {
	if os.Geteuid() != 0 {
		return DoctorReport{}, ErrTrust
	}
	s, err := LoadSite(path)
	if err != nil {
		return DoctorReport{}, err
	}
	r := inspectDoctor(ctx, s, path, hostServing(ctx))
	for _, f := range installedServiceFindings(ctx, path, s.Gateway) {
		r.add(f)
	}
	return r, ctx.Err()
}

func hostServing(ctx context.Context) string {
	for _, path := range []string{entryfence.UpgradePath, entryfence.AgentUpgradePath, maintenanceFile} {
		for _, name := range []string{path, path + ".next"} {
			if _, err := os.Lstat(name); err == nil {
				return "fenced"
			} else if !errors.Is(err, os.ErrNotExist) {
				return "unknown"
			}
		}
	}
	b, err := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=ActiveState", "open-habitat-gateway.service")
	if err != nil {
		return "unknown"
	}
	switch strings.TrimSpace(string(b)) {
	case "active":
		return "gateway_active_unfenced"
	case "inactive", "failed":
		return "gateway_inactive"
	default:
		return "unknown"
	}
}

func inspectDoctor(ctx context.Context, s Site, path, serving string) DoctorReport {
	r := DoctorReport{Serving: serving, Ready: true, Findings: []Finding{}}
	verify := doctorCommandFor(path)
	if serving != "gateway_active_unfenced" {
		r.add(Finding{Outcome: "advisory", Condition: serving, Scope: "site entry",
			Effect:        "The gateway is not confirmed active and unfenced. Do not treat this report as proof that people can sign in.",
			FixSuggestion: "/usr/bin/systemctl show --property=ActiveState,SubState open-habitat-gateway.service", Verification: verify})
	}
	check := doctorUnitCheck(ctx, s, path)
	if check.Outcome != "" {
		check.Verification = verify
		r.add(check)
	}
	if status, reason := observeJournal(operationDir, 0); status != "pass" {
		r.add(Finding{Outcome: "blocked", Condition: reason, Scope: doctorJournalScope,
			Effect:        "A new repair or upgrade cannot safely take ownership. An interrupted operation may still hold entry closed.",
			FixSuggestion: doctorOperationCommand(), Verification: verify})
	}
	checkHost := doctorBinary + " host check --site " + shellWord(path) + " --json"
	mount, reason, storage := observeStorage(s, productionSources())
	r.storageIdentity = storage.token
	for _, c := range []Check{{"storage.home", mount, reason}, storage.format, storage.enforcement} {
		if c.Status != "pass" {
			r.add(Finding{Outcome: "blocked", Condition: c.Code, Reason: c.Reason, Scope: "all homes",
				Effect:        "The declared home mount or quota could not be verified. Maintenance must not proceed on this evidence.",
				FixSuggestion: checkHost, Verification: verify})
		}
	}
	if bootguard.Storage() != "verified" {
		r.add(Finding{Outcome: "blocked", Condition: "storage_boot_not_verified", Scope: "all homes",
			Effect:        "The expected home mount and quota policy are not proven for this boot; do not open entry based on this observation.",
			FixSuggestion: checkHost, Verification: verify})
	}
	if _, err := observePool(ctx, s, false); err != nil {
		r.add(Finding{Outcome: "blocked", Condition: "identity_pool_unverified", Scope: "site accounts",
			Effect:        "Bound identities and the declared UID range could not be reconciled. A maintenance restart must not resolve this by assigning another account.",
			FixSuggestion: checkHost, Verification: verify})
	}
	if f := inspectDoctorIron(gatewayStateAt, ironStateDir); f.Outcome != "" {
		f.Verification = verify
		r.add(f)
	}
	if _, err := provision.InspectSiteRules(); err != nil {
		r.add(doctorRulesFinding(path, err))
	}
	if c := ServerBrowserCheck(ctx); c.Status != "pass" {
		r.add(Finding(*serverBrowserProblem(c.Reason, "")))
	} else if c := ServerBrowserPolicyCheck(); c.Status != "pass" {
		r.add(Finding(*serverBrowserProblem("google_chrome_minimum_satisfied", c.Reason)))
	}
	return r
}

func doctorOperationCommand() string {
	fd, err := openDir(operationDir, 0, true)
	if err == nil {
		defer unix.Close(fd)
		var op Operation
		raw, err := readPrivateAt(fd, "active.json", 0)
		if err == nil && decodeOperation(raw, &op) == nil {
			return doctorBinary + " host operation show " + op.ID + " --json"
		}
	}
	return "/usr/bin/stat -- " + operationDir + "/active.json " + operationDir + "/active.json.next"
}

func inspectDoctorIron(gateway, iron string) Finding {
	old := gateway + "/iron"
	f := Finding{Scope: "site model and search keys", FixSuggestion: "/usr/bin/stat -- " + shellWord(old) + " " + shellWord(iron)}
	oldInfo, oldErr := os.Lstat(old)
	newInfo, newErr := os.Lstat(iron)
	switch {
	case oldErr == nil && newErr == nil:
		f.Outcome, f.Condition = "blocked", "iron_state_conflict"
		f.Effect = "Both state paths exist. Neither is known to supersede the other; moving or merging them could lose site key state."
	case oldErr == nil && oldInfo.IsDir() && errors.Is(newErr, os.ErrNotExist):
		f.Outcome, f.Condition = "advisory", "iron_state_legacy_location"
		f.Effect = "Iron state is still under the gateway. A qualified upgrade moves it only with both writers stopped; do not move it by hand."
	case oldErr != nil && !errors.Is(oldErr, os.ErrNotExist), newErr != nil && !errors.Is(newErr, os.ErrNotExist), oldErr == nil, newErr == nil && !newInfo.IsDir():
		f.Outcome, f.Condition = "blocked", "iron_state_unverified"
		f.Effect = "An iron state path is unreadable or is not a directory. No repair may assume it is empty."
	default:
		return Finding{}
	}
	return f
}

func doctorRulesFinding(path string, err error) Finding {
	f := Finding{Scope: "site rules", Verification: doctorCommandFor(path)}
	if errors.Is(err, siterules.ErrApplyRequired) {
		f.Outcome, f.Condition = "advisory", "site_rules_apply_required"
		f.Effect = "Existing rules remain in force; their settings cannot be read or changed until the catalogue is published. Upgrade will not publish it."
		f.FixSuggestion = doctorBinary + " host apply --site " + shellWord(path) + " --dry-run --json"
	} else {
		f.Outcome, f.Condition = "blocked", "site_rules_unavailable"
		f.Effect = "Required rules cannot be verified. Do not recreate them from defaults or open entry on this evidence."
		f.FixSuggestion = doctorBinary + " host plan --site " + shellWord(path) + " --json"
	}
	return f
}

func doctorUnitCheck(ctx context.Context, s Site, path string) Finding {
	ps, err := nativePreparePolicies(ctx, s)
	if err != nil {
		return Finding{Outcome: "blocked", Condition: "unit_expectation_unavailable", Scope: "system services",
			Effect:        "The expected host policy could not be calculated; no unit can be safely repaired.",
			FixSuggestion: "/usr/bin/systemctl show --property=FragmentPath,DropInPaths open-habitat-gateway.service open-habitat-broker.service"}
	}
	paths, err := unitSearchPaths(ctx)
	if err != nil || unitOverridesSafe(paths, unitDir, 0) != nil {
		return Finding{Outcome: "blocked", Condition: "effective_unit_policy_unverified", Scope: "system services",
			Effect:        "An effective fragment or override cannot be trusted; restarting with it could change how the site runs. No override will be overwritten.",
			FixSuggestion: "/usr/bin/systemctl cat open-habitat-gateway.service open-habitat-broker.service"}
	}
	ps = append(ps, applyUnitPolicies(s)...)
	var repair Finding
	for i, p := range ps {
		got, err := policyBytes("/", p, 0)
		if err == nil && got.Mode == 0644 && got.Content == p.Content {
			continue
		}
		f := Finding{Outcome: "blocked", Condition: "local_policy_difference", Scope: p.Path,
			Effect:        "The managed file differs from the expected product file. Maintenance will not overwrite an unknown edit.",
			FixSuggestion: fmt.Sprintf("/usr/bin/python3 -c 'import json,sys; sys.stdout.write(next(p[\"Content\"] for p in json.load(open(sys.argv[1])) if p[\"Path\"] == sys.argv[2]))' /opt/open-habitat/current/unit-policies.json %s | /usr/bin/diff -u -- %s -", shellWord(p.Path), shellWord(p.Path))}
		if errors.Is(err, os.ErrNotExist) {
			f.Condition, f.Effect = "managed_policy_missing", "The product file is missing; a restart may not restore the affected service."
		} else if err == nil && p.Path == applyUnitPolicies(s)[2].Path && repairableUnitPolicy(got, p) {
			f.Outcome, f.Condition = "repairable", "managed_policy_legacy"
			f.Effect = "The gateway unit is an exact older managed variant. A restart will keep using the old policy until the product reinstalls it."
			f.FixSuggestion = doctorBinary + " host apply --site " + shellWord(path) + " --dry-run --json"
			repair = f
			ps[i].Content = got.Content
			continue
		}
		return f
	}
	if verifyUnitPolicies(ctx, ps) != nil {
		return Finding{Outcome: "blocked", Condition: "effective_unit_policy_mismatch", Scope: "system services",
			Effect:        "Managed bytes match on disk but the effective unit paths could not be verified.",
			FixSuggestion: "/usr/bin/systemctl show --property=FragmentPath,DropInPaths open-habitat-gateway.service open-habitat-broker.service"}
	}
	if repair.Outcome != "" {
		return repair
	}
	b, err := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=NeedDaemonReload", "open-habitat-gateway.service")
	if err == nil && strings.TrimSpace(string(b)) == "no" {
		return Finding{}
	}
	if err == nil && strings.TrimSpace(string(b)) == "yes" {
		return Finding{Outcome: "repairable", Condition: "managed_policy_reload_pending", Scope: "open-habitat-gateway.service",
			Effect:        "The managed gateway unit on disk is correct, but systemd has not loaded it. The next restart may use stale unit settings.",
			FixSuggestion: doctorBinary + " host apply --site " + shellWord(path) + " --dry-run --json"}
	}
	return Finding{Outcome: "blocked", Condition: "managed_policy_reload_unknown", Scope: "open-habitat-gateway.service",
		Effect:        "It is not known whether systemd has read the managed unit; do not rely on a restart.",
		FixSuggestion: "/usr/bin/systemctl show --property=NeedDaemonReload open-habitat-gateway.service"}
}
