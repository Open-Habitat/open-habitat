//go:build linux && newest_release_trial

package host

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"debug/elf"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/provision"
	"golang.org/x/sys/unix"
)

const trialAdmissionDir = "/var/lib/open-habitat-taskfleet-admission"

// The managed worker launcher and tests read these stable records. The keyed
// per-operation status remains the journal's exact receipt.
type trialLaunchGrant struct {
	Schema    int             `json:"schema_version"`
	Account   string          `json:"account"`
	UID       uint32          `json:"uid"`
	Home      string          `json:"home"`
	Identity  string          `json:"identity"`
	Operation string          `json:"operation"`
	Plan      string          `json:"plan"`
	TargetSHA string          `json:"target_sha256"`
	Router    string          `json:"router"`
	Result    trialHomeResult `json:"result"`
}

func publishTrialLaunchGrant(dir string, s trialSwitch, h trialBoundHome, r trialHomeResult) error {
	g := trialLaunchGrant{1, h.Name, h.UID, h.Home, h.Identity, s.Operation, s.Plan, s.Pins.TargetBinary,
		filepath.Join(s.TargetRuntime, strings.TrimPrefix(s.Pins.Writer.Path, "runtime/")), r}
	if r.State != "done" && r.Retry == "" {
		g.Result.Retry = trialHomeRetry(s)
	}
	b, err := json.Marshal(g)
	if err != nil {
		return err
	}
	return trialPublishHome(dir, fmt.Sprintf("%d.json", h.UID), h.GID, b)
}

func publishTrialAdmissionMode(dir, mode string) error {
	if mode != "closed" && mode != "open" {
		return ErrTrust
	}
	f, err := os.CreateTemp(dir, ".mode-")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.WriteString(mode + "\n")
	if err == nil {
		err = f.Chmod(0644)
	}
	if err == nil {
		err = f.Sync()
	}
	if err = errors.Join(err, f.Close()); err != nil {
		return err
	}
	if err := os.Rename(f.Name(), filepath.Join(dir, "mode")); err != nil {
		return err
	}
	return syncDirectory(dir)
}

func ensureTrialAdmissionDir() error {
	if err := ensurePolicyDir(trialAdmissionDir, 0); err != nil {
		return err
	}
	if err := os.Chmod(trialAdmissionDir, 0711); err != nil {
		return err
	}
	// A preview may create the directory before any switch window exists.
	// Until the fence publishes "closed", absence of a grant must not block
	// ordinary managed launches.
	if _, err := os.Lstat(filepath.Join(trialAdmissionDir, "mode")); errors.Is(err, os.ErrNotExist) {
		return publishTrialAdmissionMode(trialAdmissionDir, "open")
	} else if err != nil {
		return err
	}
	return nil
}

func (p trialHomePlans) publishPendingGrants(s trialSwitch, owner uint32) error {
	if p.Dir != trialAdmissionDir {
		return nil
	}
	if err := p.verify(owner); err != nil {
		return err
	}
	if err := ensureTrialAdmissionDir(); err != nil {
		return err
	}
	if err := publishTrialAdmissionMode(p.Dir, "closed"); err != nil {
		return err
	}
	for _, h := range p.Homes {
		r := trialHomeResult{Account: h.Name, State: "pending", Reason: "admission_window_open", Retry: trialHomeRetry(s)}
		if err := publishTrialLaunchGrant(p.Dir, s, h, r); err != nil {
			return err
		}
	}
	return syncDirectory(p.Dir)
}

// Asset source: a verified guide-style directory or the official GitHub
// release download. Every byte is still checked against the publication pin
// by trialSpool/trialBinaryDigest; the source only supplies bytes.
func trialAssetOpener(ctx context.Context, assetDir string) trialOpenAsset {
	return trialAssetOpenerAs(ctx, assetDir, 0)
}

func trialAssetOpenerAs(ctx context.Context, assetDir string, owner uint32) trialOpenAsset {
	client := &http.Client{Timeout: 30 * time.Minute}
	return func(ctx context.Context, ref trialAssetRef) (io.ReadCloser, error) {
		if assetDir != "" {
			if !archiveReleaseRE.MatchString(ref.Tag) || !archiveRE.MatchString(ref.Name) || strings.Contains(ref.Name, "/") {
				return nil, errTrialPublication
			}
			dir, err := openDir(filepath.Join(assetDir, ref.Tag), owner, false)
			if err != nil {
				return nil, err
			}
			fd, err := unix.Openat(dir, ref.Name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
			unix.Close(dir)
			if err != nil {
				return nil, err
			}
			var st unix.Stat_t
			if unix.Fstat(fd, &st) != nil || st.Uid != owner || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0022 != 0 || st.Nlink != 1 || st.Size <= 0 || st.Size > 16<<30 {
				unix.Close(fd)
				return nil, ErrTrust
			}
			return os.NewFile(uintptr(fd), ref.Name), nil
		}
		url := "https://github.com/Open-Habitat/open-habitat/releases/download/" + ref.Tag + "/" + ref.Name
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			return nil, err
		}
		resp, err := client.Do(req)
		if err != nil {
			return nil, err
		}
		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			return nil, fmt.Errorf("%w: release asset HTTP %d", errTrialPublication, resp.StatusCode)
		}
		return resp.Body, nil
	}
}

