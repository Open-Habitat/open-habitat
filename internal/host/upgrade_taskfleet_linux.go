//go:build linux

package host

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/provision"
	"golang.org/x/sys/unix"
)

// ErrTaskfleetCutover identifies an unqualified artifact edge or changed plan.
var ErrTaskfleetCutover = errors.New("upgrade_taskfleet_edge_unqualified")

const taskfleetLegacyLink = "/opt/open-habitat/taskfleet-legacy"

type taskfleetUpgradePlan struct {
	Cutover TaskfleetCutover `json:"cutover"`
	Legacy  string           `json:"legacy"`
	Router  string           `json:"router"`
	Owner   string           `json:"owner"`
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
		if from == "0.29.0" || to == "0.29.0" || (from == "0.29.1" || to == "0.29.1") && (from != to || a == "" || a != b) {
			return nil, ErrTaskfleetCutover
		}
		return nil, nil
	}
	if (from != "0.28.0" && from != "0.28.1") || to != "0.29.1" || a != t.PredecessorSHA || b != t.SuccessorSHA || old.manifest.Platform != next.manifest.Platform {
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
	if version == "0.29.1" {
		nullable = [][]string{{"data", "state_transition", "active_policy"}}
	}
	if strictJSONWithNullableFields(b, nullable...) != nil || json.Unmarshal(b, &p) != nil || p.Schema != 1 || p.Data.Version != version {
		return false
	}
	if version != "0.29.1" {
		return (version == "0.28.0" || version == "0.28.1") && p.Data.State == 3 && p.Data.Transition == nil
	}
	return p.Data.State == 4 && qualifiedTaskfleetTransition(p.Data.Transition) != nil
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
}

type taskfleetTransition struct {
	Contract     int                            `json:"contract_version"`
	Policy       string                         `json:"policy"`
	Store        string                         `json:"new_run_store"`
	Writers      [2]taskfleetContinuationPolicy `json:"continuations"`
	Predecessors [2]string                      `json:"qualified_predecessors"`
	Layout       string                         `json:"qualified_predecessor_layout"`
	Platforms    [1]string                      `json:"qualified_platforms"`
	EmptyHome    [1]string                      `json:"empty_home_init_platforms"`
	// The version probe reports capabilities even when no home policy is selected.
	Active *taskfleetActivePolicy `json:"active_policy"`
}

func qualifiedTaskfleetTransition(b []byte) *taskfleetTransition {
	var t taskfleetTransition
	// Arrays must have their exact length; fixed Go arrays would silently
	// discard extra entries advertising a different edge.
	var raw map[string]json.RawMessage
	if strictJSONWithNullableFields(b, []string{"active_policy"}) != nil || json.Unmarshal(b, &raw) != nil || json.Unmarshal(b, &t) != nil {
		return nil
	}
	for k, n := range map[string]int{"continuations": 2, "qualified_predecessors": 2, "qualified_platforms": 1, "empty_home_init_platforms": 1} {
		var entries []json.RawMessage
		if json.Unmarshal(raw[k], &entries) != nil || len(entries) != n {
			return nil
		}
	}
	if t.Contract == 1 && t.Policy == "isolated-4" && t.Store == "formats/4/records" &&
		t.Writers == [2]taskfleetContinuationPolicy{{"runs", 3, "retained-predecessor"}, {"formats/4/records", 4, "native"}} &&
		t.Predecessors == [2]string{"0.28.0", "0.28.1"} && t.Layout == "unpartitioned-3" && t.Platforms == [1]string{"linux"} && t.EmptyHome == [1]string{"linux"} {
		return &t
	}
	return nil
}

