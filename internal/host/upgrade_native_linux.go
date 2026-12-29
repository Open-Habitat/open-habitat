//go:build linux

package host

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/bootguard"
	"github.com/open-habitat/open-habitat/internal/entryfence"
	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/upgradenotice"
	"golang.org/x/sys/unix"
)

type upgradeProof struct {
	SchemaVersion int    `json:"schema_version"`
	OperationID   string `json:"operation_id"`
	// Broker is the baseline the successor may change only by the migrations
	// it declares (provision.VerifyBrokerPreserved).
	Broker provision.BrokerBaseline `json:"broker"`
	// Hashes stay root-private. Session/bearer contents never enter output.
	GatewayState map[string]string `json:"gateway_state"`
	Users        []upgradeUser     `json:"users"`
}
type upgradeUser struct {
	Name string `json:"name"`
	UID  uint32 `json:"uid"`
	GID  uint32 `json:"gid"`
	// User-manager units are reported, never stopped, restarted or compared:
	// shells, editors and Taskfleet runs outlive the upgrade on the generation
	// they started with, and start or stop units of their own meanwhile.
	UserUnits           []string `json:"user_units_left_running"`
	UserUnitsObservable bool     `json:"user_units_observable"`
	Daemon              bool     `json:"daemon"`
	Admitted            bool     `json:"admitted"`
	// ActiveTurns is the work an unattended upgrade waits out: every
	// conversation of a live daemon with a turn, question, command,
	// Habitat's own work or an unknown state, and every handle-less job.
	ActiveTurns     int  `json:"active_turns"`
	TurnsObservable bool `json:"turns_observable"`
	// BackgroundProcesses run until someone stops them (a preview server),
	// so they do not hold the quiet window; the approval names them.
	BackgroundProcesses int `json:"background_processes"`
	// WorkCensus says what the counts rest on: "daemon" (the predecessor's
	// work census), "list_only" (a predecessor without it: the conversation
	// list, which sees only controller states) or "unavailable".
	WorkCensus string             `json:"work_census,omitempty"`
	ActiveWork []upgradeWorkEntry `json:"active_work,omitempty"`
	// Notice is the daemon's own report of the announced schedule it
	// delivered, absent from a daemon without the receiver.
	Notice *upgradeWorkNotice `json:"upgrade_notice,omitempty"`
}

type upgradeWorkNotice struct {
	Key          string `json:"schedule"`
	Told         int    `json:"told"`
	Held         int    `json:"held"`
	NotDelivered int    `json:"not_delivered"`
}

// upgradeWorkEntry names one piece of daemon work in the plan: a
// conversation with its activities and its running processes' labels, or a
// handle-less job.
type upgradeWorkEntry struct {
	AgentID     string   `json:"agent_id,omitempty"`
	WorkspaceID string   `json:"workspace_id,omitempty"`
	Activities  []string `json:"activities,omitempty"`
	Processes   []string `json:"processes,omitempty"`
	Job         string   `json:"job,omitempty"`
}
type nativeUpgrade struct {
	site           Site
	request        UpgradeRequest
	n              *nativeApply
	proof          upgradeProof
	taskfleetPlan  *taskfleetUpgradePlan
	taskfleetHomes []taskfleetHomeOutcome
	// The broker's root-local baseline and its check; tests substitute a
	// stand-in.
	captureBroker func(context.Context) (provision.BrokerBaseline, error)
	verifyBroker  func(context.Context, provision.BrokerBaseline) ([]provision.BrokerMigration, error)
	gatewayDigest func(name string, uid uint32) (string, error)
	// The trial supplies its authenticated predecessor and additional routing
	// acceptance, without teaching the named-source path a second release rule.
	trialSource string
	trialReady  func(context.Context) error
	// afterClose runs once entry is fenced, before writers are stopped. The
	// direct switch uses it to publish pending per-home launch decisions.
	afterClose func(context.Context) error
}

// upgradeProofVersion 2 replaced the raw broker token, which the successor
// broker's own first-start migration invalidates, with a baseline.
const upgradeProofVersion = 2

func upgradeNative(ctx context.Context, req UpgradeRequest) (UpgradeResult, error) {
	s, e := LoadSite(req.SitePath)
	if e != nil {
		return UpgradeResult{}, e
	}
	n := &nativeUpgrade{site: s, request: req, n: &nativeApply{site: s}, captureBroker: provision.CaptureBrokerBaseline, verifyBroker: provision.VerifyBrokerPreserved, gatewayDigest: gatewayStateDigest}
	d := upgradeDriver{journal: operationDir, owner: 0, now: time.Now, plan: BuildUpgradePlan, binding: inputBinding, stage: func(c context.Context) error {
		if e := n.n.stageGeneration(c, false); e != nil {
			return e
		}
		r, e := loadRelease(s)
		if e != nil {
			return e
		}
		if e = runtimePackageTransition(c, s, r, generationPath(s), false); e != nil {
			return errors.Join(ErrRuntimePackages, e)
		}
		return nil
	}, payloads: func() []PayloadTiming { return n.n.payloads }, isOwner: func() bool { exe, e := os.Executable(); return e == nil && exe == generationPath(s)+"/open-habitat" }, prepare: func(c context.Context, l *Lock, o Operation) error {
		if e := n.prepareTaskfleet(c, l, o); e != nil {
			return e
		}
		return n.prepare(c, l, o)
	}, fence: n.failureFence, verifyComplete: n.complete, retryTaskfleet: n.retryTaskfleet, finishAccepted: n.finishAccepted, notice: upgradenotice.Path, reach: func() []upgradeUser { return n.proof.Users }, daemonsActive: daemonsActive, removing: removalUnderWay,
		steps: []upgradeStep{{"quiescing", n.quiesce}, {"activating", n.activate}, {"verifying", n.verify}, {"verified", n.open}}}
	if !req.DryRun && !upgradeCandidate(d.journal, d.owner, req.ApprovedPlan) {
		if r, found, e := n.retryHistoricalTaskfleet(ctx); found || e != nil {
			return r, e
		}
	}
	r, e := executeUpgrade(ctx, req, d)
	if n.taskfleetPlan != nil {
		r.TaskfleetPolicy = n.taskfleetPlan.Cutover.Policy
		r.TaskfleetHomes = n.taskfleetHomes
	}
	r.ServerBrowser, e = browserAfterTransition(ctx, req.DryRun, r.Outcome, e, req.Progress, InstallServerBrowser)
	if r.ServerBrowser != nil {
		r.Warnings = SiteRulesWarnings(req.SitePath)
		r.Warnings = r.ServerBrowser.appendWarnings(r.Warnings)
	}
	return r, e
}

