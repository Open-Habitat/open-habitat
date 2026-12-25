//go:build linux && newest_release_trial

package host

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"golang.org/x/sys/unix"
)

// The installer supplies origins, identity and the inventory from its trusted
// installation records. Neither a home nor Taskfleet output can add artifacts.
type trialHomeArtifact struct {
	Path    string `json:"path"`
	SHA     string `json:"sha256"`
	Version string `json:"version"`
}

type trialBoundHome struct {
	Name           string
	UID, GID       uint32
	Home, Identity string  // canonical logical home, installer mount/account identity
	Source         *string `json:",omitempty"`
}

type trialHomePlans struct {
	Dir       string // durable installer directory, traversable but not writable by users
	Nonce     string // generated once before preview, covered by the switch approval
	Target    trialHomeArtifact
	Artifacts []trialHomeArtifact `json:",omitempty"`
	Homes     []trialBoundHome    `json:",omitempty"`
}

type trialHomePlan struct {
	Version   int                 `json:"version"`
	Operation string              `json:"operation"`
	UID       uint32              `json:"uid"`
	Home      string              `json:"home"`
	TargetSHA string              `json:"target_sha256"`
	Artifacts []trialHomeArtifact `json:"artifacts"`
	Source    *string             `json:"source"`
}

type trialHomeResult struct {
	Account  string   `json:"account"`
	State    string   `json:"state"`
	Reason   string   `json:"reason,omitempty"`
	Retry    string   `json:"retry,omitempty"`
	Required []string `json:"required,omitempty"`
	Paths    []string `json:"paths,omitempty"`
	Next     string   `json:"next,omitempty"`
}

// The installation adapter revalidates the broker binding, mounted home and
// writer exclusion as the bound account. Retained links are immutable installer
// paths, not moving selectors.
type trialHomeChecks struct {
	run          trialUserCommand
	binding      func(context.Context, trialBoundHome) error
	guard        func(context.Context, trialSwitch) error // verify all managed launch routes use the recorded per-home decision
	markAdmitted func(context.Context, trialBoundHome) error
}

func trialHomeKey(operation string, uid uint32) string {
	return trialDigest([]byte(fmt.Sprintf("%s:%d", operation, uid)))[:32]
}

func (p trialHomePlans) plan(h trialBoundHome) trialHomePlan {
	return trialHomePlan{1, trialHomeKey(p.Nonce, h.UID), h.UID, h.Home, p.Target.SHA, append([]trialHomeArtifact{}, p.Artifacts...), h.Source}
}

// Keep the full authenticated inventory, not just the successful reply's
// subset. A killed apply or unreadable reply cannot shrink the keep set.
func (p trialHomePlans) retained() []string {
	paths := []string{p.Target.Path}
	for _, a := range p.Artifacts {
		paths = append(paths, a.Path)
	}
	return paths
}

func (p trialHomePlans) verify(owner uint32) error {
	if !absolute(p.Dir) || len(p.Nonce) != 32 || !digestRE.MatchString(p.Nonce+p.Nonce) || !absolute(p.Target.Path) || !digestRE.MatchString(p.Target.SHA) || trialInstalledBinary(p.Target.Path, p.Target.SHA, owner) != nil {
		return ErrTaskfleetCutover
	}
	inventory := map[string]trialHomeArtifact{p.Target.Path: p.Target}
	for _, a := range p.Artifacts {
		if !absolute(a.Path) || !digestRE.MatchString(a.SHA) || a.Version == "" || inventory[a.Path].Path != "" {
			return ErrTaskfleetCutover
		}
		inventory[a.Path] = a
	}
	// The inventory came from the installer, not home state. Taskfleet
	// verifies the actual dependency paths, links and bytes per home; an
	// unrelated retained artifact is not a reason to block another home.
	uids, homes := map[uint32]bool{}, map[string]bool{}
	for _, h := range p.Homes {
		// The broker provisions a private primary group with GID = UID.
		if h.UID == 0 || h.GID != h.UID || !siteIDRE.MatchString(h.Name) || !absolute(h.Home) || filepath.Base(h.Home) != ".taskfleet" || h.Identity == "" || uids[h.UID] || homes[h.Home] || h.Source != nil && (*h.Source == p.Target.Path || inventory[*h.Source].Path == "") {
			return ErrTaskfleetCutover
		}
		uids[h.UID], homes[h.Home] = true, true
	}
	return nil
}

