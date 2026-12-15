package integrations

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path"
	"strings"

	"golang.org/x/sys/unix"
)

const (
	microsoftPinRefreshIntent  = "refresh.json"
	microsoftPinRefreshPayload = "refresh-file"
)

// The initial journal remains the confirmation witness. Each refreshed file
// has its own common version, committed only after the rename is durable.
// A single intent serializes publication across passes and daemon restarts.
// An exchanged-out inode is retained, even if it appeared clean immediately
// before the exchange: a writer with an open descriptor can still modify it.
type microsoftPinRefresh struct {
	Pin, Transaction          string
	Entry                     microsoftPinCopyEntry
	Digest                    string
	Exchange                  bool
	ParentInode, PayloadInode uint64
	BeforeSize                uint64
	BeforeDigest              string
}

func (r microsoftPinRefresh) commonName() string {
	return microsoftPinCommonName(r.Entry.ID)
}

func microsoftPinCommonName(id string) string {
	sum := sha256.Sum256([]byte(id))
	return "common-" + hex.EncodeToString(sum[:])
}

func (r microsoftPinRefresh) retainedName() string {
	return "retained-" + r.Transaction
}

func microsoftPinReadRefresh(dir int, name, pin string) (microsoftPinRefresh, error) {
	var r microsoftPinRefresh
	f, err := microsoftPinReadAt(dir, name)
	if err != nil {
		return r, err
	}
	defer f.Close()
	const limit = 16 << 10
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return r, err
	}
	if len(data) > limit || decodeStrict(data, &r) != nil || r.Pin != pin || !microsoftPinHex(r.Transaction, 16) ||
		!microsoftPinHex(r.Digest, sha256.Size) || r.ParentInode == 0 || r.PayloadInode == 0 ||
		(r.Exchange && (!microsoftPinHex(r.BeforeDigest, sha256.Size) || r.BeforeSize > microsoftPinTreeLimit)) || !microsoftDriveID.MatchString(r.Entry.ID) ||
		!microsoftDriveID.MatchString(r.Entry.Parent) || len(r.Entry.Path) > 1024 ||
		!microsoftPinDownloadable(r.Entry.fileItem()) || (name != microsoftPinRefreshIntent && name != r.commonName() && name != r.retainedName()+".json") {
		return microsoftPinRefresh{}, errMicrosoftPinLocal
	}
	for _, part := range strings.Split(r.Entry.Path, "/") {
		if !microsoftPinComponent(part) {
			return microsoftPinRefresh{}, errMicrosoftPinLocal
		}
	}
	return r, nil
}

func (e microsoftPinCopyEntry) fileItem() microsoftPinItem {
	return microsoftPinItem{id: e.ID, parentID: e.Parent, kind: microsoftPinFile, name: path.Base(e.Path), etag: e.Version, size: &e.Size}
}

func microsoftPinUnlinkPrivate(dir int, name string) error {
	if err := unix.Unlinkat(dir, name, 0); err != nil && !errors.Is(err, unix.ENOENT) {
		return err
	}
	return unix.Fsync(dir)
}

func microsoftPinRefreshStage(ctx context.Context, state int, r microsoftPinRefresh,
	download func(microsoftPinItem, io.Writer) ([32]byte, error)) (microsoftPinRefresh, error) {
	var token [16]byte
	if _, err := rand.Read(token[:]); err != nil {
		return r, err
	}
	r.Transaction = hex.EncodeToString(token[:])
	if err := microsoftPinLinkComplete(state, microsoftPinRefreshPayload, func(f *os.File) error {
		digest, err := download(r.Entry.fileItem(), f)
		if err != nil {
			return err
		}
		r.Digest = hex.EncodeToString(digest[:])
		var st unix.Stat_t
		if err := unix.Fstat(int(f.Fd()), &st); err != nil {
			return err
		}
		r.PayloadInode = st.Ino
		return nil
	}); err != nil {
		return r, err
	}
	if err := ctx.Err(); err != nil {
		return r, err
	}
	err := microsoftPinLinkComplete(state, microsoftPinRefreshIntent, func(f *os.File) error { return json.NewEncoder(f).Encode(r) })
	return r, err
}

// This runs before any cloud I/O or quota admission. It may close an already
// landed publication but cannot install a staged download just because an
// earlier observation was persisted.
func microsoftPinRecoverLandedRefresh(ctx context.Context, live, state int, pin string, anchored func() bool) (*microsoftPinRefresh, error) {
	r, err := microsoftPinReadRefresh(state, microsoftPinRefreshIntent, pin)
	if errors.Is(err, unix.ENOENT) {
		// With no intent, a leftover payload can only be an unpublished download.
		return nil, microsoftPinUnlinkPrivate(state, microsoftPinRefreshPayload)
	}
	if err != nil {
		return nil, err
	}
	staged, _, err := r.payload(state)
	if err != nil {
		return nil, err
	}
	if staged {
		return &r, nil
	}
	return nil, microsoftPinFinishRefresh(ctx, live, state, r, false, anchored)
}

