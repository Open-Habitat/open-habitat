package integrations

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path"
	"time"

	"golang.org/x/sys/unix"
)

const (
	microsoftPinReady = "ready.json"
	microsoftPinNonce = "user.open-habitat-pin-copy"
)

// The journal lives outside the copied tree. It is durable before publication
// and records the last verified version and digest, not what is on disk now.
// A nonce follows the directory across rename, so inode reuse alone cannot
// identify a previously published copy after restart.
type microsoftPinCopyJournal struct {
	App                                      MicrosoftApp
	Level                                    Level
	HomeAccount, LocalAccount, Drive, Folder string
	Nonce                                    string
	Entries                                  []microsoftPinCopyEntry
	Digests                                  []string // same order as entries; empty for directories
}

func microsoftPinNewJournal(q microsoftPinQuote) microsoftPinCopyJournal {
	b := q.binding
	return microsoftPinCopyJournal{App: b.app, Level: b.level, HomeAccount: b.home, LocalAccount: b.local,
		Drive: b.drive, Folder: b.folder, Entries: q.plan.entries, Digests: make([]string, len(q.plan.entries))}
}

func (j microsoftPinCopyJournal) matches(q microsoftPinQuote) bool {
	b := q.binding
	if j.App != b.app || j.Level != b.level || j.HomeAccount != b.home || j.LocalAccount != b.local || j.Drive != b.drive || j.Folder != b.folder ||
		len(j.Entries) != len(q.plan.entries) || len(j.Digests) != len(j.Entries) || !microsoftPinHex(j.Nonce, 16) {
		return false
	}
	for i, e := range j.Entries {
		if e != q.plan.entries[i] || (e.Version == "" && j.Digests[i] != "") || (e.Version != "" && !microsoftPinHex(j.Digests[i], sha256.Size)) {
			return false
		}
	}
	return true
}

func microsoftPinHex(s string, size int) bool {
	if len(s) != size*2 {
		return false
	}
	_, err := hex.DecodeString(s)
	return err == nil
}

func (m *microsoft) microsoftPinQuote(ctx context.Context, env Env, key, drive, folder string, previous *microsoftPinBinding, policy microsoftPinQuotaPolicy) (microsoftPinQuote, error) {
	b, members, err := m.microsoftPinInventory(ctx, env, key, drive, folder, previous)
	if err != nil {
		return microsoftPinQuote{}, err
	}
	plan, err := microsoftPinQuotePlan(ctx, b.folder, members)
	if err != nil {
		return microsoftPinQuote{}, err
	}
	return microsoftPinQuoteRoom(ctx, env.Home, key, b, plan, policy)
}

// The choice indexes an earlier server-owned quote, never a browser-supplied
// Graph ID. Re-enumerate the parent and confirm the claimed child's place in
// it before generating a new independently confirmable quote.
func (m *microsoft) microsoftPinQuoteChild(ctx context.Context, env Env, parent microsoftPinQuote, choice int, policy microsoftPinQuotaPolicy) (microsoftPinQuote, error) {
	if choice < 0 || choice >= len(parent.fitting) {
		return microsoftPinQuote{}, errMicrosoftPinChanged
	}
	offer := parent.fitting[choice]
	b := parent.binding
	_, members, err := m.microsoftPinInventory(ctx, env, parent.key, b.drive, b.folder, &b)
	if err != nil {
		return microsoftPinQuote{}, err
	}
	p, err := microsoftPinQuotePlan(ctx, b.folder, members)
	if err != nil {
		return microsoftPinQuote{}, err
	}
	for i, entry := range p.entries {
		if entry.ID == offer.folder && entry.Parent == b.folder && entry.Path == offer.name && entry.Version == "" {
			_, child, err := p.childPlan(i+1, entry.Path)
			if err != nil {
				return microsoftPinQuote{}, err
			}
			b.folder = entry.ID
			return microsoftPinQuoteRoom(ctx, env.Home, parent.key, b, child, policy)
		}
	}
	return microsoftPinQuote{}, errMicrosoftPinChanged
}

