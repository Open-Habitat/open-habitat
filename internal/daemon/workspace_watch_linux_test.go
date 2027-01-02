//go:build linux

package daemon

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

func TestNativeWorkspaceWatchWaitsForCheckoutAndBatchesClones(t *testing.T) {
	g, remote, upstream, _ := newGitFixture(t)
	src := filepath.Join(g.home, "src")
	journal := newEventJournal()
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	startWorkspaceWatch(ctx, transport.Config{Home: g.home, UID: os.Geteuid()}, journal)

	// Hold a real clone while it checks out a large file, after refs exist
	// but before its index is installed. No clock guess controls the hold.
	g.commit(upstream, ".gitattributes", "large.bin filter=gate\n", "Choose filter")
	g.commit(upstream, "large.bin", strings.Repeat("a", 16<<20), "Add data")
	g.run(upstream, "push", "-q", "origin", "main")
	checkout := filepath.Join(src, "checkout")
	started, release := filepath.Join(g.home, "started"), filepath.Join(g.home, "release")
	cmd := exec.CommandContext(ctx, "/usr/bin/git", "-c", `filter.gate.smudge=touch "$GATE_STARTED"; while test ! -f "$GATE_RELEASE"; do sleep .02; done; cat`, "clone", "-q", remote, checkout)
	cmd.Env = append(append([]string{}, g.env...), "GATE_STARTED="+started, "GATE_RELEASE="+release)
	var output bytes.Buffer
	cmd.Stdout, cmd.Stderr = &output, &output
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() {
		put(t, release, "")
		if cmd.ProcessState == nil {
			_ = cmd.Wait()
		}
	}()
	for deadline := time.Now().Add(5 * time.Second); ; time.Sleep(10 * time.Millisecond) {
		if _, err := os.Stat(started); err == nil {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("git did not reach checkout")
		}
	}
	time.Sleep(2 * workspaceSettleDelay)
	if journal.nativeGeneration() != 0 || nativeWorkspaceListed(g.home, "checkout") {
		t.Fatal("an unfinished checkout announced itself as a workspace")
	}
	put(t, release, "")
	if err := cmd.Wait(); err != nil {
		t.Fatalf("clone: %v: %s", err, output.Bytes())
	}
	waitWorkspaceNotice(t, journal, 0)
	if !nativeWorkspaceListed(g.home, "checkout") {
		t.Fatal("the completed checkout did not become visible")
	}

	before := journal.nativeGeneration()
	for i := 0; i < 10; i++ {
		g.run(g.home, "clone", "-q", remote, filepath.Join(src, fmt.Sprintf("clone-%d", i)))
	}
	waitWorkspaceNotice(t, journal, before)
	time.Sleep(2 * workspaceSettleDelay)
	if got := journal.nativeGeneration() - before; got < 1 || got > 4 {
		t.Fatalf("ten clones sent %d invalidations, want a few", got)
	}
	for i := 0; i < 10; i++ {
		if !nativeWorkspaceListed(g.home, fmt.Sprintf("clone-%d", i)) {
			t.Fatalf("clone %d missing", i)
		}
	}
}

