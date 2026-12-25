//go:build linux && newest_release_trial

package host

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func trialProductPackage(t *testing.T, arch string, machine uint16, withSymlink bool) ([]byte, string) {
	t.Helper()
	var b bytes.Buffer
	gz := gzip.NewWriter(&b)
	tw := tar.NewWriter(gz)
	write := func(name, body string, mode int64) {
		mustSelector(t, tw.WriteHeader(&tar.Header{Name: name, Mode: mode, Size: int64(len(body))}))
		_, err := tw.Write([]byte(body))
		mustSelector(t, err)
	}
	head := make([]byte, 20)
	copy(head, "\x7fELF\x02\x01")
	binary.LittleEndian.PutUint16(head[18:20], machine)
	target := string(head) + "synthetic product binary"
	prefix := "open-habitat-9.8.7-linux-" + arch
	write(prefix+"/bin/open-habitat", target, 0755)
	write(prefix+"/bin/open-habitat-mcp-relay", string(head)+"relay", 0755)
	write(prefix+"/bin/iron-proxy", string(head)+"iron", 0755)
	write(prefix+"/web/index.html", "<html>fixture</html>", 0644)
	write(prefix+"/licenses/NOTICE", "ignored package file", 0644)
	if withSymlink {
		mustSelector(t, tw.WriteHeader(&tar.Header{Name: prefix + "/web/link", Typeflag: tar.TypeSymlink, Linkname: "/etc/passwd", Mode: 0777}))
	}
	mustSelector(t, tw.Close())
	mustSelector(t, gz.Close())
	return b.Bytes(), trialDigest([]byte(target))
}

func TestTrialDirectProductExtraction(t *testing.T) {
	for _, tc := range []struct {
		name    string
		arch    string
		machine uint16
		link    bool
		wantErr bool
	}{
		{"amd64", "amd64", 62, false, false},
		{"arm64", "arm64", 183, false, false},
		{"symlink", "amd64", 62, true, true},
		{"wrong architecture", "amd64", 183, false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			pkg, binaryDigest := trialProductPackage(t, tc.arch, tc.machine, tc.link)
			pins := trialPins{Writer: trialWriterPin{Platform: "ubuntu-24.04-" + tc.arch}}
			pins.TargetBinary = binaryDigest
			ref := trialAssetRef{Tag: "v9.8.7", Name: "open-habitat-9.8.7-linux-" + tc.arch + ".tar.gz", SHA: trialDigest(pkg), Size: int64(len(pkg))}
			stage := t.TempDir()
			files, err := trialExtractProduct(t.Context(), ref, pins, stage, func(context.Context, trialAssetRef) (io.ReadCloser, error) {
				return io.NopCloser(bytes.NewReader(pkg)), nil
			})
			if tc.wantErr {
				if err == nil {
					t.Fatalf("accepted %s package", tc.name)
				}
				return
			}
			mustSelector(t, err)
			if len(files) != 4 {
				t.Fatalf("files = %+v", files)
			}
			for _, name := range []string{"open-habitat", "open-habitat-mcp-relay", "iron-proxy", "web/index.html"} {
				if _, err := os.Stat(filepath.Join(stage, name)); err != nil {
					t.Fatalf("missing %s: %v", name, err)
				}
			}
			if _, err := os.Stat(filepath.Join(stage, "licenses")); !errors.Is(err, os.ErrNotExist) {
				t.Fatal("extracted a file outside the product inventory")
			}
			st, err := os.Lstat(filepath.Join(stage, "open-habitat"))
			mustSelector(t, err)
			if st.Mode().Perm() != 0755 {
				t.Fatalf("product mode = %v", st.Mode())
			}
		})
	}
}

