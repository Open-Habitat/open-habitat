package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"io"
	stdmaps "maps"
	"os"
	"path"
	"sync/atomic"
	"time"

	"golang.org/x/sys/unix"
)

const (
	microsoftPinConfirmed = "confirmed.json"
	microsoftPinRetired   = "retired.json"
)

// A confirmation authorizes exactly one snapshot. Neither free-space figures
// nor a potentially large plan need to survive the request: the copy verifies
// the binding and reconstructs the plan before resuming the private stage.
type microsoftPinConfirmation struct {
	App                                      MicrosoftApp
	Level                                    Level
	HomeAccount, LocalAccount, Drive, Folder string
	Fingerprint                              [sha256.Size]byte
	Destination                              string                           `json:",omitempty"`
	Label                                    string                           `json:",omitempty"`
	Reuse                                    map[string]microsoftFetchReceipt `json:",omitempty"`
	// Keep consent tied to this confirmation even if a later pin uses the
	// same account, cloud folder and local destination.
	Transaction string
}

func microsoftPinConfirm(q microsoftPinQuote) microsoftPinConfirmation {
	b := q.binding
	return microsoftPinConfirmation{
		App: b.app, Level: b.level, HomeAccount: b.home, LocalAccount: b.local,
		Drive: b.drive, Folder: b.folder, Fingerprint: q.plan.fingerprint,
		Destination: q.destination, Label: q.label, Reuse: q.reuse, Transaction: microsoftPinChoiceToken(),
	}
}

func (p microsoftPinConfirmation) same(other microsoftPinConfirmation) bool {
	return p.binding() == other.binding() && p.Fingerprint == other.Fingerprint && p.Destination == other.Destination &&
		p.Label == other.Label && p.Transaction == other.Transaction && stdmaps.Equal(p.Reuse, other.Reuse)
}

func (p microsoftPinConfirmation) binding() microsoftPinBinding {
	return microsoftPinBinding{app: p.App, level: p.Level, home: p.HomeAccount, local: p.LocalAccount, drive: p.Drive, folder: p.Folder}
}

func microsoftPinReadConfirmation(state int) (microsoftPinConfirmation, error) {
	return microsoftPinReadConfirmationAt(state, microsoftPinConfirmed)
}

func microsoftPinReadConfirmationAt(state int, name string) (microsoftPinConfirmation, error) {
	var p microsoftPinConfirmation
	f, err := microsoftPinReadAt(state, name)
	if err != nil {
		return p, err
	}
	defer f.Close()
	const limit = 8192 + microsoftFetchReuseLimit*4096
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return p, err
	}
	if len(data) > limit || decodeStrict(data, &p) != nil || p.Fingerprint == [sha256.Size]byte{} || !microsoftPinToken.MatchString(p.Transaction) || len(p.Reuse) > microsoftFetchReuseLimit {
		return microsoftPinConfirmation{}, errMicrosoftPinLocal
	}
	return p, nil
}

func microsoftPinRecoverPublication(ctx context.Context, home, state int, key string, confirmed microsoftPinConfirmation) (bool, error) {
	target := confirmed.destination(key)
	if !microsoftPinValidDestination(key, target) {
		return false, errMicrosoftPinLocal
	}
	if err := ctx.Err(); err != nil {
		return false, err
	}
	j, err := microsoftPinReadJournal(state)
	if errors.Is(err, unix.ENOENT) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	p := microsoftPinCopyPlan{entries: j.Entries}
	if err := p.seal(); err != nil || p.fingerprint != confirmed.Fingerprint || !j.matches(microsoftPinQuote{binding: confirmed.binding(), plan: p}) {
		return false, errMicrosoftPinLocal
	}
	stage, err := microsoftPinDir(state, microsoftPinStageName(j.Nonce), 0o077)
	if err == nil {
		unix.Close(stage)
		return false, nil
	}
	if !errors.Is(err, unix.ENOENT) {
		return false, err
	}
	// After the rename there is nothing to download, even if the cloud
	// snapshot has since changed or Microsoft cannot be reached at all.
	cloud, err := microsoftPinDir(home, "cloud", 0o022)
	if err != nil {
		return false, err
	}
	defer unix.Close(cloud)
	err = microsoftPinConfirmPublication(cloud, state, target, j.Nonce)
	return err == nil, err
}

