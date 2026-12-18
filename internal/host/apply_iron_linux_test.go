//go:build linux

package host

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"

	"golang.org/x/sys/unix"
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

func TestUpgradeIronMigrationOwnership(t *testing.T) {
	if os.Geteuid() != 0 {
		t.Skip("requires root with distinct gateway and iron UIDs; uses only synthetic state")
	}
	const (
		gatewayUID = 42001
		ironUID    = 42002
		ironGID    = 42003
		record     = "site-ai-key.json"
		value      = `{"key":"synthetic-only"}`
	)
	for _, scenario := range []string{"fresh", "interrupted after copy", "already repaired", "foreign owner"} {
		t.Run(scenario, func(t *testing.T) {
			must := func(err error) {
				t.Helper()
				if err != nil {
					t.Fatal(err)
				}
			}
			stat := func(path string) os.FileInfo {
				t.Helper()
				st, err := os.Lstat(path)
				must(err)
				return st
			}
			checkRecord := func(path string, uid, gid uint32, mode os.FileMode) os.FileInfo {
				t.Helper()
				st := stat(path)
				raw := st.Sys().(*syscall.Stat_t)
				if raw.Uid != uid || raw.Gid != gid || st.Mode() != mode || raw.Nlink != 1 {
					t.Fatalf("record has uid:gid %d:%d, mode %v, links %d; want %d:%d, %v, one link", raw.Uid, raw.Gid, st.Mode(), raw.Nlink, uid, gid, mode)
				}
				b, err := os.ReadFile(path)
				must(err)
				if string(b) != value {
					t.Fatal("record bytes changed")
				}
				return st
			}

			root := t.TempDir()
			gw, iron := filepath.Join(root, "gw"), filepath.Join(root, "iron")
			old := filepath.Join(gw, "iron")
			source, published := filepath.Join(gw, record), filepath.Join(iron, record)
			must(os.Mkdir(gw, 0700))
			must(os.Chown(gw, gatewayUID, gatewayUID))
			must(os.WriteFile(source, []byte(value), 0600))
			must(os.Chown(source, gatewayUID, gatewayUID))
			sourceBefore := stat(source)
			var repaired os.FileInfo
			if scenario == "already repaired" {
				must(os.Mkdir(iron, 0700))
				must(os.Chown(iron, ironUID, ironGID))
				must(os.Chmod(iron, os.ModeSetgid|0770))
				must(os.WriteFile(published, []byte(value), 0600))
				must(os.Chown(published, ironUID, ironGID))
				must(os.Chmod(published, 0660))
				repaired = stat(published)
			} else {
				must(os.Mkdir(old, 0700))
				must(os.Chown(old, gatewayUID, gatewayUID))
				legacy := filepath.Join(old, "tokens.json")
				must(os.WriteFile(legacy, []byte("{}"), 0600))
				if scenario != "foreign owner" {
					must(os.Chown(legacy, gatewayUID, gatewayUID))
				}
			}

			d, req, _, _ := upgradeTestDriver(t)
			interrupt := scenario == "interrupted after copy"
			stopped := errors.New("interrupted before tree fix and rename")
			d.steps[1].run = func(context.Context, *Lock, Operation) error {
				if interrupt {
					// Simulate stopping immediately after publishing the record,
					// before fixTree can normalize any metadata.
					from, err := unix.Open(gw, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
					must(err)
					defer unix.Close(from)
					to, err := unix.Open(old, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
					must(err)
					defer unix.Close(to)
					must(copyRecord(from, to, record, ironUID, ironGID))
					return stopped
				}
				moved, err := migrateIronState(gw, iron, gatewayUID, ironUID, ironGID)
				if err == nil && moved != (scenario != "already repaired") {
					t.Fatalf("unexpected migration result: moved=%v", moved)
				}
				return err
			}
			accepted, opened := false, false
			d.steps[2].run = func(context.Context, *Lock, Operation) error {
				got := checkRecord(published, ironUID, ironGID, 0660)
				if repaired != nil && (!os.SameFile(repaired, got) || !repaired.ModTime().Equal(got.ModTime())) {
					t.Fatal("already repaired record was rewritten")
				}
				if _, err := os.Lstat(old); !errors.Is(err, os.ErrNotExist) {
					t.Fatalf("old tree still present: %v", err)
				}
				accepted = true
				return nil
			}
			d.steps[3].run = func(context.Context, *Lock, Operation) error {
				if !accepted {
					t.Fatal("entry opened before acceptance")
				}
				opened = true
				return nil
			}
			d.verifyComplete = func(context.Context, *Lock, Operation) (bool, error) { return opened, nil }
			r, err := executeUpgrade(context.Background(), req, d)
			if interrupt || scenario == "foreign owner" {
				want := stopped
				if !interrupt {
					want = ErrTrust
				}
				if !errors.Is(err, want) || r.Operation == nil || r.Operation.Phase != "activating" || r.EntryClosure != "verified_closed" || opened {
					t.Fatalf("activation did not stop with entry closed: %+v, %v", r, err)
				}
				if _, err := os.Lstat(iron); !errors.Is(err, os.ErrNotExist) {
					t.Fatalf("interrupted or refused activation published the new tree: %v", err)
				}
			}
			if interrupt {
				checkRecord(filepath.Join(old, record), ironUID, ironGID, 0660)
				interrupt = false
				r, err = executeUpgrade(context.Background(), req, d)
			}
			if scenario != "foreign owner" && (err != nil || r.Outcome != "upgraded" || !opened) {
				t.Fatalf("upgrade did not finish and open entry: %+v, %v", r, err)
			}
			got := checkRecord(source, gatewayUID, gatewayUID, 0600)
			if !os.SameFile(sourceBefore, got) || !sourceBefore.ModTime().Equal(got.ModTime()) {
				t.Fatal("gateway source record was rewritten")
			}
		})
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
