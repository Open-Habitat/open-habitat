package integrations

import (
	"context"
	"errors"
	"io"
	"path"
	"time"

	"golang.org/x/sys/unix"
)

// Refresh ordinary files only under original, still in-place cloud folders.
// Local edits to a known file are exchanged out to recovery; a collision
// with an unknown local file stays in place. Only a genuinely new local
// path can start a create, and only if a sender is configured.
func microsoftPinReconcile(ctx context.Context, live, state int, j microsoftPinCopyJournal,
	observe func(context.Context) (microsoftPinObservation, error), anchored func() bool,
	space func() (uint64, uint64, error), download microsoftPinReadFile, create microsoftPinSendCreation) error {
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
	var unresolved error
	if create != nil {
		unresolved = microsoftPinResolveCreation(ctx, state, j.Nonce, obs, download)
		if unresolved != nil && !errors.Is(unresolved, errMicrosoftPinCreateUncertain) {
			return unresolved
		}
	}
	local, err := microsoftPinScanLocal(ctx, live)
	if err != nil {
		return err
	}
	retained, err := microsoftPinRetainedCopies(ctx, state, j.Nonce, false)
	if err != nil {
		return err
	}
	blockedPaths := make(map[string]bool, len(local.Blocked))
	for _, p := range local.Blocked {
		blockedPaths[microsoftPinPathKey(p)] = true
	}
	const transferLimit = 12
	transfers, used := 0, len(retained)
	var retainedFull error
	for _, e := range obs.Entries {
		if err := ctx.Err(); err != nil {
			return err
		}
		if e.Version == "" {
			continue
		}
		// Linux can hold sibling names Graph would treat as equivalent.
		// Don't add another spelling or operate below an ambiguous parent.
		if occupied := local.Names[microsoftPinPathKey(e.Path)]; occupied != "" && occupied != e.Path {
			continue
		}
		blocked := false
		for p := e.Path; p != "."; p = path.Dir(p) {
			if blockedPaths[microsoftPinPathKey(p)] {
				blocked = true
				break
			}
		}
		if blocked {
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
		} else if common.ID == "" {
			created, err := microsoftPinReadCreation(state, microsoftPinCreatedName(e.Path), j.Nonce)
			if err == nil {
				if created.ID != e.ID {
					continue
				}
				common, digest = created.entry(), created.File.Digest
			} else if !errors.Is(err, unix.ENOENT) {
				return err
			}
		}
		if common.ID != "" && (common.Path != e.Path || common.Parent != e.Parent || common.Version == "") {
			continue
		}
		refresh := microsoftPinRefresh{Pin: j.Nonce, Entry: e}
		file, exists := local.Files[e.Path]
		ok, err := microsoftPinRefreshTarget(live, &refresh, common, digest, file, exists)
		if err != nil {
			return err
		}
		if !ok {
			continue
		}
		if refresh.Exchange && used >= microsoftPinRetainedLimit {
			retainedFull = errMicrosoftPinRetainedFull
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
		if refresh.Exchange {
			used++
		}
		transfers++
		if transfers == transferLimit {
			break
		}
	}
	if create == nil || unresolved != nil {
		return errors.Join(unresolved, retainedFull)
	}
	candidates, err := microsoftPinCreateCandidates(state, j, obs, local)
	if err != nil {
		return err
	}
	var skipped error
	created := 0
	for _, candidate := range candidates {
		err := microsoftPinStageCreation(ctx, live, state, candidate, anchored, space, create, download)
		if err == nil {
			created++
			if created == 4 {
				break
			}
			continue
		}
		var retryAfter microsoftPinRetryAfter
		if !errors.Is(err, errMicrosoftPinIncomplete) || errors.Is(err, errMicrosoftPinCreateUncertain) || errors.As(err, &retryAfter) {
			return errors.Join(retainedFull, err)
		}
		// A pre-send failure belongs to this candidate; leave other names
		// eligible. No bytes can have committed without the sent marker.
		if err := microsoftPinResolveCreation(ctx, state, j.Nonce, obs, download); err != nil {
			return err
		}
		skipped = err
	}
	return errors.Join(retainedFull, skipped)
}

func microsoftPinRefreshTarget(live int, r *microsoftPinRefresh, common microsoftPinCopyEntry, digest string, file microsoftPinLocalFile, exists bool) (bool, error) {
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
	if st.Mode&unix.S_IFMT != unix.S_IFREG || common.ID == "" || !exists {
		return false, nil
	}
	r.LocalEdit = file.Digest != digest
	if common == r.Entry && !r.LocalEdit {
		return false, nil
	}
	r.BeforeDigest, r.BeforeSize = file.Digest, file.Size
	r.Exchange = true
	return true, nil
}
