//go:build linux

package provision

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/user"
	"path/filepath"
	"testing"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func ruleStoreFixture(t *testing.T) (rulesStore, string) {
	t.Helper()
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	// Use a trusted ancestor, not the world-writable system temp directory.
	base, err := os.MkdirTemp(u.HomeDir, "site-rules-test-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(base) })
	for _, d := range []string{"broker", "opt", "host"} {
		if err := os.Mkdir(filepath.Join(base, d), 0700); err != nil {
			t.Fatal(err)
		}
	}
	return rulesStore{privateDir: filepath.Join(base, "broker"), publicPath: filepath.Join(base, "opt", "site-rules.json"), owner: uint32(os.Geteuid())}, filepath.Join(base, "host")
}

func lockRules(t *testing.T, path string, owner uint32) int {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	fd, err := hostLock(ctx, path, owner)
	if err != nil {
		t.Fatal(err)
	}
	return fd
}

func scheduleRules(value int) siterules.Declarations {
	d := siterules.EmptyDeclarations()
	d.Entries = append(d.Entries, siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.ScheduledRuns}, Value: fmt.Appendf(nil, "%d", value)})
	return d
}

func readRuleSnapshot(t *testing.T, s rulesStore, revision uint64) []byte {
	t.Helper()
	b, err := os.ReadFile(s.publicPath)
	if err != nil {
		t.Fatal(err)
	}
	snap, err := siterules.ParseSnapshot(b)
	if err != nil || snap.Revision != revision {
		t.Fatalf("%s: %v; want revision %d", b, err, revision)
	}
	return b
}

func TestSiteRulesApplyPreservesBrowserBytesAndUnlocks(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	ctx := context.Background()
	empty := siterules.EmptyDeclarations()
	if p, err := s.project(empty); err != nil || p.Revision != 0 {
		t.Fatalf("%+v %v", p, err)
	}
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	first := readRuleSnapshot(t, s, 1)
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(first, readRuleSnapshot(t, s, 1)) {
		t.Fatal("no-op rewrote snapshot")
	}
	for path, mode := range map[string]os.FileMode{s.publicPath: 0644, filepath.Join(s.privateDir, rulesRecord): 0600} {
		st, err := os.Stat(path)
		if err != nil || st.Mode().Perm() != mode {
			t.Fatalf("%s: %v %v", path, st, err)
		}
	}

	// Exercise the common publisher as the later broker writer will, without
	// enabling a browser mutation route for rows not yet read live.
	browser := []byte("{ \n \"entries\" : [{\"at\": \"2026-01-02T03:04:05Z\", \"by\": \"123456\", \"value\": 7, \"for\":\"everyone\", \"id\":\"scheduled_runs\"}], \"version\": 1 }")
	private, public, err := s.open(false)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(private)
	defer unix.Close(public)
	if err := s.commit(private, public, empty, browser, 2, nil); err != nil {
		t.Fatal(err)
	}
	decl := scheduleRules(9)
	if err := s.publish(ctx, decl); err != nil {
		t.Fatal(err)
	}
	readRuleSnapshot(t, s, 3)
	p, err := s.project(empty)
	if err != nil || p.Revision != 3 || len(p.Unlocks) != 1 || p.Unlocks[0].ID != siterules.ScheduledRuns {
		t.Fatalf("%+v %v", p, err)
	}
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	out := readRuleSnapshot(t, s, 4)
	if !bytes.Contains(out, []byte(`"id":"scheduled_runs","value":7,"source":"browser"`)) || bytes.Contains(out, []byte(`"by"`)) || bytes.Contains(out, []byte(`"at"`)) || bytes.Contains(out, []byte("123456")) {
		t.Fatalf("public: %s", out)
	}
	r, err := readRulesRecord(private, rulesRecord, s.owner)
	if err != nil || !bytes.Equal(r.browserBytes, browser) {
		t.Fatalf("browser section changed: %+v %v", r, err)
	}
}

