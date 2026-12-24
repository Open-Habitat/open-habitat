package integrations

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path"
	"sort"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"
	"golang.org/x/text/cases"
	"golang.org/x/text/unicode/norm"
)

const (
	microsoftPinCreateIntent   = "create.json"
	microsoftPinCreatePayload  = "create-file"
	microsoftPinCreateSent     = "create-sent"
	microsoftPinCreateMismatch = "create-mismatch.json"
)

var (
	errMicrosoftPinCreateUncertain = errors.New("Microsoft folder creation awaits read-back")
	errMicrosoftPinCreateCollision = errors.New("Microsoft Graph refused a create because the name exists")
)

type microsoftPinCreation struct {
	Pin, Path, Parent string
	File              microsoftPinLocalFile
	ID, Version       string // filled only after content read-back
}

func microsoftPinPathKey(name string) string { return cases.Fold().String(norm.NFKC.String(name)) }

func microsoftPinCreatedName(p string) string {
	sum := sha256.Sum256([]byte(microsoftPinPathKey(p)))
	return "created-" + hex.EncodeToString(sum[:])
}

func microsoftPinReadCreation(state int, name, pin string) (microsoftPinCreation, error) {
	var c microsoftPinCreation
	f, err := microsoftPinReadAt(state, name)
	if err != nil {
		return c, err
	}
	defer f.Close()
	const limit = 16 << 10
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return c, err
	}
	if len(data) > limit || decodeStrict(data, &c) != nil || c.Pin != pin || len(c.Path) > 1024 || !microsoftDriveID.MatchString(c.Parent) ||
		c.File.Size == 0 || c.File.Size > microsoftPinDownloadLimit || !microsoftPinHex(c.File.Digest, sha256.Size) {
		return microsoftPinCreation{}, errMicrosoftPinLocal
	}
	for _, part := range strings.Split(c.Path, "/") {
		if !microsoftPinComponent(part) {
			return microsoftPinCreation{}, errMicrosoftPinLocal
		}
	}
	if name == microsoftPinCreateIntent {
		if c.ID != "" || c.Version != "" {
			return microsoftPinCreation{}, errMicrosoftPinLocal
		}
	} else if (name != microsoftPinCreateMismatch && name != microsoftPinCreatedName(c.Path)) || !microsoftPinDownloadable(c.entry().fileItem()) {
		return microsoftPinCreation{}, errMicrosoftPinLocal
	}
	return c, nil
}

func (c microsoftPinCreation) entry() microsoftPinCopyEntry {
	return microsoftPinCopyEntry{Path: c.Path, Parent: c.Parent, Size: c.File.Size, ID: c.ID, Version: c.Version}
}

func microsoftPinForgetCreation(state int) error {
	// A sent intent must never look unsent after a crash. With no intent,
	// the marker and snapshot are no longer needed (or were never sent).
	if err := microsoftPinUnlinkPrivate(state, microsoftPinCreateIntent); err != nil {
		return err
	}
	return errors.Join(microsoftPinUnlinkPrivate(state, microsoftPinCreateSent), microsoftPinUnlinkPrivate(state, microsoftPinCreatePayload),
		microsoftPinUnlinkPrivate(state, microsoftPinCreateMismatch))
}

type microsoftPinReadFile func(context.Context, microsoftPinItem, io.Writer) ([32]byte, error)
type microsoftPinSendCreation func(context.Context, microsoftPinCreation, io.Reader, func() error) (microsoftPinCopyEntry, error)