func (r microsoftPinRefresh) payload(state int) (staged, present bool, err error) {
	var st unix.Stat_t
	err = unix.Fstatat(state, microsoftPinRefreshPayload, &st, unix.AT_SYMLINK_NOFOLLOW)
	if errors.Is(err, unix.ENOENT) {
		return false, false, nil
	}
	return err == nil && st.Ino == r.PayloadInode, err == nil, err
}

// If a process opens the file between the comparison and exchange, its old
// descriptor still refers to the same inode, now at retainedName(). Never
// unlink it as part of this transaction. A recovery read of refresh-file can
// distinguish the staged download from the displaced inode without trusting
// the current live path, which an editor may already have changed again.
func microsoftPinFinishRefresh(ctx context.Context, live, state int, r microsoftPinRefresh, stillCurrent bool, anchored func() bool) error {
	parent, name, closeParent, err := microsoftPinParent(live, r.Entry.Path)
	if err != nil {
		return err
	}
	defer closeParent()
	bound := func() bool {
		var st unix.Stat_t
		return anchored() && unix.Fstat(parent, &st) == nil && st.Ino == r.ParentInode &&
			microsoftPinAtSameDir(live, path.Dir(r.Entry.Path), parent, 0o077)
	}
	if !bound() {
		return errMicrosoftPinLocal
	}
	staged, present, err := r.payload(state)
	if err != nil {
		return err
	}
	if staged {
		if !stillCurrent {
			return microsoftPinAbandonRefresh(state, r)
		}
		entry := r.Entry
		entry.Path = microsoftPinRefreshPayload
		if err := microsoftPinVerifyFile(state, entry, r.Digest); err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		// A failed journal write could have left a visible but unflushed
		// intent. Make it durable before any live path can change.
		if err := unix.Fsync(state); err != nil {
			return err
		}
		flags := uint(unix.RENAME_NOREPLACE)
		if r.Exchange {
			flags = unix.RENAME_EXCHANGE
			before := microsoftPinCopyEntry{Path: name, Size: r.BeforeSize}
			if err := microsoftPinVerifyFile(parent, before, r.BeforeDigest); err != nil {
				if !errors.Is(err, errMicrosoftPinLocal) && !errors.Is(err, unix.ENOENT) && !errors.Is(err, unix.ELOOP) {
					return err
				}
				return microsoftPinAbandonRefresh(state, r)
			}
			// Keep the original path and old digest recoverable even after
			// another pass supersedes this file's common checkpoint.
			if err := microsoftPinIndexRetained(state, r); err != nil {
				return err
			}
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if !bound() {
			return errMicrosoftPinLocal
		}
		if err := unix.Renameat2(state, microsoftPinRefreshPayload, parent, name, flags); err != nil {
			if (r.Exchange && errors.Is(err, unix.ENOENT)) || (!r.Exchange && errors.Is(err, unix.EEXIST)) {
				return microsoftPinAbandonRefresh(state, r)
			}
			return err
		}
	} else if present && !r.Exchange {
		return errMicrosoftPinLocal
	}
	if err := errors.Join(unix.Fsync(parent), unix.Fsync(state)); err != nil {
		return err
	}
	if r.Exchange {
		prior, err := microsoftPinReadRefresh(state, r.retainedName()+".json", r.Pin)
		if err != nil || prior != r {
			return errMicrosoftPinLocal
		}
		if err := unix.Renameat2(state, microsoftPinRefreshPayload, state, r.retainedName(), unix.RENAME_NOREPLACE); err != nil {
			var st unix.Stat_t
			if !errors.Is(err, unix.ENOENT) || unix.Fstatat(state, r.retainedName(), &st, unix.AT_SYMLINK_NOFOLLOW) != nil {
				return err
			}
		}
		if err := unix.Fsync(state); err != nil {
			return err
		}
	}
	if !bound() {
		return errMicrosoftPinLocal
	}
	// The intent already contains the checkpoint; atomically promote it
	// without another file allocation after the live change.
	if err := unix.Renameat(state, microsoftPinRefreshIntent, state, r.commonName()); err != nil {
		return err
	}
	return unix.Fsync(state)
}

func microsoftPinIndexRetained(state int, r microsoftPinRefresh) error {
	index := r.retainedName() + ".json"
	prior, err := microsoftPinReadRefresh(state, index, r.Pin)
	if errors.Is(err, unix.ENOENT) {
		return microsoftPinLinkComplete(state, index, func(f *os.File) error { return json.NewEncoder(f).Encode(r) })
	}
	if err != nil {
		return err
	}
	if prior != r {
		return errMicrosoftPinLocal
	}
	return unix.Fsync(state)
}

func microsoftPinAbandonRefresh(state int, r microsoftPinRefresh) error {
	// Forget intent before discarding the unpublished bytes. The reverse
	// order makes a crash indistinguishable from a successful publication.
	if err := microsoftPinUnlinkPrivate(state, microsoftPinRefreshIntent); err != nil {
		return err
	}
	return errors.Join(microsoftPinUnlinkPrivate(state, microsoftPinRefreshPayload), microsoftPinUnlinkPrivate(state, r.retainedName()+".json"))
}