// removalCheck is the plan's view of removals: one in its data stage blocks
// the upgrade, a scheduled one does not.
func removalCheck(state provision.InstallationState) Check {
	if len(state.Removing) > 0 {
		return Check{"upgrade.removal", "fail", "removal_in_progress"}
	}
	return Check{"upgrade.removal", "pass", "no_removal_in_progress"}
}

func removalUnderWay(ctx context.Context) (bool, error) {
	state, e := provision.InspectInstallation(ctx)
	if e != nil {
		return false, e
	}
	return removalCheck(state).Status != "pass", nil
}

func (n *nativeUpgrade) prepare(ctx context.Context, l *Lock, o Operation) error {
	b, e := readPrivateAt(l.fd, o.ID+"-upgrade-proof.json", l.owner)
	if e == nil {
		if strictJSON(b) != nil || json.Unmarshal(b, &n.proof) != nil || n.proof.SchemaVersion != upgradeProofVersion || n.proof.OperationID != o.ID {
			return upgradeRecovery("proof_unreadable")
		}
		return nil
	}
	if !errors.Is(e, os.ErrNotExist) || o.Phase != "started" && o.Phase != "quiescing" {
		return upgradeRecovery("proof_unreadable")
	}
	// Do not capture mutable sessions until the gateway and its entry points
	// have stopped. This phase only requires the same authenticated predecessor.
	old, predecessor, e := installedRelease()
	if e != nil {
		return e
	}
	if n.trialSource != "" {
		if old.Release.ManifestSHA256 != n.trialSource {
			return ErrUpgradeTarget
		}
		return generationMatches(ctx, old, predecessor)
	}
	r, e := loadRelease(n.site)
	if e != nil {
		return e
	}
	if r.manifest.Upgrade == nil || old.Release != r.manifest.Upgrade.Predecessor {
		return ErrUpgradeTarget
	}
	// A started operation can be resumed without a fresh approval. Recheck
	// the staged edge before it can quiesce for the first time.
	if o.Phase == "started" {
		u := selectorUpgrade{installPrefix, n.site.Profiles, predecessor, r, 0, n.site.Immutable()}
		if _, check := u.changes(ctx, false); check.Status == "fail" {
			return selectorRefusal(check)
		}
	}
	return generationMatches(ctx, old, predecessor)
}

func (n *nativeUpgrade) censusPredecessorPolicies() ([]policyFile, error) {
	if !n.site.ServerCensus {
		return nil, nil
	}
	old := n.site
	old.Release.ManifestSHA256 = n.predecessorDigest()
	if !digestRE.MatchString(old.Release.ManifestSHA256) {
		return nil, ErrUpgradeTarget
	}
	ps, err := predecessorUnitPolicies(old)
	if err != nil {
		return nil, err
	}
	return slices.DeleteFunc(ps, func(p policyFile) bool { return !censusPolicyPath(p.Path) }), nil
}

func (n *nativeUpgrade) quiesce(ctx context.Context, l *Lock, o Operation) error {
	predecessorReader, e := n.censusPredecessorPolicies()
	if e != nil {
		return e
	}
	_, installedReader, e := existingCensusPolicies(ctx, predecessorReader...)
	if e != nil {
		return e
	}
	if e := publishUpgradeFences(); e != nil {
		return e
	}
	if e := n.n.closeEntries(ctx); e != nil {
		return e
	}
	if n.afterClose != nil {
		if e := n.afterClose(ctx); e != nil {
			return e
		}
	}
	// The HTTP marker is not drain: stop existing websocket/control consumers,
	// the broker and root socket activation before any native snapshot/switch.
	if _, e := nativeCommand(ctx, "/usr/bin/systemctl", "stop", "open-habitat-gateway.service", "open-habitat-revoke.socket", "open-habitat-broker.socket", "open-habitat-broker.service"); e != nil {
		return e
	}
	if e := stopCensusUnits(ctx, installedReader); e != nil {
		return e
	}
	if n.proof.OperationID == "" {
		users, e := observeUpgradeWork(ctx, n.site, generationParent+"/"+n.predecessorDigest()+"/open-habitat")
		if e != nil {
			return e
		}
		if interruptionRequired(users) && !n.request.ApproveInterruption {
			return ErrWorkBusy
		}
		if e = n.recordProof(ctx, l, o, users); e != nil {
			return e
		}
	}
	// Snapshot is durable before any daemon interruption. Only product system
	// units stop; user managers, SSH sessions and their tmux are never signalled.
	for _, u := range n.proof.Users {
		units := append([]string{"open-habitat-daemon@" + u.Name + ".service"}, installedListenerSockets(u.Name)...)
		units = append(units, installedCompanionUnits(u.Name)...)
		if _, e := nativeCommand(ctx, "/usr/bin/systemctl", append([]string{"stop"}, units...)...); e != nil {
			return e
		}
	}
	return n.preserved(ctx)
}

