//go:build linux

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

	"github.com/open-habitat/open-habitat/internal/provision"
	"golang.org/x/sys/unix"
)

// ErrTaskfleetCutover identifies an unqualified artifact edge or changed plan.
var ErrTaskfleetCutover = errors.New("upgrade_taskfleet_edge_unqualified")

const taskfleetLegacyLink = "/opt/open-habitat/taskfleet-legacy"
const taskfleetFourLink = "/opt/open-habitat/taskfleet-schema-4"

type taskfleetUpgradePlan struct {
	Cutover  TaskfleetCutover `json:"cutover"`
	Legacy   string           `json:"legacy"`
	Router   string           `json:"router"`
	Owner    string           `json:"owner"`
	ThreeSHA string           `json:"schema_three_sha256,omitempty"`
}

type taskfleetHomeOutcome struct {
	Account string `json:"account"`
	Status  string `json:"status"`
	Reason  string `json:"reason,omitempty"`
}

func taskfleetEdge(old, next AuthenticatedRelease) (*TaskfleetCutover, error) {
	u := next.manifest.Upgrade
	if u == nil || old.digest != u.Predecessor.ManifestSHA256 || old.manifest.Version != u.Predecessor.Version {
		return nil, ErrTaskfleetCutover
	}
	from, _, a := taskfleetPin(old.manifest)
	to, _, b := taskfleetPin(next.manifest)
	t := u.TaskfleetCutover
	if t == nil {
		if from == "0.29.0" || to == "0.29.0" || (isolatedTaskfleet(from) || isolatedTaskfleet(to)) && (from != to || a == "" || a != b) {
			return nil, ErrTaskfleetCutover
		}
		return nil, nil
	}
	if q := next.manifest.TaskfleetRouterQualification; q != nil &&
		(!q.matches(next.manifest) || q.PredecessorVersion != from || q.PredecessorSHA != a) {
		return nil, ErrTaskfleetCutover
	}
	var qualified bool
	switch t.OwnerProtocol {
	case "staged-per-home-v1":
		qualified = from == "0.28.0" || from == "0.28.1"
	case "staged-per-home-v2":
		qualified = from == "0.29.1"
	case "router-only-v1":
		qualified = from != "" && from == taskfleetRouterOnlyPredecessor(to)
	}
	if !qualified || !t.acceptsSuccessor(to) || a == "" || b == "" || a == b || a != t.PredecessorSHA || b != t.SuccessorSHA || old.manifest.Platform != next.manifest.Platform {
		return nil, ErrTaskfleetCutover
	}
	return t, nil
}

func checkedTaskfleetPath(gen, member, digest string) (string, error) {
	runtime, e := generationRuntime(gen, "core")
	if e != nil {
		return "", ErrTaskfleetCutover
	}
	path := filepath.Join(filepath.Dir(runtime), member)
	resolved, e := filepath.EvalSymlinks(path)
	if e != nil || resolved != path {
		return "", ErrTaskfleetCutover
	}
	if got, e := trustedFileDigest(path); e != nil || got != digest {
		return "", ErrTaskfleetCutover
	}
	return path, nil
}

type taskfleetVersion struct {
	Schema int `json:"schema_version"`
	Data   struct {
		Version    string          `json:"version"`
		State      int             `json:"state_schema_version"`
		Transition json.RawMessage `json:"state_transition"`
	} `json:"data"`
}

func qualifiedTaskfleetProbe(b []byte, version string) bool {
	var p taskfleetVersion
	var nullable [][]string
	if isolatedTaskfleet(version) {
		nullable = [][]string{{"data", "state_transition", "active_policy"}}
	}
	if strictJSONWithNullableFields(b, nullable...) != nil || json.Unmarshal(b, &p) != nil || p.Schema != 1 || p.Data.Version != version {
		return false
	}
	if !isolatedTaskfleet(version) {
		return (version == "0.28.0" || version == "0.28.1") && p.Data.State == 3 && p.Data.Transition == nil
	}
	t := qualifiedTaskfleetTransition(p.Data.Transition)
	return t != nil && ((version == "0.29.1" && p.Data.State == 4 && t.Policy == "isolated-4") ||
		(schemaFiveTaskfleet(version) && p.Data.State == 5 && t.Policy == "isolated-5"))
}

type taskfleetContinuationPolicy struct {
	Records string `json:"records"`
	Schema  int    `json:"write_schema"`
	Writer  string `json:"writer"`
}