func trialReadMetadataDir(dir string, asOf time.Time) ([]trialPublication, error) {
	return trialReadMetadataDirAs(dir, asOf, 0)
}

func trialReadMetadataDirAs(dir string, asOf time.Time, owner uint32) ([]trialPublication, error) {
	fd, err := openDir(dir, owner, false)
	if err != nil {
		return nil, err
	}
	defer unix.Close(fd)
	scan, err := unix.Dup(fd)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(scan), dir)
	names, err := f.Readdirnames(-1)
	f.Close()
	if err != nil {
		return nil, err
	}
	slices.Sort(names)
	var list []trialPublication
	seen := map[string]bool{}
	for _, name := range names {
		if !strings.HasSuffix(name, ".json") || strings.HasPrefix(name, ".") {
			continue
		}
		b, err := trustedBytesAs(filepath.Join(dir, name), 4<<20, owner)
		if err != nil || strictJSON(b) != nil {
			return nil, errTrialPublication
		}
		var p trialPublication
		if json.Unmarshal(b, &p) != nil || p.Tag+".json" != name || seen[p.Tag] || p.PublishedAt.IsZero() || p.PublishedAt.After(asOf) {
			return nil, errTrialPublication
		}
		seen[p.Tag] = true
		list = append(list, p)
	}
	if len(list) == 0 {
		return nil, errTrialPublication
	}
	return list, nil
}

func trialHeadPublication(h trialHandoff) (trialPublication, error) {
	head, err := trialHead(h.Metadata, h.SelectedAt)
	if err != nil || head.Tag != h.TargetTag {
		return trialPublication{}, errTrialPublication
	}
	return head, nil
}

// trialTargetRelease returns the authenticated target manifest already pinned
// by authenticateTrial.
func trialTargetRelease(ctx context.Context, h trialHandoff, arch string, open trialOpenAsset) (AuthenticatedRelease, error) {
	head, err := trialHeadPublication(h)
	if err != nil {
		return AuthenticatedRelease{}, err
	}
	return trialManifest(ctx, head, arch, h.SelectedAt, open)
}

func trialArch() (string, error) {
	switch runtime.GOARCH {
	case "amd64", "arm64":
		return runtime.GOARCH, nil
	}
	return "", ErrReleasePlatform
}

func trialStageSpace(targetR AuthenticatedRelease, packageSize int64) []Check {
	var required int64 = 128 << 20
	for _, a := range targetR.manifest.Artifacts {
		required += a.ExpandedSize
	}
	if packageSize > 0 {
		required += packageSize
	}
	check := func(code, dir string) Check {
		var st unix.Statfs_t
		if unix.Statfs(dir, &st) != nil || st.Bsize <= 0 || st.Bavail < uint64(required)/uint64(st.Bsize)+1 || st.Files != 0 && st.Ffree < 64 {
			return Check{code, "fail", "staging_space_unavailable"}
		}
		return Check{code, "pass", "staging_space_observed"}
	}
	spool := trialSpoolRoot()
	if spool == "" {
		spool = os.TempDir()
	}
	var spoolRequired int64 = 128 << 20
	for _, a := range targetR.manifest.Artifacts {
		if a.Size > spoolRequired {
			spoolRequired = a.Size
		}
	}
	if packageSize > spoolRequired {
		spoolRequired = packageSize
	}
	spoolCheck := func() Check {
		var st unix.Statfs_t
		if unix.Statfs(spool, &st) != nil || st.Bsize <= 0 || st.Bavail < uint64(spoolRequired)/uint64(st.Bsize)+1 || st.Files != 0 && st.Ffree < 64 {
			return Check{"upgrade.spool_space", "fail", "staging_space_unavailable"}
		}
		return Check{"upgrade.spool_space", "pass", "staging_space_observed"}
	}
	return []Check{check("upgrade.staging_space", installPrefix), check("upgrade.journal_space", filepath.Dir(operationDir)), spoolCheck()}
}

