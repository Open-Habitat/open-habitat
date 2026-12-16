package integrations

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestMicrosoftPinCreateRecoversLostReplyAndPreservesLaterEdit(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	next.Entries[1] = j.Entries[1]
	p := "New.txt"
	local := filepath.Join(f.dest, p)
	if err := os.WriteFile(local, []byte("new"), 0o644); err != nil {
		t.Fatal(err)
	}
	calls := 0
	sent := func(_ context.Context, c microsoftPinCreation, r io.Reader, beforeSend func() error) (microsoftPinCopyEntry, error) {
		calls++
		if c.Path != p || c.Parent != j.Folder {
			t.Fatal(c)
		}
		if err := beforeSend(); err != nil {
			return microsoftPinCopyEntry{}, err
		}
		data, err := io.ReadAll(r)
		if err != nil || string(data) != "new" {
			t.Fatal(string(data), err)
		}
		if err := os.WriteFile(local, []byte("more edits"), 0o644); err != nil {
			t.Fatal(err)
		}
		return microsoftPinCopyEntry{}, errors.New("reply lost")
	}
	remote := "other"
	reads := 0
	pass := func() error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) {
				if item.id != "created" {
					t.Fatal(item)
				}
				reads++
				return microsoftPinTestBytes(remote, w)
			}, sent)

	}
	for range 2 {
		if err := pass(); !errors.Is(err, errMicrosoftPinCreateUncertain) {
			t.Fatal(err)
		}
	}
	added := microsoftPinCopyEntry{Path: p, ID: "created", Parent: j.Folder, Version: `"v1"`, Size: 3}
	next.Entries = append(next.Entries, added)
	remote = "bad" // same size and name, wrong contents
	if err := pass(); !errors.Is(err, errMicrosoftPinCreateUncertain) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, local, "more edits")
	if err := pass(); !errors.Is(err, errMicrosoftPinCreateUncertain) || reads != 1 {
		t.Fatal(err, reads)
	}
	remote = "new"
	added.Version = `"v2"`
	next.Entries[len(next.Entries)-1] = added
	if err := pass(); err != nil {
		t.Fatal(err)
	}
	if calls != 1 {
		t.Fatal("resent an uncertain create", calls)
	}
	saved, err := microsoftPinReadCreation(state, microsoftPinCreatedName(p), j.Nonce)
	if err != nil || saved.entry() != added {
		t.Fatal(saved, err)
	}
	microsoftPinTestAssertBytes(t, local, "new")
	copies, err := microsoftPinRetainedCopies(t.Context(), state, j.Nonce, true)
	if err != nil || len(copies) != 1 || !copies[0].Changed {
		t.Fatal(copies, err)
	}
	microsoftPinTestAssertBytes(t, filepath.Join(f.state, copies[0].Name), "more edits")
	next.Entries = next.Entries[:len(next.Entries)-1]
	if err := pass(); err != nil || calls != 1 {
		t.Fatal("recreated a removed cloud item", calls, err)
	}
}