func microsoftPinConfirmPublication(cloud, state int, target, nonce string) error {
	published, err := microsoftPinOpenPublished(cloud, target, nonce)
	if err != nil {
		return err
	}
	defer unix.Close(published)
	return errors.Join(unix.Fsync(cloud), unix.Fsync(state))
}

func microsoftPinOpenPublished(cloud int, target, nonce string) (int, error) {
	published, err := microsoftPinDir(cloud, target, 0o077)
	if err != nil {
		return -1, errMicrosoftPinLocal
	}
	if !microsoftPinHasNonce(published, nonce) {
		unix.Close(published)
		return -1, errMicrosoftPinLocal
	}
	return published, nil
}

// pinJobs and their leases are managed under Catalog.write. A worker never
// enters that mutex, so the catalog can join it while fencing native writes.
// Result is published by closing done, after the cross-daemon lease is released.
type microsoftPinJob struct {
	cancel   context.CancelFunc
	done     chan struct{}
	copied   chan struct{} // closed after publication, before the first poll
	err      error
	health   atomic.Pointer[microsoftPinHealth]
	progress atomic.Pointer[microsoftPinCopyProgress]
	checking atomic.Bool
	paused   func() bool // the site's rule, before each pass
	busy     atomic.Bool // a pass and an explicit check cannot both claim the next turn
}

// A file counts only after staging has verified it. The entire folder
// remains private until verification and publication complete.
type microsoftPinCopyProgress struct {
	Staged int `json:"staged"`
	Total  int `json:"total"`
}

type microsoftPinHealth struct {
	issue  string
	record microsoftPinStatusRecord
}

// Give an explicit check a chance to take over only between passes. Both
// the timer and the browser claim this exact idle turn before proceeding.
func (job *microsoftPinJob) waitPoll(ctx context.Context, delay time.Duration) error {
	timer := time.NewTimer(delay)
	defer timer.Stop()
	job.busy.Store(false)
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		if !job.busy.CompareAndSwap(false, true) {
			return context.Canceled // a check is taking over the lease
		}
		if ctx.Err() == nil && job.paused != nil && job.paused() {
			return errMicrosoftPinPaused
		}
		return ctx.Err()
	}
}

func (job *microsoftPinJob) recordPass(state int, transaction string, err error, summary *microsoftPinPassSummary) {
	health := microsoftPinHealth{issue: microsoftPinStatusIssue(err)}
	if prior := job.health.Load(); prior != nil {
		health.record = prior.record
	}
	if summary != nil && summary.complete {
		last := health.record.LastPass
		if last.IsZero() && err != nil {
			if saved, readErr := microsoftPinReadStatus(state, transaction); readErr == nil {
				last = saved.LastPass
			}
		}
		at := time.Now().UTC()
		if err == nil {
			last = at
		}
		health.record = microsoftPinStatusRecord{transaction, last, at, *summary}
		if saveErr := microsoftPinWriteStatus(state, health.record); saveErr != nil && err == nil {
			health.issue = microsoftPinStatusIssue(saveErr)
		}
	}
	job.health.Store(&health)
}

// startMicrosoftPin accepts only a previously resolved, server-owned quote.
func (c *Catalog) startMicrosoftPin(ctx context.Context, q microsoftPinQuote) error {
	c.write.Lock()
	defer c.write.Unlock()
	return c.startMicrosoftPinLocked(ctx, q)
}

