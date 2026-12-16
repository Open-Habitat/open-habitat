package integrations

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"path"
	"strings"

	"golang.org/x/sys/unix"
)

const (
	microsoftPinStateLimit  = 3*microsoftPinLocalEntries + 2*microsoftPinRetainedLimit + 32
	microsoftPinPassLimit   = 12
	microsoftPinCreateLimit = 4
	// Reserve for witnessed creates (1), retirements (4), refreshes with
	// retention (3), created receipts (1), and transient intents/payloads.
	microsoftPinStateReserve = microsoftPinPassLimit*(1+4+3) + microsoftPinCreateLimit + 8
	microsoftPinVacating     = "vacating.json"
	microsoftPinFolderStage  = "folder-stage"
	microsoftPinFolderAttr   = "user.open-habitat-pin-folder"
)

var errMicrosoftPinStructurePending = errors.New("Microsoft folder move or removal needs local attention")

type microsoftPinCommonFile struct {
	entry       microsoftPinCopyEntry
	digest      string
	receiptOnly bool
}

func microsoftPinStateEntries(state int) ([]os.DirEntry, error) {
	entries, err := microsoftPinDirEntries(state, microsoftPinStateLimit+1)
	if err == nil && len(entries) > microsoftPinStateLimit {
		return nil, errMicrosoftPinScanLimit
	}
	return entries, err
}

// Compact only records whose safety decision has another durable proof.
// A tombstone still suppresses any common version from the initial journal
// or a create receipt; a guard still prevents resurrection at a reused name.
func microsoftPinCompactRecords(ctx context.Context, state int, j microsoftPinCopyJournal, entries []os.DirEntry, anchored func() bool) ([]os.DirEntry, error) {
	baseIDs := make(map[string]bool)
	basePaths := make(map[string]bool)
	guards := make(map[string]bool)
	for _, e := range j.Entries {
		baseIDs[e.ID] = true
		basePaths[microsoftPinVacatedName(e.Path)] = true
	}
	for _, e := range entries {
		switch {
		case strings.HasPrefix(e.Name(), "created-"):
			c, err := microsoftPinReadCreation(state, e.Name(), j.Nonce)
			if err != nil {
				return nil, err
			}
			baseIDs[c.ID] = true
		case strings.HasPrefix(e.Name(), "vacated-"):
			guards[e.Name()] = true
		}
	}
	left := make([]os.DirEntry, 0, len(entries))
	removed := 0
	for _, e := range entries {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		name := e.Name()
		drop := false
		if removed < microsoftPinPassLimit {
			switch {
			case basePaths[name]:
				drop = true // the initial path is always excluded from creates
			case strings.HasPrefix(name, "common-"):
				r, err := microsoftPinReadRefresh(state, name, j.Nonce)
				if err != nil {
					return nil, err
				}
				guard := microsoftPinVacatedName(r.Entry.Path)
				drop = r.Vacated && !baseIDs[r.Entry.ID] && (guards[guard] || basePaths[guard])
			}
		}
		if !drop {
			left = append(left, e)
			continue
		}
		if !anchored() {
			return nil, errMicrosoftPinLocal
		}
		if err := microsoftPinUnlinkPrivate(state, name); err != nil {
			return nil, err
		}
		removed++
	}
	return left, nil
}

func microsoftPinCommonFiles(state int, j microsoftPinCopyJournal, entries []os.DirEntry) (map[string]microsoftPinCommonFile, error) {
	common := make(map[string]microsoftPinCommonFile)
	for i, e := range j.Entries {
		if e.Version != "" {
			common[e.ID] = microsoftPinCommonFile{entry: e, digest: j.Digests[i]}
		}
	}
	for _, f := range entries {
		if strings.HasPrefix(f.Name(), "created-") {
			c, err := microsoftPinReadCreation(state, f.Name(), j.Nonce)
			if err != nil {
				return nil, err
			}
			common[c.ID] = microsoftPinCommonFile{entry: c.entry(), digest: c.File.Digest, receiptOnly: true}
		}
	}
	for _, f := range entries {
		if strings.HasPrefix(f.Name(), "common-") {
			r, err := microsoftPinReadRefresh(state, f.Name(), j.Nonce)
			if err != nil {
				return nil, err
			}
			if r.Vacated {
				delete(common, r.Entry.ID)
			} else {
				common[r.Entry.ID] = microsoftPinCommonFile{entry: r.Entry, digest: r.Digest}
			}
		}
	}
	return common, nil
}

