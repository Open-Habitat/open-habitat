package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/unix"
)

func microsoftPinTestRefresh(t *testing.T) (microsoftPinCopyFixture, int, int, microsoftPinCopyJournal, microsoftPinObservation) {
	t.Helper()
	f := microsoftPinTestCopy(t)
	if err := f.run(t.Context(), microsoftPinTestDownload, func(publish func() error) error { return publish() }); err != nil {
		t.Fatal(err)
	}
	home, err := microsoftPinOpenHome(f.home)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { unix.Close(home) })
	state, err := microsoftPinState(home, f.quote.key, false)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { unix.Close(state) })
	live, err := microsoftPinDir(home, "cloud/"+f.quote.destination, 0o077)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { unix.Close(live) })
	j, err := microsoftPinReadJournal(state)
	if err != nil {
		t.Fatal(err)
	}
	next := microsoftPinObservation{Nonce: j.Nonce, Entries: append([]microsoftPinCopyEntry(nil), j.Entries...)}
	next.Entries[1].Version = `"v2"`
	return f, live, state, j, next
}

func microsoftPinTestBytes(content string, w io.Writer) ([32]byte, error) {
	_, err := io.WriteString(w, content)
	return sha256.Sum256([]byte(content)), err
}

func microsoftPinTestAssertBytes(t *testing.T, path, want string) {
	t.Helper()
	got, err := os.ReadFile(path)
	if err != nil || string(got) != want {
		t.Fatalf("%s: %q, want %q (%v)", filepath.Base(path), got, want, err)
	}
}

func microsoftPinTestRoom() (uint64, uint64, error) { return 64 << 20, 4096, nil }
func microsoftPinTestAnchored() bool                { return true }

func TestMicrosoftPinReconcileReadsCleanAndDivergent(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	entry := next.Entries[1]
	local := filepath.Join(f.dest, entry.Path)
	opened, err := os.OpenFile(local, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer opened.Close()
	added := microsoftPinCopyEntry{Path: "Sub/Added.txt", ID: "added", Parent: entry.Parent, Version: `"v1"`, Size: 3}
	collision := microsoftPinCopyEntry{Path: "Sub/Local.txt", ID: "collision", Parent: entry.Parent, Version: `"v1"`, Size: 3}
	next.Entries = append(next.Entries, added, collision)
	if err := os.WriteFile(filepath.Join(f.dest, collision.Path), []byte("new local work"), 0o600); err != nil {
		t.Fatal(err)
	}
	calls := map[string]int{}
	var summary microsoftPinPassSummary
	pass := func() error {
		return microsoftPinReconcile(t.Context(), live, state, j, &summary, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) {
				calls[item.id]++
				return microsoftPinTestBytes("xyz", w)
			}, nil)

	}
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	if _, err := opened.WriteString("late edit through the old inode"); err != nil {
		t.Fatal(err)
	}
	common, err := microsoftPinReadRefresh(state, microsoftPinCommonName(entry.ID), j.Nonce)
	if err != nil || common.Entry != entry {
		t.Fatal(common, err)
	}
	microsoftPinTestAssertBytes(t, filepath.Join(f.state, common.retainedName()), "late edit through the old inode")
	microsoftPinTestAssertBytes(t, local, "xyz")
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, added.Path), "xyz")
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, collision.Path), "new local work")
	if err := os.WriteFile(local, []byte("independent edit"), 0o600); err != nil {
		t.Fatal(err)
	}
	// Even with an empty cloud delta, the edit is kept separately and
	// the unchanged cloud version is restored at its original path.
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, local, "xyz")
	recovery, err := microsoftPinRetainedCopies(t.Context(), state, j.Nonce, true)
	if err != nil || len(recovery) != 2 {
		t.Fatal(recovery, err)
	}
	if summary.Separate != 1 || len(summary.SeparateFiles) != 1 || summary.SeparateFiles[0].Name != common.retainedName() {
		t.Fatalf("pass did not disclose the late edit to the retained inode: %+v", summary)
	}
	got := map[string]bool{}
	for _, copy := range recovery {
		if copy.Path != entry.Path || !copy.Changed {
			t.Fatal(copy)
		}
		data, err := os.ReadFile(filepath.Join(f.state, copy.Name))
		if err != nil {
			t.Fatal(err)
		}
		got[string(data)] = true
	}
	if !got["independent edit"] || !got["late edit through the old inode"] {
		t.Fatal(got)
	}
	if calls[entry.ID] != 2 || calls[added.ID] != 1 || calls[collision.ID] != 0 {
		t.Fatal(calls)
	}
	if err := os.Remove(local); err != nil {
		t.Fatal(err)
	}
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, local, "xyz")
	if calls[entry.ID] != 3 {
		t.Fatal(calls)
	}
}

