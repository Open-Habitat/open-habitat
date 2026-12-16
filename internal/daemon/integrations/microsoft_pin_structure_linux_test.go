package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/unix"
)

func TestMicrosoftPinCompactionPreservesRetirement(t *testing.T) {
	f, live, state, j, _ := microsoftPinTestRefresh(t)
	base := j.Entries[1]
	digest := j.Digests[1]
	created := microsoftPinCreation{Pin: j.Nonce, Path: "Created.txt", Parent: j.Folder,
		File: microsoftPinLocalFile{Digest: digest, Size: 3}, ID: "created", Version: `"v1"`}
	if err := microsoftPinLinkComplete(state, microsoftPinCreatedName(created.Path), func(f *os.File) error {
		return json.NewEncoder(f).Encode(created)
	}); err != nil {
		t.Fatal(err)
	}
	oldCloud := microsoftPinCopyEntry{Path: "Old.txt", ID: "old", Parent: j.Folder, Version: `"v1"`, Size: 3}
	unguarded := microsoftPinCopyEntry{Path: "Unguarded.txt", ID: "unguarded", Parent: j.Folder, Version: `"v1"`, Size: 3}
	for _, e := range []microsoftPinCopyEntry{base, created.entry(), oldCloud, unguarded} {
		r := microsoftPinRefresh{Pin: j.Nonce, Transaction: microsoftPinChoiceToken(), Entry: e, Digest: digest, BeforeDigest: digest, Vacated: true}
		if err := microsoftPinLinkComplete(state, r.commonName(), func(f *os.File) error { return json.NewEncoder(f).Encode(r) }); err != nil {
			t.Fatal(err)
		}
		if e == unguarded {
			continue
		}
		if err := microsoftPinWriteVacated(state, e.Path); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(f.dest, "old.TXT"), []byte("new"), 0600); err != nil {
		t.Fatal(err)
	}
	entries, err := microsoftPinStateEntries(state)
	if err != nil {
		t.Fatal(err)
	}
	left, err := microsoftPinCompactRecords(t.Context(), state, j, entries, microsoftPinTestAnchored)
	if err != nil || len(entries)-len(left) != 2 {
		t.Fatalf("expected only the initial path guard and a superseded tombstone to be removed: %v", err)
	}
	for name, removed := range map[string]bool{
		microsoftPinCommonName(base.ID):        false,
		microsoftPinCommonName(created.ID):     false,
		microsoftPinCommonName(oldCloud.ID):    true,
		microsoftPinCommonName(unguarded.ID):   false,
		microsoftPinVacatedName(base.Path):     true,
		microsoftPinVacatedName(oldCloud.Path): false,
	} {
		err := unix.Faccessat(state, name, unix.F_OK, 0)
		if (removed && !errors.Is(err, unix.ENOENT)) || (!removed && err != nil) {
			t.Errorf("record %s: removed=%v, got %v", name, removed, err)
		}
	}
	// Re-open the on-disk view rather than trusting the returned slice.
	entries, err = microsoftPinStateEntries(state)
	if err != nil {
		t.Fatal(err)
	}
	if common, err := microsoftPinCommonFiles(state, j, entries); err != nil || len(common) != 0 {
		t.Fatalf("compaction revived a retired common version: %v, %v", common, err)
	}
	local, err := microsoftPinScanLocal(t.Context(), live)
	if err != nil {
		t.Fatal(err)
	}
	if candidates, err := microsoftPinCreateCandidates(state, j, microsoftPinObservation{}, local); err != nil || len(candidates) != 0 {
		t.Fatalf("compaction revived a retired cloud name: %v, %v", candidates, err)
	}
}

func TestMicrosoftPinCloudFolderMoveAndRemoval(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	old := j.Entries[1]
	source := filepath.Join(f.dest, old.Path)
	open, err := os.OpenFile(source, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer open.Close()
	if err := os.WriteFile(filepath.Join(f.dest, j.Entries[0].Path, "Local.txt"), []byte("keep"), 0o600); err != nil {
		t.Fatal(err)
	}
	next.Entries[0].Path = "Moved"
	next.Entries[1].Path = "Moved/" + filepath.Base(old.Path)
	next.Entries = append(next.Entries, microsoftPinCopyEntry{Path: "New", ID: "new", Parent: j.Folder},
		microsoftPinCopyEntry{Path: "New/Nested", ID: "nested", Parent: "new"},
		microsoftPinCopyEntry{Path: "New/Nested/File.txt", ID: "added", Parent: "nested", Version: `"v1"`, Size: 3})
	calls := map[string]int{}
	pass := func() error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) {
				calls[item.id]++
				return microsoftPinTestBytes("new", w)
			}, nil)

	}
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(source); !errors.Is(err, os.ErrNotExist) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, j.Entries[0].Path, "Local.txt"), "keep")
	moved := filepath.Join(f.dest, next.Entries[1].Path)
	microsoftPinTestAssertBytes(t, moved, "new")
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, "New/Nested/File.txt"), "new")
	if _, err := open.WriteString("late edit through the old inode"); err != nil {
		t.Fatal(err)
	}
	copies, err := microsoftPinRetainedCopies(t.Context(), state, j.Nonce, true)
	if err != nil || len(copies) != 1 || copies[0].Path != old.Path || !copies[0].Changed {
		t.Fatal(copies, err)
	}
	microsoftPinTestAssertBytes(t, filepath.Join(f.state, copies[0].Name), "late edit through the old inode")
	if err := pass(); err != nil || calls[old.ID] != 1 || calls["added"] != 1 {
		t.Fatal(calls, err)
	}
	next.Entries = next.Entries[2:]
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(moved); !errors.Is(err, os.ErrNotExist) {
		t.Fatal(err)
	}
}