func trialPrerequisiteChecks(ctx context.Context, s Site, r AuthenticatedRelease) ([]Check, []Action) {
	actions := []Action{}
	c, err := r.ObserveRuntimePackages(ctx, s.Profiles)
	if err != nil || c.Status == "unavailable" {
		return []Check{{"upgrade.runtime_packages", "unavailable", "runtime_package_observation_required"}}, actions
	}
	if c.Status != "pass" {
		out, err := queryRuntimePackages(ctx)
		if err != nil {
			return []Check{{"upgrade.runtime_packages", "unavailable", "runtime_package_observation_required"}}, actions
		}
		observed, err := parseRuntimePackages(out)
		if err != nil {
			return []Check{{"upgrade.runtime_packages", "unavailable", "runtime_package_observation_required"}}, actions
		}
		missing, err := r.unmetUbuntuRequirements(s.Profiles, observed)
		if err != nil {
			return []Check{{"upgrade.runtime_packages", "fail", "ubuntu_requirements_invalid"}}, actions
		}
		for _, p := range missing {
			actions = append(actions, Action{"ubuntu.package." + p.Name, "planned", "apt_install_required_minimum_" + p.Version})
		}
		if err := transitionUbuntuPackages(ctx, s.Profiles, r, observed, false, nativeCommandTimeout); err != nil {
			reason := "ubuntu_package_requirement_unsatisfiable"
			var requirement *UbuntuRequirementError
			if errors.As(err, &requirement) {
				reason = "ubuntu_package_candidate_cannot_meet_" + requirement.Name
			}
			return []Check{{"upgrade.runtime_packages", "fail", reason}}, actions
		}
	}
	return []Check{{"upgrade.runtime_packages", "pass", "runtime_packages_ready"}}, actions
}

// Stage the authenticated target generation while the source still serves.
// Only private payload and generation paths are written; no selector, unit,
// package or declaration changes here.
func trialStageTarget(ctx context.Context, targetSite Site, siteRaw []byte, targetR AuthenticatedRelease, pins trialPins, open trialOpenAsset, clock func() int64) ([]PayloadTiming, error) {
	if clock == nil {
		clock = func() int64 { return 0 }
	}
	gen := generationPath(targetSite)
	if _, err := os.Lstat(gen); err == nil {
		if err := trialInstalledBinary(filepath.Join(gen, "open-habitat"), pins.TargetBinary, 0); err != nil {
			return nil, err
		}
		if err := generationPayloadMatches(ctx, targetSite, targetR); err != nil {
			return nil, err
		}
		if err := generationProductMatches(targetSite, targetR); err != nil {
			return nil, err
		}
		raw, err := trustedBytesAs(filepath.Join(gen, "release.json"), MaxReleaseManifestBytes, 0)
		if err != nil || trialDigest(raw) != pins.Target.ManifestSHA256 {
			return nil, ErrReleaseTarget
		}
		ps, err := nativePreparePolicies(ctx, targetSite)
		if err != nil {
			return nil, err
		}
		wantUnits, _ := json.Marshal(append(ps, applyUnitPolicies(targetSite)...))
		stagedSite, siteErr := trustedBytesAs(filepath.Join(gen, "site.json"), MaxSiteBytes, 0)
		gotUnits, unitsErr := trustedBytesAs(filepath.Join(gen, "unit-policies.json"), MaxReleaseManifestBytes, 0)
		if siteErr != nil || unitsErr != nil {
			return nil, ErrRecovery
		}
		if !bytes.Equal(stagedSite, siteRaw) || !bytes.Equal(gotUnits, wantUnits) {
			if target, err := os.Readlink(filepath.Join(installPrefix, "current")); err == nil && target == gen {
				return nil, ErrRecovery
			}
			fd, err := openDir(gen, 0, false)
			if err != nil {
				return nil, err
			}
			defer unix.Close(fd)
			if !bytes.Equal(stagedSite, siteRaw) {
				if err := replaceAtMode(fd, "site.json", siteRaw, 0600); err != nil {
					return nil, err
				}
			}
			if !bytes.Equal(gotUnits, wantUnits) {
				if err := replaceAtMode(fd, "unit-policies.json", wantUnits, 0644); err != nil {
					return nil, err
				}
			}
		}
		rt, err := generationRuntime(gen, "core")
		if err != nil {
			return nil, err
		}
		writer := filepath.Join(rt, strings.TrimPrefix(pins.Writer.Path, "runtime/"))
		if err := trialInstalledBinary(writer, pins.Writer.SHA, 0); err != nil {
			return nil, ErrTaskfleetCutover
		}
		return nil, nil
	} else if !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	parent, err := openGenerationStage(generationStageParent, generationParent, 0)
	if err != nil {
		return nil, err
	}
	defer parent.Close()
	artifacts, err := targetR.Select(targetSite.Profiles)
	if err != nil {
		return nil, err
	}
	archiveOpen := func(name string) (io.ReadCloser, error) {
		for _, ref := range pins.Archives {
			if ref.Name == name {
				return open(ctx, ref)
			}
		}
		return nil, errTrialPublication
	}
	payloads, timings, err := targetR.ensurePayloads(ctx, artifacts, installPrefix, parent, archiveOpen, 0, clock)
	if err != nil {
		return nil, errors.Join(ErrRuntimeStage, err)
	}
	name := "generation-" + rand.Text()
	if err := parent.Mkdir(name, 0700); err != nil {
		return nil, errors.Join(ErrRuntimeStage, ErrReleaseStage)
	}
	stage := generationStageParent + "/" + name
	defer os.RemoveAll(stage)
	if err := linkPayloads(stage, payloads); err != nil {
		return nil, err
	}
	files, err := trialExtractProduct(ctx, pins.TargetPackage, pins, stage, open)
	if err != nil {
		return nil, err
	}
	b, _ := json.Marshal(files)
	if err := os.WriteFile(stage+"/product.json", b, 0644); err != nil {
		return nil, err
	}
	ps, err := nativePreparePolicies(ctx, targetSite)
	if err != nil {
		return nil, err
	}
	unitBytes, _ := json.Marshal(append(ps, applyUnitPolicies(targetSite)...))
	if err := os.WriteFile(stage+"/unit-policies.json", unitBytes, 0644); err != nil {
		return nil, err
	}
	if err := os.WriteFile(stage+"/site.json", siteRaw, 0600); err != nil {
		return nil, err
	}
	manifest, err := EncodeRelease(targetR.manifest)
	if err != nil || trialDigest(manifest) != pins.Target.ManifestSHA256 {
		return nil, ErrReleaseTarget
	}
	if err := os.WriteFile(stage+"/release.json", manifest, 0644); err != nil {
		return nil, err
	}
	if err := os.Chmod(stage, 0755); err != nil {
		return nil, err
	}
	if err := syncTree(stage); err != nil {
		return nil, err
	}
	if err := publishGeneration(stage, gen); err != nil {
		if _, statErr := os.Lstat(gen); statErr == nil {
			_, err := trialStageTarget(ctx, targetSite, siteRaw, targetR, pins, open, clock)
			return timings, err
		}
		return nil, err
	}
	if err := generationProductMatches(targetSite, targetR); err != nil {
		return nil, err
	}
	if err := generationPayloadMatches(ctx, targetSite, targetR); err != nil {
		return nil, err
	}
	rt, err := generationRuntime(gen, "core")
	if err != nil {
		return nil, err
	}
	writer := filepath.Join(rt, strings.TrimPrefix(pins.Writer.Path, "runtime/"))
	if err := trialInstalledBinary(writer, pins.Writer.SHA, 0); err != nil {
		return nil, ErrTaskfleetCutover
	}
	return timings, nil
}

