//go:build linux

package daemon

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestSubscriptionCheckoutLinkedPlaceAndSeparateClone(t *testing.T) {
	f := newWorktreeFixture(t)
	f.add("linked", false)
	remote := f.git(f.src("app"), "remote", "get-url", "origin")
	f.git(f.cfg.Home, "clone", "-q", remote, f.src("separate"))
	cloneID, _ := f.target("separate")
	f.c.discover = Discover
	inspect := func(id string) subscriptionCheckout {
		t.Helper()
		fd, _, err := f.c.workspaceFD(id)
		if err != nil {
			t.Fatal(err)
		}
		defer fd.Close()
		common, err := resolveSubscriptionCheckout(f.cfg, Discover(f.cfg), id, fd)
		if err != nil {
			t.Fatal(err)
		}
		return common
	}
	main := inspect(f.id)
	if linked := inspect(placeID(f.id, "linked")); linked != main {
		t.Fatalf("worktree did not prove the same Git common directory: %+v != %+v", linked, main)
	}
	clone := inspect(cloneID)
	if clone.WorkspaceID == main.WorkspaceID || clone.Inode == main.Inode && clone.Device == main.Device {
		t.Fatal("separate clone acquired the main workspace's identity")
	}
}

func TestSubscriptionCheckoutRefusesRedirectedCommonDirectory(t *testing.T) {
	f := newWorktreeFixture(t)
	f.add("linked", false)
	f.c.discover = Discover
	id := placeID(f.id, "linked")
	fd, _, err := f.c.workspaceFD(id)
	if err != nil {
		t.Fatal(err)
	}
	defer fd.Close()
	snapshot := Discover(f.cfg)
	write(t, filepath.Join(f.src("app"), ".git", "worktrees", "linked", "commondir"), "../../../other/.git\n")
	if _, err := resolveSubscriptionCheckout(f.cfg, snapshot, id, fd); !errors.Is(err, errSubscriptionCheckout) {
		t.Fatalf("redirected common directory: %v", err)
	}
}

func TestSubscriptionCheckoutRefusesReplacedCheckout(t *testing.T) {
	f := newWorktreeFixture(t)
	f.c.discover = Discover
	fd, _, err := f.c.workspaceFD(f.id)
	if err != nil {
		t.Fatal(err)
	}
	defer fd.Close()
	snapshot := Discover(f.cfg)
	remote := f.git(f.src("app"), "remote", "get-url", "origin")
	if err := os.Rename(f.src("app"), filepath.Join(f.cfg.Home, "moved")); err != nil {
		t.Fatal(err)
	}
	f.git(f.cfg.Home, "clone", "-q", remote, f.src("app"))
	if _, err := resolveSubscriptionCheckout(f.cfg, snapshot, f.id, fd); !errors.Is(err, errSubscriptionCheckout) {
		t.Fatalf("replaced checkout: %v", err)
	}
}