func TestMicrosoftPinCloudMoveWaitsForLocalDestination(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	next.Entries[1].Path = "Sub/Target.txt"
	target := filepath.Join(f.dest, next.Entries[1].Path)
	if err := os.WriteFile(target, []byte("local"), 0o600); err != nil {
		t.Fatal(err)
	}
	pass := func() error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, _ microsoftPinItem, w io.Writer) ([32]byte, error) {
				return microsoftPinTestBytes("new", w)
			}, nil)

	}
	if err := pass(); !errors.Is(err, errMicrosoftPinStructurePending) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, j.Entries[1].Path), "abc")
	microsoftPinTestAssertBytes(t, target, "local")
	if err := os.Remove(target); err != nil {
		t.Fatal(err)
	}
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, target, "new")
}

func TestMicrosoftPinRetirementRefusesAReplacementDirectory(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	dir := filepath.Join(f.dest, j.Entries[0].Path)
	if err := os.Rename(dir, filepath.Join(f.dest, "RenamedLocally")); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	source := filepath.Join(f.dest, j.Entries[1].Path)
	if err := os.WriteFile(source, []byte("unrelated"), 0o600); err != nil {
		t.Fatal(err)
	}
	// The complete cloud observation confirms removal of the old folder.
	next.Entries = nil
	err := microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
		microsoftPinTestAnchored, microsoftPinTestRoom, nil, nil)

	if !errors.Is(err, errMicrosoftPinStructurePending) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, source, "unrelated")
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, "RenamedLocally", filepath.Base(source)), "abc")
}

func TestMicrosoftPinVacateRecoversLandedRenameOffline(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	old := j.Entries[1]
	source := filepath.Join(f.dest, old.Path)
	next.Entries = next.Entries[:1]
	fence := func() bool {
		_, err := os.Lstat(source)
		return err == nil
	}
	pass := func(anchored func() bool, observe func(context.Context) (microsoftPinObservation, error)) error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, observe, anchored, microsoftPinTestRoom, nil, nil)
	}
	if err := pass(fence, func(context.Context) (microsoftPinObservation, error) { return next, nil }); !errors.Is(err, errMicrosoftPinLocal) {
		t.Fatal(err)
	}
	r, err := microsoftPinReadRefresh(state, microsoftPinVacating, j.Nonce)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(source, []byte("new local work"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := pass(microsoftPinTestAnchored, func(context.Context) (microsoftPinObservation, error) {
		return microsoftPinObservation{}, errMicrosoftPinIncomplete
	}); !errors.Is(err, errMicrosoftPinIncomplete) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, source, "new local work")
	microsoftPinTestAssertBytes(t, filepath.Join(f.state, r.retainedName()), "abc")
	if old, err := microsoftPinReadRefresh(state, r.commonName(), j.Nonce); err != nil || !old.Vacated {
		t.Fatal(old, err)
	}
	if err := unix.Faccessat(state, microsoftPinVacatedName(old.Path), unix.F_OK, 0); err != nil {
		t.Fatal(err)
	}
}

func TestMicrosoftPinDoesNotRecreateRetiredCloudAddition(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	next.Entries[1] = j.Entries[1]
	e := microsoftPinCopyEntry{Path: "Added.txt", ID: "added", Parent: j.Folder, Version: `"v1"`, Size: 3}
	next.Entries = append(next.Entries, e)
	pass := func() error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, _ microsoftPinItem, w io.Writer) ([32]byte, error) {
				return microsoftPinTestBytes("new", w)
			}, func(context.Context, microsoftPinCreation, io.Reader, func() error) (microsoftPinCopyEntry, error) {
				t.Fatal("resending an old, moved cloud path as a new cloud file")
				return microsoftPinCopyEntry{}, nil
			})

	}
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	next.Entries[2].Path = "Moved.txt"
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	oldPath := filepath.Join(f.dest, "added.txt") // use an equivalent spelling
	if err := os.WriteFile(oldPath, []byte("local"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, oldPath, "local")
}

func TestMicrosoftPinDoesNotRetireCreateBeforeInventoryWitness(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	next.Entries[1] = j.Entries[1]
	local := filepath.Join(f.dest, "New.txt")
	if err := os.WriteFile(local, []byte("new"), 0o600); err != nil {
		t.Fatal(err)
	}
	var entry microsoftPinCopyEntry
	pass := func() error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, _ microsoftPinItem, w io.Writer) ([32]byte, error) {
				return microsoftPinTestBytes("new", w)
			}, func(_ context.Context, c microsoftPinCreation, _ io.Reader, commit func() error) (microsoftPinCopyEntry, error) {
				if entry.ID != "" {
					t.Fatal("resending a verified create")
				}
				entry = c.entry()
				entry.ID, entry.Version = "created", `"v1"`
				return entry, commit()
			})

	}
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	if err := pass(); !errors.Is(err, errMicrosoftPinStructurePending) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, local, "new")
	// The first inventory witness can already have a different name.
	entry.Path = "RenamedInCloud.txt"
	next.Entries = append(next.Entries, entry)
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(local); !errors.Is(err, os.ErrNotExist) {
		t.Fatal(err)
	}
	moved := filepath.Join(f.dest, entry.Path)
	microsoftPinTestAssertBytes(t, moved, "new")
	next.Entries = next.Entries[:len(next.Entries)-1]
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(moved); !errors.Is(err, os.ErrNotExist) {
		t.Fatal(err)
	}
}
