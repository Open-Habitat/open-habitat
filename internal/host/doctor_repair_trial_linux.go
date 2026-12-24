//go:build linux && newest_release_trial

package host

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/entryfence"
	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/upgradenotice"
	"golang.org/x/sys/unix"
)

// Repair uses the upgrade journal and acceptance fence but never moves a
// selector, installs a package, publishes an admission decision or changes a
// home. The only standalone write supported by this trial is the existing
// byte-recognised gateway unit repair.
func Repair(ctx context.Context, req UpgradeRequest) (UpgradeResult, error) {
	if os.Geteuid() != 0 {
		return UpgradeResult{}, ErrTrust
	}
	if !req.DryRun && (!req.ApproveMaintenance || !digestRE.MatchString(req.ApprovedPlan)) {
		return UpgradeResult{}, ErrMaintenanceApproval
	}
	s, err := LoadSite(req.SitePath)
	if err != nil {
		return UpgradeResult{}, err
	}
	n := &nativeUpgrade{site: s, request: req, n: &nativeApply{site: s, verifySelectedRelease: true}, trialSource: s.Release.ManifestSHA256,
		captureBroker: provision.CaptureBrokerBaseline, verifyBroker: provision.VerifyBrokerPreserved, gatewayDigest: gatewayStateDigest}
	owner := generationPath(s) + "/open-habitat"
	isOwner := func() bool {
		exe, err := os.Executable()
		if err != nil || exe != owner {
			return false
		}
		want, err := trustedFileDigest(owner)
		if err != nil {
			return false
		}
		running, err := fileDigest("/proc/self/exe")
		return err == nil && running == want
	}
	binding := func(ctx context.Context, path string) (string, error) {
		id, err := inputBinding(ctx, path)
		return trialDigest([]byte("doctor.repair.v1\x00" + path + "\x00" + id)), err
	}
	checkRelease := func(ctx context.Context) (AuthenticatedRelease, error) {
		installed, r, err := installedRelease()
		if err != nil || installed.Release != s.Release || !upgradeDeclarationSame(installed, s) {
			return r, ErrUpgradeTarget
		}
		im, exists, err := installedImmutable()
		if err != nil || !exists || im != s.Immutable() {
			return r, ErrImmutable
		}
		if err := generationMatches(ctx, s, r); err != nil {
			return r, err
		}
		if err := r.RequireCoreRuntime(); err != nil {
			return r, err
		}
		return r, nil
	}
	checkHomes := func(ctx context.Context, r AuthenticatedRelease, users []upgradeUser) error {
		version, member, sha := taskfleetPin(r.manifest)
		runtime, err := generationRuntime(generationPath(s), "core")
		if err != nil {
			return err
		}
		return trialPriorHomes(ctx, trialWriterPin{r.Platform(), version, member, sha}, runtime, 0, users, userCommandOutput)
	}
	n.trialReady = func(ctx context.Context) error {
		if c := doctorUnitCheck(ctx, s, req.SitePath); c.Outcome != "" {
			return ErrUnitPolicy
		}
		if err := doctorRulesReady(); err != nil {
			return err
		}
		// Prove the installed guard and writer bytes, not a mutable home
		// after stopping the server. Repair changes no runtime or home.
		_, err := checkRelease(ctx)
		return err
	}
	plan := func(ctx context.Context, path string) (UpgradePlan, error) {
		p := UpgradePlan{Protocol: "doctor.repair.v1", Predecessor: s.Release, Target: s.Release, OwnerBinary: owner, Approvable: true, Checks: []Check{}, Actions: []Action{}}
		r, err := checkRelease(ctx)
		if err != nil {
			return p, err
		}
		report := inspectDoctor(ctx, s, path, hostServing(ctx))
		for _, f := range report.Findings {
			// The shared driver checks ownership under lock. Including the
			// started journal in its own plan would make every retry stale.
			if f.Scope == doctorJournalScope {
				continue
			}
			if f.Outcome == "repairable" {
				f.FixSuggestion = shellWord(owner) + " doctor --host --repair --site " + shellWord(path) + " --dry-run --json"
				p.Actions = append(p.Actions, Action{"doctor.repair_gateway_unit", "planned", f.Condition})
			}
			p.Approvable = p.Approvable && f.Outcome != "blocked"
			p.Findings = append(p.Findings, f)
		}
		state, err := provision.InspectInstallation(ctx)
		if err != nil {
			return p, err
		}
		if c := removalCheck(state); c.Status != "pass" {
			p.Checks = append(p.Checks, c)
			p.Approvable = false
		}
		if reason := doctorRepairPreconditions(ctx, s, r, state); reason != "" {
			p.Findings = append(p.Findings, Finding{Outcome: "blocked", Condition: reason, Scope: "site",
				Serving: report.Serving, Effect: "The selected release cannot pass structural acceptance after a unit-only repair. Maintenance would leave entry closed.",
				FixSuggestion: doctorBinary + " host check --site " + shellWord(path) + " --json", Verification: doctorCommandFor(path)})
			p.Approvable = false
		}
		p.Work, err = observeUpgradeWork(ctx, s, owner)
		if err != nil {
			return p, err
		}
		if err := checkHomes(ctx, r, p.Work); err != nil {
			return p, err
		}
		for i := range p.Work {
			// The announcement's receipt changes because this operator told
			// people. The consent is for work, not the advisory receipt.
			p.Work[i].Notice = nil
		}
		p.InterruptionRequired = len(p.Actions) != 0 && interruptionRequired(p.Work)
		if p.InterruptionRequired {
			p.Actions = append(p.Actions, Action{"doctor.stop_native_work", "planned", "stops_daemons_and_background_processes_restart_records_not_proven"})
		}
		if err := doctorWriteSpace(); err != nil && len(p.Actions) != 0 {
			p.Findings = append(p.Findings, Finding{Outcome: "blocked", Condition: "maintenance_space_unverified", Scope: "host journal and managed unit",
				Serving: report.Serving, Effect: "The filesystems may not have room for atomic repair records. Entry will stay as it is.",
				FixSuggestion: "/usr/bin/df -h -- " + operationDir + " " + unitDir, Verification: shellWord(owner) + " doctor --host --repair --site " + shellWord(path) + " --dry-run --json"})
			p.Approvable = false
		}
		if report.Serving == "fenced" || report.Serving == "unknown" {
			// Fresh repair never adopts a fence it did not publish. Resume
			// after quiescing bypasses this preview and uses the journal.
			p.Checks = append(p.Checks, Check{"doctor.service", "unavailable", "entry_ownership_unverified"})
			p.Approvable = false
		} else if len(p.Actions) == 0 && report.Serving != "gateway_active_unfenced" {
			p.Checks = append(p.Checks, Check{"doctor.service", "unavailable", "no_automatic_start_without_recognised_repair"})
			p.Approvable = false
		}
		id, err := binding(ctx, path)
		if err != nil {
			return p, err
		}
		machine, err := hostIdentity(productionSources())
		if err != nil {
			return p, err
		}
		b, _ := json.Marshal([]any{p, id, machine, state.Token, report.storageIdentity})
		p.PlanID = trialDigest(b)
		return p, nil
	}
	preQuiesce := func(ctx context.Context, l *Lock, o Operation) (Operation, error) {
		p, err := plan(ctx, req.SitePath)
		if err == nil && p.PlanID == o.PlanID && p.Approvable && (!p.InterruptionRequired || req.ApproveInterruption) {
			return o, nil
		}
		completed, advanceErr := l.Advance(o, "completed", "completed", "precondition_changed")
		if advanceErr != nil {
			return o, errors.Join(err, recoveryAs(advanceErr, "publication_split"))
		}
		return completed, errors.Join(ErrStalePlan, err)
	}
	d := upgradeDriver{journal: operationDir, now: time.Now, plan: plan, binding: binding, stage: func(context.Context) error { return nil },
		isOwner: isOwner, prepare: n.prepare,
		preQuiesce: preQuiesce, fence: n.failureFence, verifyComplete: n.complete, finishAccepted: n.finishAccepted,
		noChange: func(p UpgradePlan) bool { return len(p.Actions) == 0 }, notice: upgradenotice.Path,
		reach: func() []upgradeUser { return n.proof.Users }, daemonsActive: daemonsActive, removing: removalUnderWay,
		steps: []upgradeStep{{"quiescing", n.quiesce}, {"activating", func(ctx context.Context, _ *Lock, _ Operation) error {
			if err := verifyDoctorClosure(n.proof.Users, false); err != nil {
				return err
			}
			if err := n.preserved(ctx); err != nil {
				return err
			}
			state, err := provision.InspectInstallation(ctx)
			if err != nil || removalCheck(state).Status != "pass" {
				return errors.Join(ErrRemovalUnderWay, err)
			}
			if err := doctorWriteSpace(); err != nil {
				return err
			}
			if status, _, storage := observeStorage(s, productionSources()); status != "pass" || storage.format.Status != "pass" || storage.enforcement.Status != "pass" {
				return ErrNativeApply
			}
			r, err := checkRelease(ctx)
			if err != nil {
				return err
			}
			if doctorRepairPreconditions(ctx, s, r, state) != "" {
				return ErrNativeApply
			}
			if err := runDoctorRepair(ctx, func(ctx context.Context) Finding { return doctorUnitCheck(ctx, s, req.SitePath) }, func(ctx context.Context) error { return repairGatewayUnit(ctx, s) }, doctorRulesReady); err != nil {
				return err
			}
			return n.startAcceptedConsumers(ctx, n.proof.Users)
		}}, {"verifying", n.verify}, {"verified", n.open}}}
	if !req.DryRun && !upgradeCandidate(d.journal, d.owner, req.ApprovedPlan) && !d.isOwner() {
		return UpgradeResult{Plan: UpgradePlan{OwnerBinary: owner}}, ErrUpgradeOwner
	}
	out, err := executeUpgrade(ctx, req, d)
	if out.Outcome == "upgraded" {
		out.Outcome = "repaired"
	}
	return out, err
}

