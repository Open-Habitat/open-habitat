//go:build linux

package daemon

import (
	"os"
	"path/filepath"
	"testing"
)

func TestDiscoveryLinkedWorktreesBelongToRepository(t *testing.T) {
	f := newWorktreeFixture(t)
	f.add("nested", false)
	f.git(f.src("app"), "worktree", "add", "-qb", "beside", f.src("app__feature"))
	// Exercise both absolute (Git's default) and relative gitfile targets.
	for _, relative := range []bool{false, true} {
		if relative {
			put(t, f.src("app__feature/.git"), "gitdir: ../app/.git/worktrees/app__feature\n")
		}
		got := Discover(f.cfg)
		if got.State != "present" || len(got.Entries) != 2 || got.Entries[0].Name != "app" || got.Entries[0].Kind != "git_main_worktree" || got.Entries[1].Name != "toinen" {
			t.Fatalf("relative=%v: %+v", relative, got)
		}
		_, _, byPath, _ := conversationPlaces(f.cfg, f.cfg.Home, got, nil, false)
		for _, path := range []string{f.src("app__feature"), f.wt("nested")} {
			p, ok := byPath[path]
			if !ok || p.WorkspaceID != f.id {
				t.Fatalf("checkout lost its conversation place: %s: %+v", path, p)
			}
			if resolved, ok := findPlace(f.cfg, f.cfg.Home, got, p.ID); !ok || resolved.Path != path {
				t.Fatalf("place cannot be resolved: %+v", p)
			}
		}
		rows := f.listing(f.id)["worktrees"].([]any)
		if len(rows) != 2 {
			t.Fatalf("worktrees: %v", rows)
		}
		for _, name := range []string{"nested", "app__feature"} {
			row := f.row(name)
			if row["state"] == "unknown" || row["workspace_id"] != f.id {
				t.Fatalf("worktree not associated with repository: %v", row)
			}
		}
	}
}

func TestDiscoveryOtherGitfilesRemainWorkspaces(t *testing.T) {
	f := newWorktreeFixture(t)
	// A real separate Git directory may even have a worktrees/<name> suffix.
	common := filepath.Join(f.cfg.Home, "src", "admin", "worktrees", "separate")
	mkdir(t, filepath.Dir(common))
	f.git(f.cfg.Home, "clone", "--separate-git-dir="+common, f.src("app"), f.src("separate"))
	f.git(f.src("app"), "submodule", "add", f.src("separate"), "module")
	// Move the submodule checkout beside its parent, retaining its native admin dir.
	if err := os.Rename(f.src("app/module"), f.src("submodule")); err != nil {
		t.Fatal(err)
	}
	put(t, f.src("submodule/.git"), "gitdir: ../app/.git/modules/module\n")
	mkdir(t, f.src("broken"))
	put(t, f.src("broken/.git"), "gitdir: ../app/.git/worktrees/missing\n")
	got := Discover(f.cfg)
	found := map[string]string{}
	for _, w := range got.Entries {
		found[w.Name] = w.Kind
	}
	for _, name := range []string{"separate", "submodule"} {
		if found[name] != "unknown" {
			t.Fatalf("%s hidden or misclassified: %+v", name, got)
		}
	}
	if found["broken"] != "unknown" || got.State != "partial" {
		t.Fatalf("broken pointer must remain visible as unknown: %+v", got)
	}
	id, token := f.target("separate")
	if code, body := f.request(map[string]any{"action": "delete_check", "workspace_id": id, "observation_token": token}); code != 409 || errorCode(body) != "workspace_uncertain" {
		t.Fatalf("separate Git directory unexpectedly gained mutation support: %d %v", code, body)
	}
}

func TestDiscoveryKeepsUnsupportedAndOrphanWorktrees(t *testing.T) {
	f := newWorktreeFixture(t)
	f.git(f.cfg.Home, "clone", "--bare", f.src("app"), f.src("bare.git"))
	f.git(f.src("bare.git"), "worktree", "add", "-qb", "bare-side", f.src("bare-side"))
	f.git(f.src("app"), "worktree", "add", "-qb", "original", f.src("original"))
	pointer, err := os.ReadFile(f.src("original/.git"))
	if err != nil {
		t.Fatal(err)
	}
	mkdir(t, f.src("copy"))
	put(t, f.src("copy/.git"), string(pointer))
	if err := os.Rename(f.src("original"), f.src("moved")); err != nil {
		t.Fatal(err)
	}
	got := Discover(f.cfg)
	found := map[string]bool{}
	for _, w := range got.Entries {
		found[w.Name] = true
	}
	for _, name := range []string{"bare-side", "copy", "moved"} {
		if !found[name] {
			t.Fatalf("unrepresentable checkout disappeared: %s: %+v", name, got)
		}
	}
}