// Write plans and grants in the installer directory. A stale private temporary
// file has no authority; retry never has to guess whether it owned a .next.
func trialPublishHome(dir, name string, gid uint32, b []byte) error {
	f, err := os.CreateTemp(dir, ".taskfleet-")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(b)
	if err == nil {
		err = f.Chown(-1, int(gid))
	}
	if err == nil {
		err = f.Chmod(0640)
	}
	if err == nil {
		err = f.Sync()
	}
	if err = errors.Join(err, f.Close()); err != nil {
		return err
	}
	if err := os.Rename(f.Name(), filepath.Join(dir, name)); err != nil {
		return err
	}
	return syncDirectory(dir)
}

func trialReadHome(path string, owner uint32) ([]byte, error) {
	return trustedBytesAs(path, MaxSiteBytes, owner)
}

// The retry shown to the person and agent is the host operation, not an
// instruction to call the native binary without its installer checks.
func trialHomeRetry(s trialSwitch) string {
	q := func(s string) string { return "'" + strings.ReplaceAll(s, "'", "'\\''") + "'" }
	return q(filepath.Join(s.TargetGeneration, "open-habitat")) + " host upgrade --direct --site " + q(s.Site) +
		" --approved-plan " + q(s.Plan) + " --approve-maintenance --output=jsonl"
}

const trialUpgradeHome = `set -eu
[ "$HOME" = "${1%/.taskfleet}" ] || exit 41
export TASKFLEET_HOME=$1
shift
exec "$@"
`

func (p trialHomePlans) call(ctx context.Context, h trialBoundHome, path, operation string, dry bool, checks trialHomeChecks) trialHomeResult {
	r := trialHomeResult{Account: h.Name, State: "blocked", Reason: "home_binding_unverified"}
	if checks.binding == nil || checks.run == nil || checks.binding(ctx, h) != nil {
		return r
	}
	args := []string{"-c", trialUpgradeHome, "taskfleet-upgrade-home", h.Home, p.Target.Path, "run", "upgrade-home", "--plan", path, "--json"}
	if dry {
		args = append(args, "--dry-run")
	}
	b, stderr, err := checks.run(ctx, upgradeUser{Name: h.Name, UID: h.UID, GID: h.GID}, "/bin/sh", args...)
	r.Reason = "taskfleet_reply_unverified"
	if err != nil {
		var reply struct {
			Schema int `json:"schema_version"`
			Error  struct {
				Code    string
				Details struct {
					Contract int
					Paths    []string
					Next     string
				}
			}
		}
		if strictJSONWithNullableFields(stderr, []string{"error", "details", "inhibited"}) == nil && json.Unmarshal(stderr, &reply) == nil && reply.Schema == 1 && reply.Error.Details.Contract == 1 {
			switch reply.Error.Code {
			case "busy", "io_uncertain", "unfinished_create", "continuity_missing", "unknown_state", "unsupported_origin", "plan_changed", "foreign_inhibit":
				r.Reason, r.Paths, r.Next = reply.Error.Code, reply.Error.Details.Paths, reply.Error.Details.Next
			}
		}
		return r
	}
	var reply struct {
		Schema int `json:"schema_version"`
		Data   struct {
			Contract                int
			Operation, State, After string
			Inhibited               *bool
			Required                []string
			Would                   []string
			DryRun                  *bool `json:"dry_run"`
		}
	}
	d := &reply.Data
	if len(stderr) != 0 || strictJSON(b) != nil || json.Unmarshal(b, &reply) != nil || reply.Schema != 1 || d.Contract != 1 || d.Operation != operation || d.After != "isolated-5" || d.DryRun == nil || *d.DryRun != dry || d.Inhibited == nil || d.Required == nil || d.Would == nil {
		return r
	}
	if dry && d.State != "ready" && d.State != "resume" && d.State != "current" || !dry && (d.State != "done" || *d.Inhibited || len(d.Would) != 0) {
		return r
	}
	keep := p.retained()
	for _, path := range d.Required {
		if !slices.Contains(keep, path) {
			return r
		}
	}
	if checks.binding(ctx, h) != nil {
		r.Reason = "home_binding_unverified"
		return r
	}
	r.State, r.Reason, r.Required = d.State, "", d.Required
	return r
}

