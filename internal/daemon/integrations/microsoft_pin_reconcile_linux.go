package integrations

import (
	"context"
	"errors"
	"io"
	"path"
	"time"

	"golang.org/x/sys/unix"
)

// This read-side pass refreshes ordinary files only under original, still
// in-place cloud folders. It never interprets a move, an unknown local file,
// or a divergent local copy as permission to transfer or delete it.
func microsoftPinReconcileReads(ctx context.Context, live, state int, j microsoftPinCopyJournal,
	observe func(context.Context) (microsoftPinObservation, error), anchored func() bool,
	space func() (uint64, uint64, error), download func(context.Context, microsoftPinItem, io.Writer) ([32]byte, error)) error {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	if err := ctx.Err(); err != nil {
		return err
	}
	if len(j.Entries) != len(j.Digests) || !anchored() {
		return errMicrosoftPinLocal
	}
	if err := unix.Fsync(state); err != nil {
		return err
	}
	pending, err := microsoftPinRecoverLandedRefresh(ctx, live, state, j.Nonce, anchored)
	if err != nil {
		return err
	}
	obs, err := observe(ctx)
	if err != nil {
		return err
	}
	if obs.Nonce != j.Nonce {
		return errMicrosoftPinLocal
	}
	seen := make(map[string]microsoftPinCopyEntry, len(obs.Entries))
	for _, e := range obs.Entries {
		seen[e.ID] = e
	}
	if pending != nil {
		if err := microsoftPinFinishRefresh(ctx, live, state, *pending, seen[pending.Entry.ID] == pending.Entry, anchored); err != nil {
			return err
		}
	}
	original := make(map[string]int, len(j.Entries))
	originalPath := make(map[string]string, len(j.Entries))
	for i, e := range j.Entries {
		original[e.ID] = i
		originalPath[e.Path] = e.ID
	}
	const transferLimit = 12
	transfers := 0
	for _, e := range obs.Entries {
		if err := ctx.Err(); err != nil {
			return err
		}
		if e.Version == "" {
			continue
		}
		if occupied := originalPath[e.Path]; occupied != "" && occupied != e.ID {
			continue
		}
		if e.Parent != j.Folder {
			i, known := original[e.Parent]
			if !known || j.Entries[i].Version != "" || j.Entries[i] != seen[e.Parent] || j.Entries[i].Path != path.Dir(e.Path) {
				continue
			}
		}
		var common microsoftPinCopyEntry
		var digest string
		if i, known := original[e.ID]; known {
			common, digest = j.Entries[i], j.Digests[i]
		}
		r, err := microsoftPinReadRefresh(state, microsoftPinCommonName(e.ID), j.Nonce)
		if err == nil {
			common, digest = r.Entry, r.Digest
		} else if !errors.Is(err, unix.ENOENT) {
			return err
		}
		if common.ID != "" && (common.Path != e.Path || common.Parent != e.Parent || common.Version == "") {
			continue
		}
		refresh := microsoftPinRefresh{Pin: j.Nonce, Entry: e, BeforeDigest: digest, BeforeSize: common.Size}
		ok, err := microsoftPinRefreshTarget(live, &refresh, common)
		if err != nil {
			return err
		}
		if !ok {
			continue
		}
		room, block, err := space()
		if err != nil {
			return err
		}
		if room < e.allocation(block)+8*block {
			return errMicrosoftPinRoom
		}
		r, err = microsoftPinRefreshStage(ctx, state, refresh, func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
			return download(ctx, item, w)
		})
		if err != nil {
			return err
		}
		if err := microsoftPinFinishRefresh(ctx, live, state, r, true, anchored); err != nil {
			return err
		}
		transfers++
		if transfers == transferLimit {
			break
		}
	}
	return nil
}

func microsoftPinRefreshTarget(live int, r *microsoftPinRefresh, common microsoftPinCopyEntry) (bool, error) {
	parent, name, closeParent, err := microsoftPinParent(live, r.Entry.Path)
	if errors.Is(err, unix.ENOENT) || errors.Is(err, unix.ELOOP) || errors.Is(err, unix.ENOTDIR) || errors.Is(err, errMicrosoftPinLocal) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	defer closeParent()
	var st unix.Stat_t
	if err := unix.Fstat(parent, &st); err != nil {
		return false, err
	}
	r.ParentInode = st.Ino
	err = unix.Fstatat(parent, name, &st, unix.AT_SYMLINK_NOFOLLOW)
	if errors.Is(err, unix.ENOENT) {
		return true, nil
	}
	if err != nil {
		return false, err
	}
	if st.Mode&unix.S_IFMT != unix.S_IFREG || common.ID == "" || common == r.Entry {
		return false, nil
	}
	common.Path = name
	if err := microsoftPinVerifyFile(parent, common, r.BeforeDigest); err != nil {
		if errors.Is(err, errMicrosoftPinLocal) || errors.Is(err, unix.ENOENT) || errors.Is(err, unix.ELOOP) {
			return false, nil
		}
		return false, err
	}
	r.Exchange = true
	return true, nil
}