func TestTrialDirectAssetDirectoryAndMetadata(t *testing.T) {
	homeDir, err := os.UserHomeDir()
	mustSelector(t, err)
	dir, err := os.MkdirTemp(homeDir, "oh-direct-meta-")
	mustSelector(t, err)
	t.Cleanup(func() { _ = os.RemoveAll(dir) })
	owner := uint32(os.Geteuid())
	meta := map[string]any{
		"tag_name": "v1.2.9", "draft": false, "prerelease": false, "immutable": true,
		"published_at": "2026-01-01T10:00:00Z",
		"assets":       []map[string]any{{"name": "release-linux-amd64.json", "digest": "sha256:" + strings.Repeat("a", 64), "size": 10}},
	}
	b, _ := json.Marshal(meta)
	mustSelector(t, os.WriteFile(filepath.Join(dir, "v1.2.9.json"), b, 0600))
	asOf := time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)
	list, err := trialReadMetadataDirAs(dir, asOf, owner)
	mustSelector(t, err)
	if len(list) != 1 || list[0].Tag != "v1.2.9" {
		t.Fatalf("metadata = %+v", list)
	}
	// A file whose name disagrees with its selected tag is not a trustworthy
	// handoff, and a future observation time refuses it too.
	if _, err := trialReadMetadataDirAs(dir, asOf.Add(-48*time.Hour), owner); err == nil {
		t.Fatal("accepted metadata published after the handoff time")
	}
	mustSelector(t, os.WriteFile(filepath.Join(dir, "v1.3.0.json"), b, 0600))
	if _, err := trialReadMetadataDirAs(dir, asOf, owner); err == nil {
		t.Fatal("accepted mismatched metadata filename")
	}
	mustSelector(t, os.Remove(filepath.Join(dir, "v1.3.0.json")))

	assetDir := filepath.Join(dir, "assets")
	mustSelector(t, os.MkdirAll(filepath.Join(assetDir, "v1.2.9"), 0700))
	body := []byte("synthetic pinned bytes")
	mustSelector(t, os.WriteFile(filepath.Join(assetDir, "v1.2.9", "core.tar.gz"), body, 0600))
	open := trialAssetOpenerAs(t.Context(), assetDir, owner)
	ref := trialAssetRef{Tag: "v1.2.9", Name: "core.tar.gz", SHA: trialDigest(body), Size: int64(len(body))}
	f, err := open(t.Context(), ref)
	mustSelector(t, err)
	got, err := io.ReadAll(f)
	f.Close()
	mustSelector(t, err)
	if !bytes.Equal(got, body) {
		t.Fatal("asset bytes differed")
	}
	// A link in the asset tree is never followed.
	linkPath := filepath.Join(assetDir, "v1.2.9", "link.tar.gz")
	mustSelector(t, os.Symlink(filepath.Join(assetDir, "v1.2.9", "core.tar.gz"), linkPath))
	if _, err := open(t.Context(), trialAssetRef{Tag: "v1.2.9", Name: "link.tar.gz"}); err == nil {
		t.Fatal("opened a symlinked asset")
	}
}