func microsoftPinResolveCreation(ctx context.Context, state int, pin string, obs microsoftPinObservation, download microsoftPinReadFile) error {
	c, err := microsoftPinReadCreation(state, microsoftPinCreateIntent, pin)
	if errors.Is(err, unix.ENOENT) {
		return microsoftPinForgetCreation(state)
	}
	if err != nil {
		return err
	}
	var st unix.Stat_t
	err = unix.Fstatat(state, microsoftPinCreateSent, &st, unix.AT_SYMLINK_NOFOLLOW)
	if errors.Is(err, unix.ENOENT) {
		return microsoftPinForgetCreation(state)
	}
	if err != nil {
		return err
	}
	name := microsoftPinCreatedName(c.Path)
	// A receipt can outlive the version it verified if cleanup was interrupted.
	prior, err := microsoftPinReadCreation(state, name, pin)
	if err == nil {
		prior.ID, prior.Version = "", ""
		if prior != c {
			return errMicrosoftPinLocal
		}
		return microsoftPinForgetCreation(state)
	}
	if !errors.Is(err, unix.ENOENT) {
		return err
	}
	for _, e := range obs.Entries {
		if e.Path != c.Path || e.Parent != c.Parent || e.Version == "" || e.Size != c.File.Size {
			continue
		}
		c.ID, c.Version = e.ID, e.Version
		lastMismatch, err := microsoftPinReadCreation(state, microsoftPinCreateMismatch, pin)
		if err == nil && c == lastMismatch {
			return errMicrosoftPinCreateUncertain
		}
		if err != nil && !errors.Is(err, unix.ENOENT) {
			return err
		}
		digest, err := download(ctx, e.fileItem(), io.Discard)
		if err != nil {
			return err
		}
		if hex.EncodeToString(digest[:]) != c.File.Digest {
			// A stable mismatch does not justify replaying a write, nor
			// downloading the same version on every offline-recovery pass.
			if err := microsoftPinUnlinkPrivate(state, microsoftPinCreateMismatch); err != nil {
				return err
			}
			if err := microsoftPinLinkComplete(state, microsoftPinCreateMismatch, func(f *os.File) error { return json.NewEncoder(f).Encode(c) }); err != nil {
				return err
			}
			break
		}
		if err := microsoftPinLinkComplete(state, name, func(f *os.File) error { return json.NewEncoder(f).Encode(c) }); err != nil {
			return err
		}
		return microsoftPinForgetCreation(state)
	}
	// An absent or different name is not proof of failure: the commit may
	// still be visible later or the cloud file may have moved. Don't replay.
	return errMicrosoftPinCreateUncertain
}

func microsoftPinCreateCandidates(state int, j microsoftPinCopyJournal, obs microsoftPinObservation, local microsoftPinLocalTree) ([]microsoftPinCreation, error) {
	occupied := make(map[string]bool, len(j.Entries)+len(obs.Entries)+len(local.Blocked))
	for _, e := range obs.Entries {
		occupied[microsoftPinPathKey(e.Path)] = true
	}
	for _, e := range j.Entries {
		occupied[microsoftPinPathKey(e.Path)] = true
	}
	for _, rel := range local.Blocked {
		occupied[microsoftPinPathKey(rel)] = true
	}
	// A cloud-only addition can gain a common version in the read pass,
	// then disappear from Graph. Never upload that path as a new local file.
	entries, err := microsoftPinStateEntries(state)
	if err != nil {
		return nil, err
	}
	vacated := make(map[string]bool)
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), "vacated-") {
			vacated[e.Name()] = true
		}
		if !strings.HasPrefix(e.Name(), "common-") {
			continue
		}
		r, err := microsoftPinReadRefresh(state, e.Name(), j.Nonce)
		if err != nil {
			return nil, err
		}
		occupied[microsoftPinPathKey(r.Entry.Path)] = true
	}
	// Graph cannot couple the descendant ancestry check to the committing
	// range. Only the selected root's identity is safe as a create parent.
	var paths []string
	for p, f := range local.Files {
		if f.Size != 0 && path.Dir(p) == "." && !microsoftPinEditorTemp(p) &&
			!occupied[microsoftPinPathKey(p)] && !vacated[microsoftPinVacatedName(p)] {
			paths = append(paths, p)
		}
	}
	sort.Strings(paths)
	const attemptLimit = 12
	out := make([]microsoftPinCreation, 0, min(len(paths), attemptLimit))
	for _, p := range paths {
		if _, err := microsoftPinReadCreation(state, microsoftPinCreatedName(p), j.Nonce); err == nil {
			continue
		} else if !errors.Is(err, unix.ENOENT) {
			return nil, err
		}
		if len(entries) > microsoftPinStateLimit-microsoftPinStateReserve {
			return nil, errMicrosoftPinScanLimit
		}
		out = append(out, microsoftPinCreation{Pin: j.Nonce, Path: p, Parent: j.Folder, File: local.Files[p]})
		if len(out) == attemptLimit {
			break
		}
	}
	return out, nil
}

// Keep editor artifacts in the local scan and recovery; only exclude them
// from new cloud uploads. A matching name does not authorize local deletion.
func microsoftPinEditorTemp(name string) bool {
	if strings.HasPrefix(name, "~$") || strings.HasPrefix(name, ".#") {
		return true
	}
	// Vim prefixes in-directory swap names with a dot. Keep the name
	// heuristic narrow: its full fallback range includes ordinary .svg files.
	return strings.HasPrefix(name, ".") &&
		(strings.HasSuffix(name, ".swp") || strings.HasSuffix(name, ".swo") || strings.HasSuffix(name, ".swn"))
}