func TestMicrosoftPinCreateSkipsPreCommitFailureAndReadsBackSuccess(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	next.Entries[1] = j.Entries[1]
	for _, name := range []string{"A.txt", "B.txt"} {
		if err := os.WriteFile(filepath.Join(f.dest, name), []byte("new"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	var sent []string
	err := microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
		microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, item microsoftPinItem, w io.Writer) ([32]byte, error) {
			if item.id != "B" {
				t.Fatal(item)
			}
			return microsoftPinTestBytes("new", w)
		}, func(_ context.Context, c microsoftPinCreation, _ io.Reader, commit func() error) (microsoftPinCopyEntry, error) {
			sent = append(sent, c.Path)
			if c.Path == "A.txt" {
				return microsoftPinCopyEntry{}, errMicrosoftPinIncomplete
			}
			if err := commit(); err != nil {
				return microsoftPinCopyEntry{}, err
			}
			e := c.entry()
			e.ID, e.Version = "B", `"current"`
			return e, nil
		})

	if !errors.Is(err, errMicrosoftPinIncomplete) || strings.Join(sent, ",") != "A.txt,B.txt" {
		t.Fatal(err, sent)
	}
	if c, err := microsoftPinReadCreation(state, microsoftPinCreatedName("B.txt"), j.Nonce); err != nil || c.ID != "B" {
		t.Fatal(c, err)
	}
	if _, err := microsoftPinReadAt(state, microsoftPinCreateIntent); !errors.Is(err, os.ErrNotExist) {
		t.Fatal(err)
	}
}

func TestMicrosoftPinCreateRejectsUnknownParentAndNameCollision(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	next.Entries[1] = j.Entries[1]
	next.Entries = append(next.Entries, microsoftPinCopyEntry{Path: "Remote.txt", ID: "remote", Parent: j.Folder, Version: `"v1"`, Size: 3})
	if err := os.Mkdir(filepath.Join(f.dest, "UserFolder"), 0o700); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{"remote.txt", "UserFolder/New.txt", "Sub/Nested.txt", "~$OfficeLock.docx", ".#Draft.txt", ".Draft.txt.swp", ".Draft.txt.swo", ".swp", "Clash.txt", "clash.txt", ".config", ".diagram.svg", "work.tmp", "audio.swp"} {
		if err := os.WriteFile(filepath.Join(f.dest, p), []byte("new"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Symlink(filepath.Join(f.dest, "Sub"), filepath.Join(f.dest, "link")); err != nil {
		t.Fatal(err)
	}
	if err := unix.Mkfifo(filepath.Join(f.dest, "pipe"), 0o600); err != nil {
		t.Fatal(err)
	}
	local, err := microsoftPinScanLocal(t.Context(), live)
	if err != nil || len(local.Blocked) != 4 {
		t.Fatal(local, err)
	}
	for _, name := range []string{"~$OfficeLock.docx", ".#Draft.txt", ".Draft.txt.swp", ".Draft.txt.swo", ".swp"} {
		if _, ok := local.Files[name]; !ok {
			t.Fatalf("editor artifact disappeared from the recovery scan: %s", name)
		}
	}
	candidates, err := microsoftPinCreateCandidates(state, j, next, local)
	var eligible []string
	for _, c := range candidates {
		eligible = append(eligible, c.Path)
	}
	if err != nil || strings.Join(eligible, ",") != ".config,.diagram.svg,audio.swp,work.tmp" {
		t.Fatal(eligible, err)
	}
	if _, err := microsoftPinHashLocal(t.Context(), live, "remote.txt", new(uint64), nil); !errors.Is(err, errMicrosoftPinScanLimit) {
		t.Fatal(err)
	}
}

func TestMicrosoftPinCreateRacingSourceRetriesWithoutSending(t *testing.T) {
	for _, change := range []string{"unlink", "edit"} {
		t.Run(change, func(t *testing.T) {
			f, live, state, j, next := microsoftPinTestRefresh(t)
			name := filepath.Join(f.dest, "New.txt")
			if err := os.WriteFile(name, []byte("old"), 0o600); err != nil {
				t.Fatal(err)
			}
			local, err := microsoftPinScanLocal(t.Context(), live)
			if err != nil {
				t.Fatal(err)
			}
			candidates, err := microsoftPinCreateCandidates(state, j, next, local)
			if err != nil || len(candidates) != 1 {
				t.Fatal(candidates, err)
			}
			err = microsoftPinStageCreation(t.Context(), live, state, candidates[0], microsoftPinTestAnchored, func() (uint64, uint64, error) {
				if change == "unlink" {
					err = os.Remove(name)
				} else {
					err = os.WriteFile(name, []byte("edit"), 0o600)
				}
				if err != nil {
					t.Fatal(err)
				}
				return microsoftPinTestRoom()
			}, func(context.Context, microsoftPinCreation, io.Reader, func() error) (microsoftPinCopyEntry, error) {
				t.Fatal("an invalid snapshot reached the native sender")
				return microsoftPinCopyEntry{}, nil
			}, nil)
			if delay, _ := microsoftPinObserveDelay(err, time.Minute); !errors.Is(err, errMicrosoftPinIncomplete) || delay == 0 {
				t.Fatal(err, delay)
			}
			if _, err := os.Stat(filepath.Join(f.state, microsoftPinCreateIntent)); !errors.Is(err, os.ErrNotExist) {
				t.Fatal(err)
			}
		})
	}
}

func TestMicrosoftPinRetentionLimitDoesNotDiscardOpenFile(t *testing.T) {
	f, live, state, j, next := microsoftPinTestRefresh(t)
	local := filepath.Join(f.dest, next.Entries[1].Path)
	opened, err := os.OpenFile(local, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer opened.Close()
	value := "abc"
	pass := func() error {
		return microsoftPinReconcile(t.Context(), live, state, j, nil, func(context.Context) (microsoftPinObservation, error) { return next, nil },
			microsoftPinTestAnchored, microsoftPinTestRoom, func(_ context.Context, _ microsoftPinItem, w io.Writer) ([32]byte, error) {
				return microsoftPinTestBytes(value, w)
			}, nil)

	}
	for i := range microsoftPinRetainedLimit {
		next.Entries[1].Version = strings.Repeat("v", i+2)
		if err := pass(); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := opened.WriteString("late edit at capacity"); err != nil {
		t.Fatal(err)
	}
	next.Entries[1].Version = `"overflow"`
	next.Entries = append(next.Entries, microsoftPinCopyEntry{Path: "Remote.txt", ID: "new", Parent: j.Folder, Version: `"v1"`, Size: 3})
	if err := pass(); !errors.Is(err, errMicrosoftPinRetainedFull) {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, "Remote.txt"), "abc")
	copies, err := microsoftPinRetainedCopies(t.Context(), state, j.Nonce, true)
	if err != nil || len(copies) != microsoftPinRetainedLimit {
		t.Fatal(len(copies), err)
	}
	for _, c := range copies {
		if c.Changed {
			microsoftPinTestAssertBytes(t, filepath.Join(f.state, c.Name), "late edit at capacity")
			if err := os.Rename(filepath.Join(f.state, c.Name), filepath.Join(f.home, "Recovered.txt")); err != nil {
				t.Fatal(err)
			}
			if err := pass(); err != nil {
				t.Fatal(err)
			}
			return
		}
	}
	t.Fatal("late edit not reported")
}