func TestTrialDirectDeterministicPlanBinding(t *testing.T) {
	base := trialSwitch{
		Site: "/site.json", Before: trialDigest([]byte("a")), After: trialDigest([]byte("b")),
		SourceGeneration: "/opt/open-habitat/generations/" + strings.Repeat("1", 64),
		TargetGeneration: "/opt/open-habitat/generations/" + strings.Repeat("2", 64),
		SourceRuntime:    "/runtime/source", TargetRuntime: "/runtime/target",
		Machine: "machine", WorkDigest: trialWorkDigest([]upgradeUser{{Name: "fixture", UID: 12345}}),
		DoctorDigest: "doctor", EffectsDigest: "effects",
		Pins:      trialPins{Source: Release{"1.0.0", strings.Repeat("1", 64)}, Target: Release{"2.0.0", strings.Repeat("2", 64)}},
		Selectors: []trialSelector{{"/opt/open-habitat/current", "old", "new"}},
	}
	base.Plan = base.approvalID()
	if base.Plan != base.approvalID() {
		t.Fatal("approval id not stable")
	}
	for _, change := range []func(*trialSwitch){
		func(s *trialSwitch) { s.EffectsDigest = "other" },
		func(s *trialSwitch) { s.DoctorDigest = "other" },
		func(s *trialSwitch) { s.Pins.TargetBinary = strings.Repeat("f", 64) },
	} {
		changed := base
		change(&changed)
		if changed.approvalID() == base.Plan {
			t.Fatal("change did not affect approval")
		}
	}
	makePlan := func() trialSwitch {
		s := base
		s.Taskfleet = &trialHomePlans{Dir: "/admission", Target: trialHomeArtifact{Path: "/target/taskfleet", SHA: strings.Repeat("a", 64), Version: "0.36.0"},
			Artifacts: []trialHomeArtifact{{Path: "/old/taskfleet", SHA: strings.Repeat("b", 64), Version: "0.28.1"}},
			Homes:     []trialBoundHome{{Name: "person", UID: 12345, GID: 12345, Home: "/home/person/.taskfleet", Identity: "identity"}}}
		trialSetNonce(&s)
		return s
	}
	one, two := makePlan(), makePlan()
	if got := trialPlanApproval("", "", one.Plan); got != one.Plan {
		t.Fatalf("dry-run preview used approval %q instead of the draft plan %q", got, one.Plan)
	}
	if got := trialPlanApproval(strings.Repeat("c", 64), "", one.Plan); got != strings.Repeat("c", 64) {
		t.Fatalf("live run ignored its explicit approval: %q", got)
	}
	if one.Plan == "" || one.Plan != two.Plan || one.Taskfleet.Nonce == "" || len(one.Taskfleet.Nonce) != 32 {
		t.Fatalf("nonce/plan = %q %q / %+v", one.Plan, two.Plan, one.Taskfleet.Nonce)
	}
	// Artifacts, sources and the journal salt are part of the approval, not
	// only pins and selectors.
	for _, change := range []func(*trialSwitch){
		func(s *trialSwitch) { s.Taskfleet.Artifacts[0].Path = "/other/taskfleet" },
		func(s *trialSwitch) {
			s.Taskfleet.Homes[0].Source = new(string)
			*s.Taskfleet.Homes[0].Source = "/old/taskfleet"
		},
		func(s *trialSwitch) { s.JournalSalt = "after-an-earlier-closed-plan" },
		func(s *trialSwitch) { s.Taskfleet = nil },
	} {
		changed := makePlan()
		change(&changed)
		trialSetNonce(&changed)
		if changed.Plan == one.Plan {
			t.Fatal("changed home plan or journal salt did not change the approval")
		}
	}
}

func TestTrialDirectLayoutProbeAndMarker(t *testing.T) {
	// The layout probe is a fixed shell script run as the account; exercise
	// its exact text through /bin/sh.
	home := t.TempDir()
	run := func() (string, error) {
		cmd := execCommand(t, home, trialHomeLayoutProbe)
		return cmd()
	}
	if out, err := run(); err != nil || out != "absent\n" {
		t.Fatalf("absent home: %q %v", out, err)
	}
	root := filepath.Join(home, ".taskfleet")
	mustSelector(t, os.MkdirAll(root, 0700))
	if out, err := run(); err != nil || out != "empty\n" {
		t.Fatalf("empty home: %q %v", out, err)
	}
	mustSelector(t, os.Mkdir(filepath.Join(root, "runs"), 0700))
	if out, err := run(); err != nil || out != "legacy\n" {
		t.Fatalf("legacy home: %q %v", out, err)
	}
	mustSelector(t, os.MkdirAll(filepath.Join(root, "formats", "4"), 0700))
	if out, err := run(); err != nil || out != "isolated4\n" {
		t.Fatalf("four home: %q %v", out, err)
	}
	mustSelector(t, os.MkdirAll(filepath.Join(root, "formats", "5"), 0700))
	if out, err := run(); err != nil || out != "isolated5\n" {
		t.Fatalf("five home: %q %v", out, err)
	}
}

func TestTrialDirectMachineIdentitySurvivesReboot(t *testing.T) {
	dir := t.TempDir()
	machine := filepath.Join(dir, "machine-id")
	boot1, boot2 := filepath.Join(dir, "boot1"), filepath.Join(dir, "boot2")
	mustSelector(t, os.WriteFile(machine, []byte("0123456789abcdef0123456789abcdef\n"), 0600))
	mustSelector(t, os.WriteFile(boot1, []byte("11111111-1111-4111-8111-111111111111\n"), 0600))
	mustSelector(t, os.WriteFile(boot2, []byte("22222222-2222-4222-8222-222222222222\n"), 0600))
	a, err := trialMachineIdentityFrom(inspectSources{machineID: machine, bootID: boot1})
	mustSelector(t, err)
	b, err := trialMachineIdentityFrom(inspectSources{machineID: machine, bootID: boot2})
	mustSelector(t, err)
	if a == "" || a != b {
		t.Fatalf("boot id changed the machine identity: %q %q", a, b)
	}
	changed := filepath.Join(dir, "changed")
	mustSelector(t, os.WriteFile(changed, []byte("ffffffffffffffffffffffffffffffff\n"), 0600))
	c, err := trialMachineIdentityFrom(inspectSources{machineID: changed, bootID: boot1})
	mustSelector(t, err)
	if c == a {
		t.Fatal("machine id change did not change the machine identity")
	}
}