func TestMicrosoftSiteRuleDeclarationShadowsAndRestoresBrowserChoice(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	ctx := t.Context()
	empty := siterules.EmptyDeclarations()
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	key := siterules.Key{For: siterules.Everyone, ID: siterules.MicrosoftMaxLevel}
	read := siterules.Edit{Revision: 1, Key: key, Value: json.RawMessage(`"read"`)}
	if _, err := s.editRule(ctx, read, "42", time.Now()); err != nil {
		t.Fatal(err)
	}
	decl := siterules.Declarations{Version: 1, Entries: []siterules.Entry{{Key: key, Value: json.RawMessage(`"off"`)}}}
	if err := s.publish(ctx, decl); err != nil {
		t.Fatal(err)
	}
	assert := func(revision uint64, want siterules.MicrosoftLevel, source siterules.Source) {
		t.Helper()
		snap, err := siterules.ParseSnapshot(readRuleSnapshot(t, s, revision))
		got, from, readErr := siterules.Value[siterules.MicrosoftLevel](snap, key.ID)
		if err != nil || readErr != nil || got != want || from != source {
			t.Fatalf("revision %d: %s (%s): %v %v", revision, got, from, err, readErr)
		}
	}
	assert(3, siterules.MicrosoftOff, siterules.Declared)
	if _, err := s.editRule(ctx, siterules.Edit{Revision: 3, Key: key}, "42", time.Now()); !errors.Is(err, siterules.ErrDeclared) {
		t.Fatalf("reset a declaration: %v", err)
	}
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	assert(4, siterules.MicrosoftRead, siterules.FromBrowser)
	if _, err := s.editRule(ctx, siterules.Edit{Revision: 4, Key: key}, "42", time.Now()); err != nil {
		t.Fatal(err)
	}
	assert(5, siterules.MicrosoftFull, siterules.Default)
}

func TestSiteRulesRecoveryAtPublicationBoundaries(t *testing.T) {
	for _, step := range []string{"first-pending", "private-partial", "private-staged", "public-partial", "public-renamed", "private-finalized"} {
		t.Run(step, func(t *testing.T) {
			s, lock := ruleStoreFixture(t)
			defer unix.Close(lockRules(t, lock, s.owner))
			ctx := context.Background()
			empty, decl := siterules.EmptyDeclarations(), scheduleRules(2)
			rev := uint64(1)
			if step != "first-pending" {
				if err := s.publish(ctx, empty); err != nil {
					t.Fatal(err)
				}
				rev = 2
			}
			private, public, err := s.open(false)
			if err != nil {
				t.Fatal(err)
			}
			defer unix.Close(private)
			defer unix.Close(public)
			if step == "private-partial" {
				if err := writeNew(private, rulesPending+".next", []byte("{")); err != nil {
					t.Fatal(err)
				}
			} else if err := stageRules(private, decl, marshal(siterules.EmptyBrowser()), rev, nil); err != nil {
				t.Fatal(err)
			}
			if step == "public-partial" {
				if err := writeNew(public, rulesPublicStage, []byte("{")); err != nil {
					t.Fatal(err)
				}
			}
			if step == "public-renamed" || step == "private-finalized" {
				candidate, err := readRulesRecord(private, rulesPending, s.owner)
				if err != nil {
					t.Fatal(err)
				}
				if err := publishRootFile(public, rulesPublicStage, filepath.Base(s.publicPath), marshal(candidate.snapshot)); err != nil {
					t.Fatal(err)
				}
				readRuleSnapshot(t, s, rev)
				if step == "private-finalized" {
					if err := finalizeRules(private); err != nil {
						t.Fatal(err)
					}
				}
			} else if step != "first-pending" {
				readRuleSnapshot(t, s, 1)
			}
			if err := s.publish(ctx, decl); err != nil {
				t.Fatal(err)
			}
			readRuleSnapshot(t, s, rev)
			if !absent(private, rulesPending) || !absent(private, rulesPending+".next") || !absent(public, rulesPublicStage) {
				t.Fatal("unfinished publication")
			}
		})
	}
}