// recordProof captures the stopped broker and gateway state durably, once,
// before any daemon is interrupted and before the successor starts.
func (n *nativeUpgrade) recordProof(ctx context.Context, l *Lock, o Operation, users []upgradeUser) error {
	broker, e := n.captureBroker(ctx)
	if e != nil {
		return e
	}
	proof := upgradeProof{SchemaVersion: upgradeProofVersion, OperationID: o.ID, Broker: broker, GatewayState: map[string]string{}, Users: users}
	for _, name := range []string{"sessions.json", "administration.json", "local-identities.json", "sign-in-identities.json"} {
		sum, e := n.gatewayDigest(name, n.site.Gateway.UID)
		if e != nil {
			return e
		}
		proof.GatewayState[name] = sum
	}
	b, _ := json.Marshal(proof)
	if e = replacePrivateAt(l.fd, o.ID+"-upgrade-proof.json", b); e != nil {
		return recoveryAs(e, "publication_split")
	}
	n.proof = proof
	return nil
}
func (n *nativeUpgrade) predecessorDigest() string {
	if n.trialSource != "" {
		return n.trialSource
	}
	r, e := loadRelease(n.site)
	if e != nil || r.manifest.Upgrade == nil {
		return ""
	}
	return r.manifest.Upgrade.Predecessor.ManifestSHA256
}

func (n *nativeUpgrade) activate(ctx context.Context, l *Lock, o Operation) error {
	if e := n.preserved(ctx); e != nil {
		return e
	}
	r, e := loadRelease(n.site)
	if e != nil {
		return e
	}
	if e = verifyUpgradeProduct(ctx, r); e != nil {
		return e
	}
	if e = generationPayloadMatches(ctx, n.site, r); e != nil {
		return e
	}
	if e = installRuntimePackages(ctx, n.site, r, generationPath(n.site)); e != nil {
		return errors.Join(ErrRuntimePackages, e)
	}
	if n.taskfleetPlan != nil {
		if e = publishLink(n.taskfleetPlan.retentionLink(), n.taskfleetPlan.Legacy); e != nil {
			return e
		}
	}
	if e = n.stageTaskfleetHomes(ctx, n.proof.Users); e != nil {
		return e
	}
	if e = switchUpgradeSelectors(ctx, n.site, r); e != nil {
		return e
	}
	ps, e := nativePreparePolicies(ctx, n.site)
	if e != nil {
		return e
	}
	for _, p := range ps {
		if e = installPolicy("/", p, 0); e != nil {
			return e
		}
	}
	// Old shared links end here, once, before the gateway starts on the
	// stable view address format (ADR 0035). The gateway's own code, as its
	// account, owns that file and its formats; a current or unusable store
	// is left as it is.
	gateway := upgradeUser{Name: gatewayAccount, UID: n.site.Gateway.UID, GID: n.site.Gateway.GID}
	if _, e = userCommand(ctx, gateway, generationPath(n.site)+"/open-habitat", "upgrade-view-addresses"); e != nil {
		return e
	}
	predecessorReader, e := n.censusPredecessorPolicies()
	if e != nil {
		return e
	}
	if e = n.n.activateFrom(ctx, predecessorReader); e != nil {
		return e
	}
	// activate starts the broker/gateway, but only explicit daemon restarts prove
	// adoption. Socket activation starts no process until structural health asks.
	for _, u := range n.proof.Users {
		if u.Admitted {
			if _, e = nativeCommand(ctx, "/usr/bin/systemctl", append([]string{"start"}, listenerSockets(u.Name)...)...); e != nil {
				return e
			}
			if u.Daemon {
				if _, e = nativeCommand(ctx, "/usr/bin/systemctl", "start", "open-habitat-daemon@"+u.Name+".service"); e != nil {
					return e
				}
			}
		}
	}
	return nil
}
func (n *nativeUpgrade) acceptanceAdministration() administrationCheck {
	if n.n.verifySelectedRelease {
		// A unit-only repair never applies pending administration. The
		// stopped proof verifies that the current role records survive.
		return administrationCurrent
	}
	return administrationDeclared
}

func (n *nativeUpgrade) verify(ctx context.Context, l *Lock, o Operation) error {
	if e := n.preserved(ctx); e != nil {
		return e
	}
	if e := waitControl(ctx); e != nil {
		return e
	}
	// Neither maintenance route converges administration. A release switch
	// requires the site declaration to have already been applied.
	if e := n.n.verifyStructure(ctx, n.acceptanceAdministration()); e != nil {
		return e
	}
	if e := n.verifyListeners(ctx, n.proof.Users); e != nil {
		return e
	}
	if e := n.currentAdoption(ctx); e != nil {
		return e
	}
	if n.trialReady != nil {
		if e := n.trialReady(ctx); e != nil {
			return e
		}
	}
	return n.preserved(ctx)
}

func (n *nativeUpgrade) verifyListeners(ctx context.Context, users []upgradeUser) error {
	// Cold-start both listeners with real peer credentials. Production daemon
	// startup itself validates pinned Node/Pi before exposing either handler.
	for _, u := range users {
		if !u.Admitted {
			continue
		}
		deadline := time.Now().Add(90 * time.Second)
		for {
			_, agentErr := userCommand(ctx, u, generationPath(n.site)+"/open-habitat", "upgrade-listener-probe", "agent", u.Name)
			gateway := upgradeUser{Name: gatewayAccount, UID: n.site.Gateway.UID, GID: n.site.Gateway.GID}
			_, webErr := userCommand(ctx, gateway, generationPath(n.site)+"/open-habitat", "upgrade-listener-probe", "web", u.Name)
			if agentErr == nil && webErr == nil {
				break
			}
			if time.Now().After(deadline) {
				return ErrNativeApply
			}
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(250 * time.Millisecond):
			}
		}
	}
	return nil
}

