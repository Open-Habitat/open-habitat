//go:build linux

package cli

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/anthropickey"
	"github.com/open-habitat/open-habitat/internal/chromeruntime"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/host"
	"github.com/open-habitat/open-habitat/internal/securityaudit"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func hostCommand(args []string) (any, error) {
	if len(args) >= 1 && args[0] == "audit" {
		if len(args) != 2 || args[1] != "show" {
			return nil, usage("expected host audit show [--json]")
		}
		if os.Geteuid() != 0 {
			return nil, &cliError{code: "root_required", message: "host audit show must be run as root on the Habitat host", exit: 1}
		}
		report, err := (securityaudit.Store{Dir: gateway.StateDir}).Read()
		if err != nil {
			return nil, system("audit_read_failed", "could not read gateway audit records; check the audit files and permissions in "+gateway.StateDir)
		}
		return envelope(report), nil
	}
	if len(args) >= 1 && args[0] == "owner" {
		return hostOwnerCommand(args[1:])
	}
	if len(args) >= 1 && args[0] == "sign-in-link" {
		return hostSignInLinkCommand(args[1:])
	}
	if len(args) >= 1 && args[0] == "browser" {
		return hostBrowserCommand(args[1:])
	}

	if len(args) >= 2 && args[0] == "config" && (args[1] == "path" || args[1] == "show") {
		path := "/etc/open-habitat/site.json"
		source := "default"
		if len(args) == 4 && args[2] == "--site" && filepath.IsAbs(args[3]) && filepath.Clean(args[3]) == args[3] && args[3] != "/" {
			path = args[3]
			source = "flag"
		} else if len(args) != 2 {
			return nil, usage("expected host config path|show [--site /absolute/site.json]")
		}
		result := map[string]any{"path": path, "source": source, "environment": "ignored", "release_directory": "/var/lib/open-habitat/release", "data_root": "/var/lib/open-habitat/host"}
		if args[1] == "show" {
			if os.Geteuid() != 0 {
				return nil, hostError(host.ErrTrust)
			}
			site, e := host.LoadSite(path)
			if e != nil {
				return nil, hostError(e)
			}
			result["site"] = site
			result["site_source"] = "file"
			result["secrets"] = "protected_file_references_only"
		}
		return envelope(result), nil
	}
	// Parse the entire selector before reading any host file. Never echo rejected
	// values: a misplaced protected value might itself be a secret.
	if len(args) == 3 && args[0] == "operation" && args[1] == "show" {
		if !regexp.MustCompile(`^[0-9a-f]{32}$`).MatchString(args[2]) {
			return nil, usage("host operation show requires a 32-character lowercase hexadecimal operation ID")
		}
		o, e := host.ShowOperation(args[2])
		if errors.Is(e, os.ErrNotExist) {
			e = host.ErrNotFound
		}
		if e != nil {
			return nil, hostError(e)
		}
		if o.Kind == "upgrade" {
			return envelope(map[string]any{"operation": o, "owner_binary": "/opt/open-habitat/generations/" + o.OwnerGeneration + "/open-habitat"}), nil
		}
		return envelope(o), nil
	}
	if len(args) != 3 || (args[0] != "check" && args[0] != "plan") || args[1] != "--site" || !filepath.IsAbs(args[2]) || filepath.Clean(args[2]) != args[2] || args[2] == "/" {
		return nil, usage("expected host check|plan --site /absolute/site.json, host browser check|install, host sign-in-link, or host operation show ID; no environment overrides or output files")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	if args[0] == "check" {
		r, e := host.Inspect(ctx, args[2])
		if e != nil {
			return nil, hostError(e)
		}
		for _, c := range host.InspectMetadata(ctx) {
			r.Checks = append(r.Checks, c)
			if c.Status != "pass" {
				r.Ready = false
			}
		}
		r.Warnings = append(r.Warnings, host.BindingWarnings(ctx)...)
		r.Warnings = append(r.Warnings, host.SiteRulesWarnings(args[2])...)
		if !r.Ready {
			message := "host checks failed or are unavailable; inspect error.result.data.checks"
			if len(r.ServiceFindings) != 0 {
				message += " and error.result.data.service_findings"
			}
			return nil, hostBlocked("host_check_blocked", message, r)
		}
		return hostCheckEnvelope(r), nil
	}
	p, e := host.BuildPlan(ctx, args[2])
	if e != nil {
		return nil, hostError(e)
	}
	if !p.Approvable {
		return nil, hostBlocked("host_plan_blocked", "plan qualification is incomplete; inspect error.result.data; do not bypass unavailable checks", p)
	}
	return envelope(p), nil
}
func hostBrowserCommand(args []string) (any, error) {
	preview := len(args) == 2 && args[0] == "install" && args[1] == "--dry-run"
	if !preview && (len(args) != 1 || args[0] != "check") {
		return nil, usage("expected host browser check [--json], host browser install --dry-run [--json], or host browser install --output=jsonl")
	}
	ctx := context.Background()
	if args[0] == "check" {
		check := host.ServerBrowserCheck(ctx)
		if check.Status != "pass" {
			return nil, hostBlocked(chromeruntime.Code, chromeruntime.Hint, check)
		}
		return envelope(check), nil
	}
	if os.Geteuid() != 0 {
		return nil, &cliError{code: "root_required", message: "host browser install must be run as root on the Habitat host", exit: 1}
	}
	plan := host.PreviewServerBrowserInstall(ctx)
	if plan.Blocked {
		return nil, hostBlocked("server_browser_install_blocked", "browser repair preflight failed; inspect error.result.data.checks", plan)
	}
	return envelope(plan), nil
}

func hostCheckEnvelope(r host.Inspection) map[string]any {
	out := envelope(r)
	if len(r.Warnings) > 0 {
		out["warnings"] = r.Warnings
	}
	return out
}

func hostBlocked(code, message string, result any) *cliError {
	out := envelope(result)
	if warnings := hostResultWarnings(result); len(warnings) != 0 {
		out["warnings"] = warnings
	}
	b, _ := json.Marshal(out)
	return &cliError{code: code, message: message, exit: 1, result: b}
}

// hostResultWarnings keeps the operator's fix beside the failure in both
// JSON and human output.
func hostResultWarnings(result any) []host.Warning {
	switch r := result.(type) {
	case host.Inspection:
		return r.Warnings
	case host.Plan:
		return r.Warnings
	case host.ApplyResult:
		if len(r.Warnings) != 0 {
			return r.Warnings
		}
		return r.Plan.Warnings
	case *host.Inspection:
		return r.Warnings
	case *host.Plan:
		return r.Warnings
	case *host.ApplyResult:
		if len(r.Warnings) != 0 {
			return r.Warnings
		}
		return r.Plan.Warnings
	case host.DoctorReport:
		var warnings []host.Warning
		for _, f := range r.Findings {
			if f.Outcome == "blocked" && strings.HasPrefix(f.Condition, "release.profile.") {
				warnings = append(warnings, host.Warning{Code: "release_profile_" + f.Reason, Message: f.Effect, FixSuggestion: f.FixSuggestion})
			}
		}
		return warnings
	}
	return nil
}
func hostError(e error) *cliError {
	ce := hostErrorBase(e)
	var apt *host.AptFailure
	if errors.As(e, &apt) && (strings.HasPrefix(ce.code, "runtime_package_install_") || strings.HasPrefix(ce.code, "runtime_package_solve_")) {
		ce.message += "; " + apt.Error()
	}
	return ce
}

func hostErrorBase(e error) *cliError {
	var requirement *host.UbuntuRequirementError
	var owner *host.UpgradeOwnerRequired
	if errors.As(e, &owner) {
		b, _ := json.Marshal(envelope(map[string]any{"owner_binary": owner.OwnerBinary, "operation_id": owner.OperationID, "journal_schema_version": owner.JournalSchema}))
		return &cliError{code: "upgrade_owner_required", message: "journal belongs to a newer upgrade owner; invoke error.result.data.owner_binary by its explicit immutable path; this inspector did not interpret or rewrite the journal", exit: 1, result: b}
	}
	switch {
	case errors.Is(e, host.ErrUpgradeOwner):
		return &cliError{code: "upgrade_owner_required", message: "invoke result.data.plan.owner_binary by its explicit immutable path; never use current for recovery", exit: 1}
	case errors.Is(e, host.ErrTaskfleetCutover):
		return &cliError{code: "upgrade_taskfleet_edge_unqualified", message: "require a qualified Linux Taskfleet cutover, both pinned executables, and the original per-home activation plan", exit: 1}
	case errors.Is(e, host.ErrUpgradeTarget):
		return &cliError{code: "upgrade_target_invalid", message: "require an authenticated compatible named successor, exact product bytes and unchanged site declaration", exit: 1}
	case errors.Is(e, host.ErrUpgradeBlocked):
		return &cliError{code: "host_upgrade_blocked", message: "upgrade qualification is incomplete; inspect typed checks", exit: 1}
	case errors.Is(e, host.ErrMaintenanceApproval):
		return &cliError{code: "maintenance_approval_required", message: "explicit --approve-maintenance is required", exit: 1}
	case errors.Is(e, host.ErrRemovalUnderWay):
		return &cliError{code: "upgrade_removal_in_progress", message: "a person's removal is deleting data (admin access list shows it removing); nothing was stopped; after the removal completes, repeat the upgrade: with a fresh plan, or with the same plan when error.result.data.operation shows one already begun", exit: 1}
	case errors.Is(e, host.ErrWorkBusy):
		return &cliError{code: "upgrade_work_busy", message: "active or unobservable work requires explicit --approve-interruption; unavailable service inventory cannot be guessed", exit: 1}
	case errors.Is(e, host.ErrEntryFence):
		return &cliError{code: "entry_fence_unavailable", message: "cannot durably confirm closed HTTP entry; keep external ingress closed and inspect operation and gateway state", exit: 2}
	case errors.Is(e, host.ErrUnitPolicy):
		return &cliError{code: "foreign_unit_policy", message: "product unit fragments or overrides conflict with the qualified policy; no automatic overwrite is available", exit: 1}
	// Stage context must never demote a trust, drift or recovery refusal.
	case errors.Is(e, host.ErrImmutable):
		return &cliError{code: "immutable_identity_changed", message: "ordinary maintenance cannot migrate the initialized gateway or identity pool", exit: 1}
	case errors.Is(e, host.ErrTrust):
		return &cliError{code: "unsafe_host_input", message: "require root-owned trusted parents and private regular files; run deliberate operator reads as root", exit: 1}
	case errors.Is(e, host.ErrRecovery):
		message := "operation evidence is incomplete; inspect the operator guide; only a verified prepare session_restarting or pre-publication apply continuation may use a fresh preview approval, never reset evidence"
		// An upgrade names its reason (error.result.data.recovery); the
		// operator guide says what each one asks of the operator.
		if r, _ := host.RecoveryOf(e); r.Reason != "unclassified" {
			message = "upgrade refused with reason " + r.Reason
			if r.Record != "" {
				message += " on record " + r.Record
			}
			message += "; inspect error.result.data.recovery and the operator guide's reason table; never reset evidence or bypass the check"
		}
		return &cliError{code: "recovery_required", message: message, exit: 1}
	case errors.Is(e, host.ErrUnstable):
		return &cliError{code: "observation_unstable", message: "host inputs changed during observation; re-run the read", exit: 1}
	case errors.Is(e, host.ErrReleaseArchive):
		return &cliError{code: "release_archive_invalid", message: "release archive or non-Ubuntu lock bytes do not match the authenticated release; identify the mismatching bytes before continuing", exit: 1}
	case errors.Is(e, host.ErrReleasePlatform):
		return &cliError{code: "release_platform_mismatch", message: "the pinned release is for another Ubuntu architecture; obtain the release built for this host's platform", exit: 1}
	case errors.Is(e, host.ErrReleaseTarget):
		return &cliError{code: "release_target_mismatch", message: "release.json does not hash to site.release.manifest_sha256 or carry site.release.version, or the installed generation, packages or selectors do not match the declared release; inspect the mismatch before continuing", exit: 1}
	case errors.Is(e, host.ErrReleaseProfile):
		return &cliError{code: "release_profile_unavailable", message: "the release lacks a selected profile or dependency, or its core or integrations do not carry what this binary pins; obtain a release built from this binary's commit", exit: 1}
	case errors.Is(e, host.ErrRelease):
		return &cliError{code: "invalid_release", message: "a release manifest (the target's, or the installed predecessor's during an upgrade) is not one this binary accepts; inspect which manifest before continuing", exit: 1}
	case errors.Is(e, context.DeadlineExceeded):
		code := "host_deadline_exceeded"
		if errors.Is(e, host.ErrRuntimeStage) {
			code = "runtime_archive_staging_deadline_exceeded"
		} else if errors.Is(e, host.ErrRuntimePackageObservation) {
			code = "runtime_package_observation_deadline_exceeded"
		} else if errors.Is(e, host.ErrRuntimePackageInstall) {
			code = "runtime_package_install_deadline_exceeded"
		} else if errors.Is(e, host.ErrRuntimePackageSolve) {
			code = "runtime_package_solve_deadline_exceeded"
		} else if errors.Is(e, host.ErrRuntimePackages) {
			code = "runtime_package_transition_deadline_exceeded"
		}
		return &cliError{code: code, message: "host operation deadline exceeded; inspect operation, native package state and entry_closure before continuing the same approved input", exit: 2}
	case errors.Is(e, siterules.ErrUnavailable):
		return &cliError{code: "site_rules_unavailable", message: "cannot verify or publish site rules; inspect the public snapshot and the broker's private committed and pending records as root; preserve them and follow the operator guide before retrying", exit: 1}
	case errors.Is(e, host.ErrStagingCrossDevice):
		return &cliError{code: "generation_staging_cross_device", message: "the generation is staged in /opt/open-habitat/staging and published by one atomic rename into /opt/open-habitat/generations, so both must be on one filesystem; remove any separate mount below /opt/open-habitat (a separate /var or /opt is fine); nothing was published, so continue the same approved input afterwards", exit: 1}
	case errors.Is(e, host.ErrRuntimeStage):
		return &cliError{code: "runtime_archive_staging_failed", message: "runtime archive verification/extraction failed; check release bytes, staging disk capacity and operation deadline before continuing the same approved input", exit: 2}
	case errors.Is(e, host.ErrRuntimePackageObservation):
		return &cliError{code: "runtime_package_observation_unavailable", message: "cannot read a stable native dpkg database; inspect dpkg state and concurrent package activity before continuing the same approved input", exit: 2}
	case errors.Is(e, host.ErrRuntimePackageInstall):
		return &cliError{code: "runtime_package_install_failed", message: "host apt package installation failed; inspect dpkg state, apt logs and capacity before continuing the same approved input", exit: 2}
	case errors.As(e, &requirement):
		return &cliError{code: "ubuntu_package_requirement_unsatisfied", message: requirement.Error() + "; refresh host apt indexes or resolve pins/holds; before an operation starts obtain a fresh plan, but continue an incomplete operation with its original approval", exit: 1}
	case errors.Is(e, host.ErrRuntimePackageSolve):
		return &cliError{code: "runtime_package_solve_failed", message: "host apt simulation failed; inspect package conflicts, holds, pins and candidate minimum versions; removals and downgrades remain forbidden", exit: 2}
	case errors.Is(e, host.ErrRuntimePackages):
		return &cliError{code: "runtime_package_transition_failed", message: "host apt requirement transition failed; inspect dpkg state, apt logs, capacity and operation deadline before continuing the same approved input", exit: 2}
	case errors.Is(e, host.ErrAdmissionRemovalPending):
		return &cliError{code: "admission_removal_pending", message: "site.json admits a person whose removal is scheduled; nothing was published; cancel the removal with admin access cancel-removal and continue the same approved input, or remove the id from identities.admission and plan again", exit: 1}
	case errors.Is(e, host.ErrDeclaredTeamsConflict):
		return &cliError{code: "declared_teams_conflict", message: "identities.teams conflicts with a runtime team's pinned identity or the combined eight-team limit; check admin access list and host plan before continuing", exit: 1}
	case errors.Is(e, host.ErrAccountNameBound):
		return &cliError{code: "account_name_bound", message: "site.json's identities.account_names changes or removes the account name of a person who already has an account, and accounts are never renamed; nothing was published; set that person's entry back to their existing account name, or remove an entry added after they first signed in, and plan again", exit: 1}
	case errors.Is(e, host.ErrAccountNameTaken):
		return &cliError{code: "account_name_taken", message: "site.json's identities.account_names declares a name that is another person's account or their secrets companion; nothing was published; choose another name and plan again", exit: 1}
	case errors.Is(e, host.ErrRevokedListeners):
		return &cliError{code: "revoked_listeners_running", message: "site.json's revocation is in force and the person's sessions are gone, but the broker could not stop a revoked person's Open Habitat daemon or socket; entries stay closed; read the broker journal's broker_withdrawal_stop and continue the same approved input to repeat only the stop", exit: 2}
	case errors.Is(e, host.ErrNativeApply):
		return &cliError{code: "host_action_failed", message: "native installation action failed; inspect operation, entry_closure and service journals before continuing the same approved input", exit: 2}
	case errors.Is(e, host.ErrHomeMount):
		return &cliError{code: "home_mount_required", message: "require a separately mounted declared ext4 /home; no automatic formatting or migration", exit: 1}
	case errors.Is(e, host.ErrQuotaEnforcement):
		return &cliError{code: "quota_enforcement_required", message: "require journaled user quotas with kernel enforcement; customer offline feature work is never automatic", exit: 1}
	case errors.Is(e, host.ErrSessionPolicy):
		return &cliError{code: "session_policy_unavailable", message: "effective proc/logind/polkit policy unavailable; inspect the incomplete operation before retrying", exit: 1}
	case errors.Is(e, host.ErrPrepareBlocked):
		return &cliError{code: "host_prepare_blocked", message: "preparation prerequisites failed or are unavailable; inspect typed checks; incomplete operations require diagnosis", exit: 1}
	case errors.Is(e, host.ErrDisruptionApproval):
		return &cliError{code: "disruption_approval_required", message: "host prepare requires explicit --approve-disruption for a real run", exit: 1}
	case errors.Is(e, host.ErrStalePlan):
		return &cliError{code: "stale_plan", message: "host inputs differ from the approved observation; inspect operation evidence: obtain a fresh approval before starting or for a verified prepare session_restarting continuation or pre-publication apply continuation; never supersede other incomplete operations", exit: 1}
	case errors.Is(e, anthropickey.ErrWorkspaceScope):
		return &cliError{code: "anthropic_workspace_key_required", message: "Multiplayer: " + anthropickey.OperatorMessage, exit: 1}
	case errors.Is(e, host.ErrApplyBlocked):
		return &cliError{code: "host_apply_blocked", message: "installation qualification is incomplete; inspect typed blockers and any operation evidence", exit: 1}
	case errors.Is(e, host.ErrBusy):
		return &cliError{code: "operation_busy", message: "another host operation holds the root lock", exit: 1}
	case errors.Is(e, host.ErrSite):
		var detail *host.SiteError
		if errors.As(e, &detail) {
			return &cliError{code: "invalid_site", message: detail.Error(), exit: 1}
		}
		return &cliError{code: "invalid_site", message: "$: site validation failed; require site schema version 1", exit: 1}
	case errors.Is(e, host.ErrNotFound):
		return &cliError{code: "operation_not_found", message: "no durable operation exists for that ID", exit: 1}
	default:
		return system("host_observation_unavailable", "cannot safely observe the requested host input; verify its existence and trusted permissions")
	}
}
