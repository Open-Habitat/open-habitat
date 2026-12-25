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
	site := Site{Storage: Storage{HomeUUID: "00000000-0000-4000-8000-000000000000"}}
	prep := trialPrepared{sourceRaw: []byte("a"), targetRaw: []byte("b"), sourceGen: base.SourceGeneration, targetGen: base.TargetGeneration, sourceCore: base.SourceRuntime, targetCore: base.TargetRuntime}
	one := trialDeterministicNonce(site, site, base.Pins, base.Selectors, nil, DoctorReport{}, prep)
	two := trialDeterministicNonce(site, site, base.Pins, base.Selectors, nil, DoctorReport{}, prep)
	if one != two || len(one) != 32 || !digestRE.MatchString(one+one) {
		t.Fatalf("nonce = %q %q", one, two)
	}
	changedPins := base.Pins
	changedPins.TargetBinary = strings.Repeat("e", 64)
	if trialDeterministicNonce(site, site, changedPins, base.Selectors, nil, DoctorReport{}, prep) == one {
		t.Fatal("nonce ignored a changed target pin")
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

func execCommand(t *testing.T, home, script string) func() (string, error) {
	t.Helper()
	return func() (string, error) {
		cmd := exec.CommandContext(t.Context(), "/bin/sh", "-c", script)
		cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin", "TMPDIR=" + t.TempDir()}
		b, err := cmd.Output()
		return string(b), err
	}
}
