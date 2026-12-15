package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"golang.org/x/sys/unix"
)

const (
	microsoftFetchReuseLimit = 64
	microsoftFetchScanLimit  = 1024
	microsoftFetchHashLimit  = 1 << 30
)

func microsoftFetchRoot(account string) string {
	return "cloud/microsoft-fetched/" + microsoftAddressOf(account)
}

func microsoftFetchPath(account, rel string) bool {
	suffix, ok := strings.CutPrefix(rel, microsoftFetchRoot(account)+"/")
	if !ok || len(rel) > 2048 {
		return false
	}
	for _, part := range strings.Split(suffix, "/") {
		if !microsoftPinComponent(part) {
			return false
		}
	}
	return true
}

func (r microsoftFetchReceipt) matches(account string, b microsoftPinBinding, e microsoftPinCopyEntry) bool {
	return r.Path != "" && e.Version != "" && r.Identity == microsoftFetchIdentity(account, b) && r.Local == b.local && r.Drive == b.drive &&
		r.Item == e.ID && r.ETag == e.Version && r.Size == e.Size && microsoftFetchPath(account, r.Path) && microsoftPinHex(r.Digest, sha256.Size)
}

func microsoftReadFetchReceipt(dir int, name string, requireWritable bool) (microsoftFetchReceipt, error) {
	f, err := microsoftPinReadRegular(dir, name, 0o077)
	if err != nil {
		return microsoftFetchReceipt{}, err
	}
	defer f.Close()
	if requireWritable {
		var st unix.Stat_t
		if err := unix.Fstat(int(f.Fd()), &st); err != nil {
			return microsoftFetchReceipt{}, err
		}
		if st.Mode&0o200 == 0 {
			return microsoftFetchReceipt{}, errMicrosoftPinLocal
		}
	}
	return microsoftFetchReceiptAt(int(f.Fd()))
}

// A fetch receipt is evidence within the person's own Unix account, not
// authentication against code already able to rewrite that account's state.
func microsoftFetchReceiptAt(fd int) (microsoftFetchReceipt, error) {
	var r microsoftFetchReceipt
	var raw [microsoftFetchReceiptSize]byte
	n, err := unix.Fgetxattr(fd, microsoftFetchXattr, raw[:])
	if err != nil {
		return r, err
	}
	if decodeStrict(raw[:n], &r) != nil {
		return r, errMicrosoftPinLocal
	}
	return r, nil
}

// Find a bounded set of candidates, including alternate names written by
// agents. Unreadable, changed, and older unreceipted files are never moved.
func microsoftPinFindReuse(ctx context.Context, home int, q microsoftPinQuote) map[string]microsoftFetchReceipt {
	root := microsoftFetchRoot(q.key)
	fd, err := microsoftPinDir(home, root, 0o022)
	if err != nil {
		return nil
	}
	defer unix.Close(fd)
	byID := make(map[string]microsoftPinCopyEntry, q.plan.files)
	for _, e := range q.plan.entries {
		if e.Version != "" {
			byID[e.ID] = e
		}
	}
	found := make(map[string]microsoftFetchReceipt)
	left, budget := microsoftFetchScanLimit, uint64(microsoftFetchHashLimit)
	var walk func(int, string, int)
	walk = func(dir int, prefix string, depth int) {
		if depth > 24 || left <= 0 || ctx.Err() != nil {
			return
		}
		entries, err := microsoftPinDirEntries(dir, left)
		if err != nil {
			return
		}
		slices.SortFunc(entries, func(a, b os.DirEntry) int { return strings.Compare(a.Name(), b.Name()) })
		for _, entry := range entries {
			if left == 0 || len(found) == microsoftFetchReuseLimit || ctx.Err() != nil {
				return
			}
			left--
			name := entry.Name()
			if !microsoftPinComponent(name) {
				continue
			}
			rel := prefix + "/" + name
			if entry.IsDir() {
				if child, err := microsoftPinDir(dir, name, 0o022); err == nil {
					walk(child, rel, depth+1)
					unix.Close(child)
				}
				continue
			}
			r, err := microsoftReadFetchReceipt(dir, name, true)
			if err != nil || r.Path != rel || found[r.Item].Path != "" || !r.matches(q.key, q.binding, byID[r.Item]) {
				continue
			}
			if local, err := microsoftPinHashLocal(ctx, dir, name, &budget, nil); err == nil && local.Size == r.Size && local.Digest == r.Digest {
				found[r.Item] = r
			}
		}
	}
	walk(fd, root, 0)
	return found
}

func microsoftFetchVerified(ctx context.Context, home int, q microsoftPinQuote, e microsoftPinCopyEntry, budget *uint64) bool {
	r := q.reuse[e.ID]
	if !r.matches(q.key, q.binding, e) {
		return false
	}
	dir, name := filepath.Split(r.Path)
	parent, err := microsoftPinDir(home, strings.TrimSuffix(dir, "/"), 0o022)
	if err != nil {
		return false
	}
	defer unix.Close(parent)
	actual, err := microsoftReadFetchReceipt(parent, name, true)
	if err != nil || actual != r {
		return false
	}
	local, err := microsoftPinHashLocal(ctx, parent, name, budget, nil)
	return err == nil && local.Size == r.Size && local.Digest == r.Digest
}

func microsoftPinVerifiedReuse(ctx context.Context, home int, q microsoftPinQuote) map[string]microsoftFetchReceipt {
	if len(q.reuse) == 0 {
		return nil
	}
	verified := make(map[string]microsoftFetchReceipt, len(q.reuse))
	budget := uint64(microsoftFetchHashLimit)
	for _, e := range q.plan.entries {
		if microsoftFetchVerified(ctx, home, q, e, &budget) {
			verified[e.ID] = q.reuse[e.ID]
		}
	}
	return verified
}

