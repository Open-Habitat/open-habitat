package integrations

import (
	"context"
	"errors"
	"io"
	"path"
	"sort"
	"time"

	"golang.org/x/sys/unix"
)

// Apply complete cloud observations without adopting unknown local files.
// Displaced inodes stay in recovery; local unlinks never become cloud writes.
func microsoftPinReconcile(ctx context.Context, live, state int, j microsoftPinCopyJournal, summary *microsoftPinPassSummary,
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
	// Close a landed retirement before Graph, but abandon an unlanded
	// one: its destination must be rechecked against a fresh local scan.
	if vacating, err := microsoftPinReadRefresh(state, microsoftPinVacating, j.Nonce); err == nil {
		if err := microsoftPinFinishVacate(ctx, live, state, vacating, false, anchored); err != nil && !errors.Is(err, errMicrosoftPinStructurePending) {
			return err
		}
	} else if !errors.Is(err, unix.ENOENT) {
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
	eligible := func(p string) bool {
		if occupied := local.Names[microsoftPinPathKey(p)]; occupied != "" && occupied != p {
			return false
		}
		for ; p != "."; p = path.Dir(p) {
			if blockedPaths[microsoftPinPathKey(p)] {
				return false
			}
		}
		return true
	}
	stateEntries, err := microsoftPinStateEntries(state)
	if err != nil {
		return err
	}
	// Leave enough entries to finish bounded batches and crash recovery.
	if len(stateEntries) > microsoftPinStateLimit-microsoftPinStateReserve {
		stateEntries, err = microsoftPinCompactRecords(ctx, state, j, stateEntries, anchored)
		if err != nil {
			return err
		}
		if len(stateEntries) > microsoftPinStateLimit-microsoftPinStateReserve {
			return errMicrosoftPinScanLimit
		}
	}
	commonFiles, err := microsoftPinCommonFiles(state, j, stateEntries)
	if err != nil {
		return err
	}
	if summary != nil {
		*summary = microsoftPinSummarize(obs, local, commonFiles, retained)
	}
	var root unix.Stat_t
	if err := unix.Fstat(live, &root); err != nil {
		return err
	}
	folders := map[string]microsoftPinFolderProof{j.Folder: {path: ".", inode: root.Ino}}
	folderAdds := 0
	var structural error
	for _, e := range obs.Entries {
		if err := ctx.Err(); err != nil {
			return err
		}
		if e.Version != "" {
			continue
		}
		parent := folders[e.Parent]
		if !eligible(e.Path) || parent.path != path.Dir(e.Path) {
			structural = errMicrosoftPinStructurePending
			continue
		}
		missing := local.Names[microsoftPinPathKey(e.Path)] == ""
		if missing && folderAdds == microsoftPinPassLimit {
			continue
		}
		inode, err := microsoftPinEnsureFolder(live, state, j.Nonce, e, parent, anchored, space)
		if err != nil {
			return err
		}
		if inode == 0 {
			structural = errMicrosoftPinStructurePending
			continue
		}
		folders[e.ID] = microsoftPinFolderProof{e.Path, inode}
		if missing {
			folderAdds++
		}
	}
	transfers, used := 0, len(retained)
	var retainedFull error
	commonPaths := make(map[string]string, len(commonFiles))
	var vacating []string
	witnessed := 0
	for id, common := range commonFiles {
		commonPaths[microsoftPinPathKey(common.entry.Path)] = id
		moved := microsoftPinFileRelocated(common.entry, seen[id])
		if common.receiptOnly {
			if seen[id].Version == "" || witnessed == microsoftPinPassLimit {
				structural = errMicrosoftPinStructurePending
				continue
			}
			if err := microsoftPinWitnessCreate(state, j.Nonce, common, space); err != nil {
				return err
			}
			witnessed++
		}
		if moved {
			vacating = append(vacating, id)
		}
	}
	// Use a stable order across capped passes; never consume the cap on
	// a path that needs a person before work can proceed.
	sort.Strings(vacating)
	vacated := 0
	for _, id := range vacating {
		if err := ctx.Err(); err != nil {
			return err
		}
		if vacated == microsoftPinPassLimit {
			break
		}
		old, current := commonFiles[id], seen[id]
		if !eligible(old.entry.Path) || (current.Version != "" && !microsoftPinMoveDestination(current, old.entry, folders, local)) {
			structural = errMicrosoftPinStructurePending
			continue
		}
		file, exists := local.Files[old.entry.Path]
		err := microsoftPinStartVacate(ctx, live, state, j.Nonce, old, file, exists, used >= microsoftPinRetainedLimit, anchored, space)
		switch {
		case errors.Is(err, errMicrosoftPinRetainedFull):
			retainedFull = err
			continue
		case errors.Is(err, errMicrosoftPinStructurePending):
			structural = err
			continue
		case err != nil:
			return err
		}
		delete(commonFiles, id)
		delete(commonPaths, microsoftPinPathKey(old.entry.Path))
		if exists {
			used++
		}
		vacated++
	}
	for _, e := range obs.Entries {
		if err := ctx.Err(); err != nil {
			return err
		}
		parent := folders[e.Parent]
		if e.Version == "" || !eligible(e.Path) || parent.path != path.Dir(e.Path) {
			continue
		}
		if occupied := commonPaths[microsoftPinPathKey(e.Path)]; occupied != "" && occupied != e.ID {
			continue
		}
		common := commonFiles[e.ID]
		if common.entry.ID != "" && microsoftPinFileRelocated(common.entry, e) {
			continue
		}
		refresh := microsoftPinRefresh{Pin: j.Nonce, Entry: e}
		file, exists := local.Files[e.Path]
		ok, err := microsoftPinRefreshTarget(live, &refresh, common.entry, common.digest, file, exists)
		if err != nil {
			return err
		}
		if !ok || refresh.ParentInode != parent.inode {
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
		r, err := microsoftPinRefreshStage(ctx, state, refresh, func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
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
		if transfers == microsoftPinPassLimit {
			break
		}
	}
	if create == nil || unresolved != nil {
		return errors.Join(unresolved, retainedFull, structural)
	}
	_, err = microsoftPinSendCandidates(ctx, live, state, j, obs, local, anchored, space, create, download)
	return errors.Join(retainedFull, structural, err)
}

func microsoftPinSendCandidates(ctx context.Context, live, state int, j microsoftPinCopyJournal, obs microsoftPinObservation,
	local microsoftPinLocalTree, anchored func() bool, space func() (uint64, uint64, error), create microsoftPinSendCreation, download microsoftPinReadFile) (int, error) {
	candidates, err := microsoftPinCreateCandidates(state, j, obs, local)
	if err != nil {
		return 0, err
	}
	var skipped error
	created := 0
	for _, candidate := range candidates {
		err := microsoftPinStageCreation(ctx, live, state, candidate, anchored, space, create, download)
		if err == nil {
			created++
			if created == microsoftPinCreateLimit {
				break
			}
			continue
		}
		var retryAfter microsoftPinRetryAfter
		if !errors.Is(err, errMicrosoftPinIncomplete) || errors.Is(err, errMicrosoftPinCreateUncertain) || errors.As(err, &retryAfter) {
			return created, err
		}
		// A pre-send failure belongs to this candidate; leave other names
		// eligible. No bytes can have committed without the sent marker.
		if err := microsoftPinResolveCreation(ctx, state, j.Nonce, obs, download); err != nil {
			return created, err
		}
		skipped = err
	}
	return created, skipped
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