func TestMicrosoftPinReportsCompletedObservationWhenStructureBlocksPass(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	next.Entries = append(next.Entries, microsoftPinCopyEntry{Path: "Reports", ID: "reports", Parent: j.Folder})
	if err := os.WriteFile(filepath.Join(f.dest, "Reports"), []byte("local"), 0600); err != nil {
		t.Fatal(err)
	}
	var summary microsoftPinPassSummary
	err := microsoftPinReconcile(t.Context(), live, state, j, &summary, func(context.Context) (microsoftPinObservation, error) { return next, nil },
		microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, _ microsoftPinItem, w io.Writer) ([32]byte, error) {
			return microsoftPinTestBytes("xyz", w)
		}, nil)
	if !errors.Is(err, errMicrosoftPinStructurePending) || !summary.complete || len(summary.PendingFiles) < 1 || summary.PendingFiles[0] != (microsoftPinPendingFile{"Reports", "blocked"}) {
		t.Fatalf("completed observation did not identify structural blocker: %+v, %v", summary, err)
	}
}

func TestMicrosoftPinRefreshAdmissionAndEditDuringDownload(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	entry := next.Entries[1]
	local := filepath.Join(f.dest, entry.Path)
	pass := func(space func() (uint64, uint64, error), dl func(microsoftPinItem, io.Writer) ([32]byte, error)) error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, space, func(_ context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) { return dl(item, w) }, nil)

	}
	orphan := filepath.Join(f.state, microsoftPinRefreshPayload)
	if err := os.WriteFile(orphan, []byte("unpublished"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := pass(func() (uint64, uint64, error) {
		if _, err := os.Lstat(orphan); !errors.Is(err, os.ErrNotExist) {
			t.Fatal("space read before reclaiming unpublished payload", err)
		}
		return 4096, 4096, nil
	}, func(_ microsoftPinItem, _ io.Writer) ([32]byte, error) {
		t.Fatal("download attempted with insufficient room")
		return [32]byte{}, nil
	}); !errors.Is(err, errMicrosoftPinRoom) {
		t.Fatal(err)
	}
	if err := pass(microsoftPinTestRoom, func(_ microsoftPinItem, w io.Writer) ([32]byte, error) {
		_, _ = io.WriteString(w, "x")
		return [32]byte{}, unix.EDQUOT
	}); !errors.Is(err, unix.EDQUOT) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, local, "abc")
	if _, err := os.Lstat(filepath.Join(f.state, microsoftPinRefreshPayload)); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("partial file left a name", err)
	}
	if err := pass(microsoftPinTestRoom, func(_ microsoftPinItem, w io.Writer) ([32]byte, error) {
		if err := os.WriteFile(local, []byte("edited while downloading"), 0o600); err != nil {
			t.Fatal(err)
		}
		return microsoftPinTestBytes("xyz", w)
	}); err != nil {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, local, "edited while downloading")
	if _, err := microsoftPinReadRefresh(state, microsoftPinCommonName(entry.ID), j.Nonce); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("racing edit advanced common version", err)
	}
}