func microsoftPinStageCreation(ctx context.Context, live, state int, c microsoftPinCreation, anchored func() bool,
	space func() (uint64, uint64, error), send microsoftPinSendCreation, download microsoftPinReadFile) error {
	if !anchored() {
		return errMicrosoftPinLocal
	}
	room, block, err := space()
	if err != nil {
		return err
	}
	if room < c.entry().allocation(block)+8*block {
		return errMicrosoftPinRoom
	}
	parent, name, closeParent, err := microsoftPinParent(live, c.Path)
	if microsoftPinUnscannable(err) {
		return errMicrosoftPinIncomplete
	}
	if err != nil {
		return err
	}
	defer closeParent()
	if err := microsoftPinLinkComplete(state, microsoftPinCreatePayload, func(f *os.File) error {
		budget := uint64(microsoftPinDownloadLimit)
		file, err := microsoftPinHashLocal(ctx, parent, name, &budget, f)
		// An editor can replace the source between scan and staging. That
		// invalidates this snapshot, not the pin or its private journal.
		if microsoftPinUnscannable(err) {
			return errMicrosoftPinIncomplete
		}
		if err != nil {
			return err
		}
		if file != c.File {
			return errMicrosoftPinIncomplete
		}
		return nil
	}); err != nil {
		return err
	}
	if err := microsoftPinLinkComplete(state, microsoftPinCreateIntent, func(f *os.File) error { return json.NewEncoder(f).Encode(c) }); err != nil {
		return err
	}
	f, err := microsoftPinReadAt(state, microsoftPinCreatePayload)
	if err != nil {
		return err
	}
	defer f.Close()
	attempted := false
	entry, err := send(ctx, c, f, func() error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if !anchored() {
			return errMicrosoftPinLocal
		}
		if !microsoftPinAtSameDir(live, path.Dir(c.Path), parent, 0o077) {
			return errMicrosoftPinIncomplete
		}
		if err := microsoftPinLinkComplete(state, microsoftPinCreateSent, func(f *os.File) error { return nil }); err != nil {
			return err
		}
		attempted = true
		return nil
	})
	if attempted {
		if errors.Is(err, errMicrosoftPinCreateCollision) {
			if err := microsoftPinForgetCreation(state); err != nil {
				return err
			}
			return errMicrosoftPinIncomplete
		}
		if err != nil {
			return errors.Join(errMicrosoftPinCreateUncertain, err)
		}
		if err := microsoftPinResolveCreation(ctx, state, c.Pin, microsoftPinObservation{Entries: []microsoftPinCopyEntry{entry}}, download); err != nil {
			return errors.Join(errMicrosoftPinCreateUncertain, err)
		}
		return nil
	}
	if err == nil {
		return errMicrosoftPinLocal
	}
	return err
}

func (m *microsoft) microsoftPinSendCreate(ctx context.Context, env Env, key string, b microsoftPinBinding,
	c microsoftPinCreation, r io.Reader, beforeSend func() error) (microsoftPinCopyEntry, error) {
	if path.Dir(c.Path) != "." || c.Parent != b.folder {
		return microsoftPinCopyEntry{}, errMicrosoftPinBinding
	}
	var created microsoftPinCopyEntry
	err := m.microsoftPinTransfer(ctx, env, key, b, "pin-create", map[string]string{
		"folder_id": b.folder, "parent_id": c.Parent, "parent_path": "", "name": c.Path,
		"size": strconv.FormatUint(c.File.Size, 10), "digest": c.File.Digest,
	}, func(_ microsoftPinBinding, in io.WriteCloser, out *bufio.Reader) error {
		if err := microsoftPinExpect(out, "INPUT\n"); err != nil {
			return err
		}
		// The adapter cannot commit until the separate COMMIT/GO handshake.
		n, err := io.Copy(in, io.LimitReader(r, int64(c.File.Size)+1))
		if err != nil || n != int64(c.File.Size) {
			return errMicrosoftPinIncomplete
		}
		if err := microsoftPinExpect(out, "COMMIT\n"); err != nil {
			return err
		}
		if microsoftRulePauses(env, key) {
			return errMicrosoftPinPaused
		}
		if err := beforeSend(); err != nil {
			return err
		}
		if _, err := io.WriteString(in, "GO\n"); err != nil || in.Close() != nil {
			return errMicrosoftPinIncomplete
		}
		line, err := out.ReadSlice('\n')
		if err != nil {
			return errMicrosoftPinIncomplete
		}
		if string(line) == "COLLISION\n" {
			return errMicrosoftPinCreateCollision
		}
		if retry := microsoftPinRetryLine(string(line)); retry != nil {
			return retry
		}
		var reply struct {
			ID   string `json:"id"`
			ETag string `json:"etag"`
		}
		if decodeStrict(line, &reply) != nil {
			return errMicrosoftPinIncomplete
		}
		created = c.entry()
		created.ID, created.Version = reply.ID, reply.ETag
		if !microsoftPinDownloadable(created.fileItem()) {
			return errMicrosoftPinIncomplete
		}
		return microsoftPinExpect(out, "OK\n")
	})
	return created, err
}