// An immediate create read-back proves the write, but a lagging inventory
// that has never shown it is not evidence that it has been removed. Only
// qualify that common version for retirement after witnessing the item.
func microsoftPinWitnessCreate(state int, pin string, common microsoftPinCommonFile,
	space func() (uint64, uint64, error)) error {
	room, block, err := space()
	if err != nil {
		return err
	}
	if room < 4*block {
		return errMicrosoftPinRoom
	}
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return err
	}
	r := microsoftPinRefresh{Pin: pin, Entry: common.entry, Digest: common.digest, VerifiedCreate: true, Transaction: hex.EncodeToString(nonce[:])}
	return microsoftPinLinkComplete(state, r.commonName(), func(f *os.File) error { return json.NewEncoder(f).Encode(r) })
}

// A fresh local file at a former cloud path must not silently recreate the
// removed cloud file. Keep only the canonical path hash, bounded by the local
// entry budget. This is a deny record, not a common version or ownership claim.
func microsoftPinVacatedName(p string) string {
	sum := sha256.Sum256([]byte(microsoftPinPathKey(p)))
	return "vacated-" + hex.EncodeToString(sum[:])
}

func microsoftPinWriteVacated(state int, rel string) error {
	err := microsoftPinLinkComplete(state, microsoftPinVacatedName(rel), func(*os.File) error { return nil })
	if errors.Is(err, unix.EEXIST) {
		return unix.Fsync(state)
	}
	return err
}

func microsoftPinFileRelocated(old, current microsoftPinCopyEntry) bool {
	return old.ID != current.ID || old.Path != current.Path || old.Parent != current.Parent || current.Version == ""
}

type microsoftPinFolderProof struct {
	path  string
	inode uint64
}

func microsoftPinMoveDestination(current, old microsoftPinCopyEntry, folders map[string]microsoftPinFolderProof, tree microsoftPinLocalTree) bool {
	target := tree.Names[microsoftPinPathKey(current.Path)]
	return folders[current.Parent].path == path.Dir(current.Path) && (target == "" || target == old.Path)
}

func microsoftPinStartVacate(ctx context.Context, live, state int, pin string, common microsoftPinCommonFile,
	local microsoftPinLocalFile, exists bool, full bool, anchored func() bool, space func() (uint64, uint64, error)) error {
	parent, name, closeParent, err := microsoftPinParent(live, common.entry.Path)
	if err == nil {
		defer closeParent()
	} else if !errors.Is(err, unix.ENOENT) {
		if microsoftPinUnscannable(err) {
			return errMicrosoftPinStructurePending
		}
		return err
	}
	var parentInode, sourceInode uint64
	if parent >= 0 {
		var p, st unix.Stat_t
		if err := unix.Fstat(parent, &p); err != nil {
			return err
		}
		parentInode = p.Ino
		switch err := unix.Fstatat(parent, name, &st, unix.AT_SYMLINK_NOFOLLOW); {
		case errors.Is(err, unix.ENOENT):
			exists = false
		case err != nil:
			return err
		case !exists || st.Mode&unix.S_IFMT != unix.S_IFREG:
			return errMicrosoftPinStructurePending
		default:
			if path.Dir(common.entry.Path) != "." && !microsoftPinManagedFolder(parent, pin, common.entry.Parent) {
				return errMicrosoftPinStructurePending
			}
			sourceInode = st.Ino
		}
	} else {
		exists = false
	}
	if full && exists {
		return errMicrosoftPinRetainedFull
	}
	room, block, err := space()
	if err != nil {
		return err
	}
	if room < 8*block {
		return errMicrosoftPinRoom
	}
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return err
	}
	r := microsoftPinRefresh{Pin: pin, Entry: common.entry, Digest: common.digest, ParentInode: parentInode,
		Vacated: true, PayloadInode: sourceInode, Transaction: hex.EncodeToString(nonce[:]), BeforeDigest: common.digest, BeforeSize: common.entry.Size,
		LocalEdit: exists && local.Digest != common.digest}
	if err := microsoftPinWriteVacated(state, common.entry.Path); err != nil {
		return err
	}
	if !anchored() {
		return errMicrosoftPinLocal
	}
	if err := microsoftPinLinkComplete(state, microsoftPinVacating, func(f *os.File) error { return json.NewEncoder(f).Encode(r) }); err != nil {
		return err
	}
	return microsoftPinFinishVacate(ctx, live, state, r, true, anchored)
}