func TestMicrosoftPinRefreshRecovery(t *testing.T) {
	for _, point := range []string{"unpublished", "newer-observation", "local-edit", "exchange", "retained", "no-replace", "name-collision", "parent-moved-before", "parent-moved-after"} {
		t.Run(point, func(t *testing.T) {
			f, live, state, j, next := microsoftPinTestRefresh(t)
			entry := next.Entries[1]
			local := filepath.Join(f.dest, entry.Path)
			create := point == "no-replace" || point == "name-collision"
			if create {
				if err := os.Remove(local); err != nil {
					t.Fatal(err)
				}
			}
			parent, name, closeParent, err := microsoftPinParent(live, entry.Path)
			if err != nil {
				t.Fatal(err)
			}
			defer closeParent()
			var st unix.Stat_t
			if err := unix.Fstat(parent, &st); err != nil {
				t.Fatal(err)
			}
			digest := sha256.Sum256([]byte("abc"))
			r, err := microsoftPinRefreshStage(t.Context(), state, microsoftPinRefresh{Pin: j.Nonce, Entry: entry, Exchange: !create,
				BeforeSize: 3, BeforeDigest: hex.EncodeToString(digest[:]), ParentInode: st.Ino}, func(_ microsoftPinItem, w io.Writer) ([32]byte, error) {
				return microsoftPinTestBytes("xyz", w)
			})
			if err != nil {
				t.Fatal(err)
			}
			switch point {
			case "exchange", "retained", "no-replace", "parent-moved-after":
				flags := uint(unix.RENAME_EXCHANGE)
				if create {
					flags = unix.RENAME_NOREPLACE
				} else if err := microsoftPinIndexRetained(state, r); err != nil {
					t.Fatal(err)
				}
				if err := unix.Renameat2(state, microsoftPinRefreshPayload, parent, name, flags); err != nil {
					t.Fatal(err)
				}
				if point == "retained" {
					if err := unix.Renameat(state, microsoftPinRefreshPayload, state, r.retainedName()); err != nil {
						t.Fatal(err)
					}
				}
			case "local-edit", "name-collision":
				if err := os.WriteFile(local, []byte("local edit"), 0o600); err != nil {
					t.Fatal(err)
				}
			}
			if point == "parent-moved-before" || point == "parent-moved-after" {
				moved := filepath.Join(f.dest, "Renamed")
				if err := os.Rename(filepath.Dir(local), moved); err != nil {
					t.Fatal(err)
				}
				local = filepath.Join(moved, name)
			}
			r, err = microsoftPinReadRefresh(state, microsoftPinRefreshIntent, j.Nonce)
			if err != nil {
				t.Fatal(err)
			}
			if point == "unpublished" {
				if err := microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) {
					return microsoftPinObservation{}, errMicrosoftPinIncomplete
				}, microsoftPinTestAnchored, nil, nil, nil); !errors.Is(err, errMicrosoftPinIncomplete) {
					t.Fatal(err)
				}
				microsoftPinTestAssertBytes(t, local, "abc")
				if pending, err := microsoftPinReadRefresh(state, microsoftPinRefreshIntent, j.Nonce); err != nil || pending != r {
					t.Fatal("unavailable observation lost pending work", err)
				}
			}
			if point == "exchange" || point == "retained" || point == "no-replace" || point == "parent-moved-after" {
				// Crash recovery must close the landed rename before a failed
				// observation and without admission or another transfer.
				if err := microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) {
					return microsoftPinObservation{}, errMicrosoftPinRoom
				}, microsoftPinTestAnchored, nil, nil, nil); !errors.Is(err, errMicrosoftPinRoom) {
					t.Fatal(err)
				}
			} else if err := microsoftPinFinishRefresh(t.Context(), live, state, r, point != "newer-observation", microsoftPinTestAnchored); err != nil {
				t.Fatal(err)
			}
			if _, err := microsoftPinReadRefresh(state, microsoftPinRefreshIntent, j.Nonce); !errors.Is(err, os.ErrNotExist) {
				t.Fatal("intent still present", err)
			}
			common, err := microsoftPinReadRefresh(state, r.commonName(), j.Nonce)
			switch point {
			case "local-edit", "name-collision", "newer-observation", "parent-moved-before":
				if !errors.Is(err, os.ErrNotExist) {
					t.Fatal("abandoned publication advanced common version", err)
				}
				want := "local edit"
				if point == "newer-observation" || point == "parent-moved-before" {
					want = "abc"
				}
				microsoftPinTestAssertBytes(t, local, want)
			default:
				if err != nil || common != r {
					t.Fatal(common, err)
				}
				microsoftPinTestAssertBytes(t, local, "xyz")
				if !create {
					microsoftPinTestAssertBytes(t, filepath.Join(f.state, r.retainedName()), "abc")
				}
			}
		})
	}
}