func microsoftPinQuoteRoom(ctx context.Context, homePath, key string, b microsoftPinBinding, plan microsoftPinCopyPlan, policy microsoftPinQuotaPolicy) (microsoftPinQuote, error) {
	home, err := microsoftPinOpenHome(homePath)
	if err != nil {
		return microsoftPinQuote{}, err
	}
	defer unix.Close(home)
	room, block, err := microsoftPinHomeSpace(home, policy)
	if err != nil {
		return microsoftPinQuote{}, err
	}
	destination, err := microsoftPinAvailableDestination(home, key)
	if err != nil {
		return microsoftPinQuote{}, err
	}
	q := microsoftPinQuote{key: key, binding: b, plan: plan, destination: destination, room: room}
	q.reuse = microsoftPinFindReuse(ctx, home, q)
	if err := ctx.Err(); err != nil {
		return microsoftPinQuote{}, err
	}
	q.additional, q.reusableBytes = plan.reuseAllocation(block, q.reuse)
	if q.additional > room {
		q.fitting, err = plan.fittingChildren(ctx, room, block, q.reuse)
	}
	return q, err
}

// Caller holds the pin state lock and joins the job before mutating credentials.
// This is an initial copy, not a sync pass, and never writes to Microsoft.
func (m *microsoft) microsoftPinInitialCopy(ctx context.Context, env Env, key string, confirmed microsoftPinConfirmation, policy microsoftPinQuotaPolicy, home, state int, progress func(int, int)) error {
	ctx, cancel := context.WithTimeout(ctx, 25*time.Minute)
	defer cancel()
	if published, err := microsoftPinRecoverPublication(ctx, home, state, key, confirmed); published || err != nil {
		return err
	}
	b := confirmed.binding()
	fingerprint := confirmed.Fingerprint
	refresh := func() (microsoftPinQuote, error) {
		binding, members, err := m.microsoftPinInventory(ctx, env, key, b.drive, b.folder, &b)
		if err != nil {
			return microsoftPinQuote{}, err
		}
		plan, err := microsoftPinQuotePlan(ctx, b.folder, members)
		if err != nil {
			return microsoftPinQuote{}, err
		}
		if binding != b || plan.fingerprint != fingerprint {
			return microsoftPinQuote{}, errMicrosoftPinChanged
		}
		return microsoftPinQuote{key: key, binding: b, plan: plan, destination: confirmed.destination(key), reuse: confirmed.Reuse}, nil
	}
	q, err := refresh()
	if err != nil {
		return err
	}
	return microsoftPinCopyLocked(ctx, home, state, q, func(fd int) (uint64, uint64, error) { return microsoftPinHomeSpace(fd, policy) }, func(item microsoftPinItem, w io.Writer) ([sha256.Size]byte, error) {
		return m.microsoftPinDownload(ctx, env, key, b, item, w)
	}, func(publish func() error) error {
		if _, err := refresh(); err != nil {
			return err
		}
		if !m.native.TryLock() {
			return errMicrosoftPinIncomplete
		}
		defer m.native.Unlock()
		if _, _, err := microsoftPinPrepare(ctx, env, key, b.drive, b.folder, &b); err != nil {
			return err
		}
		return publish()
	}, progress)
}

func microsoftPinCopy(ctx context.Context, homePath string, q microsoftPinQuote, space func(int) (room, block uint64, err error),
	download func(microsoftPinItem, io.Writer) ([sha256.Size]byte, error), commit func(func() error) error) error {
	home, err := microsoftPinOpenHome(homePath)
	if err != nil {
		return err
	}
	defer unix.Close(home)
	if err := ctx.Err(); err != nil {
		return err
	}
	// Recovery starts with read-only opens. Discovering that a rename
	// already landed should not require space for another allocation.
	state, err := microsoftPinState(home, q.key, false)
	if errors.Is(err, unix.ENOENT) {
		if _, err := microsoftPinAdmit(ctx, home, q, space); err != nil {
			return err
		}
		state, err = microsoftPinState(home, q.key, true)
	}
	if err != nil {
		return err
	}
	defer unix.Close(state)
	return microsoftPinCopyLocked(ctx, home, state, q, space, download, commit, nil)
}