func TestSiteRulesRepairDoesNotAcceptSkewOrUnsafeSnapshot(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	empty := siterules.EmptyDeclarations()
	apply := func() error { return s.publish(context.Background(), empty) }
	if err := apply(); err != nil {
		t.Fatal(err)
	}
	b := readRuleSnapshot(t, s, 1)
	if err := os.Chmod(s.publicPath, 0600); err != nil {
		t.Fatal(err)
	}
	if err := apply(); err != nil {
		t.Fatal(err)
	}
	if info, err := os.Stat(s.publicPath); err != nil || info.Mode().Perm() != 0644 {
		t.Fatalf("unchanged facts left private: %v %v", info, err)
	}
	readRuleSnapshot(t, s, 1)
	if fd, err := trustedParentSearch(s.publicPath, s.owner, true); err == nil {
		unix.Close(fd)
		t.Fatal("accepted a non-traversable public directory")
	}
	if err := os.Remove(s.publicPath); err != nil {
		t.Fatal(err)
	}
	if err := apply(); err != nil {
		t.Fatal(err)
	}
	readRuleSnapshot(t, s, 1)
	if err := os.WriteFile(s.publicPath, []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := apply(); err != nil {
		t.Fatal(err)
	}
	readRuleSnapshot(t, s, 1)
	if err := os.WriteFile(s.publicPath, bytes.Replace(b, []byte(`"version":1`), []byte(`"version":2`), 1), 0600); err != nil {
		t.Fatal(err)
	}
	if err := apply(); !errors.Is(err, siterules.ErrUnavailable) {
		t.Fatal(err)
	}
	if err := os.Remove(s.publicPath); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(s.privateDir, rulesRecord), s.publicPath); err != nil {
		t.Fatal(err)
	}
	if err := apply(); err == nil {
		t.Fatal("accepted symlink")
	}
	if st, err := os.Lstat(s.publicPath); err != nil || st.Mode()&os.ModeSymlink == 0 {
		t.Fatalf("rewrote unsafe file: %v %v", st, err)
	}
}

// Keep this on-disk fixture independent of the current catalog. Adding a
// row must not leave the previous writer's record permanently unplannable.
func TestSiteRulesOriginalCatalogCanStillBeApplied(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	const record = `{"version":1,"revision":4,"declared":{"version":1,"entries":[]},"browser":{"version":1,"entries":[{"for":"everyone","id":"scheduled_runs","value":0,"by":"123","at":"2026-01-02T03:04:05Z"}]}}`
	const snapshot = `{"version":1,"revision":4,"entries":[{"for":"everyone","id":"editor.extensions","value":"gallery","source":"default"},{"for":"everyone","id":"public_links","value":0,"source":"default"},{"for":"everyone","id":"scheduled_runs","value":0,"source":"browser"}]}`
	if err := os.WriteFile(filepath.Join(s.privateDir, rulesRecord), []byte(record), 0600); err != nil {
		t.Fatal(err)
	}
	public, err := trustedParent(s.publicPath, s.owner)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(public)
	if err := publishRootFile(public, rulesPublicStage, filepath.Base(s.publicPath), []byte(snapshot)); err != nil {
		t.Fatal(err)
	}
	decl := siterules.EmptyDeclarations()
	if _, err := siterules.ParseSnapshot([]byte(snapshot)); err == nil {
		t.Fatal("runtime accepted the old catalog without an offer limit")
	}
	if p, err := s.project(decl); err != nil || p.Revision != 4 {
		t.Fatalf("cannot plan against the original v1 catalog: %+v %v", p, err)
	}
	if _, err := s.editText(t.Context(), SiteTextEdit{4, "Synthetic guidance."}, "42", time.Now()); !errors.Is(err, siterules.ErrUnavailable) {
		t.Fatalf("browser edit bypassed operator catalog migration: %v", err)
	}
	// Simulate staging the new catalog and crashing before activating it.
	private, err := privateDir(s.privateDir, s.owner)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(private)
	var old struct{ Browser json.RawMessage }
	if err := json.Unmarshal([]byte(record), &old); err != nil {
		t.Fatal(err)
	}
	if err := stageRules(private, decl, old.Browser, 5, nil); err != nil {
		t.Fatal(err)
	}
	if err := s.publish(context.Background(), decl); err != nil {
		t.Fatal(err)
	}
	out, err := os.ReadFile(s.publicPath)
	if err != nil {
		t.Fatal(err)
	}
	observed, err := siterules.ParseSnapshot(out)
	if err != nil || observed.Revision != 5 {
		t.Fatalf("did not advance the original revision: %s (%v)", out, err)
	}
	if limit, err := observed.FileOfferLimit(); err != nil || limit != 512<<20 {
		t.Fatalf("migrated limit: %d %v", limit, err)
	}
	if r, err := readRulesRecord(private, rulesRecord, s.owner); err != nil || r == nil || !bytes.Equal(r.browserBytes, old.Browser) {
		t.Fatalf("migration lost original browser bytes: %+v %v", r, err)
	}
	for _, f := range observed.Entries {
		if f.ID == siterules.ScheduledRuns && string(f.Value) == "0" && f.Source == siterules.FromBrowser {
			return
		}
	}
	t.Fatalf("lost browser choice: %s", out)
}