func trialElfMachine(b []byte, arch string) bool {
	machine := uint16(elf.EM_X86_64)
	if arch == "arm64" {
		machine = uint16(elf.EM_AARCH64)
	}
	return len(b) >= 20 && bytes.Equal(b[:6], []byte("\x7fELF\x02\x01")) && binary.LittleEndian.Uint16(b[18:20]) == machine
}

// Extract only authenticated product files from the pinned product package.
// The whole package digest is checked in trialSpool before parsing; entries
// outside the product inventory, links, devices and duplicate names refuse.
func trialExtractProduct(ctx context.Context, ref trialAssetRef, pins trialPins, stage string, open trialOpenAsset) ([]productFile, error) {
	f, err := trialSpool(ctx, open, ref)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	gz, err := gzip.NewReader(f)
	if err != nil {
		return nil, errTrialPublication
	}
	defer gz.Close()
	prefix := strings.TrimSuffix(ref.Name, ".tar.gz")
	bounded := &io.LimitedReader{R: contextReader{ctx, gz}, N: (4 << 30) + 1}
	tr := tar.NewReader(bounded)
	seen := map[string]bool{}
	files := []productFile{}
	for {
		h, err := tr.Next()
		if err == io.EOF {
			break
		}
		if err != nil || ctx.Err() != nil {
			return nil, errTrialPublication
		}
		if h.Typeflag == tar.TypeDir {
			continue
		}
		if h.Typeflag != tar.TypeReg {
			return nil, errTrialPublication
		}
		if !strings.HasPrefix(h.Name, prefix+"/") || strings.Contains(h.Name, "\\") || strings.ContainsAny(h.Name, "\r\n\x00") || h.Size < 0 || h.Size > 4<<30 {
			return nil, errTrialPublication
		}
		rel := strings.TrimPrefix(h.Name, prefix+"/")
		if !filepath.IsLocal(rel) || rel != filepath.ToSlash(rel) {
			return nil, errTrialPublication
		}
		var destRel string
		var mode os.FileMode
		switch rel {
		case "bin/open-habitat":
			destRel, mode = "open-habitat", 0755
		case "bin/open-habitat-mcp-relay":
			destRel, mode = "open-habitat-mcp-relay", 0755
		case "bin/iron-proxy":
			destRel, mode = "iron-proxy", 0755
		default:
			if !strings.HasPrefix(rel, "web/") {
				continue
			}
			destRel, mode = rel, 0644
		}
		if seen[destRel] {
			return nil, errTrialPublication
		}
		seen[destRel] = true
		var r io.Reader = tr
		if mode == 0755 {
			head := make([]byte, 20)
			if _, err := io.ReadFull(tr, head); err != nil || !trialElfMachine(head, platformArchitecture(pins.Writer.Platform)) {
				return nil, ErrReleasePlatform
			}
			r = io.MultiReader(bytes.NewReader(head), tr)
		}
		dest := stage + "/" + destRel
		if err := os.MkdirAll(filepath.Dir(dest), 0755); err != nil {
			return nil, err
		}
		out, err := os.OpenFile(dest, os.O_CREATE|os.O_EXCL|os.O_WRONLY, mode)
		if err != nil {
			return nil, err
		}
		hsh := sha256.New()
		n, err := io.Copy(io.MultiWriter(out, hsh), io.LimitReader(r, h.Size+1))
		if err == nil && n != h.Size {
			err = io.ErrShortWrite
		}
		if err == nil {
			err = out.Chmod(mode)
		}
		if err == nil {
			err = out.Sync()
		}
		err = errors.Join(err, out.Close())
		if err != nil {
			return nil, err
		}
		digest := hex.EncodeToString(hsh.Sum(nil))
		if destRel == "open-habitat" && digest != pins.TargetBinary {
			return nil, errTrialPublication
		}
		files = append(files, productFile{destRel, digest, uint32(mode)})
	}
	if _, err := io.Copy(io.Discard, bounded); err != nil || bounded.N == 0 {
		return nil, errTrialPublication
	}
	for _, want := range []string{"open-habitat", "open-habitat-mcp-relay", "iron-proxy", "web/index.html"} {
		if !seen[want] {
			return nil, errTrialPublication
		}
	}
	return files, nil
}