// Same-release repair stages no archives, but the journal and unit each
// need room for bounded updates and their pending copies. Keep headroom on
// both mounts before an outage and again before publication.
func doctorWriteSpace() error {
	for _, dir := range []string{filepath.Dir(operationDir), unitDir} {
		var st unix.Statfs_t
		if unix.Statfs(dir, &st) != nil || st.Bsize <= 0 || st.Bavail < uint64(8*MaxSiteBytes)/uint64(st.Bsize)+1 || st.Files != 0 && st.Ffree < 16 {
			return ErrUpgradeBlocked
		}
	}
	return nil
}

// Match the static acceptance checks that the unit repair cannot change.
func doctorRepairPreconditions(ctx context.Context, s Site, r AuthenticatedRelease, state provision.InstallationState) string {
	switch {
	case !needrestartOverrideMatches():
		return "needrestart_policy_mismatch"
	case !integrationsConfigMatches():
		return "integrations_configuration_mismatch"
	case !admissionPublished(state, s) || state.Epoch != state.ObservedEpoch:
		return "admission_not_observed"
	case !gatewayConfigurationMatches(s):
		return "gateway_configuration_mismatch"
	case !provision.IntegrationSetupPublished(ctx, s.BrowserSetup()):
		return "integration_setup_not_published"
	case sessionPolicyReady(ctx) != nil:
		return "session_policy_not_ready"
	}
	if shell, subjects := s.LoginShellPolicy(); !provision.LoginShellsPublished(ctx, shell, subjects) {
		return "login_shell_policy_not_published"
	}
	if c, err := r.ObserveRuntimePackages(ctx, s.Profiles); err != nil || c.Status != "pass" {
		return "runtime_packages_unverified"
	}
	return ""
}