type taskfleetActivePolicy struct {
	Policy string `json:"policy"`
	Store  string `json:"new_run_store"`
	Writer string `json:"legacy_writer"`
	Four   string `json:"schema_four_writer"`
}

type taskfleetTransition struct {
	Contract     int                           `json:"contract_version"`
	Policy       string                        `json:"policy"`
	Store        string                        `json:"new_run_store"`
	Writers      []taskfleetContinuationPolicy `json:"continuations"`
	Predecessors []string                      `json:"qualified_predecessors"`
	Layout       string                        `json:"qualified_predecessor_layout"`
	Platforms    []string                      `json:"qualified_platforms"`
	EmptyHome    []string                      `json:"empty_home_init_platforms"`
	// The version probe reports capabilities even when no home policy is selected.
	Active *taskfleetActivePolicy `json:"active_policy"`
}

func qualifiedTaskfleetTransition(b []byte) *taskfleetTransition {
	var t taskfleetTransition
	if strictJSONWithNullableFields(b, []string{"active_policy"}) != nil || json.Unmarshal(b, &t) != nil ||
		t.Contract != 1 || !slices.Equal(t.Platforms, []string{"linux"}) || !slices.Equal(t.EmptyHome, []string{"linux"}) {
		return nil
	}
	legacy := taskfleetContinuationPolicy{"runs", 3, "retained-predecessor"}
	if t.Policy == "isolated-4" && t.Store == "formats/4/records" && t.Layout == "unpartitioned-3" &&
		slices.Equal(t.Writers, []taskfleetContinuationPolicy{legacy, {"formats/4/records", 4, "native"}}) &&
		slices.Equal(t.Predecessors, []string{"0.28.0", "0.28.1"}) {
		return &t
	}
	if t.Policy == "isolated-5" && t.Store == "formats/5/records" && t.Layout == "isolated-4" &&
		slices.Equal(t.Writers, []taskfleetContinuationPolicy{legacy, {"formats/4/records", 4, "retained-predecessor"}, {"formats/5/records", 5, "native"}}) &&
		slices.Equal(t.Predecessors, []string{"0.29.1"}) {
		return &t
	}
	return nil
}

// Classify a successful gate readback, not a version probe. In schema 5
// the schema-four writer, not enrollment of schema 3, distinguishes the edge.
func activeTaskfleetWriter(b []byte, policy string, retained bool) bool {
	t := qualifiedTaskfleetTransition(b)
	if t == nil || t.Active == nil || t.Policy != policy || t.Active.Policy != policy || t.Active.Store != t.Store {
		return false
	}
	p := t.Active
	if policy == "isolated-5" && retained {
		return p.Four == "retained-predecessor" && (p.Writer == "retained-predecessor" || p.Writer == "unqualified")
	}
	if policy == "isolated-5" {
		return p.Four == "absent" && p.Writer == "unqualified"
	}
	if retained {
		return p.Writer == "retained-predecessor"
	}
	return p.Writer == "unqualified"
}

func (n *nativeUpgrade) prepareTaskfleet(ctx context.Context, l *Lock, o Operation) error {
	next, e := loadRelease(n.site)
	if e != nil || next.manifest.Upgrade == nil {
		return ErrTaskfleetCutover
	}
	if next.manifest.Upgrade.TaskfleetCutover == nil {
		return nil // the approved plan already checked the ordinary edge
	}
	pred := next.manifest.Upgrade.Predecessor
	oldGen := generationParent + "/" + pred.ManifestSHA256
	old, e := authenticateReleaseFile(oldGen, pred)
	if e != nil {
		return ErrTaskfleetCutover
	}
	t, e := taskfleetEdge(old, next)
	if e != nil || t == nil {
		return ErrTaskfleetCutover
	}
	from, member, _ := taskfleetPin(old.manifest)
	legacy, e := checkedTaskfleetPath(oldGen, member, t.PredecessorSHA)
	if e != nil {
		return e
	}
	router, e := checkedTaskfleetPath(generationPath(n.site), isolatedTaskfleetFile, t.SuccessorSHA)
	if e != nil {
		return e
	}
	to, _, _ := taskfleetPin(next.manifest)
	for _, v := range []struct{ path, version string }{{legacy, from}, {router, to}} {
		b, e := nativeCommand(ctx, v.path, "version", "--json")
		if e != nil || !qualifiedTaskfleetProbe(b, v.version) {
			return ErrTaskfleetCutover
		}
	}
	if t.OwnerProtocol == "router-only-v1" {
		// No writers change. In particular, never repoint the schema-4 link
		// at the predecessor router or recover an older owner's inhibit.
		return nil
	}
	p := taskfleetUpgradePlan{Cutover: *t, Legacy: legacy, Router: router, Owner: generationPath(n.site) + "/open-habitat"}
	if t.Policy == "isolated-5" {
		p.ThreeSHA = taskfleetSchemaThreePin(old, func(ref Release) (AuthenticatedRelease, error) {
			return authenticateReleaseFile(generationParent+"/"+ref.ManifestSHA256, ref)
		})
		if p.ThreeSHA == "" {
			p.ThreeSHA = retainedTaskfleetThreeSHA()
		}
	}
	if o.Status == "completed" {
		if target, e := os.Readlink(p.retentionLink()); e != nil || target != p.Legacy {
			return ErrTaskfleetCutover
		}
	}
	if e := recordTaskfleetPlan(l, o, p); e != nil {
		return e
	}
	n.taskfleetPlan = &p
	return nil
}