// A resume can see a rename before its original directory fsyncs returned.
// A stage produced by a fresh download has no fetched receipt to flush.
func microsoftPinFlushMove(home, stage int, r microsoftFetchReceipt, e microsoftPinCopyEntry) error {
	dest, name, closeDest, err := microsoftPinParent(stage, e.Path)
	if err != nil {
		return err
	}
	defer closeDest()
	if actual, err := microsoftReadFetchReceipt(dest, name, false); err != nil || actual != r {
		return nil
	}
	dir, _ := filepath.Split(r.Path)
	source, err := microsoftPinDir(home, strings.TrimSuffix(dir, "/"), 0o022)
	if errors.Is(err, unix.ENOENT) {
		return unix.Fsync(dest)
	}
	if err != nil {
		return err
	}
	defer unix.Close(source)
	return errors.Join(unix.Fsync(dest), unix.Fsync(source))
}

// During an interrupted move a still-open editor can write the same inode.
// Return a recognized, now-edited fetch only to a vacant original name.
// Otherwise it stays in the recoverable stage for the person to archive.
func microsoftPinReturnMoved(home, stage int, r microsoftFetchReceipt, e microsoftPinCopyEntry) (bool, error) {
	dest, name, closeDest, err := microsoftPinParent(stage, e.Path)
	if err != nil {
		return false, err
	}
	defer closeDest()
	f, err := microsoftPinReadRegular(dest, name, 0o022)
	if err != nil {
		return false, nil
	}
	defer f.Close()
	actual, err := microsoftFetchReceiptAt(int(f.Fd()))
	if err != nil || actual != r {
		return false, nil
	}
	dir, file := filepath.Split(r.Path)
	dir = strings.TrimSuffix(dir, "/")
	source, err := microsoftPinDir(home, dir, 0o022)
	if err != nil {
		return false, nil
	}
	defer unix.Close(source)
	var before, named unix.Stat_t
	if unix.Fstat(int(f.Fd()), &before) != nil || unix.Fstatat(dest, name, &named, unix.AT_SYMLINK_NOFOLLOW) != nil ||
		before.Ino != named.Ino || before.Dev != named.Dev || !microsoftPinAtSameDir(home, dir, source, 0o022) {
		return false, nil
	}
	if err := unix.Renameat2(dest, name, source, file, unix.RENAME_NOREPLACE); err != nil {
		return false, nil
	}
	return true, errors.Join(unix.Fsync(source), unix.Fsync(dest))
}

func microsoftFetchCredit(e microsoftPinCopyEntry, block uint64) uint64 {
	return ((e.Size + block - 1) / block) * block
}

func microsoftPinReuseFile(ctx context.Context, home, stage int, q microsoftPinQuote, nonce string, e microsoftPinCopyEntry) (bool, error) {
	r := q.reuse[e.ID]
	budget := uint64(microsoftPinDownloadLimit)
	if !microsoftFetchVerified(ctx, home, q, e, &budget) {
		return false, ctx.Err()
	}
	dir, file := filepath.Split(r.Path)
	dir = strings.TrimSuffix(dir, "/")
	source, err := microsoftPinDir(home, dir, 0o022)
	if err != nil {
		return false, ctx.Err()
	}
	defer unix.Close(source)
	dest, name, closeDest, err := microsoftPinParent(stage, e.Path)
	if err != nil {
		return false, err
	}
	defer closeDest()
	f, err := microsoftPinReadRegular(source, file, 0o077)
	if err != nil {
		return false, ctx.Err()
	}
	defer f.Close()
	if actual, err := microsoftFetchReceiptAt(int(f.Fd())); err != nil || actual != r {
		return false, ctx.Err()
	}
	var st, named unix.Stat_t
	if unix.Fstat(int(f.Fd()), &st) != nil {
		return false, errMicrosoftPinLocal
	}
	if err := ctx.Err(); err != nil {
		return false, err
	}
	// Install the staged receipt on the original inode first. The durable
	// copy intent names this stage; after a crash only the exact moved inode
	// with the correct bytes can count as an already staged entry.
	entry := microsoftPinEntryBinding(nonce, e)
	digest, _ := hex.DecodeString(r.Digest)
	if err := unix.Fsetxattr(int(f.Fd()), microsoftPinReceipt, append(entry[:], digest...), 0); err != nil {
		return false, nil // Still at the original name; a fresh copy is safe.
	}
	if err := f.Sync(); err != nil {
		return false, nil
	}
	if !microsoftPinAtSameDir(home, dir, source, 0o022) ||
		unix.Fstatat(source, file, &named, unix.AT_SYMLINK_NOFOLLOW) != nil || named.Ino != st.Ino || named.Dev != st.Dev || named.Nlink != 1 {
		return false, nil
	}
	if err := unix.Renameat2(source, file, dest, name, unix.RENAME_NOREPLACE); err != nil {
		if errors.Is(err, unix.EEXIST) {
			return false, err // Unexpected stage entry is not ours to overwrite.
		}
		return false, nil // No move took place; charge for a download instead.
	}
	if _, err := microsoftPinStagedDigest(stage, nonce, e); err != nil {
		// If an editor won the race, restore the name only if still vacant.
		// Otherwise retain that inode in the recoverable stage; overwrite
		// neither version and do not claim a completed move.
		if restore := unix.Renameat2(dest, name, source, file, unix.RENAME_NOREPLACE); restore != nil {
			return false, errors.Join(err, restore, unix.Fsync(dest), unix.Fsync(source))
		}
		return false, errors.Join(unix.Fsync(dest), unix.Fsync(source))
	}
	return true, errors.Join(unix.Fsync(dest), unix.Fsync(source))
}
