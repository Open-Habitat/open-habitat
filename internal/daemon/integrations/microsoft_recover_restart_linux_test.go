//go:build linux

package integrations

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestMicrosoftRecoveryPendingSelectionSurvivesRestart(t *testing.T) {
	env, m := recoveryAccount(t, false)
	wrapper := filepath.Join(env.Home, "rclone-recovery-args")
	script := fmt.Sprintf(`#!/bin/sh
previous=
for arg do
    if [ "$previous" = --backup-dir1 ]; then
        printf '%%s\n' "$arg" >> "$HOME/recovery-backups"
    fi
    previous=$arg
done
exec %q "$@"
`, env.Config.Tools["rclone"])
	if err := os.WriteFile(wrapper, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	env.Config.Tools["rclone"] = wrapper
	fail := filepath.Join(env.Home, "resync-fail")
	if err := os.WriteFile(fail, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if err := m.recoverLibraries(context.Background(), env, testName); err == nil {
		t.Fatal("expected failed first pass")
	}
	if err := os.Remove(fail); err != nil {
		t.Fatal(err)
	}
	// A fresh entry has no memory of the inferred choice. Only its native
	// config can carry the pending root across publication/first-pass failure.
	fresh := syntheticMicrosoft(t, "person@example.test", "")
	if err := fresh.recoverLibraries(context.Background(), env, testName); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(env.Home, "recovery-backups"))
	if err != nil {
		t.Fatal(err)
	}
	paths := strings.Split(strings.TrimSpace(string(data)), "\n")
	if len(paths) != 2 || paths[0] == paths[1] || filepath.Dir(paths[0]) != filepath.Dir(paths[1]) {
		t.Fatalf("restart did not retry in the same backup bucket: %v", paths)
	}
	roots, err := microsoftRemotes(env, testName)
	if err != nil || len(roots) != 2 {
		t.Fatal(roots, err)
	}
	for _, r := range roots {
		if !microsoftReady(env, testName, r) {
			t.Fatal("lost pending library", r.Name)
		}
	}
}