type upgradeAcceptance struct {
	Version         int    `json:"version"`
	OperationID     string `json:"operation_id"`
	OwnerGeneration string `json:"owner_generation"`
}

func (l *Lock) acceptedUpgrade(o Operation) (bool, error) {
	b, e := readPrivateAt(l.fd, o.ID+"-upgrade-accepted.json", l.owner)
	if errors.Is(e, os.ErrNotExist) {
		if unix.Fstatat(l.fd, o.ID+"-upgrade-accepted.json.next", &unix.Stat_t{}, unix.AT_SYMLINK_NOFOLLOW) != unix.ENOENT {
			return false, upgradeRecovery("publication_split")
		}
		return false, nil
	}
	var a upgradeAcceptance
	if e != nil || strictJSON(b) != nil || json.Unmarshal(b, &a) != nil || a != (upgradeAcceptance{1, o.ID, o.OwnerGeneration}) {
		return false, upgradeRecovery("publication_split")
	}
	return true, nil
}
func (n *nativeUpgrade) open(ctx context.Context, l *Lock, o Operation) error {
	if e := upgradePublicationsClear(); e != nil {
		return e
	}
	if e := n.verify(ctx, l, o); e != nil {
		return e
	}
	// Structural acceptance is durable while entry remains closed. Hash equality
	// proves preservation only in that window, never after ordinary use resumes.
	b, _ := json.Marshal(upgradeAcceptance{1, o.ID, o.OwnerGeneration})
	if e := replacePrivateAt(l.fd, o.ID+"-upgrade-accepted.json", b); e != nil {
		return recoveryAs(e, "publication_split")
	}
	if e := n.n.openEntriesMode(ctx, n.acceptanceAdministration()); e != nil {
		return e
	}
	return removeUpgradeFence()
}
func (n *nativeUpgrade) finishAccepted(ctx context.Context, l *Lock, o Operation) (bool, error) {
	accepted, e := l.acceptedUpgrade(o)
	if e != nil || !accepted {
		return false, e
	}
	// A returned post-acceptance failure may have stopped product consumers.
	// Revalidate the installed successor before starting only missing accepted
	// consumers; never requiesce healthy work or replay old administration.
	if e = n.acceptedRecoveryPrerequisites(ctx); e != nil {
		return false, e
	}
	users, e := boundUpgradeUsers(ctx)
	if e != nil {
		return false, e
	}
	if e = n.startAcceptedConsumers(ctx, users); e != nil {
		return false, e
	}
	if e = waitControl(ctx); e != nil {
		return false, e
	}
	if e = n.currentAdoption(ctx); e != nil {
		return false, e
	}
	if n.trialReady != nil {
		// After acceptance a person may have been withdrawn or removed.
		// Validate the currently admitted population, not the pre-stop proof.
		if e = n.verifyListeners(ctx, users); e != nil {
			return false, e
		}
		if e = n.trialReady(ctx); e != nil {
			return false, e
		}
	}
	if e = n.n.openEntriesMode(ctx, administrationCurrent); e != nil {
		return false, e
	}
	if e = removeUpgradeFence(); e != nil {
		return false, e
	}
	ok, e := n.complete(ctx, l, o)
	if e != nil {
		return false, e
	}
	if !ok {
		return false, upgradeRecovery("acceptance_incomplete")
	}
	return true, nil
}
func (n *nativeUpgrade) complete(ctx context.Context, l *Lock, o Operation) (bool, error) {
	accepted, e := l.acceptedUpgrade(o)
	if e != nil || !accepted {
		return false, e
	}
	for _, path := range []string{maintenanceFile, maintenanceFile + ".next", entryfence.UpgradePath, entryfence.UpgradePath + ".next", entryfence.AgentUpgradePath, entryfence.AgentUpgradePath + ".next"} {
		if _, e = os.Lstat(path); !errors.Is(e, os.ErrNotExist) {
			return false, upgradeRecovery("acceptance_incomplete")
		}
	}
	if e = n.currentAdoption(ctx); e != nil {
		return false, e
	}
	if e = n.n.verifyStructure(ctx, administrationCurrent); e != nil {
		return false, e
	}
	if n.taskfleetPlan != nil {
		if e = replacePrivateAt(l.fd, taskfleetRetryIndex(o.PlanID), []byte(o.ID)); e != nil {
			return false, recoveryAs(e, "publication_split")
		}
	}
	return true, nil
}
func (n *nativeUpgrade) acceptedRecoveryPrerequisites(ctx context.Context) error {
	if e := upgradePublicationsClear(); e != nil {
		return e
	}
	if n.trialReady == nil {
		if e := n.n.revalidate(ctx, n.request.SitePath); e != nil {
			return e
		}
	} else if s, e := LoadSite(n.request.SitePath); e != nil || !upgradeDeclarationSame(s, n.site) || s.Release != n.site.Release {
		return ErrStalePlan
	}
	im, exists, e := installedImmutable()
	if e != nil || !exists || im != n.site.Immutable() {
		return ErrImmutable
	}
	r, e := n.n.structureRelease()
	if e != nil {
		return e
	}
	if e = generationMatches(ctx, n.site, r); e != nil {
		return e
	}
	if e = verifyInstalledUnits(ctx, n.site); e != nil {
		return e
	}
	packages, e := r.ObserveRuntimePackages(ctx, n.site.Profiles)
	if e != nil || packages.Status != "pass" {
		return ErrUpgradeTarget
	}
	if !gatewayConfigurationMatches(n.site) || bootguard.Storage() != "verified" || sessionPolicyReady(ctx) != nil {
		return ErrUpgradeTarget
	}
	state, e := provision.InspectInstallation(ctx)
	if e != nil || !admissionPublished(state, n.site) || state.Epoch != state.ObservedEpoch {
		return upgradeRecovery("admission_unpublished")
	}
	return nil
}
func admittedUpgradeUsers(users []upgradeUser) []upgradeUser {
	return slices.DeleteFunc(slices.Clone(users), func(u upgradeUser) bool { return !u.Admitted })
}

