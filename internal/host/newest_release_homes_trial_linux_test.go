//go:build linux && newest_release_trial

package host

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestNewestReleaseTrialPriorHomeReadback(t *testing.T) {
	read := func(name string) []byte {
		t.Helper()
		b, err := os.ReadFile("testdata/" + name)
		mustSelector(t, err)
		return b
	}
	v3 := read("taskfleet-0.28.1-version.json")
	fresh := read("taskfleet-0.36.0-version.json")
	admitted := read("taskfleet-0.36.0-version-admitted.json")
	retained := read("taskfleet-0.36.0-version-retained.json")
	for _, tc := range []struct {
		name, state, version, format string
		body                         []byte
		ready                        bool
	}{
		{"admitted retained", "admitted", "0.36.0", "5", retained, true},
		{"pending retained", "unmarked", "0.36.0", "5", retained, false},
		{"native empty partition", "unmarked", "0.36.0", "5", admitted, true},
		{"null policy", "admitted", "0.36.0", "5", fresh, false},
		{"wrong format", "admitted", "0.36.0", "4", retained, false},
		{"wrong version", "admitted", "0.32.0", "5", retained, false},
		{"unpartitioned", "unmarked", "0.28.1", "3", v3, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if ready := trialPriorHomeReady(append([]byte(tc.state+"\n"), tc.body...), tc.version, tc.format); ready != tc.ready {
				t.Fatalf("prior readiness %v, want %v", ready, tc.ready)
			}
		})
	}
}

func TestNewestReleaseTrialPriorHomeInhibit(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, ".taskfleet")
	mustSelector(t, os.Mkdir(root, 0700))
	called := filepath.Join(home, "called")
	writer := filepath.Join(home, "fixture-writer")
	mustSelector(t, os.WriteFile(writer, []byte("#!/bin/sh\n: > \"$FIXTURE_CALLED\"\nprintf 'fixture\\n'\n"), 0700))
	marker := filepath.Join(root, ".worker-admission-inhibited")
	mustSelector(t, os.WriteFile(marker, []byte("synthetic pending admission"), 0600))
	probe := func() ([]byte, error) {
		cmd := exec.CommandContext(t.Context(), "/bin/sh", "-c", trialHomeProbe, "fixture", writer, "4")
		cmd.Env = []string{"HOME=" + home, "FIXTURE_CALLED=" + called}
		return cmd.Output()
	}
	var exit *exec.ExitError
	if _, err := probe(); !errors.As(err, &exit) || exit.ExitCode() != 42 {
		t.Fatalf("pending home probe: %v", err)
	}
	if _, err := os.Stat(called); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("an inhibited home ran the version probe")
	}
	mustSelector(t, os.Remove(marker))
	if b, err := probe(); err != nil || string(b) != "empty\n" {
		t.Fatalf("clean empty home: %q, %v", b, err)
	}
}
