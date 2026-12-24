package integrations

import (
	"context"
	"errors"
	"io"
	"os"
	"path"
	"time"

	"golang.org/x/sys/unix"
)

const (
	microsoftPinStopping = "stopping"
	microsoftPinStopNext = "stopping-next"
	microsoftPinDetached = "detached.json"
	microsoftPinStopped  = "stopped"
)

type microsoftPinStopMode string

const (
	microsoftPinStopKeep   microsoftPinStopMode = "keep"
	microsoftPinStopRemove microsoftPinStopMode = "remove"
)

var errMicrosoftPinStopPending = errors.New("Microsoft folder cannot stop until local work is resolved and cloud files are verified")

func (mode microsoftPinStopMode) valid() bool {
	return mode == microsoftPinStopKeep || mode == microsoftPinStopRemove
}

func microsoftPinReadStop(state int) (microsoftPinStopMode, error) {
	return microsoftPinReadStopAt(state, microsoftPinStopping)
}

func microsoftPinReadStopAt(state int, name string) (microsoftPinStopMode, error) {
	f, err := microsoftPinReadAt(state, name)
	if errors.Is(err, unix.ENOENT) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, 7))
	if err != nil {
		return "", err
	}
	mode := microsoftPinStopMode(b)
	if !mode.valid() {
		return "", errMicrosoftPinLocal
	}
	return mode, nil
}

func microsoftPinWorkConfirmation(state int) (microsoftPinConfirmation, error) {
	var retired unix.Stat_t
	if err := unix.Fstatat(state, microsoftPinRetired, &retired, unix.AT_SYMLINK_NOFOLLOW); err == nil {
		return microsoftPinConfirmation{}, unix.ENOENT
	} else if !errors.Is(err, unix.ENOENT) {
		return microsoftPinConfirmation{}, err
	}
	p, err := microsoftPinReadConfirmation(state)
	if !errors.Is(err, unix.ENOENT) {
		return p, err
	}
	mode, err := microsoftPinReadStop(state)
	if err != nil {
		return p, err
	}
	if mode == "" {
		return p, unix.ENOENT // no work, including a completed stop
	}
	p, err = microsoftPinReadConfirmationAt(state, microsoftPinDetached)
	if errors.Is(err, unix.ENOENT) {
		// A request without either confirmation is not authority to act.
		return p, errMicrosoftPinLocal
	}
	return p, err
}

// A stale browser command must not cancel the current job before the lease
// changes hands. Recheck the confirmation again once the lease is ours.
func microsoftPinStopTransaction(home int, key string) (microsoftPinConfirmation, error) {
	state, err := microsoftPinStateDir(home, key, false)
	if err != nil {
		return microsoftPinConfirmation{}, err
	}
	defer unix.Close(state)
	return microsoftPinWorkConfirmation(state)
}

// Stop uses the ordinary job's cancellation fence and lease, but takes over
// only once the initial copy has been published. A failed stop never restarts
// ordinary polling: the next attempt or daemon restart follows the recorded
// choice. Only a new request before detachment can change that choice.
func (c *Catalog) stopMicrosoftPin(ctx context.Context, account string, mode microsoftPinStopMode, expected string) error {
	c.write.Lock()
	defer c.write.Unlock()
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok || !mode.valid() || !validMicrosoftName(account) || !c.pinPolicy.configured() || c.stopping || c.pinContext == nil || c.pinContext.Err() != nil {
		return errMicrosoftPinBinding
	}
	if c.env.pinsPaused() || microsoftRulePauses(c.env, account) {
		return errMicrosoftPinPaused
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return err
	}
	p, err := microsoftPinStopTransaction(home, account)
	if err != nil || p.Transaction != expected {
		unix.Close(home)
		return errMicrosoftPinChanged
	}
	state := -1
	restore := true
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
	c.cancelMicrosoftPin(account)
	state, err = microsoftPinState(home, account, false)
	if err != nil {
		return err
	}
	p, err = microsoftPinWorkConfirmation(state)
	if err != nil || p.Transaction != expected {
		return errMicrosoftPinChanged
	}
	prior, err := microsoftPinReadStop(state)
	if err != nil {
		return err
	}
	if prior != "" && prior != mode {
		// The previous choice may already have detached. A conflicting
		// request must not execute that choice as a side effect of refusal.
		restore = false
		if _, err := microsoftPinReadConfirmation(state); err != nil {
			return errors.Join(err, errMicrosoftPinStopPending)
		}
		if err := microsoftPinUnlinkPrivate(state, microsoftPinStopNext); err != nil {
			return err
		}
		if err := microsoftPinWriteStop(state, microsoftPinStopNext, mode); err != nil {
			return err
		}
		if err := unix.Renameat(state, microsoftPinStopNext, state, microsoftPinStopping); err != nil {
			return err
		}
	}
	if prior == "" {
		published, err := microsoftPinRecoverPublication(ctx, home, state, account, p)
		if err != nil {
			return err
		}
		if !published {
			return errMicrosoftPinStopPending
		}
		if err := microsoftPinWriteStop(state, microsoftPinStopping, mode); err != nil {
			return err
		}
	}
	if err := unix.Fsync(state); err != nil {
		return err
	}
	delete(c.pinChoices, account)
	c.launchMicrosoftPin(m, account, p, home, state)
	home, state = -1, -1 // job owns both descriptors
	return nil
}

