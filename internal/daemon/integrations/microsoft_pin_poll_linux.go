package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path"
	"slices"
	"time"

	"golang.org/x/sys/unix"
)

const microsoftPinObserved = "observed.json"

// Even a no-change inventory drains the shared MCP slot and refreshes the
// grant. Give the usual idle child time to exit on its own between reads.
const microsoftPinObserveInterval = 15 * time.Minute

// A cloud observation is deliberately separate from the last common bytes
// in the copy journal. The pair retains pending cloud work across restart;
// advancing this cursor does not mark a local file current or acknowledge a
// transfer. Retain the selected tree only, never the whole drive inventory.
type microsoftPinObservation struct {
	Nonce, Root, Link string
	Entries           []microsoftPinCopyEntry
}

func microsoftPinObservationMembers(selected string, entries []microsoftPinCopyEntry) map[string]microsoftPinItem {
	members := make(map[string]microsoftPinItem, len(entries)+1)
	members[selected] = microsoftPinItem{id: selected, kind: microsoftPinFolder}
	for _, e := range entries {
		if !microsoftDriveID.MatchString(e.ID) || e.ID == selected {
			return nil
		}
		item := microsoftPinItem{id: e.ID, parentID: e.Parent, name: path.Base(e.Path), kind: microsoftPinFolder}
		if e.Version != "" {
			item.kind, item.etag, item.size = microsoftPinFile, e.Version, &e.Size
		}
		members[item.id] = item
	}
	return members
}

func microsoftPinReadObservation(ctx context.Context, state int, j microsoftPinCopyJournal) (microsoftPinObservation, error) {
	var obs microsoftPinObservation
	f, err := microsoftPinReadAt(state, microsoftPinObserved)
	if err != nil {
		return obs, err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, microsoftPinJournalLimit+1))
	if err != nil {
		return obs, err
	}
	if len(data) > microsoftPinJournalLimit || decodeStrict(data, &obs) != nil || obs.Nonce != j.Nonce || !microsoftDriveID.MatchString(obs.Root) || obs.Root == j.Folder || obs.Link == "" || len(obs.Link) > microsoftPinCursorLimit || len(obs.Entries) >= microsoftPinDeltaLimit {
		return microsoftPinObservation{}, errMicrosoftPinLocal
	}
	p, err := microsoftPinQuotePlan(ctx, j.Folder, microsoftPinObservationMembers(j.Folder, obs.Entries))
	if err != nil || !slices.Equal(p.entries, obs.Entries) {
		return microsoftPinObservation{}, errMicrosoftPinLocal
	}
	return obs, nil
}