func TestTrialDirectAdmissionMarkerScript(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, ".taskfleet")
	format := filepath.Join(root, "formats", "5")
	mustSelector(t, os.MkdirAll(format, 0700))
	run := func() error {
		cmd := exec.CommandContext(t.Context(), "/bin/sh", "-c", "export TASKFLEET_HOME=$HOME/.taskfleet; "+trialAdmissionMarkerScript)
		cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin", "TMPDIR=" + t.TempDir()}
		return cmd.Run()
	}
	mustSelector(t, run())
	st, err := os.Lstat(filepath.Join(format, ".habitat-admitted"))
	mustSelector(t, err)
	if !st.Mode().IsRegular() || st.Mode().Perm() != 0600 || st.Size() != 0 {
		t.Fatalf("marker = %v size %d", st.Mode(), st.Size())
	}
	if err := run(); err != nil {
		t.Fatalf("idempotent marker repeat: %v", err)
	}
	// A symlink is replaced atomically, never followed into its target.
	mustSelector(t, os.Remove(filepath.Join(format, ".habitat-admitted")))
	outside := filepath.Join(home, "outside")
	mustSelector(t, os.WriteFile(outside, []byte("untouched"), 0600))
	mustSelector(t, os.Symlink(outside, filepath.Join(format, ".habitat-admitted")))
	mustSelector(t, run())
	if b, err := os.ReadFile(outside); err != nil || string(b) != "untouched" {
		t.Fatalf("marker script followed a symlink: %q %v", b, err)
	}
	if st, err := os.Lstat(filepath.Join(format, ".habitat-admitted")); err != nil || !st.Mode().IsRegular() || st.Mode()&os.ModeSymlink != 0 {
		t.Fatalf("marker was not replaced by a regular file: %v %v", st, err)
	}
}

func execCommand(t *testing.T, home, script string) func() (string, error) {
	t.Helper()
	return func() (string, error) {
		cmd := exec.CommandContext(t.Context(), "/bin/sh", "-c", script)
		cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin", "TMPDIR=" + t.TempDir()}
		b, err := cmd.Output()
		return string(b), err
	}
}