func microsoftPinWriteStop(state int, name string, mode microsoftPinStopMode) error {
	return microsoftPinLinkComplete(state, name, func(f *os.File) error {
		_, err := f.WriteString(string(mode))
		return err
	})
}

func (m *microsoft) microsoftPinFinishStop(ctx context.Context, env Env, key string, p microsoftPinConfirmation,
	mode microsoftPinStopMode, policy microsoftPinQuotaPolicy, home, state int, report func(error, *microsoftPinPassSummary)) error {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Minute)
	defer cancel()
	j, err := microsoftPinReadJournal(state)
	if err != nil {
		return err
	}
	detached, err := microsoftPinReadConfirmationAt(state, microsoftPinDetached)
	if !errors.Is(err, unix.ENOENT) {
		if err != nil || !detached.same(p) {
			return errMicrosoftPinLocal
		}
		// A lost reply after detachment is a local-only operation. No
		// further Graph operation (even a read) is authorized here.
		return microsoftPinCompleteStop(ctx, key, p.destination(key), j.Nonce, mode, home, state)
	}
	published, err := microsoftPinRecoverPublication(ctx, home, state, key, p)
	if err != nil || !published {
		return errors.Join(err, errMicrosoftPinStopPending)
	}
	cloud, err := microsoftPinDir(home, "cloud", 0o022)
	if err != nil {
		return err
	}
	defer unix.Close(cloud)
	target := p.destination(key) // validated during publication recovery
	live, err := microsoftPinOpenPublished(cloud, target, j.Nonce)
	if err != nil {
		return err
	}
	defer unix.Close(live)
	anchored := func() bool {
		return microsoftPinAtSameDir(home, "cloud", cloud, 0o022) && microsoftPinAtSameDir(cloud, target, live, 0o077) &&
			microsoftPinHasNonce(live, j.Nonce) && microsoftPinAtSameDir(home, microsoftPinStateRel(key), state, 0o077)
	}
	if err := microsoftPinSettleStop(ctx, state, live, j, anchored); err != nil {
		return err
	}
	b := p.binding()
	obs, err := m.microsoftPinObserve(ctx, env, key, b, j, microsoftPinObservation{})
	if err != nil {
		return err
	}
	download := func(ctx context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) {
		return m.microsoftPinDownload(ctx, env, key, b, item, w)
	}
	if err := microsoftPinResolveCreation(ctx, state, j.Nonce, obs, download); err != nil {
		return err
	}
	space := func() (uint64, uint64, error) { return microsoftPinHomeSpace(home, policy) }
	create := func(ctx context.Context, c microsoftPinCreation, r io.Reader, beforeSend func() error) (microsoftPinCopyEntry, error) {
		return m.microsoftPinSendCreate(ctx, env, key, b, c, r, beforeSend)
	}
	if err := microsoftPinDrainStop(ctx, state, live, j, obs, anchored, space, create, download); err != nil {
		return err
	}
	var summary microsoftPinPassSummary
	if err := microsoftPinVerifyStop(ctx, state, live, j, &summary); err != nil {
		report(err, &summary)
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if !anchored() {
		return errMicrosoftPinLocal
	}
	if err := unix.Renameat2(state, microsoftPinConfirmed, state, microsoftPinDetached, unix.RENAME_NOREPLACE); err != nil {
		return err
	}
	return microsoftPinCompleteStop(ctx, key, target, j.Nonce, mode, home, state)
}

func microsoftPinDrainStop(ctx context.Context, state, live int, j microsoftPinCopyJournal, obs microsoftPinObservation,
	anchored func() bool, space func() (uint64, uint64, error), create microsoftPinSendCreation, download microsoftPinReadFile) error {
	for {
		local, err := microsoftPinScanLocal(ctx, live)
		if err != nil {
			return err
		}
		created, err := microsoftPinSendCandidates(ctx, live, state, j, obs, local, anchored, space, create, download)
		if err != nil || created < microsoftPinCreateLimit {
			return err
		}
	}
}

// Settle landed transactions, but do not publish downloads or initiate cloud
// moves/removals while stopping. A failed stop must not reshuffle live files.
func microsoftPinSettleStop(ctx context.Context, state, live int, j microsoftPinCopyJournal, anchored func() bool) error {
	if !anchored() {
		return errMicrosoftPinLocal
	}
	if err := unix.Fsync(state); err != nil {
		return err
	}
	pending, err := microsoftPinRecoverLandedRefresh(ctx, live, state, j.Nonce, anchored)
	if err != nil {
		return err
	}
	if pending != nil {
		if err := microsoftPinFinishRefresh(ctx, live, state, *pending, false, anchored); err != nil {
			return err
		}
	}
	vacating, err := microsoftPinReadRefresh(state, microsoftPinVacating, j.Nonce)
	if errors.Is(err, unix.ENOENT) {
		return nil
	}
	if err != nil {
		return err
	}
	err = microsoftPinFinishVacate(ctx, live, state, vacating, false, anchored)
	if errors.Is(err, errMicrosoftPinStructurePending) {
		return nil // An unlanded retirement was abandoned.
	}
	return err
}