// After intent, rename directly to the indexed recovery name. Its presence
// proves publication across a lost reply. In particular, never repeat the
// rename against a new file which appeared at the old name after publication.
func microsoftPinFinishVacate(ctx context.Context, live, state int, r microsoftPinRefresh, stillVacated bool, anchored func() bool) error {
	if !anchored() {
		return errMicrosoftPinLocal
	}
	parent, name, closeParent, err := microsoftPinParent(live, r.Entry.Path)
	if err == nil {
		defer closeParent()
	} else if !microsoftPinUnscannable(err) {
		return err
	}
	var pst, st unix.Stat_t
	sameParent := parent >= 0 && unix.Fstat(parent, &pst) == nil && pst.Ino == r.ParentInode
	landed := unix.Fstatat(state, r.retainedName(), &st, unix.AT_SYMLINK_NOFOLLOW)
	if errors.Is(landed, unix.ENOENT) && (!stillVacated || (r.PayloadInode != 0 && !sameParent)) {
		return microsoftPinAbandonVacate(state, r)
	}
	if errors.Is(landed, unix.ENOENT) && r.PayloadInode != 0 {
		budget := uint64(microsoftPinDownloadLimit)
		// Validate an ordinary source immediately before renaming. Even if
		// an editor races this read, the displaced inode stays recoverable.
		if _, err := microsoftPinHashLocal(ctx, parent, name, &budget, nil); err != nil {
			if microsoftPinUnscannable(err) {
				return microsoftPinAbandonVacate(state, r)
			}
			return err
		}
		if err := unix.Fstatat(parent, name, &st, unix.AT_SYMLINK_NOFOLLOW); err != nil || st.Ino != r.PayloadInode {
			if err != nil && !microsoftPinUnscannable(err) {
				return err
			}
			return microsoftPinAbandonVacate(state, r)
		}
		if err := microsoftPinIndexRetained(state, r); err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if !anchored() || !microsoftPinAtSameDir(live, path.Dir(r.Entry.Path), parent, 0o077) {
			return errMicrosoftPinLocal
		}
		if err := unix.Renameat2(parent, name, state, r.retainedName(), unix.RENAME_NOREPLACE); err != nil {
			if errors.Is(err, unix.ENOENT) {
				return microsoftPinAbandonVacate(state, r)
			}
			return err
		}
	} else if landed != nil && !errors.Is(landed, unix.ENOENT) {
		return landed
	} else if landed == nil {
		idx, err := microsoftPinReadRefresh(state, r.retainedName()+".json", r.Pin)
		if err != nil || idx != r {
			return errMicrosoftPinLocal
		}
	}
	if sameParent {
		if err := unix.Fsync(parent); err != nil {
			return err
		}
	}
	if err := unix.Fsync(state); err != nil {
		return err
	}
	if !anchored() {
		return errMicrosoftPinLocal
	}
	if err := unix.Renameat(state, microsoftPinVacating, state, r.commonName()); err != nil {
		return err
	}
	return unix.Fsync(state)
}

