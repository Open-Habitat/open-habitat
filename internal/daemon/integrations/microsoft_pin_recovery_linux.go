package integrations

import (
	"context"
	"errors"
	"io"
	"os"
	"time"

	"golang.org/x/sys/unix"
)

// A status read never acquires the worker's lease, calls Graph or infers
// convergence from a running job. Actions recheck under the lease.
type microsoftPinLifecycleView struct {
	Phase       string                    `json:"phase"`
	Destination string                    `json:"destination,omitempty"`
	Folder      string                    `json:"folder,omitempty"`
	Archive     bool                      `json:"archive"`
	Uncertain   bool                      `json:"uncertain"`
	Checking    bool                      `json:"checking,omitempty"`
	CanCheck    bool                      `json:"can_check,omitempty"`
	Retrying    bool                      `json:"retrying,omitempty"`
	Issue       string                    `json:"issue,omitempty"`
	LastPass    time.Time                 `json:"last_pass,omitzero"`
	ObservedAt  time.Time                 `json:"observed_at,omitzero"`
	Transaction string                    `json:"transaction,omitempty"`
	StopMode    microsoftPinStopMode      `json:"stop_mode,omitempty"`
	Copy        *microsoftPinCopyProgress `json:"copy,omitempty"`
	Historical  bool                      `json:"historical,omitempty"`
	RecoveryDir string                    `json:"recovery_directory,omitempty"`
	*microsoftPinPassSummary
}

func microsoftPinTerminalJob(job *microsoftPinJob) (error, bool) {
	if job != nil {
		select {
		case <-job.done:
			return job.err, true
		default:
		}
	}
	return nil, false
}

func microsoftPinStatusIssue(err error) string {
	switch {
	case err == nil:
		return ""
	case errors.Is(err, errMicrosoftPinCreateUncertain):
		return "uncertain"
	case errors.Is(err, errMicrosoftPinChanged):
		return "changed"
	case errors.Is(err, errMicrosoftPinBinding):
		return "connection"
	case errors.Is(err, errMicrosoftPinRoom), errors.Is(err, errMicrosoftPinRoomUnknown), errors.Is(err, unix.EDQUOT), errors.Is(err, unix.ENOSPC):
		return "space"
	case errors.Is(err, errMicrosoftPinStopPending), errors.Is(err, errMicrosoftPinStructurePending):
		return "pending"
	case errors.Is(err, errMicrosoftPinIncomplete), errors.Is(err, context.DeadlineExceeded):
		return "retry"
	default:
		return "attention"
	}
}

func (c *Catalog) microsoftPinLifecycle(key string) (microsoftPinLifecycleView, error) {
	c.write.Lock()
	defer c.write.Unlock()
	if !c.pinPolicy.configured() || !validMicrosoftName(key) {
		return microsoftPinLifecycleView{}, errMicrosoftPinBinding
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return microsoftPinLifecycleView{}, err
	}
	defer unix.Close(home)
	state, err := microsoftPinStateDir(home, key, false)
	if errors.Is(err, unix.ENOENT) {
		return microsoftPinLifecycleView{Phase: "none"}, nil
	}
	if err != nil {
		return microsoftPinLifecycleView{}, err
	}
	defer unix.Close(state)
	return microsoftPinReadLifecycle(key, home, state, c.pinJobs[key])
}

