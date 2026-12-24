//go:build linux

package integrations

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestFirstSyncBackupChoices(t *testing.T) {
	rclone := os.Getenv("OH_TEST_RCLONE")
	if rclone == "" {
		t.Skip("requires the pinned rclone (OH_TEST_RCLONE)")
	}
	for _, mirror := range []bool{false, true} {
		mode := "bisync"
		if mirror {
			mode = "mirror"
		}
		t.Run(mode, func(t *testing.T) {
			env := Env{Home: t.TempDir()}
			local := "cloud/Sample ä Team"
			remote := t.TempDir()
			abs := filepath.Join(env.Home, local)
			if err := os.MkdirAll(abs, 0700); err != nil {
				t.Fatal(err)
			}
			const work = ".rclone-work"
			legacy := filepath.Join(env.Home, ".local/share/rclone/legacy-backups")
			if err := os.MkdirAll(legacy, 0700); err != nil {
				t.Fatal(err)
			}
			const name = "Muonapäällikön notes.txt"
			writeFile(t, filepath.Join(legacy, name), "irreplaceable legacy bytes")
			writeFile(t, filepath.Join(remote, name), "cloud copy")
			// Use the very same clock reading for all starts, regardless of how
			// long rclone takes to launch or whether the wall clock rolls over.
			stamp := time.Date(2025, 6, 12, 14, 23, 45, 0, time.UTC)
			pass := func(version string) string {
				t.Helper()
				if version != "" {
					writeFile(t, filepath.Join(abs, name), version)
				}
				backup, err := firstSyncBackup(env.Home, work, local, false, stamp)
				if err != nil {
					t.Fatal(err)
				}
				base := Command{Path: rclone, Args: []string{"--config", os.DevNull}}
				var cmd Command
				if mirror {
					cmd = initialMirrorCommand(mirrorCommand(base, env, remote, local), backup)
				} else {
					cmd = initialBisyncCommand(bisyncCommand(base, env, local, remote, work), backup)
				}
				ctx, cancel := context.WithTimeout(t.Context(), 15*time.Second)
				defer cancel()
				if out, err := env.run(ctx, cmd, nil); err != nil {
					t.Fatalf("%v: %s", err, out)
				}
				if got := tree(t, abs)[name]; got != "cloud copy" {
					t.Fatalf("cloud did not win: %q", got)
				}
				return backup
			}
			empty := pass("")
			if _, err := os.Stat(filepath.Join(env.Home, firstSyncBackupRoot)); !errors.Is(err, os.ErrNotExist) {
				t.Fatalf("empty first sync left a backup directory: %v", err)
			}
			one, two := pass("first unsynced local copy"), pass("second unsynced local copy")
			for path, want := range map[string]string{one: "first unsynced local copy", two: "second unsynced local copy", legacy: "irreplaceable legacy bytes"} {
				if got := tree(t, path)[name]; got != want {
					t.Fatalf("backup %s = %q; want %q", path, got, want)
				}
			}
			for _, path := range []string{one, two} {
				if !strings.HasPrefix(filepath.Base(filepath.Dir(path)), "2025-06-12T14-23-45Z-") {
					t.Fatalf("backup doesn't show when it was made: %s", path)
				}
			}
			if filepath.Dir(one) == filepath.Dir(two) {
				t.Fatal("two first syncs in the same second share one backup place")
			}
			if _, err := os.Stat(filepath.Dir(empty)); !errors.Is(err, os.ErrNotExist) {
				t.Fatalf("earlier empty choice left a directory: %v", err)
			}
		})
	}
}

func TestFirstMirrorBackupSurvivesActualInterruption(t *testing.T) {
	rclone := os.Getenv("OH_TEST_RCLONE")
	if rclone == "" {
		t.Skip("requires the pinned rclone (OH_TEST_RCLONE)")
	}
	env := Env{Home: t.TempDir()}
	const local = "cloud/sample"
	const work = ".rclone-work"
	abs := filepath.Join(env.Home, local)
	remote := t.TempDir()
	if err := os.MkdirAll(abs, 0700); err != nil {
		t.Fatal(err)
	}
	const name = "00 tärkeä tiedosto.txt"
	writeFile(t, filepath.Join(abs, name), "first local edit")
	writeFile(t, filepath.Join(remote, name), "the cloud's version")
	writeFile(t, filepath.Join(remote, "99-slow"), strings.Repeat("byte", 1<<18))
	cmd := func(args ...string) Command {
		return mirrorCommand(Command{Path: rclone, Args: append([]string{"--config", os.DevNull}, args...)}, env, remote, local)
	}
	backups := func() []string {
		t.Helper()
		paths, err := filepath.Glob(filepath.Join(env.Home, firstSyncBackupRoot, local, "*", "*", name))
		if err != nil {
			t.Fatal(err)
		}
		return paths
	}
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	done := make(chan error, 1)
	go func() {
		done <- runInitialMirror(ctx, env, cmd("--bwlimit", "64k", "--transfers", "1", "--order-by", "name"), work, local, "drive", false)
	}()
	waitFor(t, "rclone saved the first local edit", func() bool { return len(backups()) == 1 })
	cancel()
	if err := <-done; err == nil || !mirrorInterrupted(env, work) {
		t.Fatal("first mirror did not stop with an uncommitted choice", err)
	}
	first := backups()[0]
	writeFile(t, filepath.Join(abs, name), "one more local edit after the stop")
	retry, stop := context.WithTimeout(t.Context(), 15*time.Second)
	defer stop()
	if err := runInitialMirror(retry, env, cmd(), work, local, "drive", true); err != nil {
		t.Fatal(err)
	}
	paths := backups()
	if len(paths) != 2 || filepath.Dir(filepath.Dir(paths[0])) != filepath.Dir(filepath.Dir(paths[1])) {
		t.Fatalf("retry must keep both versions in one dated backup: %v", paths)
	}
	for _, path := range paths {
		want := "one more local edit after the stop"
		if path == first {
			want = "first local edit"
		}
		if got, err := os.ReadFile(path); err != nil || string(got) != want {
			t.Fatalf("backup %s = %q, %v; want %q", path, got, err, want)
		}
	}
	if mirrorInterrupted(env, work) || !mirrorReady(env.Home, work) {
		t.Fatal("retry never committed")
	}
}
