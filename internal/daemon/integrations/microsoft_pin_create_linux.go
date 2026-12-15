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
	microsoftPinCreateIntent  = "create.json"
	microsoftPinCreatePayload = "create-file"
	microsoftPinCreateSent    = "create-sent"
)

var errMicrosoftPinCreateUncertain = errors.New("Microsoft folder creation awaits read-back")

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
	} else if name != microsoftPinCreatedName(c.Path) || !microsoftPinDownloadable(c.entry().fileItem()) {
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
	return errors.Join(microsoftPinUnlinkPrivate(state, microsoftPinCreateSent), microsoftPinUnlinkPrivate(state, microsoftPinCreatePayload))
}

type microsoftPinReadFile func(context.Context, microsoftPinItem, io.Writer) ([32]byte, error)
type microsoftPinSendCreation func(context.Context, microsoftPinCreation, io.Reader, func() error) error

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
		digest, err := download(ctx, e.fileItem(), io.Discard)
		if err != nil {
			return err
		}
		if hex.EncodeToString(digest[:]) != c.File.Digest {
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

func microsoftPinCreateCandidate(state int, j microsoftPinCopyJournal, obs microsoftPinObservation, local microsoftPinLocalTree) (microsoftPinCreation, error) {
	seen := make(map[string]microsoftPinCopyEntry, len(obs.Entries))
	occupied := make(map[string]bool, len(j.Entries)+len(obs.Entries)+len(local.Blocked))
	for _, e := range obs.Entries {
		seen[e.ID] = e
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
	const limit = 2*microsoftPinLocalEntries + 2*microsoftPinRetainedLimit + 32
	entries, err := microsoftPinDirEntries(state, limit+1)
	if err != nil {
		return microsoftPinCreation{}, err
	}
	if len(entries) > limit {
		return microsoftPinCreation{}, errMicrosoftPinScanLimit
	}
	for _, e := range entries {
		if !strings.HasPrefix(e.Name(), "common-") {
			continue
		}
		r, err := microsoftPinReadRefresh(state, e.Name(), j.Nonce)
		if err != nil {
			return microsoftPinCreation{}, err
		}
		occupied[microsoftPinPathKey(r.Entry.Path)] = true
	}
	// For now only original in-place cloud folders are eligible. A locally
	// created directory or an unprocessed folder move is not a Graph parent.
	parents := map[string]string{".": j.Folder}
	for _, e := range j.Entries {
		if e.Version == "" && e == seen[e.ID] {
			parents[e.Path] = e.ID
		}
	}
	var paths []string
	for p, f := range local.Files {
		if f.Size != 0 && !occupied[microsoftPinPathKey(p)] && parents[path.Dir(p)] != "" {
			paths = append(paths, p)
		}
	}
	sort.Strings(paths)
	for _, p := range paths {
		if _, err := microsoftPinReadCreation(state, microsoftPinCreatedName(p), j.Nonce); err == nil {
			continue
		} else if !errors.Is(err, unix.ENOENT) {
			return microsoftPinCreation{}, err
		}
		return microsoftPinCreation{Pin: j.Nonce, Path: p, Parent: parents[path.Dir(p)], File: local.Files[p]}, nil
	}
	return microsoftPinCreation{}, nil
}

func microsoftPinStageCreation(ctx context.Context, live, state int, c microsoftPinCreation, anchored func() bool,
	space func() (uint64, uint64, error), send microsoftPinSendCreation) error {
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
	err = send(ctx, c, f, func() error {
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
		return errors.Join(errMicrosoftPinCreateUncertain, err)
	}
	if err == nil {
		return errMicrosoftPinLocal
	}
	return err
}

func (m *microsoft) microsoftPinSendCreate(ctx context.Context, env Env, key string, b microsoftPinBinding,
	c microsoftPinCreation, r io.Reader, beforeSend func() error) error {
	prefix := path.Dir(c.Path)
	if prefix == "." {
		prefix = ""
	}
	return m.microsoftPinTransfer(ctx, env, key, b, "pin-create", map[string]string{
		"folder_id": b.folder, "parent_id": c.Parent, "parent_path": prefix, "name": path.Base(c.Path),
		"size": strconv.FormatUint(c.File.Size, 10), "digest": c.File.Digest,
	}, func(in io.WriteCloser, out *bufio.Reader) error {
		if err := microsoftPinExpect(out, "INPUT\n"); err != nil {
			return err
		}
		if err := beforeSend(); err != nil {
			return err
		}
		// Limit both endpoints; a changed snapshot cannot cause an oversized read.
		n, err := io.Copy(in, io.LimitReader(r, int64(c.File.Size)+1))
		if err != nil || n != int64(c.File.Size) || in.Close() != nil {
			return errMicrosoftPinIncomplete
		}
		return microsoftPinExpect(out, "OK\n")
	})
}