func (n *nativeUpgrade) startAcceptedConsumers(ctx context.Context, users []upgradeUser) error {
	units := []string{"open-habitat-broker.service", "open-habitat-gateway.service"}
	for _, u := range admittedUpgradeUsers(users) {
		units = append(units, listenerSockets(u.Name)...)
		units = append(units, "open-habitat-daemon@"+u.Name+".service")
	}
	for _, unit := range units {
		budget := 5 * time.Minute
		if unit == "open-habitat-broker.service" {
			budget = brokerStartBudget
		}
		if _, e := nativeCommandTimeout(ctx, budget, "/usr/bin/systemctl", "start", unit); e != nil {
			return e
		}
	}
	return nil
}

func (n *nativeUpgrade) currentAdoption(ctx context.Context) error {
	want, e := trustedFileDigest(generationPath(n.site) + "/open-habitat")
	if e != nil {
		return e
	}
	units := []string{"open-habitat-gateway.service", "open-habitat-broker.service"}
	if n.site.ServerCensus {
		b, e := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=MainPID", censusService)
		if e != nil {
			return e
		}
		if strings.TrimSpace(string(b)) != "0" {
			units = append(units, censusService)
		}
	}
	ids, e := provision.MaintenanceIdentities(ctx)
	if e != nil {
		return e
	}
	for _, i := range ids {
		unit := "open-habitat-daemon@" + i.Username() + ".service"
		b, e := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=MainPID", unit)
		if e != nil {
			return e
		}
		if strings.TrimSpace(string(b)) != "0" {
			units = append(units, unit)
		}
	}
	for _, unit := range units {
		b, e := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=MainPID", unit)
		if e != nil {
			return e
		}
		pid, e := strconv.ParseUint(strings.TrimSpace(string(b)), 10, 32)
		if e != nil || pid == 0 {
			return ErrNativeApply
		}
		path := fmt.Sprintf("/proc/%d/exe", pid)
		target, e := os.Readlink(path)
		if e != nil || target != generationPath(n.site)+"/open-habitat" {
			return ErrNativeApply
		}
		sum, e := fileDigest(path)
		if e != nil || sum != want {
			return ErrNativeApply
		}
	}
	return nil
}

func (n *nativeUpgrade) preserved(ctx context.Context) error {
	if n.proof.OperationID == "" {
		return upgradeRecovery("proof_unreadable")
	}
	// People, bindings, UIDs, admission and every other broker record must
	// be the baseline; only the successor's declared migrations may differ.
	if _, e := n.verifyBroker(ctx, n.proof.Broker); e != nil {
		var changed *provision.BrokerChangedError
		switch {
		case errors.As(e, &changed):
			return preservationRecovery("preservation_mismatch", brokerRecord(changed.Records))
		case errors.Is(e, provision.ErrBrokerChanged):
			return preservationRecovery("preservation_mismatch", "broker")
		}
		return preservationRecovery("preservation_unreadable", "broker")
	}
	names := make([]string, 0, len(n.proof.GatewayState))
	for name := range n.proof.GatewayState {
		names = append(names, name)
	}
	slices.Sort(names)
	for _, name := range names {
		record := "gateway." + strings.TrimSuffix(name, ".json")
		sum, e := n.gatewayDigest(name, n.site.Gateway.UID)
		if e != nil {
			return preservationRecovery("preservation_unreadable", record)
		}
		if sum != n.proof.GatewayState[name] {
			return preservationRecovery("preservation_mismatch", record)
		}
	}
	return nil
}

func gatewayStateDigest(name string, uid uint32) (string, error) {
	if name != "sessions.json" && name != "administration.json" && name != "local-identities.json" && name != "sign-in-identities.json" {
		return "", ErrTrust
	}
	fd, e := openDir("/var/lib/open-habitat-gateway", uid, true)
	if e != nil {
		return "", e
	}
	defer unix.Close(fd)
	b, e := readPrivateAtLimit(fd, name, uid, 4<<20)
	if errors.Is(e, os.ErrNotExist) {
		return "absent", nil
	}
	if e != nil {
		return "", e
	}
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:]), nil
}
func userCommand(ctx context.Context, u upgradeUser, path string, args ...string) ([]byte, error) {
	b, _, e := userCommandOutput(ctx, u, path, args...)
	return b, e
}