func microsoftPinVerifyStop(ctx context.Context, state, live int, j microsoftPinCopyJournal, summary *microsoftPinPassSummary) error {
	if len(j.Entries) != len(j.Digests) {
		return errMicrosoftPinLocal
	}
	entries, err := microsoftPinStateEntries(state)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		switch entry.Name() {
		case microsoftPinCreateIntent, microsoftPinCreateSent:
			return errMicrosoftPinCreateUncertain
		case microsoftPinRefreshIntent, microsoftPinVacating:
			return errMicrosoftPinStopPending
		}
	}
	retained, err := microsoftPinRetainedCopies(ctx, state, j.Nonce, true)
	if err != nil {
		return err
	}
	common, err := microsoftPinCommonFiles(state, j, entries)
	if err != nil {
		return err
	}
	local, err := microsoftPinScanLocal(ctx, live)
	if err != nil {
		return err
	}
	pending := make(map[string]string)
	for _, p := range local.Blocked {
		pending[p] = "blocked"
	}
	// A cloud-only change is not a pending local upload, nor is a local
	// unlink. The question is whether every remaining local file is still
	// the last common bytes or the exact bytes accepted in a create receipt.
	for _, c := range common {
		if file, exists := local.Files[c.entry.Path]; exists {
			if file != (microsoftPinLocalFile{c.entry.Size, c.digest}) && pending[c.entry.Path] == "" {
				pending[c.entry.Path] = "local_edit"
			}
			delete(local.Files, c.entry.Path)
		}
	}
	commonPaths := microsoftPinCommonPathKeys(common)
	for p := range local.Files {
		if microsoftPinEditorTemp(path.Base(p)) && !commonPaths[microsoftPinPathKey(p)] {
			// These files were never offered for upload. Both stop modes
			// preserve the bytes, either in place or in the detached tree.
			continue
		}
		if pending[p] == "" {
			pending[p] = "local_only"
			if path.Dir(p) != "." {
				pending[p] = "local_only_tree"
			}
		}
	}
	*summary = microsoftPinSummarizePending(pending, retained)
	if summary.Pending != 0 || summary.Separate != 0 {
		return errMicrosoftPinStopPending
	}
	return nil
}

func microsoftPinStoppedCopy(target, nonce string) string {
	return target + "-stopped-" + nonce
}

func microsoftPinCompleteStop(ctx context.Context, key, target, nonce string, mode microsoftPinStopMode, home, state int) error {
	// Detach durably before any change to the live directory name.
	if !mode.valid() || !microsoftPinValidDestination(key, target) || !microsoftPinAtSameDir(home, microsoftPinStateRel(key), state, 0o077) {
		return errMicrosoftPinLocal
	}
	if err := unix.Fsync(state); err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	cloud, err := microsoftPinDir(home, "cloud", 0o022)
	if err != nil {
		return err
	}
	defer unix.Close(cloud)
	if mode == microsoftPinStopKeep {
		live, err := microsoftPinOpenPublished(cloud, target, nonce)
		if err != nil {
			return err
		}
		unix.Close(live)
	} else {
		// A process may hold any of these inodes open for writing, even
		// after a clean scan. Remove the managed path, not the only copy
		// of a possible late edit. The retired tree still counts against quota.
		recovery := microsoftPinStoppedCopy(target, nonce)
		if prior, err := microsoftPinDir(cloud, recovery, 0o077); err == nil {
			match := microsoftPinHasNonce(prior, nonce)
			unix.Close(prior)
			if !match {
				return errMicrosoftPinLocal
			}
		} else if !errors.Is(err, unix.ENOENT) {
			return err
		} else {
			live, err := microsoftPinOpenPublished(cloud, target, nonce)
			if err != nil {
				return err
			}
			defer unix.Close(live)
			if !microsoftPinAtSameDir(home, "cloud", cloud, 0o022) || !microsoftPinAtSameDir(cloud, target, live, 0o077) {
				return errMicrosoftPinLocal
			}
			if err := unix.Renameat2(cloud, target, cloud, recovery, unix.RENAME_NOREPLACE); err != nil {
				return err
			}
			if !microsoftPinAtSameDir(cloud, recovery, live, 0o077) {
				return errMicrosoftPinLocal
			}
		}
		if err := unix.Fsync(cloud); err != nil {
			return err
		}
	}
	if err := unix.Renameat2(state, microsoftPinStopping, state, microsoftPinStopped, unix.RENAME_NOREPLACE); err != nil {
		return err
	}
	return unix.Fsync(state)
}