// runDoctorRepair is called only after proof of the closed maintenance
// window. A retry rereads the known endpoint; it does not replay a blind write.
func runDoctorRepair(ctx context.Context, observe func(context.Context) Finding, repair func(context.Context) error, rules func() error) error {
	if err := rules(); err != nil {
		return err
	}
	switch f := observe(ctx); f.Outcome {
	case "":
		return nil
	case "repairable":
		if f.Condition != "managed_policy_legacy" && f.Condition != "managed_policy_reload_pending" {
			return ErrUnitPolicy
		}
		if err := repair(ctx); err != nil {
			return err
		}
		if observe(ctx).Outcome != "" {
			return ErrUnitPolicy
		}
		return nil
	default:
		return ErrUnitPolicy
	}
}

func doctorRulesReady() error {
	_, err := provision.InspectSiteRules()
	if errors.Is(err, siterules.ErrApplyRequired) {
		return nil
	}
	if err != nil {
		return siterules.ErrUnavailable
	}
	return nil
}

// Service state cannot prove closure: socket activation and surviving writer
// processes are observed independently before a trial repairs native state.
func verifyDoctorClosure(users []upgradeUser, iron bool) error {
	for _, name := range []string{entryfence.UpgradePath, entryfence.AgentUpgradePath, maintenanceFile} {
		if _, err := trustedBytes(name, 4096); err != nil {
			return ErrEntryFence
		}
	}
	b, err := os.ReadFile("/proc/net/unix")
	if err != nil || !doctorSocketsClosed(string(b)) {
		return ErrEntryFence
	}
	dirs, err := os.ReadDir("/proc")
	if err != nil {
		return ErrEntryFence
	}
	units := []string{"open-habitat-broker.service", "open-habitat-gateway.service"}
	if iron {
		units = append(units, "open-habitat-iron.service")
	}
	for _, u := range users {
		units = append(units, "open-habitat-daemon@"+u.Name+".service", "open-habitat-secrets@"+u.Name+".service")
	}
	for _, dir := range dirs {
		if _, err := strconv.ParseUint(dir.Name(), 10, 32); err != nil {
			continue
		}
		b, err := os.ReadFile(filepath.Join("/proc", dir.Name(), "cgroup"))
		if errors.Is(err, os.ErrNotExist) {
			continue // exited since the proc directory listing
		}
		if err != nil || slices.ContainsFunc(units, func(unit string) bool { return cgroupHasUnit(string(b), unit) }) {
			return ErrEntryFence
		}
	}
	return nil
}

func doctorSocketsClosed(table string) bool {
	rows := strings.Split(strings.TrimSpace(table), "\n")
	if !strings.HasPrefix(rows[0], "Num") {
		return false
	}
	for _, row := range rows[1:] {
		cols := strings.Fields(row)
		if len(cols) < 7 {
			return false
		}
		if len(cols) >= 8 {
			path := strings.Replace(cols[7], "/var/run/", "/run/", 1)
			if path == "/run/open-habitat/broker.sock" || path == "/run/open-habitat/revoke.sock" || strings.HasPrefix(path, "/run/open-habitat/users/") {
				return false
			}
		}
	}
	return true
}

func cgroupHasUnit(cgroup, unit string) bool {
	for _, line := range strings.Split(cgroup, "\n") {
		parts := strings.SplitN(line, ":", 3)
		if len(parts) == 3 && slices.Contains(strings.Split(parts[2], "/"), unit) {
			return true
		}
	}
	return false
}