func (c *Catalog) startMicrosoftPinLocked(ctx context.Context, q microsoftPinQuote) error {
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok || c.stopping || c.pinContext == nil || c.pinContext.Err() != nil || !validMicrosoftName(q.key) || !c.pinPolicy.configured() {
		return errMicrosoftPinBinding
	}
	if c.env.pinsPaused() || microsoftRulePauses(c.env, q.key) {
		return errMicrosoftPinPaused
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if q.additional > q.room {
		return errMicrosoftPinRoom
	}
	if q.plan.fingerprint == [sha256.Size]byte{} || !microsoftPinValidDestination(q.key, q.destination) || c.microsoftPinLoginRunning() || !m.native.TryLock() {
		return errMicrosoftPinIncomplete
	}
	// A quote can outlive removal or a level change. Check the installed
	// binding under the same catalog mutex as those mutations before saving
	// consent that could otherwise start at a later login.
	b := q.binding
	_, _, err := microsoftPinPrepare(ctx, c.env, q.key, b.drive, b.folder, &b)
	m.native.Unlock()
	if err != nil {
		return err
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return err
	}
	defer func() {
		if home >= 0 {
			unix.Close(home)
		}
	}()
	q.reuse = microsoftPinVerifiedReuse(ctx, home, q)
	if _, err := microsoftPinAdmit(ctx, home, q, func(fd int) (uint64, uint64, error) { return microsoftPinHomeSpace(fd, c.pinPolicy) }); err != nil {
		return err
	}
	state, err := microsoftPinState(home, q.key, true)
	if err != nil {
		return err
	}
	defer func() {
		if state >= 0 {
			unix.Close(state)
		}
	}()
	for _, name := range []string{microsoftPinRetired, microsoftPinConfirmed, microsoftPinReady, microsoftPinIntent, microsoftPinStopping, microsoftPinDetached, microsoftPinStopped} {
		var st unix.Stat_t
		if err := unix.Fstatat(state, name, &st, unix.AT_SYMLINK_NOFOLLOW); !errors.Is(err, unix.ENOENT) {
			return errMicrosoftPinLocal
		}
	}
	cloud, err := microsoftPinDir(home, "cloud", 0o022)
	if err == nil {
		var st unix.Stat_t
		err = unix.Fstatat(cloud, q.destination, &st, unix.AT_SYMLINK_NOFOLLOW)
		unix.Close(cloud)
		if err == nil {
			return errMicrosoftPinLocal
		}
	}
	if !errors.Is(err, unix.ENOENT) {
		return err
	}
	// Make the boot signal durable before admitting work that must resume.
	parent, err := microsoftPinDir(home, path.Dir(BootSignal), 0o022)
	if err != nil {
		return err
	}
	signal, err := microsoftPinMkdir(parent, path.Base(BootSignal), true, 0o022)
	unix.Close(parent)
	if err != nil {
		return err
	}
	unix.Close(signal)
	confirmed := microsoftPinConfirm(q)
	if err := microsoftPinLinkComplete(state, microsoftPinConfirmed, func(f *os.File) error {
		return json.NewEncoder(f).Encode(confirmed)
	}); err != nil {
		return err
	}
	c.launchMicrosoftPin(m, q.key, confirmed, home, state)
	home, state = -1, -1 // job owns both descriptors
	return nil
}

func (p microsoftPinQuotaPolicy) configured() bool {
	return p == microsoftPinSharedDisk || p == microsoftPinQuotaRequired || p == microsoftPinInstalledPolicy
}

func (c *Catalog) microsoftPinLoginRunning() bool {
	c.relay.mu.Lock()
	defer c.relay.mu.Unlock()
	a := c.relay.attempts[Microsoft]
	if a == nil {
		return false
	}
	select {
	case <-a.done:
		return false
	default:
		return true
	}
}

func (c *Catalog) launchMicrosoftPin(m *microsoft, account string, confirmed microsoftPinConfirmation, home, state int) {
	c.launchMicrosoftPinJob(m, account, confirmed, home, state, false)
}

func (c *Catalog) launchMicrosoftPinJob(m *microsoft, account string, confirmed microsoftPinConfirmation, home, state int, readBack bool) {
	ctx, cancel := context.WithCancel(c.pinContext)
	job := &microsoftPinJob{cancel: cancel, done: make(chan struct{}), copied: make(chan struct{}), paused: func() bool { return c.env.pinsPaused() || microsoftRulePauses(c.env, account) }}
	if c.pinJobs == nil {
		c.pinJobs = make(map[string]*microsoftPinJob)
	}
	job.busy.Store(true)
	job.checking.Store(readBack)
	c.pinJobs[account] = job
	go func() {
		defer close(job.done)
		defer job.checking.Store(false)
		defer cancel()
		defer unix.Close(home)
		defer unix.Close(state)
		mode, err := microsoftPinReadStop(state)
		if err != nil {
			job.err = err
			return
		}
		report := func(passErr error, summary *microsoftPinPassSummary) {
			job.recordPass(state, confirmed.Transaction, passErr, summary)
		}
		if readBack {
			close(job.copied)
			job.err = m.microsoftPinReadBack(ctx, c.env, account, confirmed, home, state)
			report(job.err, nil)
			job.checking.Store(false)
			// Checking a write is not consent to retry a paused stop or
			// begin a new upload. Restore the ordinary poll cadence only.
			if mode == "" {
				delay := microsoftPinDelayAtLeast(job.err, microsoftPinObserveInterval)
				job.err = job.waitPoll(ctx, delay)
				if job.err == nil {
					job.err = m.microsoftPinPoll(ctx, c.env, account, confirmed, c.pinPolicy, home, state, job)
				}
			}
			return
		}
		// Interrupted reads can be retried without a new confirmation.
		// A changed snapshot, invalid grant, uncertain write or insufficient
		// space needs attention; never loop over those or discard local work.
		for wait := time.Minute; ; wait = min(2*wait, 30*time.Minute) {
			if mode != "" {
				job.err = m.microsoftPinFinishStop(ctx, c.env, account, confirmed, mode, c.pinPolicy, home, state, report)
			} else {
				job.progress.Store(nil)
				job.err = m.microsoftPinInitialCopy(ctx, c.env, account, confirmed, c.pinPolicy, home, state, func(staged, total int) {
					job.progress.Store(&microsoftPinCopyProgress{Staged: staged, Total: total})
				})
				if job.err == nil {
					close(job.copied)
					job.err = m.microsoftPinPoll(ctx, c.env, account, confirmed, c.pinPolicy, home, state, job)
					return
				}
			}
			if job.err != nil {
				report(job.err, nil)
			}
			if job.err == nil || ctx.Err() != nil || errors.Is(job.err, errMicrosoftPinCreateUncertain) ||
				(!errors.Is(job.err, errMicrosoftPinIncomplete) && !errors.Is(job.err, context.DeadlineExceeded)) {
				if mode == "" && job.err != nil && ctx.Err() == nil && !errors.Is(job.err, errMicrosoftPinPaused) {
					job.err = errors.Join(job.err, microsoftPinSaveCopyIssue(state, microsoftPinStatusIssue(job.err)))
				}
				return
			}
			timer := time.NewTimer(microsoftPinDelayAtLeast(job.err, wait))
			select {
			case <-ctx.Done():
				timer.Stop()
				job.err = ctx.Err()
				return
			case <-timer.C:
			}
		}
	}()
}

func (c *Catalog) resumeMicrosoftPins(ctx context.Context, serving <-chan struct{}) {
	if !c.pinPolicy.configured() || serving == nil {
		return
	}
	select {
	case <-ctx.Done():
		return
	case <-serving:
	}
	c.write.Lock()
	defer c.write.Unlock()
	c.resumeMicrosoftPinsLocked(ctx)
}

func (c *Catalog) resumeMicrosoftPinsLocked(ctx context.Context) {
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok || ctx.Err() != nil || c.stopping {
		return
	}
	if c.env.pinsPaused() {
		c.pinsHeld = true
		return
	}
	accounts, err := m.Accounts(c.env)
	if err != nil {
		return
	}
	for _, account := range accounts {
		c.resumeMicrosoftPin(m, account)
	}
}

// Caller holds c.write. Take the same lease used by start so a previous
// daemon's interrupted job, or a concurrent credential change, wins safely.
func (c *Catalog) resumeMicrosoftPin(m *microsoft, account string) {
	if c.env.pinsPaused() {
		c.pinsHeld = true
		return
	}
	if c.pinPolicy.configured() && microsoftRulePauses(c.env, account) {
		c.holdMicrosoftPin(account)
		return
	}
	if !c.pinPolicy.configured() || !validMicrosoftName(account) || c.stopping || c.pinContext == nil || c.pinContext.Err() != nil || c.pinJobs[account] != nil {
		return
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return
	}
	state, err := microsoftPinState(home, account, false)
	if err != nil {
		unix.Close(home)
		return
	}
	p, err := microsoftPinWorkConfirmation(state)
	if err != nil || microsoftPinSavedCopyIssue(state) == "changed" || unix.Fsync(state) != nil {
		unix.Close(state)
		unix.Close(home)
		return
	}
	c.launchMicrosoftPin(m, account, p, home, state)
}

func (c *Catalog) cancelMicrosoftPin(account string) {
	if job := c.pinJobs[account]; job != nil {
		job.cancel()
		<-job.done
		delete(c.pinJobs, account)
	}
}

// The caller holds c.write and keeps the returned lease through its native
// mutation. Removal retires consent without deleting a copy or its journal.
func (c *Catalog) fenceMicrosoftPin(account string, retire bool) (func(), error) {
	noop := func() {}
	if !c.pinPolicy.configured() || !validMicrosoftName(account) {
		return noop, nil
	}
	delete(c.pinRuleHeld, account)
	delete(c.pinNavigation, account)
	delete(c.pinChoices, account)
	c.fenceMicrosoftFetch(account)
	c.cancelMicrosoftPin(account)
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return noop, err
	}
	defer unix.Close(home)
	state, err := microsoftPinState(home, account, false)
	if errors.Is(err, unix.ENOENT) {
		return noop, nil
	}
	if err != nil {
		return noop, err
	}
	if retire {
		err = unix.Renameat2(state, microsoftPinConfirmed, state, microsoftPinRetired, unix.RENAME_NOREPLACE)
		if errors.Is(err, unix.ENOENT) {
			// A detached remove can still have local work to finish. Do not
			// replay that work under a newly connected account either.
			mode, readErr := microsoftPinReadStop(state)
			if readErr != nil {
				err = readErr
			} else if mode != "" {
				err = unix.Renameat2(state, microsoftPinDetached, state, microsoftPinRetired, unix.RENAME_NOREPLACE)
			}
		}
		if errors.Is(err, unix.ENOENT) || err == nil {
			// Also flush a retirement whose previous fsync failed.
			err = unix.Fsync(state)
		}
		if err != nil {
			unix.Close(state)
			return noop, err
		}
	}
	return func() { unix.Close(state) }, nil
}

func (c *Catalog) microsoftPinsNeedBoot(accounts []listed, unread map[Provider]bool) bool {
	if !c.pinPolicy.configured() {
		return false
	}
	if unread[Microsoft] {
		return true
	}
	for _, a := range accounts {
		if a.entry.Provider() != Microsoft || !validMicrosoftName(a.address) {
			continue
		}
		home, err := microsoftPinOpenHome(c.env.Home)
		if err != nil {
			return true // Cannot prove there is no work; preserve boot coverage.
		}
		state, err := microsoftPinStateDir(home, a.address, false)
		unix.Close(home)
		if errors.Is(err, unix.ENOENT) {
			continue
		}
		if err != nil {
			return true
		}
		_, err = microsoftPinWorkConfirmation(state)
		unix.Close(state)
		if !errors.Is(err, unix.ENOENT) {
			return true
		}
	}
	return false
}
