package integrations

import (
	"context"
	"errors"
	"time"

	"golang.org/x/sys/unix"
)

// A status read never acquires the worker's lease, opens the cloud or
// infers convergence from a running job. Actions recheck under the lease.
type microsoftPinLifecycleView struct {
	Phase       string
	Destination string
	Archive     bool
	Uncertain   bool
	Issue       string
	LastPass    time.Time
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
	case errors.Is(err, errMicrosoftPinRoom), errors.Is(err, unix.EDQUOT), errors.Is(err, unix.ENOSPC):
		return "space"
	case errors.Is(err, errMicrosoftPinStopPending):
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
	return microsoftPinReadLifecycle(key, state, c.pinJobs[key])
}

func microsoftPinReadLifecycle(key string, state int, job *microsoftPinJob) (microsoftPinLifecycleView, error) {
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
				view.Phase = "stopping"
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
				if mode != "" {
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
	jobErr, terminal := microsoftPinTerminalJob(job)
	if view.Phase == "copying" && errors.Is(jobErr, errMicrosoftPinChanged) {
		view.Phase, view.Archive = "invalidated", true
	}
	if job != nil && !view.Archive {
		if health := job.health.Load(); health != nil {
			view.LastPass, view.Issue = health.lastPass, health.issue
		}
		if terminal {
			view.Issue = microsoftPinStatusIssue(jobErr)
		}
	}
	var sent unix.Stat_t
	err = unix.Fstatat(state, microsoftPinCreateSent, &sent, unix.AT_SYMLINK_NOFOLLOW)
	view.Uncertain = err == nil
	if !view.Uncertain && !errors.Is(err, unix.ENOENT) {
		return view, err
	}
	return view, nil
}

// Archive only a detached, retired or invalidated transaction. A rename of
// its entire private state preserves every stage, read-back intent and copy;
// it never resumes a stale job or touches the visible folder. The returned
// path is for recovering local work, not a new pin source.
func (c *Catalog) archiveMicrosoftPin(ctx context.Context, key string) (string, error) {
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
	if err != nil {
		return "", err
	}
	defer unix.Close(state)
	job := c.pinJobs[key]
	view, err := microsoftPinReadLifecycle(key, state, job)
	if err != nil {
		return "", err
	}
	if !view.Archive {
		return "", errMicrosoftPinStopPending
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
	if view.Phase == "invalidated" {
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
	if err := unix.Fsync(base); err != nil {
		return "", err
	}
	return "~/" + microsoftPinStateBase + "/" + archive, nil
}