// Product-only successors can carry the unchanged schema-4 router without
// carrying its historical cutover. Find the schema-3 digest only through
// authenticated predecessor manifests, never through an account's policy.
func taskfleetSchemaThreePin(r AuthenticatedRelease, load func(Release) (AuthenticatedRelease, error)) string {
	for range 32 {
		u := r.manifest.Upgrade
		if u == nil {
			break
		}
		if t := u.TaskfleetCutover; t != nil {
			if t.acceptsSuccessor("0.29.1") {
				return t.PredecessorSHA
			}
			break
		}
		previous, err := load(u.Predecessor)
		if err != nil {
			break
		}
		if _, err = taskfleetEdge(previous, r); err != nil {
			break
		}
		r = previous
	}
	return ""
}

// Old generation manifests may be pruned while the retained writer lives
// on. Only the root-owned link published by the isolated-4 owner can supply
// this fallback; an account's continuation record is not provenance.
func retainedTaskfleetThreeSHA() string {
	var st unix.Stat_t
	if unix.Lstat(taskfleetLegacyLink, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFLNK || st.Uid != 0 {
		return ""
	}
	path, err := os.Readlink(taskfleetLegacyLink)
	if err != nil || filepath.Clean(path) != path ||
		!(strings.HasPrefix(path, generationParent+"/") || strings.HasPrefix(path, "/opt/open-habitat/payloads/")) ||
		!strings.HasSuffix(path, "/"+legacyTaskfleetFile) {
		return ""
	}
	sum, err := trustedFileDigest(path)
	if err != nil {
		return ""
	}
	return sum
}

func (p taskfleetUpgradePlan) retentionLink() string {
	if p.Cutover.Policy == "isolated-5" {
		return taskfleetFourLink
	}
	return taskfleetLegacyLink
}

func recordTaskfleetPlan(l *Lock, o Operation, p taskfleetUpgradePlan) error {
	name := o.ID + "-taskfleet-plan.json"
	if b, e := readPrivateAt(l.fd, name, l.owner); e == nil {
		var recorded taskfleetUpgradePlan
		if strictJSON(b) != nil || json.Unmarshal(b, &recorded) != nil || recorded != p {
			return ErrTaskfleetCutover
		}
	} else if !errors.Is(e, os.ErrNotExist) || o.Phase != "started" {
		return ErrTaskfleetCutover
	} else if b, e := json.Marshal(p); e != nil {
		return e
	} else if e = replacePrivateAt(l.fd, name, b); e != nil {
		return recoveryAs(e, "publication_split")
	}
	return nil
}

// Resolve only the standard root as the account, not via a login shell or an
// inherited TASKFLEET_HOME. Taskfleet owns initialization, including recovery
// of its own empty-home transaction under the admission lock.
const canonicalTaskfleetHome = `set -eu
umask 077
export TASKFLEET_HOME=$HOME/.taskfleet
[ "$(/usr/bin/realpath -m -- "$TASKFLEET_HOME")" = "$TASKFLEET_HOME" ] || exit 41
[ -d "$HOME" ] && [ -O "$HOME" ] && [ ! -L "$TASKFLEET_HOME" ] || exit 41
[ ! -e "$TASKFLEET_HOME" ] || [ -O "$TASKFLEET_HOME" ] || exit 41
`

// The previous staged owner can only retry while its generation is serving.
// Read readiness under the mapped UID before starting a router-only operation.
// Taskfleet may log the version probe; it does not change admission state.
// Empty homes have no old gate to finish and can initialize later through
// the ordinary guarded launcher.
const taskfleetRouterHomeProbe = canonicalTaskfleetHome + `
if [ ! -e "$TASKFLEET_HOME" ]; then
    printf '%s\n' empty
    exit 0
fi
[ -d "$TASKFLEET_HOME" ] && [ -r "$TASKFLEET_HOME" ] && [ -x "$TASKFLEET_HOME" ] || exit 41
entry=$(/usr/bin/find "$TASKFLEET_HOME" -mindepth 1 -maxdepth 1 -printf x -quit)
if [ -z "$entry" ]; then
    printf '%s\n' empty
    exit 0
fi
inhibit=$TASKFLEET_HOME/.worker-admission-inhibited
[ ! -e "$inhibit" ] && [ ! -L "$inhibit" ] || exit 42
proof=$("$1" version --json)
[ ! -e "$inhibit" ] && [ ! -L "$inhibit" ] || exit 42
admitted=$TASKFLEET_HOME/formats/5/.habitat-admitted
if [ -f "$admitted" ] && [ ! -L "$admitted" ]; then
    printf '%s\n' admitted
else
    printf '%s\n' unmarked
fi
printf '%s\n' "$proof"
`

func taskfleetRouterHomeReady(b []byte, predecessor string) bool {
	if string(b) == "empty\n" {
		return true
	}
	marker, reply, ok := strings.Cut(string(b), "\n")
	if !ok || (marker != "admitted" && marker != "unmarked") || !qualifiedTaskfleetProbe([]byte(reply), predecessor) {
		return false
	}
	var p taskfleetVersion
	if json.Unmarshal([]byte(reply), &p) != nil {
		return false
	}
	t := p.Data.Transition
	return activeTaskfleetWriter(t, "isolated-5", false) || marker == "admitted" && activeTaskfleetWriter(t, "isolated-5", true)
}

func checkTaskfleetRouterHomes(ctx context.Context, generation, digest, predecessor string, users []upgradeUser) Check {
	const code = "upgrade.taskfleet_homes"
	router, err := checkedTaskfleetPath(generation, isolatedTaskfleetFile, digest)
	if err != nil {
		return Check{code, "unavailable", "taskfleet_router_unverified"}
	}
	for _, u := range users {
		b, _, err := userCommandOutput(ctx, u, "/bin/sh", "-c", taskfleetRouterHomeProbe, "taskfleet-router-home-probe", router)
		if err != nil || !taskfleetRouterHomeReady(b, predecessor) {
			return Check{code, "fail", "taskfleet_previous_admission_pending"}
		}
	}
	return Check{code, "pass", "taskfleet_no_previous_admissions_pending"}
}

const taskfleetInitGate = canonicalTaskfleetHome + `exec "$1" run init-isolated --json --wait-secs 3
`

// A nonempty inhibit is the partitioned recovery record Taskfleet validates
// against the same writer plan. The owner callback must recognize it first.
const taskfleetHomeGate = canonicalTaskfleetHome + `
[ -d "$TASKFLEET_HOME" ] || exit 41
router=$1
sha=$3
owner=$4
newsha=$5
inhibit=$TASKFLEET_HOME/.worker-admission-inhibited
mode=writer
if [ -e "$inhibit" ] || [ -L "$inhibit" ]; then
    [ -f "$inhibit" ] && [ ! -L "$inhibit" ] && [ -s "$inhibit" ] || exit 42
    mode=recover-writer
elif [ "$6" = recovery-only ]; then
    exit 41
fi
policy=$7
three_sha=$8
case $policy in
    isolated-4) schema=4 ;;
    isolated-5) schema=5 ;;
    *) exit 41 ;;
esac
if [ "$mode" = writer ] && [ -f "$TASKFLEET_HOME/formats/$schema/.habitat-admitted" ]; then
    # Avoid re-surveying the already admitted native residents.
    printf '%s\n' already_activated
    exit 0
fi
legacy=$("$owner" upgrade-taskfleet-home "$mode" "$2" "$sha" "$newsha" "$policy" "$three_sha")
set -- run upgrade-lock --json --wait-secs 3 --command-timeout-secs 8 --allow-live-runs --target-state-schema "$schema" --legacy-predecessor "$legacy" --predecessor-sha256 "$sha"
if [ "$mode" = recover-writer ]; then
    set -- "$@" --recover --confirm-quiescent
fi
exec "$router" "$@" -- "$owner" upgrade-taskfleet-home commit "$legacy" "$sha" "$newsha" "$policy" "$three_sha"
`

func stageTaskfleetHome(ctx context.Context, p taskfleetUpgradePlan, u upgradeUser, run func(context.Context, upgradeUser, string, ...string) ([]byte, []byte, error)) taskfleetHomeOutcome {
	out := taskfleetHomeOutcome{Account: u.Name, Status: "pending", Reason: "home_or_gate_unavailable"}
	b, stderr, e := run(ctx, u, "/bin/sh", "-c", taskfleetInitGate, "taskfleet-init-gate", p.Router)
	var initialized taskfleetVersion
	recoveryOnly := ""
	if e == nil {
		if strictJSON(b) != nil || json.Unmarshal(b, &initialized) != nil || initialized.Schema != 1 {
			out.Reason = "gate_readback_unverified"
			return out
		}
		switch t := initialized.Data.Transition; {
		case activeTaskfleetWriter(t, p.Cutover.Policy, false):
			out.Status, out.Reason = "activated", ""
			return out
		case !activeTaskfleetWriter(t, p.Cutover.Policy, true):
			out.Reason = "gate_readback_unverified"
			return out
		}
		// Taskfleet knows the retained policy, but only the owner can
		// verify the pre-upgrade launchers and completion of its callback.
	} else {
		switch code := taskfleetRefusal(stderr); code {
		case "upgrade_predecessor_required":
			if p.Cutover.Policy != "isolated-5" {
				return out
			}
		case "upgrade_empty_home_required":
			if p.Cutover.Policy == "isolated-5" {
				out.Reason = code // no direct unpartitioned → schema-5 edge
				return out
			}
		case "upgrade_inhibited", "upgrade_state_unverifiable", "run_store_unavailable":
			// May be an interrupted staged gate. Do not start a new one.
			recoveryOnly = "recovery-only"
			out.Reason = code
		case "admission_busy", "upgrade_recovery_policy_mismatch":
			out.Reason = code
			return out
		default:
			return out
		}
	}
	b, stderr, e = run(ctx, u, "/bin/sh", "-c", taskfleetHomeGate, "taskfleet-home-gate", p.Router, p.Legacy, p.Cutover.PredecessorSHA, p.Owner, p.Cutover.SuccessorSHA, recoveryOnly, p.Cutover.Policy, p.ThreeSHA)
	if code := taskfleetRefusal(stderr); code != "" {
		switch code {
		case "upgrade_inhibited", "upgrade_state_unverifiable", "run_store_unavailable", "upgrade_recovery_unconfirmed", "upgrade_recovery_policy_mismatch", "upgrade_predecessor_unavailable", "admission_busy", "upgrade_command_failed", "upgrade_command_timeout", "upgrade_not_quiescent", "upgrade_creation_live", "upgrade_state_schema_incompatible", "ambiguous_run_store", "legacy_writer_unavailable", "schema_four_writer_unavailable", "upgrade_empty_home_required", "unsupported_upgrade_predecessor", "run_store_changed", "upgrade_supervisor_stop_timeout", "launcher_unverified":
			out.Reason = code
			return out
		}
	}
	if e != nil {
		return out
	}
	if string(b) == "already_activated\n" || qualifiedTaskfleetGateReply(b, p.Cutover.Policy) {
		_, _, e = run(ctx, u, "/bin/sh", "-c", `export TASKFLEET_HOME=$HOME/.taskfleet; exec "$@"`, "taskfleet-home-readback", p.Owner, "upgrade-taskfleet-home", "approved", p.Legacy, p.Cutover.PredecessorSHA, p.Cutover.SuccessorSHA, p.Cutover.Policy, p.ThreeSHA)
		if e == nil {
			out.Status, out.Reason = "activated", ""
			return out
		}
	}
	out.Reason = "gate_readback_unverified"
	return out
}

func qualifiedTaskfleetGateReply(b []byte, policy string) bool {
	var reply struct {
		Schema int `json:"schema_version"`
		Data   struct {
			Exit       *int            `json:"command_exit"`
			State      int             `json:"state_schema_version"`
			Transition json.RawMessage `json:"state_transition"`
		} `json:"data"`
	}
	// The receipt records overrides, not activation. Waiting residents may
	// have no running supervisor. Neither absence replaces the owner readback.
	return strictJSONWithNullableFields(b, []string{"data", "receipt"}, []string{"data", "waiting_residents", "[]", "supervisor_pid"}) == nil &&
		json.Unmarshal(b, &reply) == nil && reply.Schema == 1 && reply.Data.Exit != nil && *reply.Data.Exit == 0 &&
		strings.TrimPrefix(policy, "isolated-") == strconv.Itoa(reply.Data.State) && activeTaskfleetWriter(reply.Data.Transition, policy, true)
}

func taskfleetRefusal(stderr []byte) string {
	var refusal struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	if json.Unmarshal(stderr, &refusal) == nil {
		return refusal.Error.Code
	}
	return ""
}

func (n *nativeUpgrade) stageTaskfleetHomes(ctx context.Context, users []upgradeUser) error {
	if n.taskfleetPlan == nil {
		return nil
	}
	n.taskfleetHomes = []taskfleetHomeOutcome{}
	for _, u := range users {
		if e := ctx.Err(); e != nil {
			return e
		}
		n.taskfleetHomes = append(n.taskfleetHomes, stageTaskfleetHome(ctx, *n.taskfleetPlan, u, userCommandOutput))
	}
	return ctx.Err()
}

func taskfleetRetryIndex(plan string) string { return "taskfleet-retry-" + plan }

// A later host apply replaces active.json, not the historical receipt. This
// path may only stage homes against the same, still-selected installed release.
func (n *nativeUpgrade) retryHistoricalTaskfleet(ctx context.Context) (r UpgradeResult, found bool, e error) {
	name := taskfleetRetryIndex(n.request.ApprovedPlan)
	if _, e = os.Lstat(filepath.Join(operationDir, name)); errors.Is(e, os.ErrNotExist) {
		return r, false, nil
	} else if e != nil {
		return r, true, e
	}
	l, e := OpenOperationLock(ctx)
	if e != nil {
		return r, true, e
	}
	defer l.Close()
	id, e := readPrivateAt(l.fd, name, l.owner)
	if e != nil || !operationIDRE.Match(id) {
		return r, true, ErrRecovery
	}
	b, e := readPrivateAt(l.fd, string(id)+".json", l.owner)
	var o Operation
	if e != nil || decodeOperation(b, &o) != nil || o.ID != string(id) || o.Kind != "upgrade" || o.Status != "completed" || o.Phase != "completed" || o.Target != n.site.Release || o.PlanID != n.request.ApprovedPlan {
		return r, true, ErrUpgradeTarget
	}
	var active Operation
	b, e = readPrivateAt(l.fd, "active.json", l.owner)
	if e != nil || decodeOperation(b, &active) != nil || active.Status != "completed" || l.matchReceipt(active) != nil || unix.Fstatat(l.fd, "active.json.next", &unix.Stat_t{}, unix.AT_SYMLINK_NOFOLLOW) != unix.ENOENT {
		return r, true, ErrRecovery
	}
	owner := generationPath(n.site) + "/open-habitat"
	r.Plan = UpgradePlan{Protocol: "host.upgrade.v1", PlanID: o.PlanID, Target: o.Target, OwnerBinary: owner, Actions: []Action{}}
	r.Operation = &o
	if exe, e := os.Executable(); e != nil || exe != owner {
		return r, true, ErrUpgradeOwner
	}
	if ok, e := n.complete(ctx, l, o); e != nil || !ok {
		return r, true, errors.Join(ErrRecovery, e)
	}
	if e = n.retryTaskfleet(ctx, l, o); e != nil {
		return r, true, e
	}
	if n.taskfleetPlan == nil {
		return r, true, ErrTaskfleetCutover
	}
	r.Outcome = "no_change"
	r.Would = []Action{}
	r.TaskfleetPolicy = n.taskfleetPlan.Cutover.Policy
	r.TaskfleetHomes = n.taskfleetHomes
	return r, true, nil
}

// Late bindings and pending homes can take the same approved gate without
// reopening host maintenance or replaying the selector switch.
func (n *nativeUpgrade) retryTaskfleet(ctx context.Context, l *Lock, o Operation) error {
	if e := n.prepareTaskfleet(ctx, l, o); e != nil || n.taskfleetPlan == nil {
		return e
	}
	if removing, e := removalUnderWay(ctx); e != nil || removing {
		if e != nil {
			return e
		}
		return ErrRemovalUnderWay
	}
	ids, e := provision.MaintenanceIdentities(ctx)
	if e != nil {
		return e
	}
	users := make([]upgradeUser, 0, len(ids))
	for _, id := range ids {
		users = append(users, upgradeUser{Name: id.Username(), UID: id.UID(), GID: id.UID()})
	}
	return n.stageTaskfleetHomes(ctx, users)
}