// Collect the authenticated retained writer inventory from every installed
// generation and every retained writer link. A linked path whose target cannot
// be authenticated is reported, never guessed or replaced.
func trialWriterInventory(targetPath string) ([]trialHomeArtifact, []string, error) {
	byPath := map[string]trialHomeArtifact{}
	canonical := map[string]trialHomeArtifact{}
	entries, err := os.ReadDir(generationParent)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, nil, err
	}
	for _, entry := range entries {
		if !entry.IsDir() || !digestRE.MatchString(entry.Name()) {
			continue
		}
		gen := filepath.Join(generationParent, entry.Name())
		b, err := trustedBytesAs(gen+"/release.json", MaxReleaseManifestBytes, 0)
		if err != nil || trialDigest(b) != entry.Name() {
			return nil, nil, ErrTaskfleetCutover
		}
		var head struct {
			Version string `json:"version"`
		}
		if json.Unmarshal(b, &head) != nil {
			return nil, nil, ErrTaskfleetCutover
		}
		r, err := AuthenticateRelease(b, Release{head.Version, entry.Name()})
		if err != nil {
			return nil, nil, ErrTaskfleetCutover
		}
		version, member, sha := taskfleetPin(r.manifest)
		if version == "" || member == "" || !digestRE.MatchString(sha) {
			continue
		}
		rt, err := generationRuntime(gen, "core")
		if err != nil {
			return nil, nil, ErrTaskfleetCutover
		}
		writer := filepath.Join(rt, strings.TrimPrefix(member, "runtime/"))
		if err := trialInstalledBinary(writer, sha, 0); err != nil {
			return nil, nil, ErrTaskfleetCutover
		}
		artifact := trialHomeArtifact{Path: writer, SHA: sha, Version: version}
		if writer != targetPath {
			byPath[writer] = artifact
		}
		if resolved, err := filepath.EvalSymlinks(writer); err == nil {
			canonical[resolved] = artifact
		}
	}
	unqualified := []string{}
	for _, name := range []string{"taskfleet-legacy", "taskfleet-schema-4"} {
		link := filepath.Join(installPrefix, name)
		st, err := os.Lstat(link)
		if errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil || st.Mode()&os.ModeSymlink == 0 || st.Sys().(*syscall.Stat_t).Uid != 0 {
			unqualified = append(unqualified, link)
			continue
		}
		target, err := os.Readlink(link)
		if err != nil || !filepath.IsAbs(target) || filepath.Clean(target) != target {
			unqualified = append(unqualified, link)
			continue
		}
		resolved, err := filepath.EvalSymlinks(target)
		if err != nil {
			unqualified = append(unqualified, link)
			continue
		}
		artifact, ok := canonical[resolved]
		if !ok || artifact.Path == targetPath {
			unqualified = append(unqualified, link)
			continue
		}
		alias := artifact
		alias.Path = link
		byPath[link] = alias
	}
	artifacts := make([]trialHomeArtifact, 0, len(byPath))
	for _, a := range byPath {
		artifacts = append(artifacts, a)
	}
	slices.SortFunc(artifacts, func(a, b trialHomeArtifact) int { return strings.Compare(a.Path, b.Path) })
	slices.Sort(unqualified)
	return artifacts, unqualified, nil
}

