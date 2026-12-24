//go:build linux && newest_release_trial

package host

import (
	"bytes"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestNewestReleaseTrialPriorHomeReadback(t *testing.T) {
	v4, err := os.ReadFile("testdata/taskfleet-0.29.1-version.json")
	mustSelector(t, err)
	v3, err := os.ReadFile("testdata/taskfleet-0.28.1-version.json")
	mustSelector(t, err)
	reply := func(writer string) []byte {
		return bytes.Replace(v4, []byte(`"active_policy": null`), []byte(`"active_policy": {"policy":"isolated-4","new_run_store":"formats/4/records","legacy_writer":"`+writer+`"}`), 1)
	}
	retained, unqualified := reply("retained-predecessor"), reply("unqualified")
	for _, tc := range []struct {
		name, state, version, format string
		body                         []byte
		ready                        bool
	}{
		{"admitted retained", "admitted", "0.29.1", "4", retained, true},
		{"pending retained", "unmarked", "0.29.1", "4", retained, false},
		{"native empty partition", "unmarked", "0.29.1", "4", unqualified, true},
		{"null policy", "admitted", "0.29.1", "4", v4, false},
		{"wrong format", "admitted", "0.29.1", "5", retained, false},
		{"wrong version", "admitted", "0.32.0", "4", retained, false},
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
