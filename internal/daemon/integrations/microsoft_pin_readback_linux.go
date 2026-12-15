package integrations

import (
	"context"
	"errors"
	"io"
	"time"

	"golang.org/x/sys/unix"
)

// Read back only the pending create. There is deliberately no sender, no
// publication of cloud bytes, and no authority to finish a paused stop.
func (m *microsoft) microsoftPinReadBack(ctx context.Context, env Env, account string, p microsoftPinConfirmation, home, state int) error {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Minute)
	defer cancel()
	published, err := microsoftPinRecoverPublication(ctx, home, state, account, p)
	if err != nil || !published {
		return errors.Join(err, errMicrosoftPinIncomplete)
	}
	j, err := microsoftPinReadJournal(state)
	if err != nil {
		return err
	}
	b := p.binding()
	obs, err := m.microsoftPinObserve(ctx, env, account, b, j, microsoftPinObservation{})
	if err != nil {
		return err
	}
	if !microsoftPinAtSameDir(home, microsoftPinStateRel(account), state, 0o077) {
		return errMicrosoftPinLocal
	}
	return microsoftPinResolveCreation(ctx, state, j.Nonce, obs, func(ctx context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) {
		return m.microsoftPinDownload(ctx, env, account, b, item, w)
	})
}

func (c *Catalog) checkMicrosoftPinWrite(ctx context.Context, account, expected string) error {
	c.write.Lock()
	defer c.write.Unlock()
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok || !validMicrosoftName(account) || !c.pinPolicy.configured() || c.stopping || c.pinContext == nil || c.pinContext.Err() != nil {
		return errMicrosoftPinBinding
	}
	if c.microsoftPinLoginRunning() {
		return errMicrosoftPinIncomplete
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return err
	}
	state := -1
	restore := false
	defer func() {
		if home >= 0 {
			if state >= 0 {
				unix.Close(state)
			}
			unix.Close(home)
			if restore {
				c.resumeMicrosoftPin(m, account)
			}
		}
	}()

	dir, err := microsoftPinStateDir(home, account, false)
	if err != nil {
		return err
	}
	job := c.pinJobs[account]
	view, err := microsoftPinReadLifecycle(account, home, dir, job)
	unix.Close(dir)
	if err != nil {
		return err
	}
	if view.Transaction != expected {
		return errMicrosoftPinChanged
	}
	if view.Checking {
		return nil // a lost reply must not start another check
	}
	if view.Phase != "published" && view.Phase != "stopping" {
		return errMicrosoftPinIncomplete
	}
	if !view.Uncertain {
		return nil // already settled, including a retry after a lost reply
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	// The sent marker also exists during a normal upload. Claim the idle
	// turn before cancelling; interrupting a pass could create uncertainty.
	// A stopped worker never yields its turn until the verification ends.
	if _, terminal := microsoftPinTerminalJob(job); job != nil && !terminal && !job.busy.CompareAndSwap(false, true) {
		if view.Phase == "stopping" {
			return errMicrosoftPinStopPending
		}
		return errMicrosoftPinIncomplete
	}
	c.cancelMicrosoftPin(account)
	restore = view.Phase == "published"
	state, err = microsoftPinState(home, account, false)
	if err != nil {
		return err
	}
	// Detachment ends all cloud authority, even when a stop is still pending.
	p, err := microsoftPinReadConfirmation(state)
	if err != nil || p.Transaction != expected {
		return errMicrosoftPinChanged
	}
	// After taking over the worker, complete the handoff even if the HTTP
	// reply is lost. The new job belongs to the catalog, not the browser.
	c.launchMicrosoftPinJob(m, account, p, home, state, true)
	home, state = -1, -1
	return nil
}