// Run all previews even if one blocks. Before applying under the site lock,
// the caller proves closure and matches the stopped census to this scope.
// A retry uses the same switch receipt, including after entry has reopened.
func (p trialHomePlans) run(ctx context.Context, s trialSwitch, owner uint32, dry bool, checks trialHomeChecks) ([]trialHomeResult, error) {
	if err := p.verify(owner); err != nil {
		return nil, err
	}
	fd, err := openDir(p.Dir, owner, false)
	if err != nil {
		return nil, err
	}
	defer unix.Close(fd)
	if !dry && s.Operation == "" {
		return nil, ErrRecovery
	}
	retry := trialHomeRetry(s)
	var results []trialHomeResult
	var blocked error
	for _, h := range p.Homes {
		if !dry {
			if r, err := p.status(s, h, owner); err == nil && r.State == "done" {
				if p.Dir == trialAdmissionDir {
					if err := publishTrialLaunchGrant(p.Dir, s, h, r); err != nil {
						return results, err
					}
				}
				results = append(results, r)
				continue
			}
		}
		plan := p.plan(h)
		b, _ := json.Marshal(plan)
		name := plan.Operation + ".json"
		path := filepath.Join(p.Dir, name)
		prior, err := trialReadHome(path, owner)
		if errors.Is(err, os.ErrNotExist) {
			err = trialPublishHome(p.Dir, name, h.GID, b)
		} else if err == nil && !bytes.Equal(prior, b) {
			err = ErrRecovery
		}
		if err != nil {
			return results, err
		}
		r := p.call(ctx, h, path, plan.Operation, dry, checks)
		if !dry {
			r.Retry = retry
			if r.State == "done" && checks.markAdmitted != nil {
				if err := checks.markAdmitted(ctx, h); err != nil {
					r.State, r.Reason = "pending", "admission_marker_unverified"
					blocked = ErrTaskfleetCutover
				}
			}
			if r.State != "done" {
				r.State = "pending"
				if !trialCanDefer(r) {
					blocked = ErrTaskfleetCutover
				}
			} else {
				r.Retry = ""
			}
			// Root's durable per-home decision, never the user-owned native
			// policy alone, lets this operation's managed launcher start.
			grant, _ := json.Marshal(r)
			if err := trialPublishHome(p.Dir, trialHomeKey(s.Operation, h.UID)+".status", h.GID, grant); err != nil {
				return results, err
			}
			if p.Dir == trialAdmissionDir {
				if err := publishTrialLaunchGrant(p.Dir, s, h, r); err != nil {
					return results, err
				}
			}
		} else if r.State == "blocked" {
			blocked = ErrTaskfleetCutover
		}
		results = append(results, r)
	}
	if !dry {
		// A prior installer may have died between renaming a grant and
		// syncing its parent. A visible grant is not yet a durable one.
		blocked = errors.Join(blocked, unix.Fsync(fd))
	}
	return results, errors.Join(blocked, ctx.Err())
}

// A native report of missing or unknown continuity vetoes deferral; an
// outer check cannot override it. Even these outcomes need independent proof.
func trialCanDefer(r trialHomeResult) bool {
	return r.Reason == "busy" || r.Reason == "unfinished_create" || r.Reason == "taskfleet_reply_unverified"
}

func (c trialHomeChecks) verifyGuard(ctx context.Context, s trialSwitch) error {
	if c.guard == nil || c.guard(ctx, s) != nil {
		return ErrTaskfleetCutover
	}
	return nil
}