// userCommandOutput also returns the command's bounded stderr, which carries
// the product CLI's JSON error.
func userCommandOutput(ctx context.Context, u upgradeUser, path string, args ...string) ([]byte, []byte, error) {
	if !siteIDRE.MatchString(u.Name) || u.UID == 0 || u.GID == 0 {
		return nil, nil, ErrTrust
	}
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	c := exec.CommandContext(ctx, path, args...)
	c.Dir = "/"
	id := strconv.FormatUint(uint64(u.UID), 10)
	c.Env = []string{"PATH=/usr/sbin:/usr/bin:/sbin:/bin", "HOME=/home/" + u.Name, "USER=" + u.Name, "LOGNAME=" + u.Name, "LANG=C", "LC_ALL=C", "XDG_RUNTIME_DIR=/run/user/" + id, "DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/" + id + "/bus"}
	c.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: u.UID, Gid: u.GID, Groups: []uint32{u.GID}}}
	c.WaitDelay = time.Second
	b, stderr := &packageOutput{}, &boundedStderr{}
	c.Stdout = b
	c.Stderr = stderr
	if e := c.Run(); e != nil {
		return nil, stderr.data, ErrNativeApply
	}
	return b.data.Bytes(), stderr.data, nil
}

// boundedStderr keeps the first 64 KiB and drops the rest without failing
// the command: stderr was discarded before it was read, and a chatty one
// must not turn a success into a failure.
type boundedStderr struct{ data []byte }

func (b *boundedStderr) Write(p []byte) (int, error) {
	if room := 64<<10 - len(b.data); room > 0 {
		b.data = append(b.data, p[:min(room, len(p))]...)
	}
	return len(p), nil
}

// userUnits lists what a user manager is running, for the operator's preview
// only. The upgrade acts on none of it, so an unobservable manager is reported
// as such rather than refusing the upgrade.
func userUnits(ctx context.Context, u upgradeUser) ([]string, bool) {
	b, e := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=ActiveState", "user@"+uintString(uint64(u.UID))+".service")
	if e != nil {
		return []string{}, false
	}
	switch strings.TrimSpace(string(b)) {
	case "inactive", "failed":
		return []string{}, true
	case "active":
	default:
		return []string{}, false
	}
	b, e = userCommand(ctx, u, "/usr/bin/systemctl", "--user", "list-units", "--type=service,socket,timer,path", "--state=active,activating,reloading", "--output=json", "--no-pager")
	if e != nil {
		return []string{}, false
	}
	return parseUserUnits(b)
}
func parseUserUnits(b []byte) ([]string, bool) {
	var rows []struct {
		Unit string `json:"unit"`
	}
	if json.Unmarshal(b, &rows) != nil || rows == nil {
		return []string{}, false
	}
	out := []string{}
	for _, r := range rows {
		out = append(out, r.Unit)
	}
	slices.Sort(out)
	return out, true
}
func switchUpgradeSelectors(ctx context.Context, s Site, successor AuthenticatedRelease) error {
	pin := successor.manifest.Upgrade.Predecessor
	predecessor, e := authenticateReleaseFile(generationParent+"/"+pin.ManifestSHA256, pin)
	if e != nil {
		return e
	}
	u := selectorUpgrade{installPrefix, s.Profiles, predecessor, successor, 0, s.Immutable()}
	if e = u.switchLinks(ctx); e != nil {
		return e
	}
	return finishGenerationPolicies(s)
}

func replaceUpgradeLink(path, old, want string) error {
	have, e := os.Readlink(path)
	if e != nil && !(old == "" && errors.Is(e, os.ErrNotExist)) {
		return e
	}
	if have == want {
		return nil
	}
	if have != old {
		return upgradeRecovery("selector_unexpected")
	}
	if staged, e := os.Readlink(path + ".next"); e == nil {
		if staged != want {
			return upgradeRecovery("selector_unexpected")
		}
	} else if !errors.Is(e, os.ErrNotExist) {
		return e
	} else if e = os.Symlink(want, path+".next"); e != nil {
		return e
	}
	if e = os.Rename(path+".next", path); e != nil {
		return e
	}
	return syncDirectory(filepath.Dir(path))
}

// Cold startup and own-UID mutation have different visibility requirements.
// Publish the stable cold fence first, so even a predecessor boot refuses an
// interruption before publication of the public agent fence or service drain.
func publishUpgradeFences() error {
	var errs []error
	for _, path := range []string{entryfence.UpgradePath, entryfence.AgentUpgradePath} {
		errs = append(errs, installPolicy("/", policyFile{path, "closed\n"}, 0))
	}
	return errors.Join(errs...)
}

func removeUpgradeFence() error {
	if e := upgradePublicationsClear(); e != nil {
		return e
	}
	// Retain the cold denial until the own-UID entry fence has been removed.
	for _, path := range []string{entryfence.AgentUpgradePath, entryfence.UpgradePath} {
		fd, e := openDir(filepath.Dir(path), 0, false)
		if e != nil {
			return e
		}
		e = unix.Unlinkat(fd, filepath.Base(path), 0)
		if e == unix.ENOENT {
			e = nil
		}
		if e == nil {
			e = unix.Fsync(fd)
		}
		unix.Close(fd)
		if e != nil {
			return e
		}
	}
	return nil
}
func (n *nativeUpgrade) failureFence(ctx context.Context) error {
	e := publishUpgradeFences()
	e = errors.Join(e, n.n.failureFence(ctx))
	units := []string{"open-habitat-gateway.service", "open-habitat-revoke.socket", "open-habitat-broker.socket", "open-habitat-broker.service"}
	users := n.proof.Users
	if len(users) == 0 {
		ids, err := provision.MaintenanceIdentities(ctx)
		if err != nil {
			e = errors.Join(e, err)
		} else {
			for _, i := range ids {
				users = append(users, upgradeUser{Name: i.Username(), UID: i.UID()})
			}
		}
	}
	for _, u := range users {
		units = append(units, installedListenerSockets(u.Name)...)
		units = append(units, installedCompanionUnits(u.Name)...)
		if n.proof.OperationID != "" {
			units = append(units, "open-habitat-daemon@"+u.Name+".service")
		}
	}

	_, stop := nativeCommand(ctx, "/usr/bin/systemctl", append([]string{"stop"}, units...)...)
	return errors.Join(e, stop)
}