func microsoftPinReadLifecycle(key string, home, state int, job *microsoftPinJob) (microsoftPinLifecycleView, error) {
	var view microsoftPinLifecycleView
	p, err := microsoftPinReadConfirmationAt(state, microsoftPinRetired)
	if err == nil {
		view.Phase, view.Archive = "retired", true
	} else if errors.Is(err, unix.ENOENT) {
		p, err = microsoftPinReadConfirmation(state)
		if err == nil {
			mode, readErr := microsoftPinReadStop(state)
			if readErr != nil {
				return view, readErr
			}
			if mode != "" {
				view.Phase, view.StopMode = "stopping", mode
			} else {
				view.Phase = "copying"
				if job != nil {
					select {
					case <-job.copied:
						view.Phase = "published"
					default:
					}
				}
			}
		} else if errors.Is(err, unix.ENOENT) {
			p, err = microsoftPinReadConfirmationAt(state, microsoftPinDetached)
			if errors.Is(err, unix.ENOENT) {
				return microsoftPinLifecycleView{Phase: "none"}, nil
			}
			if err == nil {
				mode, modeErr := microsoftPinReadStopAt(state, microsoftPinStopped)
				if modeErr != nil {
					return view, modeErr
				}
				view.Phase = "stopping"
				if mode == "" {
					view.StopMode, modeErr = microsoftPinReadStop(state)
					if modeErr != nil {
						return view, modeErr
					}
				} else {
					view.Phase, view.Archive = "stopped", true
					if mode == microsoftPinStopRemove {
						j, readErr := microsoftPinReadJournal(state)
						if readErr != nil {
							return view, readErr
						}
						view.Destination = "~/cloud/" + microsoftPinStoppedCopy(p.destination(key), j.Nonce)
					}
				}
			}
		}
	}
	if err != nil {
		return view, err
	}
	target := p.destination(key)
	if !microsoftPinValidDestination(key, target) {
		return view, errMicrosoftPinLocal
	}
	if view.Destination == "" {
		view.Destination = "~/cloud/" + target
	}
	if microsoftPinComponent(p.Label) {
		view.Folder = p.Label
	}
	jobErr, terminal := microsoftPinTerminalJob(job)
	if view.Phase == "copying" && (job == nil || terminal) {
		private, nonce, err := microsoftPinPrivateCopy(state)
		if err != nil {
			return view, err
		}
		switch {
		case !private:
			cloud, err := microsoftPinDir(home, "cloud", 0o022)
			if err != nil {
				return view, err
			}
			published, err := microsoftPinOpenPublished(cloud, target, nonce)
			unix.Close(cloud)
			if err != nil {
				return view, err
			}
			unix.Close(published)
			view.Phase = "published"
		case errors.Is(jobErr, errMicrosoftPinChanged) || microsoftPinSavedCopyIssue(state) == "changed":
			view.Phase, view.Archive = "invalidated", true
		default:
			view.Phase = "waiting"
			// If this copy can hold earlier downloads, an unrecoverable
			// move must not make those files or the slot inaccessible.
			view.Archive = len(p.Reuse) != 0
		}
	}
	if job != nil && (!view.Archive || view.Phase == "waiting") {
		if health := job.health.Load(); health != nil {
			view.Issue = health.issue
			view.useStatusRecord(health.record)
		}
		if terminal {
			view.Issue = microsoftPinStatusIssue(jobErr)
		} else {
			// The running job schedules incomplete passes again. A saved
			// copy issue alone does not mean a worker will retry it.
			view.Retrying = view.Issue == "retry"
		}
	}
	if (view.Phase == "waiting" || view.Phase == "invalidated") && view.Issue == "" {
		view.Issue = microsoftPinSavedCopyIssue(state)
	}
	if (view.Phase == "published" || view.Phase == "stopping") && view.microsoftPinPassSummary == nil {
		record, err := microsoftPinReadStatus(state, p.Transaction)
		if err == nil {
			view.useStatusRecord(record)
			view.Historical = true
		} else if !errors.Is(err, unix.ENOENT) && view.Issue == "" {
			view.Issue = microsoftPinStatusIssue(err)
		}
	}
	if view.microsoftPinPassSummary != nil && len(view.SeparateFiles) > 0 {
		view.RecoveryDir = "~/" + microsoftPinStateRel(key)
	}
	var sent unix.Stat_t
	err = unix.Fstatat(state, microsoftPinCreateSent, &sent, unix.AT_SYMLINK_NOFOLLOW)
	view.Uncertain = err == nil
	if !view.Uncertain && !errors.Is(err, unix.ENOENT) {
		return view, err
	}
	// An interrupted read may be retried, but the unresolved write is
	// the stronger status and must never look like a replay in progress.
	view.Retrying = view.Retrying && !view.Uncertain
	view.Checking = job != nil && job.checking.Load()
	view.CanCheck = view.Uncertain && !view.Checking && (view.Phase == "published" || view.Phase == "stopping") &&
		(job == nil || terminal || !job.busy.Load())
	if view.Phase == "stopping" && view.Issue == "" && (job == nil || terminal) {
		// A refused conflicting stop leaves the saved choice intact but
		// deliberately does not execute it. The browser can retry it.
		view.Issue = "pending"
	}
	if view.Phase == "copying" && job != nil {
		view.Copy = job.progress.Load()
	}
	if view.Archive || view.Phase == "published" || view.Phase == "stopping" || view.Phase == "waiting" {
		view.Transaction = p.Transaction
	}
	return view, nil
}

const microsoftPinCopyIssueFile = "copy-issue"

func microsoftPinSavedCopyIssue(state int) string {
	f, err := microsoftPinReadAt(state, microsoftPinCopyIssueFile)
	if err != nil {
		return ""
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, 32))
	if err == nil {
		switch issue := string(b); issue {
		case "changed", "connection", "space", "pending", "retry", "attention":
			return issue
		}
	}
	return ""
}

func microsoftPinSaveCopyIssue(state int, issue string) error {
	const next = "copy-issue-next"
	if err := microsoftPinUnlinkPrivate(state, next); err != nil {
		return err
	}
	if err := microsoftPinLinkComplete(state, next, func(f *os.File) error {
		_, err := f.WriteString(issue)
		return err
	}); err != nil {
		return err
	}
	if err := unix.Renameat(state, next, state, microsoftPinCopyIssueFile); err != nil {
		return err
	}
	return unix.Fsync(state)
}

func (v *microsoftPinLifecycleView) useStatusRecord(record microsoftPinStatusRecord) {
	if !record.ObservedAt.IsZero() {
		v.LastPass, v.ObservedAt, v.microsoftPinPassSummary = record.LastPass, record.ObservedAt, &record.microsoftPinPassSummary
	}
}