func (p trialHomePlans) safeToOpen(ctx context.Context, s trialSwitch, owner uint32, checks trialHomeChecks) error {
	if err := checks.verifyGuard(ctx, s); err != nil {
		return err
	}
	for _, h := range p.Homes {
		r, err := p.status(s, h, owner)
		if err != nil || r.State != "done" && !trialCanDefer(r) {
			return ErrTaskfleetCutover
		}
		// Re-survey the actual endpoint and its old launchers while fenced,
		// not a cache from before the selector switch or interruption.
		plan := p.plan(h)
		view := p.call(ctx, h, filepath.Join(p.Dir, plan.Operation+".json"), plan.Operation, true, checks)
		if view.State == "blocked" || r.State == "done" && view.State != "current" {
			return ErrTaskfleetCutover
		}
	}
	return syncDirectory(p.Dir)
}

// Missing or changed evidence denies only this managed launch. The same
// reply goes to operator preview/results and the person or agent at launch.
func (p trialHomePlans) launch(ctx context.Context, s trialSwitch, owner uint32, h trialBoundHome, check func(context.Context, trialBoundHome) error) (trialHomeResult, error) {
	r := trialHomeResult{Account: h.Name, State: "pending", Reason: "home_admission_unverified", Retry: trialHomeRetry(s)}
	if s.Operation == "" || !slices.ContainsFunc(p.Homes, func(bound trialBoundHome) bool {
		return bound.UID == h.UID && bound.GID == h.GID && bound.Name == h.Name && bound.Home == h.Home && bound.Identity == h.Identity
	}) || check == nil || check(ctx, h) != nil {
		return r, ErrTaskfleetCutover
	}
	status, err := p.launchGrant(s, h, owner)
	if err != nil {
		return status, err
	}
	if status.State != "done" {
		return status, ErrTaskfleetCutover
	}
	return status, nil
}

// launchGrant also enforces the installer's durable decision in the managed
// worker launcher: a pending home reports its exact retry, and an entry added
// while the site is closed has no grant. Fixture directories keep their own
// isolated behavior and never touch the host path.
func (p trialHomePlans) launchGrant(s trialSwitch, h trialBoundHome, owner uint32) (trialHomeResult, error) {
	if p.Dir != trialAdmissionDir {
		return p.launchStatus(s, h, owner)
	}
	path := filepath.Join(p.Dir, fmt.Sprintf("%d.json", h.UID))
	b, err := trialReadHome(path, owner)
	var g trialLaunchGrant
	if err != nil || strictJSON(b) != nil || json.Unmarshal(b, &g) != nil || g.Schema != 1 || g.UID != h.UID || g.Account != h.Name || g.Home != h.Home || g.Identity != h.Identity || g.Operation != s.Operation {
		r := trialHomeResult{Account: h.Name, State: "pending", Reason: "home_admission_unverified", Retry: trialHomeRetry(s)}
		return r, ErrTaskfleetCutover
	}
	r := g.Result
	if r.State != "done" || g.TargetSHA != s.Pins.TargetBinary || g.Router != filepath.Join(s.TargetRuntime, strings.TrimPrefix(s.Pins.Writer.Path, "runtime/")) {
		if r.Retry == "" {
			r.Retry = trialHomeRetry(s)
		}
		return r, ErrTaskfleetCutover
	}
	return r, nil
}

func (p trialHomePlans) launchStatus(s trialSwitch, h trialBoundHome, owner uint32) (trialHomeResult, error) {
	return p.status(s, h, owner)
}

func (p trialHomePlans) status(s trialSwitch, h trialBoundHome, owner uint32) (trialHomeResult, error) {
	path := filepath.Join(p.Dir, trialHomeKey(s.Operation, h.UID)+".status")
	b, err := trialReadHome(path, owner)
	var status trialHomeResult
	if err != nil || strictJSON(b) != nil || json.Unmarshal(b, &status) != nil || status.Account != h.Name || status.State != "done" && status.State != "pending" {
		return status, ErrTaskfleetCutover
	}
	return status, nil
}
