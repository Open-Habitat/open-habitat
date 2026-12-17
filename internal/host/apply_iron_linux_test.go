//go:build linux

package host

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// iron's state moves out of the gateway's with the site key records beside it,
// in the shared group mode, and a second run finds nothing to do.
func TestMigrateIronStateMovesAndSharesByGroup(t *testing.T) {
	root := t.TempDir()
	gw, iron := filepath.Join(root, "gw"), filepath.Join(root, "iron")
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(os.MkdirAll(filepath.Join(gw, "iron", "keys"), 0700))
	must(os.WriteFile(filepath.Join(gw, "iron", "keys", "own-search-42"), []byte("k"), 0600))
	must(os.WriteFile(filepath.Join(gw, "iron", "tokens.json"), []byte("{}"), 0600))
	must(os.WriteFile(filepath.Join(gw, "site-search-key.json"), []byte("{}"), 0600))
	must(os.WriteFile(filepath.Join(gw, "sessions.json"), []byte("{}"), 0600))
	moved, err := migrateIronState(gw, iron, os.Getuid(), os.Getuid(), os.Getgid())
	must(err)
	if !moved {
		t.Fatal("nothing moved")
	}
	if _, err = os.Stat(filepath.Join(gw, "iron")); !os.IsNotExist(err) {
		t.Fatal("iron's state is still in the gateway's")
	}
	for path, want := range map[string]os.FileMode{
		iron: 0770 | os.ModeSetgid, filepath.Join(iron, "keys"): 0770 | os.ModeSetgid,
		filepath.Join(iron, "keys", "own-search-42"): 0660, filepath.Join(iron, "tokens.json"): 0660,
		filepath.Join(iron, "site-search-key.json"): 0660,
	} {
		st, err := os.Stat(path)
		must(err)
		if got := st.Mode() & (os.ModePerm | os.ModeSetgid); got != want {
			t.Fatalf("%s is %v, want %v", path, got, want)
		}
	}
	if _, err = os.Stat(filepath.Join(gw, "sessions.json")); err != nil {
		t.Fatal("the gateway's own state was touched")
	}
	moved, err = migrateIronState(gw, iron, os.Getuid(), os.Getuid(), os.Getgid())
	if err != nil || moved {
		t.Fatalf("second run: %v %v", moved, err)
	}
	// A link in place of a record is replaced, never written through; any
	// other link in the tree, or a linked record in the gateway's state, stops
	// the move before anything is changed.
	outside := filepath.Join(root, "outside")
	must(os.WriteFile(outside, []byte("untouched"), 0600))
	must(os.RemoveAll(filepath.Join(gw, "iron")))
	must(os.Mkdir(filepath.Join(gw, "iron"), 0700))
	must(os.Symlink(outside, filepath.Join(gw, "iron", "site-search-key.json")))
	must(os.Symlink(outside, filepath.Join(gw, "iron", "tokens.json")))
	if _, err = migrateIronState(gw, iron+"x", os.Getuid(), os.Getuid(), os.Getgid()); !errors.Is(err, ErrTrust) {
		t.Fatalf("a link inside the tree: %v", err)
	}
	if b, _ := os.ReadFile(outside); string(b) != "untouched" {
		t.Fatal("a link was written through")
	}
	must(os.Remove(filepath.Join(gw, "iron", "tokens.json")))
	must(os.Remove(filepath.Join(gw, "site-search-key.json")))
	must(os.Symlink(outside, filepath.Join(gw, "site-search-key.json")))
	if _, err = migrateIronState(gw, iron+"x", os.Getuid(), os.Getuid(), os.Getgid()); !errors.Is(err, ErrTrust) {
		t.Fatalf("a linked record was copied: %v", err)
	}
	if _, err = os.Stat(iron + "x"); !os.IsNotExist(err) {
		t.Fatal("a refused migration moved the state")
	}
	// A second name for a file is not iron's to be given.
	must(os.RemoveAll(filepath.Join(gw, "iron")))
	must(os.Mkdir(filepath.Join(gw, "iron"), 0700))
	must(os.Remove(filepath.Join(gw, "site-search-key.json")))
	must(os.WriteFile(outside, []byte("untouched"), 0600))
	must(os.Link(outside, filepath.Join(gw, "iron", "tokens.json")))
	if _, err = migrateIronState(gw, iron+"x", os.Getuid(), os.Getuid(), os.Getgid()); !errors.Is(err, ErrTrust) {
		t.Fatalf("a hard link: %v", err)
	}
	must(os.Remove(filepath.Join(gw, "iron", "tokens.json")))
	// State in both places is left for an operator.
	must(os.MkdirAll(filepath.Join(gw, "iron"), 0700))
	if _, err = migrateIronState(gw, iron, os.Getuid(), os.Getuid(), os.Getgid()); !errors.Is(err, ErrRecovery) {
		t.Fatalf("state in both places: %v", err)
	}
}

func TestIronAccountIsDedicated(t *testing.T) {
	passwd := "root:x:0:0:root:/root:/bin/bash\nopen-habitat-iron:x:998:998:iron:/nonexistent:/usr/sbin/nologin\n"
	group := "root:x:0:\nopen-habitat-iron:x:998:open-habitat-gateway\n"
	for db, b := range map[string]string{"passwd": passwd, "group": group, "none": "root:x:0:0:r:/root:/bin/bash\n"} {
		if e := ironNSSSafe(db, []byte(b)); e != nil {
			t.Fatal("dedicated account refused", db, e)
		}
	}
	for label, c := range map[string]struct{ db, b string }{
		"login shell":     {"passwd", strings.ReplaceAll(passwd, "/usr/sbin/nologin", "/bin/bash")},
		"home":            {"passwd", strings.ReplaceAll(passwd, "/nonexistent", "/home/iron")},
		"shared gid":      {"passwd", passwd + "person:x:2000:998:p:/home/p:/bin/bash\n"},
		"member":          {"group", "open-habitat-iron:x:998:open-habitat-gateway,person\n"},
		"second gid name": {"group", group + "other:x:998:\n"},
	} {
		if e := ironNSSSafe(c.db, []byte(c.b)); e == nil {
			t.Fatal("unsafe iron account accepted:", label)
		}
	}
}