func activeTaskfleetWriter(b []byte, writer string) bool {
	t := qualifiedTaskfleetTransition(b)
	return t != nil && t.Active != nil &&
		t.Active.Policy == "isolated-4" && t.Active.Store == "formats/4/records" && t.Active.Writer == writer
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
	from, _, _ := taskfleetPin(old.manifest)
	legacy, e := checkedTaskfleetPath(oldGen, legacyTaskfleetFile, t.PredecessorSHA)
	if e != nil {
		return e
	}
	router, e := checkedTaskfleetPath(generationPath(n.site), isolatedTaskfleetFile, t.SuccessorSHA)
	if e != nil {
		return e
	}
	for _, v := range []struct{ path, version string }{{legacy, from}, {router, "0.29.1"}} {
		b, e := nativeCommand(ctx, v.path, "version", "--json")
		if e != nil || !qualifiedTaskfleetProbe(b, v.version) {
			return ErrTaskfleetCutover
		}
	}
	p := taskfleetUpgradePlan{*t, legacy, router, generationPath(n.site) + "/open-habitat"}
	if o.Status == "completed" {
		if target, e := os.Readlink(taskfleetLegacyLink); e != nil || target != p.Legacy {
			return ErrTaskfleetCutover
		}
	}
	if e := recordTaskfleetPlan(l, o, p); e != nil {
		return e
	}
	n.taskfleetPlan = &p
	return nil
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
legacy=$("$owner" upgrade-taskfleet-home "$mode" "$2" "$sha" "$newsha")
set -- run upgrade-lock --json --wait-secs 3 --command-timeout-secs 8 --allow-live-runs --target-state-schema 4 --legacy-predecessor "$legacy" --predecessor-sha256 "$sha"
if [ "$mode" = recover-writer ]; then
    set -- "$@" --recover --confirm-quiescent
elif [ -f "$TASKFLEET_HOME/formats/4/.habitat-admitted" ] && [ ! -L "$TASKFLEET_HOME/formats/4/.habitat-admitted" ]; then
    # The marker is written only while the staged gate holds admission; do
    # not re-run the upgrade survey against already active native residents.
    [ -f "$TASKFLEET_HOME/formats/4/continuation.json" ] || exit 41
    printf '%s\n' already_activated
    exit 0
fi
exec "$router" "$@" -- "$owner" upgrade-taskfleet-home commit "$legacy" "$sha" "$newsha"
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
		case activeTaskfleetWriter(t, "unqualified"):
			out.Status, out.Reason = "activated", ""
			return out
		case !activeTaskfleetWriter(t, "retained-predecessor"):
			out.Reason = "gate_readback_unverified"
			return out
		}
		// Taskfleet knows the retained policy, but only the owner can
		// verify the pre-upgrade launchers and completion of its callback.
	} else {
		switch code := taskfleetRefusal(stderr); code {
		case "upgrade_empty_home_required":
			// The staged gate authenticates the pre-existing legacy work.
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
	b, stderr, e = run(ctx, u, "/bin/sh", "-c", taskfleetHomeGate, "taskfleet-home-gate", p.Router, p.Legacy, p.Cutover.PredecessorSHA, p.Owner, p.Cutover.SuccessorSHA, recoveryOnly)
	if code := taskfleetRefusal(stderr); code != "" {
		switch code {
		case "upgrade_inhibited", "upgrade_state_unverifiable", "run_store_unavailable", "upgrade_recovery_unconfirmed", "upgrade_recovery_policy_mismatch", "upgrade_predecessor_unavailable", "admission_busy", "upgrade_command_failed", "upgrade_command_timeout", "upgrade_not_quiescent", "upgrade_creation_live", "upgrade_state_schema_incompatible", "ambiguous_run_store", "legacy_writer_unavailable", "unsupported_upgrade_predecessor", "run_store_changed", "upgrade_supervisor_stop_timeout", "launcher_unverified":
			out.Reason = code
			return out
		}
	}
	if e != nil {
		return out
	}
	if string(b) == "already_activated\n" || qualifiedTaskfleetGateReply(b) {
		_, _, e = run(ctx, u, "/bin/sh", "-c", `export TASKFLEET_HOME=$HOME/.taskfleet; exec "$@"`, "taskfleet-home-readback", p.Owner, "upgrade-taskfleet-home", "approved", p.Legacy, p.Cutover.PredecessorSHA, p.Cutover.SuccessorSHA)
		if e == nil {
			out.Status, out.Reason = "activated", ""
			return out
		}
	}
	out.Reason = "gate_readback_unverified"
	return out
}

func qualifiedTaskfleetGateReply(b []byte) bool {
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
		reply.Data.State == 4 && activeTaskfleetWriter(reply.Data.Transition, "retained-predecessor")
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