func TestNativeWorkspaceWatchUnbornRepositoriesAndInterruptedFetch(t *testing.T) {
	g, _, _, _ := newGitFixture(t)
	src := filepath.Join(g.home, "src")
	journal := newEventJournal()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cfg := transport.Config{Home: g.home, UID: os.Geteuid()}
	startWorkspaceWatch(ctx, cfg, journal)

	interrupted := filepath.Join(src, "interrupted")
	g.run(g.home, "init", "-q", "-b", "main", interrupted)
	g.run(interrupted, "remote", "add", "origin", "https://github.com/fixture/interrupted.git")
	g.run(interrupted, "config", "openhabitat.managedClone", "true")
	time.Sleep(2 * workspaceSettleDelay)
	if journal.nativeGeneration() != 0 || nativeWorkspaceListed(g.home, "interrupted") {
		t.Fatal("an unfinished Habitat clone was listed")
	}

	fresh := filepath.Join(src, "fresh")
	g.run(g.home, "init", "-q", "-b", "main", fresh)
	g.run(fresh, "remote", "add", "origin", "https://github.com/fixture/fresh.git")
	waitWorkspaceNotice(t, journal, 0)
	for _, discover := range []func(transport.Config) Discovery{Discover, DiscoverListing, discoverWorkspacePlaces} {
		found := false
		for _, ws := range discover(cfg).Entries {
			found = found || ws.Name == "fresh" && ws.Kind == "git_main_worktree"
		}
		if !found {
			t.Fatal("a native git init with a canonical remote is missing")
		}
	}

	before := journal.nativeGeneration()
	empty := filepath.Join(src, "empty")
	emptyRemote := filepath.Join(g.home, "empty.git")
	g.run(g.home, "init", "-q", "--bare", "-b", "main", emptyRemote)
	const forgeURL = "https://github.com/fixture/empty.git"
	g.run(g.home, "-c", "url."+emptyRemote+".insteadOf="+forgeURL, "clone", "-q", forgeURL, empty)
	mkdir(t, filepath.Join(src, "notes"))
	waitWorkspaceNotice(t, journal, before)
	for _, name := range []string{"empty", "notes"} {
		if !nativeWorkspaceListed(g.home, name) {
			t.Fatalf("%s is missing from workspaces", name)
		}
	}
	if nativeWorkspaceListed(g.home, "interrupted") {
		t.Fatal("an unrelated refresh should not expose an interrupted clone")
	}
	child, err := unix.Open(empty, unix.O_DIRECTORY|unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(child)
	if _, ok := interruptedCloneOwner(unix.Openat2, child, "empty"); ok {
		t.Fatal("an empty clone must not be offered as a removable interrupted clone")
	}
}

func TestNativeWorkspaceWatchRechecksVisibleFetchAfterInitializationGrace(t *testing.T) {
	g, remote, _, repo := newGitFixture(t)
	dest := filepath.Join(filepath.Dir(repo), "slow-fetch")
	journal := newEventJournal()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cfg := transport.Config{Home: g.home, UID: os.Geteuid()}
	startWorkspaceWatch(ctx, cfg, journal)

	// The same disk shape as an unmanaged clone while Git fetches.
	g.run(g.home, "init", "-q", "-b", "main", dest)
	g.run(dest, "remote", "add", "origin", remote)
	waitWorkspaceNotice(t, journal, 0)
	if !nativeWorkspaceListed(g.home, "slow-fetch") {
		t.Fatal("an ambiguous native destination disappeared from Workspaces")
	}
	time.Sleep(workspaceInitGrace + workspaceCloneProbe)
	before := journal.nativeGeneration()
	g.run(dest, "fetch", "-q", "origin", "main")
	g.run(dest, "checkout", "-q", "-B", "main", "FETCH_HEAD")
	waitWorkspaceNotice(t, journal, before)
}

func TestNativeWorkspaceWatchFindsFirstCloneInNewSourceDirectory(t *testing.T) {
	g, remote, _, repo := newGitFixture(t)
	src := filepath.Dir(repo)
	if err := os.RemoveAll(src); err != nil {
		t.Fatal(err)
	}
	journal := newEventJournal()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	startWorkspaceWatch(ctx, transport.Config{Home: g.home, UID: os.Geteuid()}, journal)

	g.run(g.home, "clone", "-q", "--no-checkout", remote, repo)
	finish := holdWorkspaceCheckout(t, g, repo)
	waitWorkspaceNotice(t, journal, 0) // src appeared, but checkout is not ready
	if nativeWorkspaceListed(g.home, filepath.Base(repo)) {
		t.Fatal("an unfinished checkout in a new source directory was listed")
	}
	before := journal.nativeGeneration()
	finish()
	waitWorkspaceNotice(t, journal, before)
	if !nativeWorkspaceListed(g.home, filepath.Base(repo)) {
		t.Fatal("first completed checkout missing")
	}
}

func TestNativeWorkspaceWatchTracksCloneStartedBeforeDaemon(t *testing.T) {
	g, remote, _, repo := newGitFixture(t)
	dest := filepath.Join(filepath.Dir(repo), "already-started")
	g.run(g.home, "clone", "-q", "--no-checkout", remote, dest)
	finish := holdWorkspaceCheckout(t, g, dest)
	journal := newEventJournal()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cfg := transport.Config{Home: g.home, UID: os.Geteuid()}
	startWorkspaceWatch(ctx, cfg, journal)
	if nativeWorkspaceListed(g.home, "already-started") {
		t.Fatal("an unfinished checkout at startup was listed")
	}
	// The heuristic covers listings only, not resolution by a known ID.
	for _, w := range Discover(cfg).Entries {
		if w.Name == "already-started" {
			finish()
			waitWorkspaceNotice(t, journal, 0)
			return
		}
	}
	t.Fatal("an indexless checkout became unresolvable")
}

func TestNativeWorkspaceWatchLetsGitInitializeDestination(t *testing.T) {
	g, remote, _, repo := newGitFixture(t)
	dest := filepath.Join(filepath.Dir(repo), "initializing")
	journal := newEventJournal()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	startWorkspaceWatch(ctx, transport.Config{Home: g.home, UID: os.Geteuid()}, journal)

	mkdir(t, dest)
	time.Sleep(workspaceSettleDelay + 350*time.Millisecond)
	g.run(g.home, "clone", "-q", "--no-checkout", remote, dest)
	finish := holdWorkspaceCheckout(t, g, dest)
	time.Sleep(workspaceCloneProbe)
	if journal.nativeGeneration() != 0 || nativeWorkspaceListed(g.home, "initializing") {
		t.Fatal("announced a destination whose Git configuration took longer than the first batch")
	}
	finish()
	waitWorkspaceNotice(t, journal, 0)
}

// Model the checkout lock separately from a complete clone --no-checkout.
// The filter-gated test above checks that real Git holds this lock.
func holdWorkspaceCheckout(t *testing.T, g *gitFixture, dest string) func() {
	t.Helper()
	lock := filepath.Join(dest, ".git", "index.lock")
	put(t, lock, "")
	return func() {
		t.Helper()
		if err := os.Remove(lock); err != nil {
			t.Fatal(err)
		}
		g.run(dest, "reset", "-q", "--hard", "HEAD")
	}
}

func nativeWorkspaceListed(home, name string) bool {
	for _, w := range DiscoverListing(transport.Config{Home: home, UID: os.Geteuid()}).Entries {
		if w.Name == name {
			return true
		}
	}
	return false
}

func waitWorkspaceNotice(t *testing.T, journal *eventJournal, after uint64) {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
		if journal.nativeGeneration() > after {
			return
		}
	}
	t.Fatal("no native snapshot invalidation")
}