func TestSiteRulesAmbiguousPendingPublicationKeepsBothRecords(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	defer unix.Close(lockRules(t, lock, s.owner))
	ctx := context.Background()
	empty := siterules.EmptyDeclarations()
	if err := s.publish(ctx, empty); err != nil {
		t.Fatal(err)
	}
	private, public, err := s.open(false)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(private)
	defer unix.Close(public)
	browser := []byte(`{"version":1,"entries":[{"for":"everyone","id":"scheduled_runs","value":0,"by":"123","at":"2026-01-02T03:04:05Z"}]}`)
	if err := stageRules(private, empty, browser, 2, nil); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(s.publicPath); err != nil {
		t.Fatal(err)
	}
	if err := s.publish(ctx, empty); !errors.Is(err, siterules.ErrUnavailable) {
		t.Fatalf("ambiguous publication was accepted: %v", err)
	}
	pending, err := readRulesRecord(private, rulesPending, s.owner)
	if err != nil || pending == nil || !bytes.Equal(pending.browserBytes, browser) {
		t.Fatalf("pending choice lost: %+v %v", pending, err)
	}
	current, err := readRulesRecord(private, rulesRecord, s.owner)
	if err != nil || current == nil || current.snapshot.Revision != 1 {
		t.Fatalf("committed revision lost: %+v %v", current, err)
	}
	if !absent(public, filepath.Base(s.publicPath)) {
		t.Fatal("an ambiguous public snapshot was republished")
	}
}

func TestSiteRulesConcurrentWriterUsesHostOperationLock(t *testing.T) {
	s, lock := ruleStoreFixture(t)
	ctx := context.Background()
	const writers = 8
	start, results := make(chan struct{}), make(chan error, writers)
	fd := lockRules(t, lock, s.owner)
	if err := s.publish(ctx, siterules.EmptyDeclarations()); err != nil {
		unix.Close(fd)
		t.Fatal(err)
	}
	short, cancel := context.WithTimeout(ctx, 20*time.Millisecond)
	defer cancel()
	if other, err := hostLock(short, lock, s.owner); err == nil {
		unix.Close(other)
		unix.Close(fd)
		t.Fatal("competing writer was not excluded")
	}
	for i := 1; i <= writers; i++ {
		go func(value int) {
			<-start
			limit, cancel := context.WithTimeout(ctx, 5*time.Second)
			defer cancel()
			writer, err := hostLock(limit, lock, s.owner)
			if err == nil {
				err = s.publish(limit, scheduleRules(value))
				_ = unix.Close(writer)
			}
			results <- err
		}(i)
	}
	close(start)
	unix.Close(fd)
	for range writers {
		if err := <-results; err != nil {
			t.Error(err)
		}
	}
	readRuleSnapshot(t, s, writers+1)
}
