//go:build linux

package host

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"golang.org/x/sys/unix"
)

func testReleaseDirOpener(dir string, _ uint32, _ bool) (int, error) {
	return unix.Open(dir, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
}

func TestInspectReleaseArchivesNamesMissingDependencyProfiles(t *testing.T) {
	artifact := func(profile string, requires ...string) ReleaseArtifact {
		a, _ := closureFixture(t)
		a.Profile = profile
		a.Archive = profile + "-linux-amd64.tar.gz"
		a.Requires = append([]string{}, requires...)
		if a.Requires == nil {
			a.Requires = []string{}
		}
		return a
	}
	r := authenticatedFixture(t, releaseManifest(
		artifact("core"),
		artifact("uv", "native-build"),
		artifact("documents", "media"),
		artifact("native-build"),
		artifact("media"),
	))
	dir := t.TempDir()
	if err := os.Chmod(dir, 0700); err != nil {
		t.Fatal(err)
	}
	// Write only the archives explicitly selected by the site; the dependency
	// archives are missing.
	for _, profile := range []string{"core", "uv", "documents"} {
		a, err := r.Select([]string{profile})
		if err != nil {
			t.Fatal(err)
		}
		size := int64(0)
		archive := ""
		for _, selected := range a {
			if selected.Profile == profile {
				size, archive = selected.Size, selected.Archive
			}
		}
		if err := os.WriteFile(filepath.Join(dir, archive), make([]byte, size), 0444); err != nil {
			t.Fatal(err)
		}
	}
	owner := uint32(os.Geteuid())
	problems, ids := inspectReleaseArchivesWith(r, []string{"core", "uv", "documents"}, dir, owner, testReleaseDirOpener)
	if len(ids) != 5 {
		t.Fatalf("selected artifacts = %d, want 5", len(ids))
	}
	if len(problems) != 2 {
		t.Fatalf("problems = %+v, want two missing dependency archives", problems)
	}
	byProfile := map[string]runtimeArchiveProblem{}
	for _, p := range problems {
		byProfile[p.Profile] = p
	}
	for profile, dependent := range map[string]string{"native-build": "uv", "media": "documents"} {
		p := byProfile[profile]
		if p.Reason != "archive_missing" || p.Archive != profile+"-linux-amd64.tar.gz" || len(p.RequiredBy) != 1 || p.RequiredBy[0] != dependent {
			t.Fatalf("problem for %s = %+v", profile, p)
		}
		w := runtimeArchiveWarning(p)
		for _, want := range []string{profile, p.Archive, dependent, "Download and verify a release", "docs/operations.md"} {
			if !strings.Contains(w.Message+w.FixSuggestion, want) {
				t.Fatalf("warning for %s lacks %q: %+v", profile, want, w)
			}
		}
	}
	if got := runtimeArchiveReason(problems); got != "runtime_profile_archive_missing" {
		t.Fatalf("reason = %q", got)
	}
	// Supplying the dependency archives clears the problem.
	for _, profile := range []string{"native-build", "media"} {
		artifacts, err := r.Select([]string{profile})
		if err != nil {
			t.Fatal(err)
		}
		for _, selected := range artifacts {
			if selected.Profile == profile {
				if err := os.WriteFile(filepath.Join(dir, selected.Archive), make([]byte, selected.Size), 0444); err != nil {
					t.Fatal(err)
				}
			}
		}
	}
	if problems, _ := inspectReleaseArchivesWith(r, []string{"core", "uv", "documents"}, dir, owner, testReleaseDirOpener); len(problems) != 0 {
		t.Fatalf("problems remain with all archives: %+v", problems)
	}
}

func TestInspectReleaseArchivesClassifiesUnsafeAndWrongSize(t *testing.T) {
	artifact := func(profile string) ReleaseArtifact {
		a, _ := closureFixture(t)
		a.Profile = profile
		a.Archive = profile + ".tar.gz"
		a.Requires = []string{}
		return a
	}
	r := authenticatedFixture(t, releaseManifest(artifact("core")))
	dir := t.TempDir()
	os.Chmod(dir, 0700)
	owner := uint32(os.Geteuid())
	wrongSize := filepath.Join(dir, "core.tar.gz")
	if err := os.WriteFile(wrongSize, []byte("short"), 0444); err != nil {
		t.Fatal(err)
	}
	if problems, _ := inspectReleaseArchivesWith(r, []string{"core"}, dir, owner, testReleaseDirOpener); len(problems) != 1 || problems[0].Reason != "archive_size_mismatch" {
		t.Fatalf("size problem = %+v", problems)
	}
	if err := os.Chmod(wrongSize, 0666); err != nil {
		t.Fatal(err)
	}
	if problems, _ := inspectReleaseArchivesWith(r, []string{"core"}, dir, owner, testReleaseDirOpener); len(problems) != 1 || problems[0].Reason != "archive_untrusted" {
		t.Fatalf("mode problem = %+v", problems)
	}
}

func TestDoctorNamesMissingReleaseArchive(t *testing.T) {
	p := "/etc/open-habitat/site.json"
	findings := doctorReleaseArchiveFindings([]runtimeArchiveProblem{{
		Profile: "native-build", Archive: "native-build-linux-amd64.tar.gz", Reason: "archive_missing", RequiredBy: []string{"uv"},
	}}, p)
	if len(findings) != 1 {
		t.Fatalf("findings = %+v", findings)
	}
	f := findings[0]
	if f.Outcome != "blocked" || f.Condition != "release.profile.native-build" || f.Reason != "archive_missing" {
		t.Fatalf("finding = %+v", f)
	}
	for _, want := range []string{"native-build", "native-build-linux-amd64.tar.gz", "uv", "Download and verify a release"} {
		if !strings.Contains(f.Effect+f.FixSuggestion, want) {
			t.Fatalf("finding lacks %q: %+v", want, f)
		}
	}
	if !strings.Contains(f.Verification, "doctor --host --site") {
		t.Fatalf("verification = %q", f.Verification)
	}
}