func microsoftPinAdmit(ctx context.Context, home int, q microsoftPinQuote, space func(int) (uint64, uint64, error)) (uint64, error) {
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	room, block, err := space(home)
	if err != nil {
		return 0, err
	}
	additional, _ := q.plan.reuseAllocation(block, microsoftPinVerifiedReuse(ctx, home, q))
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	if room < additional {
		return 0, errMicrosoftPinRoom
	}
	return block, nil
}

func microsoftPinCopyLocked(ctx context.Context, home, state int, q microsoftPinQuote, space func(int) (uint64, uint64, error),
	download func(microsoftPinItem, io.Writer) ([sha256.Size]byte, error), commit func(func() error) error, progress func(int, int)) error {
	if progress == nil {
		progress = func(int, int) {}
	}
	progress(0, q.plan.files)
	if !microsoftPinValidDestination(q.key, q.destination) {
		return errMicrosoftPinLocal
	}
	j, err := microsoftPinReadJournal(state)
	if err != nil && !errors.Is(err, unix.ENOENT) {
		return err
	}
	ready := err == nil
	if ready && !j.matches(q) {
		return errMicrosoftPinChanged
	}
	if !ready {
		j, err = microsoftPinFillStage(ctx, home, state, q, space, func() (uint64, error) { return microsoftPinAdmit(ctx, home, q, space) }, download, progress)
		if err != nil {
			return err
		}
	}
	cloud, err := microsoftPinDir(home, "cloud", 0o022)
	if err != nil {
		return err
	}
	defer unix.Close(cloud)
	target := q.destination
	stageName := microsoftPinStageName(j.Nonce)
	stage, err := microsoftPinDir(state, stageName, 0o077)
	if ready && errors.Is(err, unix.ENOENT) {
		// Crash after rename: claim completion only at the exact destination
		// and only after flushing both sides again. Live local edits are not
		// grounds to discard a successful publication or to copy over it.
		return microsoftPinConfirmPublication(cloud, state, target, j.Nonce)
	}
	if err != nil {
		return err
	}
	defer unix.Close(stage)
	if !microsoftPinHasNonce(stage, j.Nonce) {
		return errMicrosoftPinLocal
	}
	if err := microsoftPinVerifyStage(ctx, stage, j); err != nil {
		return err
	}
	if ready {
		progress(q.plan.files, q.plan.files)
	}
	if !ready {
		if err := microsoftPinWriteJournal(state, j); err != nil {
			return err
		}
	}
	return commit(func() error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if !microsoftPinAtSameDir(home, "cloud", cloud, 0o022) ||
			!microsoftPinAtSameDir(home, microsoftPinStateRel(q.key), state, 0o077) ||
			!microsoftPinAtSameDir(state, stageName, stage, 0o077) {
			return errMicrosoftPinLocal
		}
		// Recovery can have observed a journal whose link was never flushed.
		if err := unix.Fsync(state); err != nil {
			return err
		}
		if err := unix.Renameat2(state, stageName, cloud, target, unix.RENAME_NOREPLACE); err != nil {
			return err
		}
		if err := errors.Join(unix.Fsync(cloud), unix.Fsync(state)); err != nil {
			return err
		}
		if !microsoftPinAtSameDir(cloud, target, stage, 0o077) {
			return errMicrosoftPinLocal
		}
		return nil
	})
}

func microsoftPinStageEntry(state, stage int, nonce string, e microsoftPinCopyEntry, download func(microsoftPinItem, io.Writer) ([sha256.Size]byte, error)) (string, error) {
	parent, name, closeParent, err := microsoftPinParent(stage, e.Path)
	if err != nil {
		return "", err
	}
	defer closeParent()
	if e.Version == "" {
		_, err := microsoftPinPublishFolder(state, parent, name, nonce, e.ID, func() bool {
			return microsoftPinAtSameDir(state, microsoftPinStageName(nonce), stage, 0o077) &&
				microsoftPinAtSameDir(stage, path.Dir(e.Path), parent, 0o077)
		})
		return "", err
	}
	var sum string
	err = microsoftPinLinkComplete(parent, name, func(f *os.File) error {
		item := microsoftPinItem{id: e.ID, parentID: e.Parent, kind: microsoftPinFile, name: name, etag: e.Version, size: &e.Size}
		digest, err := download(item, f)
		if err != nil {
			return err
		}
		sum = hex.EncodeToString(digest[:])
		binding := microsoftPinEntryBinding(nonce, e)
		var receipt [sha256.Size * 2]byte
		copy(receipt[:sha256.Size], binding[:])
		copy(receipt[sha256.Size:], digest[:])
		return unix.Fsetxattr(int(f.Fd()), microsoftPinReceipt, receipt[:], unix.XATTR_CREATE)
	})
	return sum, err
}