func boundUpgradeUsers(ctx context.Context) ([]upgradeUser, error) {
	state, e := provision.InspectInstallation(ctx)
	if e != nil {
		return nil, e
	}
	ids, e := provision.MaintenanceIdentities(ctx)
	if e != nil {
		return nil, e
	}
	out := make([]upgradeUser, 0, len(ids))
	for _, i := range ids {
		out = append(out, upgradeUser{Name: i.Username(), UID: i.UID(), GID: i.UID(), Admitted: state.Admits(i.ID())})
	}
	return out, nil
}

func observeUpgradeWork(ctx context.Context, _ Site, binary string) ([]upgradeUser, error) {
	out, e := boundUpgradeUsers(ctx)
	if e != nil {
		return nil, e
	}
	for i := range out {
		u := &out[i]
		b, e := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=ActiveState", "open-habitat-daemon@"+u.Name+".service")
		if e != nil {
			return nil, e
		}
		switch strings.TrimSpace(string(b)) {
		case "active":
			u.Daemon = true
		case "inactive", "failed":
		default:
			return nil, ErrWorkBusy
		}
		u.UserUnits, u.UserUnitsObservable = userUnits(ctx, *u)
		if u.Daemon {
			// Inventory is observational, not an in-flight mutation barrier. A live
			// daemon always needs interruption consent even if this says idle.
			observeDaemonWork(ctx, u, binary)
		}
	}
	return out, nil
}

// daemonsActive says whether any person's daemon runs, from systemd alone:
// the part of the interruption check that needs no daemon to answer.
func daemonsActive(ctx context.Context) (bool, error) {
	ids, e := provision.MaintenanceIdentities(ctx)
	if e != nil {
		return false, e
	}
	for _, i := range ids {
		b, e := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=ActiveState", "open-habitat-daemon@"+i.Username()+".service")
		if e != nil {
			return false, e
		}
		switch strings.TrimSpace(string(b)) {
		case "inactive", "failed":
		default:
			return true, nil
		}
	}
	return false, nil
}

// observeDaemonWork reads the predecessor's work census and, from a
// predecessor whose CLI does not know it, the conversation list. Only that
// CLI's own refusal of the arguments selects the list: any other failure of
// the census leaves the work unobservable rather than reading less.
func observeDaemonWork(ctx context.Context, u *upgradeUser, binary string) {
	readDaemonWork(u, func(args ...string) ([]byte, []byte, error) { return userCommandOutput(ctx, *u, binary, args...) })
}

func readDaemonWork(u *upgradeUser, run func(...string) ([]byte, []byte, error)) {
	u.WorkCensus = "unavailable"
	data, refusal, e := run("agent", "work", "show", "--json")
	if e == nil {
		if census, ok := parseWorkCensus(data); ok {
			u.ActiveTurns, u.BackgroundProcesses, u.ActiveWork = census.counts()
			if n := census.UpgradeNotice; n != nil && scheduleKeyRE.MatchString(n.ScheduleID) && n.Revision > 0 && n.Told >= 0 && n.Held >= 0 && n.NotDelivered >= 0 {
				u.Notice = &upgradeWorkNotice{Key: n.ScheduleID + ":" + strconv.Itoa(n.Revision), Told: n.Told, Held: n.Held, NotDelivered: n.NotDelivered}
			}
			u.TurnsObservable, u.WorkCensus = true, "daemon"
		}
		return
	}
	if !censusUnknownToCLI(refusal) {
		return
	}
	data, _, e = run("agent", "conversation", "list", "--json")
	if e == nil {
		u.ActiveTurns, u.TurnsObservable = activeTurns(data)
		if u.TurnsObservable {
			u.WorkCensus = "list_only"
		}
	}
}