func microsoftPinWriteObservation(ctx context.Context, state int, obs microsoftPinObservation, space func() (uint64, uint64, error)) error {
	data, err := json.Marshal(obs)
	if err != nil || len(data) > microsoftPinJournalLimit {
		return errMicrosoftPinScanLimit
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	// Discard an unpublished observation from a prior attempt under the
	// state lease before asking how much room is left for its replacement.
	const pending = "observing.json"
	if err := unix.Unlinkat(state, pending, 0); err != nil && !errors.Is(err, unix.ENOENT) {
		return err
	}
	room, block, err := space()
	if err != nil {
		return err
	}
	if (microsoftPinCopyEntry{Size: uint64(len(data))}).allocation(block) > room {
		return errMicrosoftPinRoom
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := microsoftPinLinkComplete(state, pending, func(f *os.File) error {
		_, err := f.Write(data)
		return err
	}); err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := unix.Renameat(state, pending, state, microsoftPinObserved); err != nil {
		return err
	}
	return unix.Fsync(state)
}

// We only know ancestry inside the selected tree. A last-seen ordinary file
// update at the same parent and name can be folded in. Any structural change
// or unknown ID requires a full read: a moved folder can bring descendants
// that have no records at all in the continuation.
func microsoftPinFoldDelta(selected string, entries []microsoftPinCopyEntry, batch []microsoftPinItem) (map[string]microsoftPinItem, bool) {
	members := microsoftPinObservationMembers(selected, entries)
	last := make(map[string]microsoftPinItem, len(batch))
	for _, item := range batch {
		last[item.id] = item
	}
	for id, item := range last {
		before := members[id]
		if before.kind != microsoftPinFile || item.kind != microsoftPinFile || before.parentID != item.parentID || before.name != item.name || !microsoftPinDownloadable(item) {
			return nil, false
		}
		members[id] = item
	}
	return members, true
}

func (m *microsoft) microsoftPinObserve(ctx context.Context, env Env, key string, b microsoftPinBinding, j microsoftPinCopyJournal, previous microsoftPinObservation) (microsoftPinObservation, error) {
	var read microsoftPinDeltaBatch
	var members map[string]microsoftPinItem
	var err error
	if previous.Link != "" {
		cursor := microsoftPinCursor{previous.Root, previous.Link}
		read, err = m.microsoftPinReadDelta(ctx, env, key, b.drive, b.folder, &b, &cursor)
		if err != nil && !errors.Is(err, errMicrosoftPinCursorExpired) {
			return microsoftPinObservation{}, err
		}
		if err == nil {
			if len(read.items) == 0 {
				previous.Link = read.cursor.link
				return previous, nil
			}
			members, _ = microsoftPinFoldDelta(b.folder, previous.Entries, read.items)
		}
	}
	if members == nil {
		read, err = m.microsoftPinReadDelta(ctx, env, key, b.drive, b.folder, &b, nil)
		if err != nil {
			return microsoftPinObservation{}, err
		}
		members, err = read.fullSnapshot(ctx)
		if err != nil {
			return microsoftPinObservation{}, err
		}
	}
	p, err := microsoftPinQuotePlan(ctx, b.folder, members)
	if err != nil {
		return microsoftPinObservation{}, err
	}
	return microsoftPinObservation{Nonce: j.Nonce, Root: read.cursor.root, Link: read.cursor.link, Entries: p.entries}, nil
}

// Called after atomic publication with the same lease and cancellation fence
// as the initial copy. A checkpoint is pending work, not a caught-up claim.
func (m *microsoft) microsoftPinPoll(ctx context.Context, env Env, key string, p microsoftPinConfirmation, policy microsoftPinQuotaPolicy, home, state int, report func(error, *microsoftPinPassSummary)) error {
	j, err := microsoftPinReadJournal(state)
	if err != nil {
		return err
	}
	previous, err := microsoftPinReadObservation(ctx, state, j)
	if err != nil && !errors.Is(err, unix.ENOENT) {
		return err
	}
	retry := microsoftPinObserveInterval
	for {
		var summary microsoftPinPassSummary
		err := m.microsoftPinReadPass(ctx, env, key, p, policy, home, state, j, &previous, &summary)
		report(err, &summary)
		delay, nextRetry := microsoftPinObserveDelay(err, retry)
		if delay == 0 {
			return err
		}
		retry = nextRetry
		timer := time.NewTimer(delay)
		select {
		case <-ctx.Done():
			timer.Stop()
			return ctx.Err()
		case <-timer.C:
		}
	}
}

func (m *microsoft) microsoftPinReadPass(ctx context.Context, env Env, key string, p microsoftPinConfirmation,
	policy microsoftPinQuotaPolicy, home, state int, j microsoftPinCopyJournal, previous *microsoftPinObservation, summary *microsoftPinPassSummary) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	cloud, err := microsoftPinDir(home, "cloud", 0o022)
	if err != nil {
		return err
	}
	defer unix.Close(cloud)
	destination := p.destination(key)
	if !microsoftPinValidDestination(key, destination) {
		return errMicrosoftPinLocal
	}
	published, err := microsoftPinOpenPublished(cloud, destination, j.Nonce)
	if err != nil {
		return err
	}
	defer unix.Close(published)
	space := func() (uint64, uint64, error) { return microsoftPinHomeSpace(home, policy) }
	observe := func(ctx context.Context) (microsoftPinObservation, error) {
		next, err := m.microsoftPinObserve(ctx, env, key, p.binding(), j, *previous)
		if err != nil {
			return microsoftPinObservation{}, err
		}
		if next.Link != previous.Link || next.Root != previous.Root || !slices.Equal(next.Entries, previous.Entries) {
			if err := microsoftPinWriteObservation(ctx, state, next, space); err != nil {
				return microsoftPinObservation{}, err
			}
		}
		*previous = next
		return next, nil
	}
	anchored := func() bool {
		return microsoftPinAtSameDir(home, "cloud", cloud, 0o022) && microsoftPinAtSameDir(cloud, destination, published, 0o077) &&
			microsoftPinAtSameDir(home, microsoftPinStateRel(key), state, 0o077) && microsoftPinHasNonce(published, j.Nonce)
	}
	return microsoftPinReconcile(ctx, published, state, j, summary, observe, anchored, space, func(ctx context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) {
		return m.microsoftPinDownload(ctx, env, key, p.binding(), item, w)
	}, func(ctx context.Context, c microsoftPinCreation, r io.Reader, beforeSend func() error) (microsoftPinCopyEntry, error) {
		return m.microsoftPinSendCreate(ctx, env, key, p.binding(), c, r, beforeSend)
	})
}

func microsoftPinDelayAtLeast(err error, base time.Duration) time.Duration {
	var after microsoftPinRetryAfter
	if errors.As(err, &after) {
		return max(base, time.Duration(after))
	}
	return base
}

func microsoftPinObserveDelay(err error, retry time.Duration) (delay, nextRetry time.Duration) {
	switch {
	case err == nil:
		return microsoftPinObserveInterval, microsoftPinObserveInterval
	case errors.Is(err, errMicrosoftPinIncomplete), errors.Is(err, context.DeadlineExceeded),
		errors.Is(err, errMicrosoftPinRoom), errors.Is(err, errMicrosoftPinRetainedFull), errors.Is(err, errMicrosoftPinScanLimit),
		errors.Is(err, errMicrosoftPinCreateUncertain), errors.Is(err, errMicrosoftPinStructurePending),
		errors.Is(err, unix.EDQUOT), errors.Is(err, unix.ENOSPC):
		return microsoftPinDelayAtLeast(err, retry), min(2*retry, 30*time.Minute)
	default:
		return 0, 0
	}
}