func TestTrialDirectManagedLauncherAdmission(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("node is required for the managed launcher fixture")
	}
	raw, err := os.ReadFile("../../runtime/core/taskfleet/bin/taskfleet")
	mustSelector(t, err)
	base := t.TempDir()
	admission := filepath.Join(base, "admission")
	mustSelector(t, os.Mkdir(admission, 0711))
	script := strings.ReplaceAll(string(raw), "/var/lib/open-habitat-taskfleet-admission", admission)
	layout := filepath.Join(base, "runtime")
	binDir := filepath.Join(layout, "taskfleet", "bin")
	mustSelector(t, os.MkdirAll(binDir, 0700))
	mustSelector(t, os.MkdirAll(filepath.Join(layout, "bin"), 0700))
	mustSelector(t, os.WriteFile(filepath.Join(binDir, "taskfleet"), []byte(script), 0700))
	mustSelector(t, os.Symlink(node, filepath.Join(layout, "bin", "node")))
	router := filepath.Join(layout, "taskfleet", "taskfleet")
	called := filepath.Join(base, "called")
	freshPolicy := `{"schema_version":1,"data":{"state_transition":{"contract_version":1,"policy":"isolated-5","new_run_store":"formats/5/records","empty_home_init_platforms":["linux"],"active_policy":{"policy":"isolated-5","new_run_store":"formats/5/records","schema_four_writer":"absent","legacy_writer":"unqualified"}}}}`
	retainedPolicy := `{"schema_version":1,"data":{"state_transition":{"contract_version":1,"policy":"isolated-5","new_run_store":"formats/5/records","empty_home_init_platforms":["linux"],"active_policy":{"policy":"isolated-5","new_run_store":"formats/5/records","schema_four_writer":"retained-predecessor","legacy_writer":"retained-predecessor"}}}}`
	routerScript := "#!/bin/sh\nprintf x >> " + called + "\nprintf '%s\\n' \"$(cat \"$HOME/policy\")\"\n"
	mustSelector(t, os.WriteFile(router, []byte(routerScript), 0700))
	home := filepath.Join(base, "home")
	mustSelector(t, os.Mkdir(home, 0700))
	mustSelector(t, os.WriteFile(filepath.Join(home, "policy"), []byte(freshPolicy), 0600))
	tfhome := filepath.Join(home, ".taskfleet")
	mustSelector(t, os.MkdirAll(filepath.Join(tfhome, "formats", "5"), 0700))
	mustSelector(t, os.WriteFile(filepath.Join(tfhome, "formats", "5", "policy.json"), []byte("{}"), 0600))
	run := func() (string, error) {
		_ = os.Remove(called)
		cmd := exec.CommandContext(t.Context(), filepath.Join(binDir, "taskfleet"), "version", "--json")
		cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin", "TMPDIR=" + base}
		var stderr bytes.Buffer
		cmd.Stderr = &stderr
		_, err := cmd.Output()
		calls, _ := os.ReadFile(called)
		return string(calls) + "|" + stderr.String(), err
	}
	grant := func(uid int, state, retry string) []byte {
		g := trialLaunchGrant{Schema: 1, Account: filepath.Base(home), UID: uint32(uid), Home: tfhome, Identity: "identity",
			Operation: strings.Repeat("a", 32), Plan: strings.Repeat("b", 64), TargetSHA: strings.Repeat("c", 64), Router: router,
			Result: trialHomeResult{Account: filepath.Base(home), State: state, Retry: retry}}
		b, err := json.Marshal(g)
		mustSelector(t, err)
		return b
	}
	uid := os.Getuid()
	grantPath := filepath.Join(admission, fmt.Sprintf("%d.json", uid))
	// No directory yet: ordinary behavior, router is called.
	mustSelector(t, os.RemoveAll(admission))
	if out, err := run(); err != nil || !strings.HasPrefix(out, "x") {
		t.Fatalf("ordinary launcher: %q %v", out, err)
	}
	mustSelector(t, os.Mkdir(admission, 0711))
	// A preview-created directory with open mode must not block launches.
	mustSelector(t, os.WriteFile(filepath.Join(admission, "mode"), []byte("open\n"), 0644))
	if out, err := run(); err != nil || !strings.HasPrefix(out, "x") {
		t.Fatalf("open preview launcher: %q %v", out, err)
	}
	// Closed window without a decision refuses an unknown account before router.
	mustSelector(t, os.WriteFile(filepath.Join(admission, "mode"), []byte("closed\n"), 0644))
	if out, err := run(); err == nil || !strings.Contains(out, "taskfleet_home_admission_pending") || !strings.HasPrefix(out, "|") {
		t.Fatalf("closed unknown account: %q %v", out, err)
	}
	// Pending grant reports the exact retry without touching Taskfleet.
	mustSelector(t, os.WriteFile(grantPath, grant(uid, "pending", "owner retry command"), 0640))
	if out, err := run(); err == nil || !strings.Contains(out, "owner retry command") || !strings.Contains(out, "taskfleet_home_admission_pending") || !strings.HasPrefix(out, "|") {
		t.Fatalf("pending grant: %q %v", out, err)
	}
	// Done grant allows retained-predecessor homes even without the old
	// installer marker, while the policy check still requires an admitted home.
	mustSelector(t, os.WriteFile(filepath.Join(home, "policy"), []byte(retainedPolicy), 0600))
	mustSelector(t, os.WriteFile(grantPath, grant(uid, "done", ""), 0640))
	if out, err := run(); err != nil || !strings.HasPrefix(out, "x") || !strings.HasSuffix(out, "|") {
		t.Fatalf("done grant: %q %v", out, err)
	}
	// A grant for a different router refuses instead of admitting another release.
	bad := grant(uid, "done", "")
	bad = bytes.Replace(bad, []byte(router), []byte("/other/router"), 1)
	mustSelector(t, os.WriteFile(grantPath, bad, 0640))
	if out, err := run(); err == nil || strings.Contains(out, "|x") {
		t.Fatalf("foreign router grant: %q %v", out, err)
	}
}