const trialHomeLayoutProbe = canonicalTaskfleetHome + `
if [ ! -e "$TASKFLEET_HOME" ]; then
    printf '%s\n' absent
    exit 0
fi
[ -d "$TASKFLEET_HOME" ] && [ -r "$TASKFLEET_HOME" ] && [ -x "$TASKFLEET_HOME" ] || exit 41
if [ -e "$TASKFLEET_HOME/formats/5" ] || [ -L "$TASKFLEET_HOME/formats/5" ]; then
    printf '%s\n' isolated5
    exit 0
fi
if [ -e "$TASKFLEET_HOME/formats/4" ] || [ -L "$TASKFLEET_HOME/formats/4" ]; then
    printf '%s\n' isolated4
    exit 0
fi
for p in runs idempotency abandoned-creations .structured-fixtures; do
    if [ -e "$TASKFLEET_HOME/$p" ] || [ -L "$TASKFLEET_HOME/$p" ]; then
        printf '%s\n' legacy
        exit 0
    fi
done
printf '%s\n' empty
`

func trialBoundUserCommand(ctx context.Context, u upgradeUser, path string, args ...string) ([]byte, []byte, error) {
	if !siteIDRE.MatchString(u.Name) || u.UID == 0 || u.GID == 0 || !absolute(path) {
		return nil, nil, ErrTrust
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Minute)
	defer cancel()
	c := exec.CommandContext(ctx, path, args...)
	id := fmt.Sprintf("%d", u.UID)
	c.Dir = "/"
	c.Env = []string{"PATH=/usr/sbin:/usr/bin:/sbin:/bin", "HOME=/home/" + u.Name, "USER=" + u.Name, "LOGNAME=" + u.Name, "LANG=C", "LC_ALL=C", "TMPDIR=/var/tmp", "XDG_RUNTIME_DIR=/run/user/" + id, "DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/" + id + "/bus"}
	c.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: u.UID, Gid: u.GID, Groups: []uint32{u.GID}}}
	c.WaitDelay = time.Second
	b, stderr := &packageOutput{}, &boundedStderr{}
	c.Stdout = b
	c.Stderr = stderr
	if e := c.Run(); e != nil {
		return nil, stderr.data, ErrNativeApply
	}
	return b.data.Bytes(), stderr.data, nil
}

func trialHomeIdentity(s Site, h trialBoundHome) (string, error) {
	homePath := "/home/" + h.Name
	st, err := os.Lstat(homePath)
	if err != nil || !st.IsDir() || st.Mode()&os.ModeSymlink != 0 {
		return "", ErrTrust
	}
	sst, ok := st.Sys().(*syscall.Stat_t)
	if !ok || sst.Uid != h.UID || sst.Gid != h.GID || st.Mode().Perm() != 0700 {
		return "", ErrTrust
	}
	b, _ := json.Marshal([]any{"home-mount-v1", s.Storage.HomeUUID, h.Name, h.UID, h.GID, homePath, sst.Ino, sst.Mode})
	return trialDigest(b), nil
}

