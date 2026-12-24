//go:build linux

package host

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func runFindingCommand(t *testing.T, f Finding, code int, want ...string) {
	t.Helper()
	b, err := exec.Command("/bin/sh", "-c", f.FixSuggestion).CombinedOutput()
	var exit *exec.ExitError
	if (code == 0 && err != nil) || (code != 0 && (!errors.As(err, &exit) || exit.ExitCode() != code)) {
		t.Fatalf("command %q: %v\n%s", f.FixSuggestion, err, b)
	}
	for _, s := range want {
		if !strings.Contains(string(b), s) {
			t.Fatalf("command %q missing %q in %s", f.FixSuggestion, s, b)
		}
	}
}

func TestDoctorNamesOverrideAndRunsExactDiff(t *testing.T) {
	for _, unit := range []string{"open-habitat-iron.service", "open-habitat-daemon@.service", "open-habitat-agent@riley.socket"} {
		t.Run(unit, func(t *testing.T) {
			root, owner := operationFixture(t)
			root = filepath.Dir(root)
			dir := filepath.Join(root, unit+".d")
			mustSelector(t, os.Mkdir(dir, 0700))
			file := filepath.Join(dir, "10-worker's-note.conf")
			mustSelector(t, os.WriteFile(file, []byte("[Service]\nNice=1\n"), 0644))
			err := unitOverridesSafe([]string{root}, root, owner)
			if !errors.Is(err, ErrUnitPolicy) {
				t.Fatalf("unsafe override accepted: %v", err)
			}
			f := doctorOverrideFinding(err)
			if f.Scope != unit || f.File != file || f.Outcome != "blocked" {
				t.Fatalf("wrong finding: %+v", f)
			}
			runFindingCommand(t, f, 1, file, "+Nice=1")
		})
	}
}

func TestDoctorShowsExtraInstanceFragmentAndMaskedOverride(t *testing.T) {
	root, owner := operationFixture(t)
	root = filepath.Dir(root)
	unit := "open-habitat-daemon@riley.service"
	file := filepath.Join(root, unit)
	mustSelector(t, os.WriteFile(file, []byte("[Service]\nNice=1\n"), 0644))
	f := doctorOverrideFinding(unitOverridesSafe([]string{root}, root, owner))
	if f.Scope != unit || f.File != file {
		t.Fatal(f)
	}
	runFindingCommand(t, f, 1, "+Nice=1")
	mustSelector(t, os.Remove(file))
	mustSelector(t, os.Symlink("/dev/null", file))
	f = doctorOverrideFinding(unitOverridesSafe([]string{root}, root, owner))
	runFindingCommand(t, f, 0, "symbolic link", "/dev/null")
}

func TestDoctorNamesUnitMetadataOrContentDifference(t *testing.T) {
	owner := uint32(os.Getuid())
	path := filepath.Join(t.TempDir(), "open-habitat-iron.service")
	want := policyFile{path, "[Service]\nEnvironment=NOTE='expected'\n"}
	mustSelector(t, os.WriteFile(path, []byte(want.Content), 0600))
	f := doctorPolicyDifference(want, policySnapshot{want.Content, 0600}, nil, owner)
	if f.Scope != "open-habitat-iron.service" || f.File != path || !strings.Contains(f.Effect, "0600") || !strings.Contains(f.Effect, "0644") {
		t.Fatal(f)
	}
	runFindingCommand(t, f, 0, fmt.Sprintf("uid=%d mode=0600", owner))
	mustSelector(t, os.Chmod(path, 0644))
	f = doctorPolicyDifference(want, policySnapshot{}, ErrTrust, owner+1)
	if !strings.Contains(f.Effect, fmt.Sprintf("uid=%d", owner)) || !strings.Contains(f.Effect, fmt.Sprintf("uid=%d", owner+1)) {
		t.Fatal(f)
	}
	runFindingCommand(t, f, 0, fmt.Sprintf("uid=%d mode=0644", owner))
	local := "[Service]\nNice=2\n"
	mustSelector(t, os.WriteFile(path, []byte(local), 0644))
	f = doctorPolicyDifference(want, policySnapshot{local, 0644}, nil, owner)
	runFindingCommand(t, f, 1, "-Environment=NOTE='expected'", "+Nice=2")
	mustSelector(t, os.Remove(path))
	f = doctorPolicyDifference(want, policySnapshot{}, os.ErrNotExist, owner)
	if f.Condition != "managed_policy_missing" {
		t.Fatal(f)
	}
	runFindingCommand(t, f, 1, "-Environment=NOTE='expected'")
}