// Resume only the same private copy. The worker checks the original grant
// and snapshot again before reusing bytes or publishing; it never re-quotes
// for a different version on behalf of the person.
func (c *Catalog) retryMicrosoftPinCopy(ctx context.Context, key, expected string) error {
	c.write.Lock()
	defer c.write.Unlock()
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok || c.stopping || c.pinContext == nil || c.pinContext.Err() != nil || !validMicrosoftName(key) || !c.pinPolicy.configured() {
		return errMicrosoftPinBinding
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if c.microsoftPinLoginRunning() {
		return errMicrosoftPinIncomplete
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return err
	}
	state, err := microsoftPinState(home, key, false)
	if err != nil {
		unix.Close(home)
		if errors.Is(err, unix.EWOULDBLOCK) {
			return errMicrosoftPinIncomplete
		}
		return err
	}
	launched := false
	defer func() {
		if !launched {
			unix.Close(state)
			unix.Close(home)
		}
	}()
	view, err := microsoftPinReadLifecycle(key, home, state, c.pinJobs[key])
	if err != nil {
		return err
	}
	if view.Transaction != expected {
		return errMicrosoftPinChanged
	}
	if view.Phase != "waiting" {
		return errMicrosoftPinIncomplete
	}
	p, err := microsoftPinReadConfirmation(state)
	if err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	c.launchMicrosoftPin(m, key, p, home, state)
	launched = true
	return nil
}

// Archive only detached, retired or proven unpublished work. A rename of
// its entire private state preserves every stage, read-back intent and copy;
// it never resumes a stale job or touches the visible folder. The returned
// path is for recovering local work, not a new pin source.
func (c *Catalog) archiveMicrosoftPin(ctx context.Context, key, expected string) (string, error) {
	c.write.Lock()
	defer c.write.Unlock()
	if c.stopping || !validMicrosoftName(key) || !c.pinPolicy.configured() {
		return "", errMicrosoftPinBinding
	}
	if err := ctx.Err(); err != nil {
		return "", err
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return "", err
	}
	defer unix.Close(home)
	state, err := microsoftPinState(home, key, false)
	if errors.Is(err, unix.EWOULDBLOCK) {
		return "", errMicrosoftPinStopPending
	}
	if err != nil {
		return "", err
	}
	defer unix.Close(state)
	job := c.pinJobs[key]
	view, err := microsoftPinReadLifecycle(key, home, state, job)
	if err != nil {
		return "", err
	}
	if !view.Archive {
		return "", errMicrosoftPinStopPending
	}
	if view.Transaction != expected {
		return "", errMicrosoftPinChanged
	}
	base, err := microsoftPinDir(home, microsoftPinStateBase, 0o077)
	if err != nil {
		return "", err
	}
	defer unix.Close(base)
	name := microsoftPinDestination(key)
	archive := "archive-" + name + "-" + microsoftPinChoiceToken()
	if !microsoftPinAtSameDir(home, microsoftPinStateBase, base, 0o077) || !microsoftPinAtSameDir(base, name, state, 0o077) {
		return "", errMicrosoftPinLocal
	}
	if err := ctx.Err(); err != nil {
		return "", err
	}
	// Persist retirement first. If a crash loses the parent rename, the
	// source must still contain only retired consent, not a resumable copy.
	if view.Phase == "invalidated" || view.Phase == "waiting" {
		if err := unix.Renameat2(state, microsoftPinConfirmed, state, microsoftPinRetired, unix.RENAME_NOREPLACE); err != nil {
			return "", err
		}
	}
	if err := unix.Fsync(state); err != nil {
		return "", err
	}
	if err := unix.Renameat2(base, name, base, archive, unix.RENAME_NOREPLACE); err != nil {
		return "", err
	}
	// Never let an earlier confirmation survive the change of slot, even
	// if the caller sees an ambiguous result from syncing the directory.
	c.cancelMicrosoftPin(key)
	delete(c.pinNavigation, key)
	delete(c.pinChoices, key)
	return "~/" + microsoftPinStateBase + "/" + archive, unix.Fsync(base)
}

// The journal is durable before publication. If it exists but its stage
// does not, never retire the copy as unpublished on the strength of a
// terminal in-memory job; another owner of the lease may have published it.
func microsoftPinPrivateCopy(state int) (bool, string, error) {
	j, err := microsoftPinReadJournal(state)
	if errors.Is(err, unix.ENOENT) {
		return true, "", nil
	}
	if err != nil {
		return false, "", err
	}
	stage, err := microsoftPinDir(state, microsoftPinStageName(j.Nonce), 0o077)
	if errors.Is(err, unix.ENOENT) {
		return false, j.Nonce, nil
	}
	if err != nil {
		return false, "", err
	}
	defer unix.Close(stage)
	if !microsoftPinHasNonce(stage, j.Nonce) {
		return false, "", errMicrosoftPinLocal
	}
	return true, j.Nonce, nil
}