func trialSurveyHomePlans(ctx context.Context, sourceSite Site, targetSite Site, pins trialPins, targetRuntime string, work []upgradeUser) (*trialHomePlans, []Finding, error) {
	artifacts, unqualified, err := trialWriterInventory(targetRuntimePath(targetRuntime, pins.Writer.Path))
	if err != nil {
		return nil, nil, err
	}
	ids, err := provision.MaintenanceIdentities(ctx)
	if err != nil {
		return nil, nil, err
	}
	// The stopped census is bound by UID; use it as the exact account scope.
	if len(ids) != len(work) {
		return nil, nil, ErrTaskfleetCutover
	}
	byUID := map[uint32]upgradeUser{}
	for _, u := range work {
		byUID[u.UID] = u
	}
	homes := make([]trialBoundHome, 0, len(ids))
	findings := []Finding{}
	for _, id := range ids {
		u, ok := byUID[id.UID()]
		if !ok || u.Name != id.Username() || u.GID != id.UID() || u.UID == 0 || !siteIDRE.MatchString(u.Name) {
			return nil, nil, ErrTaskfleetCutover
		}
		h := trialBoundHome{Name: u.Name, UID: u.UID, GID: u.GID, Home: filepath.Join("/home", u.Name, ".taskfleet")}
		identity, err := trialHomeIdentity(sourceSite, h)
		if err != nil {
			findings = append(findings, Finding{Outcome: "blocked", Condition: "home_binding_unverified", Scope: "account " + u.Name,
				Effect: "The account's mounted home does not match its committed owner or mode. No switch may proceed on it."})
			continue
		}
		h.Identity = identity
		tf := filepath.Join("/home", u.Name, ".taskfleet")
		if lst, err := os.Lstat(tf); err == nil {
			st, ok := lst.Sys().(*syscall.Stat_t)
			if lst.Mode()&os.ModeSymlink != 0 || !lst.IsDir() || !ok || st.Uid != u.UID {
				findings = append(findings, Finding{Outcome: "blocked", Condition: "taskfleet_home_unverified", Scope: "account " + u.Name,
					Effect: "The account's Taskfleet home is not a directory owned by the account. No switch may proceed on it."})
				continue
			}
		} else if !errors.Is(err, os.ErrNotExist) {
			return nil, nil, ErrTrust
		}
		b, _, err := trialBoundUserCommand(ctx, u, "/bin/sh", "-c", trialHomeLayoutProbe, "taskfleet-home-layout")
		if err != nil {
			findings = append(findings, Finding{Outcome: "blocked", Condition: "taskfleet_home_unverified", Scope: "account " + u.Name,
				Effect: "The account's Taskfleet home layout could not be observed as the bound account."})
			continue
		}
		layout := strings.TrimSpace(string(b))
		if layout == "legacy" {
			for i := range artifacts {
				if artifacts[i].Version == "0.28.1" {
					src := artifacts[i].Path
					h.Source = &src
					break
				}
			}
			if h.Source == nil {
				for i := range artifacts {
					if artifacts[i].Version == "0.28.0" {
						src := artifacts[i].Path
						h.Source = &src
						break
					}
				}
			}
			if h.Source == nil {
				findings = append(findings, Finding{Outcome: "blocked", Condition: "unqualified_legacy_origin", Scope: "account " + u.Name,
					Effect: "A legacy schema-3 home has work but no authenticated 0.28.1 writer is retained. The origin cannot be qualified without its original writer."})
			}
		} else if layout != "absent" && layout != "empty" && layout != "isolated4" && layout != "isolated5" {
			findings = append(findings, Finding{Outcome: "blocked", Condition: "taskfleet_home_unverified", Scope: "account " + u.Name,
				Effect: "The account's Taskfleet home is not a recognised layout."})
			continue
		}
		homes = append(homes, h)
	}
	slices.SortFunc(homes, func(a, b trialBoundHome) int {
		if a.UID < b.UID {
			return -1
		}
		if a.UID > b.UID {
			return 1
		}
		return strings.Compare(a.Name, b.Name)
	})
	targetWriter := targetRuntimePath(targetRuntime, pins.Writer.Path)
	if err := ensureTrialAdmissionDir(); err != nil {
		return nil, nil, err
	}
	p := &trialHomePlans{
		Dir:       trialAdmissionDir,
		Target:    trialHomeArtifact{Path: targetWriter, SHA: pins.Writer.SHA, Version: pins.Writer.Version},
		Artifacts: artifacts,
		Homes:     homes,
	}
	for _, path := range unqualified {
		findings = append(findings, Finding{Outcome: "blocked", Condition: "unqualified_retained_link", Scope: path,
			Effect: "A retained writer link does not resolve to an authenticated generation writer. Preserve it and reconcile before switching."})
	}
	return p, findings, nil
}

// Publish only the authenticated retained writer links the target guard and
// legacy shim need. Existing links are verified by the plan; never repoint an
// older existing link to different bytes.
func trialPublishRetentionLinks(s trialSwitch) error {
	if s.Taskfleet == nil {
		return nil
	}
	pick := func(versions ...string) string {
		for _, version := range versions {
			for _, a := range s.Taskfleet.Artifacts {
				if a.Version != version || a.Path == taskfleetLegacyLink || a.Path == taskfleetFourLink {
					continue
				}
				return a.Path
			}
		}
		return ""
	}
	legacy := pick("0.28.1", "0.28.0")
	four := pick("0.29.1")
	for path, target := range map[string]string{taskfleetLegacyLink: legacy, taskfleetFourLink: four} {
		if target == "" {
			continue
		}
		if st, err := os.Lstat(path); errors.Is(err, os.ErrNotExist) {
			if err := publishLink(path, target); err != nil {
				return err
			}
		} else if err != nil {
			return err
		} else if st.Mode()&os.ModeSymlink == 0 {
			return ErrTrust
		}
	}
	return nil
}