func microsoftPinAbandonVacate(state int, r microsoftPinRefresh) error {
	if err := microsoftPinUnlinkPrivate(state, microsoftPinVacating); err != nil {
		return err
	}
	if err := microsoftPinUnlinkPrivate(state, r.retainedName()+".json"); err != nil {
		return err
	}
	return errMicrosoftPinStructurePending
}

// A folder that was not in the initial copy needs a durable mark: mkdir on
// the live path followed by a crash could otherwise look like a local folder
// to adopt. Stage the marked directory and publish with no replace.
func microsoftPinEnsureFolder(live, state int, pin string, e microsoftPinCopyEntry, expected microsoftPinFolderProof,
	anchored func() bool, space func() (uint64, uint64, error)) (uint64, error) {
	parent, name, closeParent, err := microsoftPinParent(live, e.Path)
	if microsoftPinUnscannable(err) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	defer closeParent()
	var st unix.Stat_t
	if err := unix.Fstat(parent, &st); err != nil {
		return 0, err
	}
	if st.Ino != expected.inode {
		return 0, nil
	}
	d, err := microsoftPinDir(parent, name, 0o077)
	if err == nil {
		defer unix.Close(d)
		if !microsoftPinManagedFolder(d, pin, e.ID) {
			return 0, nil
		}
		err := unix.Fstat(d, &st)
		return st.Ino, err
	}
	if !errors.Is(err, unix.ENOENT) {
		if microsoftPinUnscannable(err) {
			return 0, nil
		}
		return 0, err
	}
	room, block, err := space()
	if err != nil {
		return 0, err
	}
	if room < 4*block {
		return 0, errMicrosoftPinRoom
	}
	bound := func() bool { return anchored() && microsoftPinAtSameDir(live, path.Dir(e.Path), parent, 0o077) }
	inode, err := microsoftPinPublishFolder(state, parent, name, pin, e.ID, bound)
	if errors.Is(err, unix.EEXIST) {
		return 0, nil
	}
	return inode, err
}

func microsoftPinManagedFolder(dir int, pin, id string) bool {
	var buf [32 + 1 + 256]byte
	n, err := unix.Fgetxattr(dir, microsoftPinFolderAttr, buf[:])
	return err == nil && string(buf[:n]) == pin+":"+id
}

func microsoftPinPublishFolder(state, parent int, name, pin, id string, bound func() bool) (uint64, error) {
	// Never recursively clean even the unpublished staging name.
	if err := unix.Unlinkat(state, microsoftPinFolderStage, unix.AT_REMOVEDIR); err != nil && !errors.Is(err, unix.ENOENT) {
		return 0, err
	}
	d, err := microsoftPinMkdir(state, microsoftPinFolderStage, false, 0o077)
	if err != nil {
		return 0, err
	}
	defer unix.Close(d)
	if err := unix.Fsetxattr(d, microsoftPinFolderAttr, []byte(pin+":"+id), unix.XATTR_CREATE); err != nil {
		return 0, err
	}
	if err := unix.Fsync(d); err != nil {
		return 0, err
	}
	if !bound() || !microsoftPinAtSameDir(state, microsoftPinFolderStage, d, 0o077) {
		return 0, errMicrosoftPinLocal
	}
	if err := unix.Renameat2(state, microsoftPinFolderStage, parent, name, unix.RENAME_NOREPLACE); err != nil {
		return 0, err
	}
	if err := errors.Join(unix.Fsync(parent), unix.Fsync(state)); err != nil {
		return 0, err
	}
	var st unix.Stat_t
	err = unix.Fstat(d, &st)
	return st.Ino, err
}