func microsoftPinHasNonce(dir int, want string) bool {
	var nonce [32]byte
	n, err := unix.Fgetxattr(dir, microsoftPinNonce, nonce[:])
	return err == nil && n == len(nonce) && string(nonce[:]) == want
}

func microsoftPinReadJournal(state int) (microsoftPinCopyJournal, error) {
	var j microsoftPinCopyJournal
	f, err := microsoftPinReadAt(state, microsoftPinReady)
	if err != nil {
		return j, err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, microsoftPinJournalLimit+1))
	if err != nil {
		return j, err
	}
	d := json.NewDecoder(bytes.NewReader(data))
	d.DisallowUnknownFields()
	if len(data) > microsoftPinJournalLimit || d.Decode(&j) != nil || d.Decode(new(any)) != io.EOF {
		return microsoftPinCopyJournal{}, errMicrosoftPinLocal
	}
	return j, nil
}

func microsoftPinWriteJournal(state int, j microsoftPinCopyJournal) error {
	data, err := json.Marshal(j)
	if err != nil || len(data) > microsoftPinJournalLimit {
		return errMicrosoftPinScanLimit
	}
	return microsoftPinLinkComplete(state, microsoftPinReady, func(f *os.File) error {
		_, err := f.Write(data)
		return err
	})
}

func microsoftPinVerifyStage(ctx context.Context, stage int, j microsoftPinCopyJournal) error {
	counts := map[string]int{".": 0}
	folders := make(map[string]string)
	for i, e := range j.Entries {
		if err := ctx.Err(); err != nil {
			return err
		}
		counts[path.Dir(e.Path)]++
		if e.Version == "" {
			folders[e.Path] = e.ID
			if _, ok := counts[e.Path]; !ok {
				counts[e.Path] = 0
			}
			continue
		}
		if err := microsoftPinVerifyFile(stage, e, j.Digests[i]); err != nil {
			return err
		}
	}
	for p, count := range counts {
		if err := ctx.Err(); err != nil {
			return err
		}
		fd, err := microsoftPinDir(stage, p, 0o077)
		if err != nil {
			return err
		}
		if id := folders[p]; id != "" && !microsoftPinManagedFolder(fd, j.Nonce, id) {
			unix.Close(fd)
			return errMicrosoftPinLocal
		}
		dir := os.NewFile(uintptr(fd), p)
		names, readErr := dir.Readdirnames(count + 1)
		syncErr := dir.Sync()
		closeErr := dir.Close()
		if (readErr != nil && readErr != io.EOF) || len(names) != count {
			return errMicrosoftPinLocal
		}
		if err := errors.Join(syncErr, closeErr); err != nil {
			return err
		}
	}
	return nil
}

func microsoftPinVerifyFile(stage int, e microsoftPinCopyEntry, want string) error {
	f, err := microsoftPinReadAt(stage, e.Path)
	if err != nil {
		return err
	}
	defer f.Close()
	var before, after unix.Stat_t
	if err := unix.Fstat(int(f.Fd()), &before); err != nil {
		return err
	}
	hash := sha256.New()
	n, err := io.Copy(hash, io.LimitReader(f, int64(e.Size)+1))
	if err != nil {
		return err
	}
	if err := unix.Fstat(int(f.Fd()), &after); err != nil {
		return err
	}
	if n != int64(e.Size) || after.Nlink != 1 || after.Mtim != before.Mtim || after.Ctim != before.Ctim || hex.EncodeToString(hash.Sum(nil)) != want {
		return errMicrosoftPinLocal
	}
	return nil
}
