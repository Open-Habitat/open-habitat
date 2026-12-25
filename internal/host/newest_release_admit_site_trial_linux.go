//go:build linux && newest_release_trial

package host

import (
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

func (s trialSwitch) verifyTrialTaskfleet(owner uint32) error {
	p := s.Taskfleet
	if p == nil {
		return nil
	}
	w := s.Pins.Writer
	path := filepath.Join(s.TargetRuntime, strings.TrimPrefix(w.Path, "runtime/"))
	if p.Target != (trialHomeArtifact{path, w.SHA, w.Version}) {
		return ErrTaskfleetCutover
	}
	for _, retained := range p.retained() {
		for _, c := range s.Selectors {
			if retained == c.Path || strings.HasPrefix(retained, c.Path+"/") {
				return ErrTaskfleetCutover
			}
		}
	}
	return p.verify(owner)
}

func trialPreviousUpgradeRetry(l *Lock, site string, source Release) string {
	b, err := readPrivateAt(l.fd, "active.json", l.owner)
	var o Operation
	if err != nil || decodeOperation(b, &o) != nil || o.Kind != "upgrade" || o.Status != "completed" || o.Target != source || o.Reason == "precondition_changed" {
		return ""
	}
	q := func(s string) string { return "'" + strings.ReplaceAll(s, "'", "'\\''") + "'" }
	return q(filepath.Join(generationParent, o.OwnerGeneration, "open-habitat")) + " host upgrade --site " + q(site) + " --approved-plan " + q(o.PlanID) + " --approve-maintenance --output=jsonl"
}

func (p trialHomePlans) matchScope(users []upgradeUser) error {
	remaining := make(map[uint32]trialBoundHome, len(p.Homes))
	for _, h := range p.Homes {
		remaining[h.UID] = h
	}
	for _, u := range users {
		if h, ok := remaining[u.UID]; !ok || h.Name != u.Name || h.GID != u.GID {
			return fmt.Errorf("%w: taskfleet_home_binding_added_or_changed (%s)", ErrStalePlan, u.Name)
		}
		delete(remaining, u.UID)
	}
	if len(remaining) != 0 {
		return fmt.Errorf("%w: taskfleet_home_binding_missing", ErrStalePlan)
	}
	return nil
}

func checkTrialPriorAdmission(ctx context.Context, l *Lock, o Operation, draft *trialSwitch, work []upgradeUser, run trialUserCommand) error {
	if draft == nil || draft.Taskfleet == nil {
		return nil
	}
	// Host repair or apply can replace active.json without finishing this
	// upgrade's homes. Read the original receipts, not only today's pointer.
	switches, err := trialSwitches(l.fd, l.owner)
	if err != nil {
		return err
	}
	seenSource := false
	for _, s := range switches {
		prior, exists, err := trialHistoricalReceipt(l, s)
		if err != nil {
			return err
		}
		if !exists || prior.Reason == "precondition_changed" {
			continue
		}
		seenSource = seenSource || prior.Target == draft.Pins.Source
		for _, h := range s.Taskfleet.Homes {
			if r, err := s.Taskfleet.status(s, h, l.owner); err != nil || r.State != "done" {
				return fmt.Errorf("%w: pending_home_admission (%s) retry: %s", ErrTaskfleetCutover, h.Name, trialHomeRetry(s))
			}
		}
	}
	if !seenSource && o.Reason != "precondition_changed" {
		// Pre-native receipt: the old owner must finish pending admission. Show
		// its recorded retry instead of making the operator reconstruct it.
		if err := trialPriorHomes(ctx, draft.Pins.SourceWriter, draft.SourceRuntime, l.owner, work, run); err != nil {
			if cmd := trialPreviousUpgradeRetry(l, draft.Site, draft.Pins.Source); cmd != "" {
				return fmt.Errorf("%w; finish the original owner's pending admission: %s", err, cmd)
			}
			return err
		}
	}
	return nil
}

// The tagged switch uses the existing maintenance driver and owner journal.
// The installation adapter supplies the stopped broker census only after it
// proves closure, and supplies the same per-home launch check at managed entry.
func withTrialHomeAdmission(d upgradeDriver, draft *trialSwitch, checks trialHomeChecks, closedHomes func(context.Context) ([]upgradeUser, error), report func([]trialHomeResult)) upgradeDriver {
	if report == nil {
		report = func([]trialHomeResult) {}
	}
	plan, preQuiesce := d.plan, d.preQuiesce
	d.plan = func(ctx context.Context, path string) (UpgradePlan, error) {
		p, err := plan(ctx, path)
		if draft == nil || draft.Site != path || draft.Plan != p.PlanID {
			return p, err
		}
		if draft.Taskfleet == nil {
			return p, ErrRecovery
		}
		if e := draft.verifyTrialTaskfleet(d.owner); e != nil {
			return p, e
		}
		if draft.Operation != "" {
			// An already published operation resumes through its journal. A
			// pending native inhibit is expected and must not block its retry.
			return p, err
		}
		results, surveyErr := draft.Taskfleet.run(ctx, *draft, d.owner, true, checks)
		report(results)
		p.Approvable = p.Approvable && surveyErr == nil
		return p, errors.Join(err, surveyErr)
	}
	d.preQuiesce = func(ctx context.Context, l *Lock, o Operation) (Operation, error) {
		o, err := preQuiesce(ctx, l, o)
		if err != nil {
			return o, err
		}
		s, err := readTrialSwitch(l, o)
		if err != nil || s.Taskfleet == nil {
			return o, err
		}
		results, err := s.Taskfleet.run(ctx, s, l.owner, true, checks)
		report(results)
		if err != nil && ctx.Err() == nil {
			// No outage yet. A newly blocked preview needs fresh approval,
			// not an operation that can never leave started.
			closed, closeErr := l.Advance(o, "completed", "completed", "precondition_changed")
			return closed, errors.Join(ErrStalePlan, closeErr)
		}
		return o, err
	}
	checkClosure := func(ctx context.Context, p trialHomePlans) error {
		if closedHomes == nil {
			return ErrRecovery
		}
		users, err := closedHomes(ctx)
		if err != nil {
			return err
		}
		return p.matchScope(users)
	}
	apply := func(ctx context.Context, l *Lock, o Operation, retry bool) error {
		s, err := readTrialSwitch(l, o)
		if err != nil || s.Taskfleet == nil {
			return errors.Join(ErrRecovery, err)
		}
		if n, err := trialSwitchEndpoints(s, l.owner); err != nil || n != len(s.Selectors)+1 {
			return errors.Join(ErrRecovery, err)
		}
		if !retry {
			if err := checkClosure(ctx, *s.Taskfleet); err != nil {
				return err
			}
		}
		if retry && d.removing != nil {
			busy, err := d.removing(ctx)
			if err != nil {
				return err
			}
			if busy {
				return ErrRemovalUnderWay
			}
		}
		results, err := s.Taskfleet.run(ctx, s, l.owner, false, checks)
		report(results)
		return err
	}
	safe := func(ctx context.Context, l *Lock, o Operation, accepted bool) error {
		s, err := readTrialSwitch(l, o)
		if err != nil || s.Taskfleet == nil {
			return errors.Join(ErrRecovery, err)
		}
		if err := s.verifyTrialTaskfleet(l.owner); err != nil {
			return err
		}
		if accepted {
			// The durable acceptance already proved continuity. A home
			// that changed afterward must not re-fence unrelated users;
			// its own launch still consults its binding and durable grant.
			return checks.verifyGuard(ctx, s)
		}
		return s.Taskfleet.safeToOpen(ctx, s, l.owner, checks)
	}
	// Use a copy so a serving preflight cannot mutate the underlying driver.
	d.steps = slices.Clone(d.steps)
	for i, step := range d.steps {
		switch step.phase {
		case "activating":
			d.steps[i].run = func(ctx context.Context, l *Lock, o Operation) error {
				s, err := readTrialSwitch(l, o)
				if err != nil || s.Taskfleet == nil {
					return errors.Join(ErrRecovery, err)
				}
				if err := checkClosure(ctx, *s.Taskfleet); err != nil {
					return err
				}
				return step.run(ctx, l, o)
			}
		case "verifying":
			d.steps[i].run = func(ctx context.Context, l *Lock, o Operation) error {
				if err := apply(ctx, l, o, false); err != nil {
					return err
				}
				return step.run(ctx, l, o)
			}
		case "verified":
			d.steps[i].run = func(ctx context.Context, l *Lock, o Operation) error {
				if err := safe(ctx, l, o, false); err != nil {
					return err
				}
				return step.run(ctx, l, o)
			}
		}
	}
	if finish := d.finishAccepted; finish != nil {
		d.finishAccepted = func(ctx context.Context, l *Lock, o Operation) (bool, error) {
			accepted, err := l.acceptedUpgrade(o)
			if err != nil || !accepted {
				return false, err
			}
			if err := safe(ctx, l, o, true); err != nil {
				return false, err
			}
			return finish(ctx, l, o)
		}
	}
	d.retryTaskfleet = func(ctx context.Context, l *Lock, o Operation) error {
		return apply(ctx, l, o, true)
	}
	return d
}

// A later same-release repair can supersede active.json. Historical retry is
// still the same completed, selected owner, never a new switch or a takeover.
func executeTrialUpgrade(ctx context.Context, req UpgradeRequest, d upgradeDriver) (UpgradeResult, error) {
	if req.DryRun || upgradeCandidate(d.journal, d.owner, req.ApprovedPlan) {
		return executeUpgrade(ctx, req, d)
	}
	r, found, err := retryHistoricalTrialHomes(ctx, req, d)
	if found || err != nil {
		return r, err
	}
	return executeUpgrade(ctx, req, d)
}

func retryHistoricalTrialHomes(ctx context.Context, req UpgradeRequest, d upgradeDriver) (UpgradeResult, bool, error) {
	l, err := openOperationLock(ctx, d.journal, d.owner, d.now)
	if err != nil {
		return UpgradeResult{}, false, err
	}
	defer l.Close()
	switches, err := trialSwitches(l.fd, l.owner)
	if err != nil {
		return UpgradeResult{}, false, err
	}
	for _, s := range switches {
		if s.Plan != req.ApprovedPlan || s.Site != req.SitePath {
			continue
		}
		o, exists, err := trialHistoricalReceipt(l, s)
		if err != nil {
			return UpgradeResult{}, true, err
		}
		if !exists || o.Reason == "precondition_changed" {
			continue
		}
		r := UpgradeResult{Operation: &o, Outcome: "incomplete"}
		b, err := readPrivateAt(l.fd, "active.json", l.owner)
		var active Operation
		if err != nil || decodeOperation(b, &active) != nil || active.Status != "completed" || l.matchReceipt(active) != nil ||
			unix.Fstatat(l.fd, "active.json.next", &unix.Stat_t{}, unix.AT_SYMLINK_NOFOLLOW) != unix.ENOENT {
			return r, true, ErrRecovery
		}
		if !d.isOwner() {
			return r, true, ErrUpgradeOwner
		}
		if n, err := trialSwitchEndpoints(s, l.owner); err != nil || n != len(s.Selectors)+1 {
			return r, true, errors.Join(ErrRecovery, err)
		}
		if err := verifyTrialGenerations(s, l.owner); err != nil {
			return r, true, err
		}
		if ok, err := d.verifyComplete(ctx, l, o); err != nil || !ok {
			return r, true, errors.Join(ErrRecovery, err)
		}
		if err := d.retryTaskfleet(ctx, l, o); err != nil {
			return r, true, err
		}
		r.Outcome = "no_change"
		return r, true, nil
	}
	return UpgradeResult{}, false, nil
}

// The collector consumes every recorded inventory, including old same-format
// launchers and operations whose final response was lost. Keep the owner and
// source generations too: a continuation still verifies the original switch.
func trialSwitches(fd int, owner uint32) ([]trialSwitch, error) {
	// Open a fresh directory description so repeated scans start at entry 0.
	scan, err := unix.Openat(fd, ".", unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, err
	}
	dir := os.NewFile(uintptr(scan), "trial journal")
	defer dir.Close()
	names, err := dir.Readdirnames(-1)
	if err != nil {
		return nil, err
	}
	var switches []trialSwitch
	for _, name := range names {
		if strings.HasSuffix(name, "-trial-switch.json.next") {
			return nil, ErrRecovery
		}
		if !strings.HasSuffix(name, "-trial-switch.json") {
			continue
		}
		b, err := readPrivateAt(fd, name, owner)
		var s trialSwitch
		if err != nil || strictJSON(b) != nil || json.Unmarshal(b, &s) != nil || name != s.Operation+"-trial-switch.json" || s.Plan != s.approvalID() {
			return nil, ErrRecovery
		}
		if s.Taskfleet != nil {
			switches = append(switches, s)
		}
	}
	return switches, nil
}

func trialHistoricalReceipt(l *Lock, s trialSwitch) (Operation, bool, error) {
	var o Operation
	b, err := readPrivateAt(l.fd, s.Operation+".json", l.owner)
	if errors.Is(err, os.ErrNotExist) {
		// The switch intent is written before the operation exists. Retain
		// bytes, but a never-started operation owns no pending homes.
		return o, false, nil
	}
	if err != nil || decodeOperation(b, &o) != nil || o.ID != s.Operation || o.Kind != "upgrade" || o.Status != "completed" || o.PlanID != s.Plan || o.Target != s.Pins.Target {
		return o, false, ErrRecovery
	}
	return o, true, nil
}

func trialOperationPaths(journal string, owner uint32) ([]string, error) {
	fd, err := openDir(journal, owner, true)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer unix.Close(fd)
	switches, err := trialSwitches(fd, owner)
	var paths []string
	for _, s := range switches {
		paths = append(paths, s.SourceGeneration, s.TargetGeneration)
		paths = append(paths, s.Taskfleet.retained()...)
	}
	return paths, err
}

func trialPayloadPaths(prefix string, owner uint32) ([]string, error) {
	if prefix != installPrefix || owner != 0 {
		return nil, nil
	}
	return trialOperationPaths(operationDir, owner)
}

// A fresh trial plan's inventory must also survive collection during staging,
// before the owner journal exists. The tagged installer passes these paths to
// the existing generation stager; later collection uses the receipt above.
func (s trialSwitch) stageRetention(n *nativeApply) {
	if s.Taskfleet != nil {
		n.keepPayloadPaths = s.Taskfleet.retained()
	}
}
