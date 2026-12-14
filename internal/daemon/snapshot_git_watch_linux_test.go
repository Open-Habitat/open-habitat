//go:build linux

package daemon

import (
	"encoding/binary"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"

	"golang.org/x/sys/unix"
)

func watchFixture(t *testing.T) (*factsHome, *gitWatch, Discovery, uint64) {
	t.Helper()
	f := newFactsHome(t)
	repo := filepath.Join(f.src, "repo")
	f.write(filepath.Join(repo, "a.txt"), "one\n")
	f.git(repo, "init", "-q")
	f.git(repo, "add", ".")
	f.git(repo, "commit", "-qm", "first")
	w := newGitWatch(t.Context())
	n := w.beginScan()
	d := scan(f.home, os.Geteuid(), unix.Openat2, false)
	if d.State != "present" || len(d.Entries) != 1 {
		t.Fatalf("fixture discovery: %+v", d)
	}
	w.reconcile(n, d)
	return f, w, d, n
}

func TestGitWatchOverlappingCatalogsKeepUnchangedFacts(t *testing.T) {
	f, w, d, first := watchFixture(t)
	entry := d.Entries[0]
	var observations atomic.Int32
	ask := func(n uint64) {
		w.facts(t.Context(), n, f.home, entry, "global", func() (gitFacts, bool) {
			observations.Add(1)
			return gitFacts{}, true
		})
	}
	ask(first)
	a, b := w.beginScan(), w.beginScan()
	// Both discoveries finish before either of the overlapping Git phases.
	w.reconcile(a, d)
	w.reconcile(b, d)
	done := make(chan struct{}, 2)
	for _, n := range []uint64{a, b} {
		go func() { ask(n); done <- struct{}{} }()
	}
	<-done
	<-done
	third := w.beginScan()
	w.reconcile(third, d)
	ask(third)
	if got := observations.Load(); got != 1 {
		t.Fatalf("unchanged workspace observed %d times, want 1", got)
	}

	// A queue overflow still invalidates facts even if the catalog matches.
	var event [unix.SizeofInotifyEvent]byte
	binary.NativeEndian.PutUint32(event[4:], unix.IN_Q_OVERFLOW)
	w.mu.Lock()
	w.applyLocked(event[:])
	w.mu.Unlock()
	ask(third)
	ask(third)
	if got := observations.Load(); got != 2 {
		t.Fatalf("after overflow: %d observations, want 2", got)
	}
}

func TestGitWatchOnlyReconcilesCurrentCompleteCatalog(t *testing.T) {
	f, w, d, first := watchFixture(t)
	entry := d.Entries[0]
	key := gitKey(entry)
	observe := func() (gitFacts, bool) { return gitFacts{}, true }
	w.facts(t.Context(), first, f.home, entry, "global", observe)
	registered := func(key gitRepoKey) bool {
		w.mu.Lock()
		defer w.mu.Unlock()
		return w.repos[key] != nil && len(w.repos[key].wds) > 0
	}
	stale, partial := w.beginScan(), w.beginScan()
	w.reconcile(partial, Discovery{State: "partial"})
	w.reconcile(stale, Discovery{State: "empty"})
	if !registered(key) {
		t.Fatal("partial or older catalog removed a live registration")
	}

	// Replace the directory under the same name without reusing its inode.
	if err := os.Rename(filepath.Join(f.src, entry.Name), filepath.Join(f.home, "old")); err != nil {
		t.Fatal(err)
	}
	repo := filepath.Join(f.src, entry.Name)
	f.write(filepath.Join(repo, "replacement"), "two\n")
	f.git(repo, "init", "-q")
	current := w.beginScan()
	d = scan(f.home, os.Geteuid(), unix.Openat2, false)
	w.reconcile(current, d)
	w.facts(t.Context(), current, f.home, d.Entries[0], "global", observe)
	// A delayed request can still observe, but cannot recreate the old key.
	w.facts(t.Context(), first, f.home, entry, "global", observe)
	w.mu.Lock()
	_, resurrected := w.repos[key]
	w.mu.Unlock()
	if resurrected || !registered(gitKey(d.Entries[0])) {
		t.Fatal("replacement did not exchange registrations")
	}
	if err := os.RemoveAll(repo); err != nil {
		t.Fatal(err)
	}
	w.reconcile(w.beginScan(), scan(f.home, os.Geteuid(), unix.Openat2, false))
	w.mu.Lock()
	defer w.mu.Unlock()
	if len(w.repos) != 0 || len(w.byWD) != 0 || w.total != 0 {
		t.Fatalf("orphaned Git watches: %d repos, %d descriptors, %d total", len(w.repos), len(w.byWD), w.total)
	}
}