const trialAdmissionMarkerScript = `set -eu
umask 077
d=$TASKFLEET_HOME/formats/5
f=$d/.habitat-admitted
[ -d "$d" ] && [ ! -L "$d" ] || exit 41
if [ -f "$f" ] && [ ! -L "$f" ] && [ -O "$f" ]; then exit 0; fi
t=$(mktemp "$d/.habitat-admitted.XXXXXX")
chmod 0600 "$t"
sync -f "$t" 2>/dev/null || sync
mv -f "$t" "$f"
sync -f "$d" 2>/dev/null || sync
`

func targetRuntimePath(runtimeDir, member string) string {
	return filepath.Join(runtimeDir, strings.TrimPrefix(member, "runtime/"))
}

func trialRealHomeChecks(sourceSite Site, targetSite Site, targetR AuthenticatedRelease, targetRuntime string) trialHomeChecks {
	return trialHomeChecks{
		binding: func(ctx context.Context, h trialBoundHome) error {
			identity, err := trialHomeIdentity(sourceSite, h)
			if err != nil || identity != h.Identity || h.GID != h.UID || h.UID == 0 || h.Home != filepath.Join("/home", h.Name, ".taskfleet") {
				return ErrTrust
			}
			if tf, err := os.Lstat(h.Home); err == nil {
				st, ok := tf.Sys().(*syscall.Stat_t)
				if tf.Mode()&os.ModeSymlink != 0 || !tf.IsDir() || !ok || st.Uid != h.UID {
					return ErrTrust
				}
			} else if !errors.Is(err, os.ErrNotExist) {
				return ErrTrust
			}
			return nil
		},
		run: trialBoundUserCommand,
		markAdmitted: func(ctx context.Context, h trialBoundHome) error {
			// The old callback marker is still the guard's proof that retained
			// predecessor writers were admitted. Publish it as the bound user,
			// never as root.
			_, _, err := trialBoundUserCommand(ctx, upgradeUser{Name: h.Name, UID: h.UID, GID: h.GID}, "/bin/sh", "-c", "export TASKFLEET_HOME=$HOME/.taskfleet; "+trialAdmissionMarkerScript, "taskfleet-admission-marker")
			if err != nil {
				return ErrTaskfleetCutover
			}
			return nil
		},
		guard: func(ctx context.Context, s trialSwitch) error {
			if s.Taskfleet == nil || s.Taskfleet.Dir != trialAdmissionDir {
				return ErrTaskfleetCutover
			}
			st, err := os.Lstat(trialAdmissionDir)
			if err != nil {
				return ErrTaskfleetCutover
			}
			sst, ok := st.Sys().(*syscall.Stat_t)
			if !ok || sst.Uid != 0 || !st.IsDir() || st.Mode().Perm() != 0711 {
				return ErrTaskfleetCutover
			}
			if mode, err := trustedBytes(filepath.Join(trialAdmissionDir, "mode"), 16); err != nil || string(mode) != "closed\n" && string(mode) != "open\n" {
				return ErrTaskfleetCutover
			}
			for _, h := range s.Taskfleet.Homes {
				if _, err := s.Taskfleet.status(s, h, 0); err != nil {
					return ErrTaskfleetCutover
				}
				b, err := trialReadHome(filepath.Join(trialAdmissionDir, fmt.Sprintf("%d.json", h.UID)), 0)
				var g trialLaunchGrant
				if err != nil || strictJSON(b) != nil || json.Unmarshal(b, &g) != nil || g.Schema != 1 || g.Account != h.Name || g.UID != h.UID || g.Home != h.Home || g.Identity != h.Identity || g.Operation != s.Operation || g.Plan != s.Plan || g.TargetSHA != s.Pins.TargetBinary || g.Router != targetRuntimePath(targetRuntime, s.Pins.Writer.Path) || g.Result.State != "done" && g.Result.State != "pending" || g.Result.Account != h.Name {
					return ErrTaskfleetCutover
				}
			}
			// Both managed launch routes must carry the target release's exact
			// guard and legacy shim bytes, not a user-supplied replacement.
			core, err := generationRuntime(s.TargetGeneration, "core")
			if err != nil {
				return ErrTaskfleetCutover
			}
			for _, name := range []string{"taskfleet/bin/taskfleet", "agent-bin/taskfleet"} {
				path := filepath.Join(core, name)
				want := ""
				for _, a := range targetR.manifest.Artifacts {
					if a.Profile == "core" && a.Closure != nil {
						for _, f := range a.Closure.Files {
							if f.Path == "runtime/"+name {
								want = f.SHA256
							}
						}
					}
				}
				if want == "" || trialInstalledBinary(path, want, 0) != nil {
					return ErrTaskfleetCutover
				}
			}
			return nil
		},
	}
}