// censusUnknownToCLI is a CLI refusing `agent work show` before it asks the
// daemon: a release without the census. The daemon's census never answers
// invalid_arguments.
func censusUnknownToCLI(stderr []byte) bool {
	var reply struct {
		SchemaVersion int `json:"schema_version"`
		Error         struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	return json.Unmarshal(stderr, &reply) == nil && reply.SchemaVersion == 1 && reply.Error.Code == "invalid_arguments"
}

type workCensus struct {
	Conversations []struct {
		AgentID     string   `json:"agent_id"`
		WorkspaceID string   `json:"workspace_id"`
		Activities  []string `json:"activities"`
		Processes   []struct {
			ID   string `json:"id"`
			Name string `json:"name"`
		} `json:"processes"`
	} `json:"conversations"`
	Jobs []struct {
		Kind    string `json:"kind"`
		AgentID string `json:"agent_id"`
	} `json:"jobs"`
	UpgradeNotice *struct {
		ScheduleID   string `json:"schedule_id"`
		Revision     int    `json:"revision"`
		Told         int    `json:"told"`
		Held         int    `json:"held"`
		NotDelivered int    `json:"not_delivered"`
	} `json:"upgrade_notice"`
}

var scheduleKeyRE = regexp.MustCompile(`^[0-9a-f]{32}$`)

// parseWorkCensus reads the predecessor's `agent work show --json` reply. A
// reply without the census schema is unobservable.
func parseWorkCensus(data []byte) (workCensus, bool) {
	var reply struct {
		Data struct {
			Result struct {
				SchemaVersion int `json:"schema_version"`
				workCensus
			} `json:"result"`
		} `json:"data"`
	}
	r := &reply.Data.Result
	if json.Unmarshal(data, &reply) != nil || r.SchemaVersion != 1 || r.Conversations == nil || r.Jobs == nil {
		return workCensus{}, false
	}
	return r.workCensus, true
}

// counts sorts the census into what the quiet window waits for and what the
// approval names. A conversation is active work when anything but its
// background processes holds it, including an activity this release does
// not know and a conversation listed with none; its processes are counted
// either way. Every job is active work.
func (w workCensus) counts() (active, processes int, named []upgradeWorkEntry) {
	for _, c := range w.Conversations {
		busy := len(c.Activities) == 0
		for _, a := range c.Activities {
			if a != "processes" {
				busy = true
			}
		}
		if busy {
			active++
		}
		labels := []string{}
		for _, p := range c.Processes {
			label := p.Name
			if label == "" {
				label = p.ID
			}
			labels = append(labels, label)
		}
		processes += len(c.Processes)
		if len(c.Processes) == 0 && slices.Contains(c.Activities, "processes") {
			// Named as running but without records: still one to stop.
			processes++
		}
		named = append(named, upgradeWorkEntry{AgentID: c.AgentID, WorkspaceID: c.WorkspaceID, Activities: c.Activities, Processes: labels})
	}
	for _, j := range w.Jobs {
		active++
		job := j.Kind
		if job == "" {
			job = "unknown"
		}
		named = append(named, upgradeWorkEntry{AgentID: j.AgentID, Job: job})
	}
	return active, processes, named
}

// activeTurns counts the daemon work an upgrade would cut in the
// predecessor's `agent conversation list --json` reply. The list is the rail's
// whole native-history catalog, not just the daemon's handles, so most rows
// are history that no process holds.
//
// Stopping the daemon cuts its own children (KillMode=mixed); native SSH, tmux
// and Taskfleet Pi keep running on their generation. A conversation the
// daemon runs has a controller handle, and the list reports a handle's state,
// so a row's state decides; an empty or unfamiliar state counts as active. A
// row without state has no handle: lifecycle resting or archived is history,
// and live means a Pi outside the daemon was observed writing it, which the
// upgrade does not cut. Archive visibility overrides lifecycle and can hide
// such a writer, which is why no stateless row is read as a writer census
// either way. A lifecycle this release does not know, a missing one, or a
// reply without the list's schema counts as active or unobservable.
//
// The count is the quiet-window hint, not consent: interruptionRequired asks
// consent for every live daemon. The list is read only from a predecessor
// without the work census, and it cannot see daemon work that leaves a
// handle idle (a bash command, Pi's background processes) or runs
// without one; the plan says so with work_census "list_only".
func activeTurns(data []byte) (int, bool) {
	var reply struct {
		Data struct {
			Result struct {
				SchemaVersion int `json:"schema_version"`
				Sessions      []struct {
					Lifecycle string  `json:"lifecycle"`
					State     *string `json:"state"`
				} `json:"sessions"`
			} `json:"result"`
		} `json:"data"`
	}
	if json.Unmarshal(data, &reply) != nil || reply.Data.Result.SchemaVersion != 1 || reply.Data.Result.Sessions == nil {
		return 0, false
	}
	n := 0
	for _, v := range reply.Data.Result.Sessions {
		if v.State != nil {
			if upgradeSessionActive(*v.State) {
				n++
			}
			continue
		}
		switch v.Lifecycle {
		case "resting", "archived", "live":
		default:
			n++
		}
	}
	return n, true
}

func upgradeSessionActive(state string) bool {
	switch state {
	case "idle", "stopped", "failed", "start_failed":
		// A failed start is retained for recovery, but has no live child.
		return false
	default:
		// Unfamiliar states must not make work look safe to interrupt.
		return true
	}
}

// A live daemon is conservatively busy: an idle conversation list cannot
// exclude an admitted in-flight request. User-manager units are left running.
func interruptionRequired(users []upgradeUser) bool {
	return slices.ContainsFunc(users, func(u upgradeUser) bool { return u.Daemon })
}

func upgradePublicationsClear() error {
	for _, path := range []string{maintenanceFile + ".next", entryfence.UpgradePath + ".next", entryfence.AgentUpgradePath + ".next"} {
		if _, e := os.Lstat(path); !errors.Is(e, os.ErrNotExist) {
			return upgradeRecovery("publication_split")
		}
	}
	return nil
}

// listenerSockets are a person's three daemon sockets in this release.
func listenerSockets(name string) []string {
	return []string{"open-habitat-daemon@" + name + ".socket", "open-habitat-agent@" + name + ".socket", "open-habitat-guest@" + name + ".socket"}
}

// installedListenerSockets is what a stop may name. A predecessor release
// installed no guest socket template, and systemctl refuses to stop an
// instance of a template it cannot load; once the template is there, its
// instance must stop with the others, or a connection to it would start the
// daemon in the middle of the upgrade.
func installedListenerSockets(name string) []string {
	sockets := listenerSockets(name)
	if _, err := os.Lstat("/etc/systemd/system/open-habitat-guest@.socket"); err != nil {
		return sockets[:2]
	}
	return sockets
}

// installedCompanionUnits are a person's secrets companion service and
// socket (ADR 0040), once their templates are installed. The upgrade only
// stops them, so the companion restarts on the new release; the broker
// creates missing companions and starts their sockets when it starts again.
func installedCompanionUnits(name string) []string {
	for _, t := range []string{"open-habitat-secrets@.socket", "open-habitat-secrets@.service"} {
		if _, err := os.Lstat("/etc/systemd/system/" + t); err != nil {
			return nil
		}
	}
	return []string{"open-habitat-secrets@" + name + ".service", "open-habitat-secrets@" + name + ".socket"}
}
