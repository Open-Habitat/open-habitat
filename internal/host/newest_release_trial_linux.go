//go:build linux && newest_release_trial

package host

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"debug/elf"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

// There is deliberately no command, runtime switch, or production caller.
// Publication and the named-source operator must switch together at cutover.
var errTrialPublication = errors.New("newest_release_trial: trusted publication or observed release does not match")

// Publication records are from the official repository, not the asset mirror.
// The connected agent supplies the complete listing (all pages) and a dated
// copy of its selected immutable metadata to the offline operator. An asset
// source is just a location and must not supply these records.
type trialPublication struct {
	Tag         string       `json:"tag_name"`
	Draft       bool         `json:"draft"`
	Prerelease  bool         `json:"prerelease"`
	Immutable   bool         `json:"immutable"`
	PublishedAt time.Time    `json:"published_at"`
	Assets      []trialAsset `json:"assets"`
}

type trialAsset struct {
	Name   string `json:"name"`
	Digest string `json:"digest"`
	Size   int64  `json:"size"`
}

type trialHandoff struct {
	SelectedAt   time.Time
	TargetTag    string
	InstalledTag string
	ArchiveTags  map[string]string // exact target archive -> explicit source tag
	Metadata     []trialPublication
}

var trialStable = regexp.MustCompile(`^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$`)

func trialVersionOrder(a, b string) int {
	// Compare canonical numeric components without integer overflow.
	av, bv := strings.Split(a[1:], "."), strings.Split(b[1:], ".")
	for i, part := range av {
		if len(part) != len(bv[i]) {
			return len(part) - len(bv[i])
		}
		if order := strings.Compare(part, bv[i]); order != 0 {
			return order
		}
	}
	return 0
}

func trialHead(list []trialPublication, asOf time.Time) (trialPublication, error) {
	var head trialPublication
	seen := map[string]bool{}
	for _, p := range list {
		if p.Draft || p.Prerelease || !trialStable.MatchString(p.Tag) {
			continue
		}
		if seen[p.Tag] || p.PublishedAt.IsZero() || p.PublishedAt.After(asOf) {
			return head, errTrialPublication
		}
		seen[p.Tag] = true
		if head.Tag == "" || trialVersionOrder(p.Tag, head.Tag) > 0 {
			head = p
		}
	}
	// Readiness is evaluated after selecting the head. Never search down the
	// list for a release with a complete publication.
	if head.Tag == "" || !head.Immutable {
		return head, errTrialPublication
	}
	return head, nil
}

type trialAssetRef struct {
	Tag, Name, SHA string
	Size           int64
}

func (p trialPublication) asset(name string, at time.Time) (trialAssetRef, error) {
	if !archiveReleaseRE.MatchString(p.Tag) || p.Draft || !p.Immutable || p.PublishedAt.IsZero() || p.PublishedAt.After(at) {
		return trialAssetRef{}, errTrialPublication
	}
	var ref trialAssetRef
	for _, a := range p.Assets {
		if a.Name != name {
			continue
		}
		sha, ok := strings.CutPrefix(a.Digest, "sha256:")
		if ref.Name != "" || !ok || !digestRE.MatchString(sha) || a.Size <= 0 || a.Size > 16<<30 {
			return trialAssetRef{}, errTrialPublication
		}
		ref = trialAssetRef{p.Tag, a.Name, sha, a.Size}
	}
	if ref.Name == "" {
		return ref, fmt.Errorf("%w: missing %s/%s", errTrialPublication, p.Tag, name)
	}
	return ref, nil
}

type trialOpenAsset func(context.Context, trialAssetRef) (io.ReadCloser, error)

// Authenticate bytes before parsing, unpacking or invoking anything from them.
// The caller of trialSpool gets an unlinked, seekable copy of the exact bytes
// checked here, not the name of a mirror-controlled file to reopen.
func trialSpoolRoot() string {
	if os.Getenv("TMPDIR") != "" {
		return os.TempDir()
	}
	if st, err := os.Stat("/var/tmp"); err == nil && st.IsDir() {
		return "/var/tmp"
	}
	return ""
}

func trialSpool(ctx context.Context, open trialOpenAsset, ref trialAssetRef) (_ *os.File, err error) {
	f, err := os.CreateTemp(trialSpoolRoot(), "oh-trial-asset-")
	if err != nil {
		return nil, err
	}
	defer func() {
		if err != nil {
			f.Close()
		}
	}()
	if err := os.Remove(f.Name()); err != nil {
		return nil, err
	}
	r, err := open(ctx, ref)
	if err != nil {
		return nil, err
	}
	defer r.Close()
	if err := spoolReleaseArchive(ctx, f, r, ReleaseArtifact{Size: ref.Size, SHA256: ref.SHA}); err != nil {
		return nil, err
	}
	_, err = f.Seek(0, io.SeekStart)
	return f, err
}

func trialManifest(ctx context.Context, p trialPublication, arch string, at time.Time, open trialOpenAsset) (AuthenticatedRelease, error) {
	ref, err := p.asset("release-linux-"+arch+".json", at)
	if err != nil || ref.Size > MaxReleaseManifestBytes {
		return AuthenticatedRelease{}, errTrialPublication
	}
	f, err := trialSpool(ctx, open, ref)
	if err != nil {
		return AuthenticatedRelease{}, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, MaxReleaseManifestBytes+1))
	if err != nil {
		return AuthenticatedRelease{}, err
	}
	r, err := AuthenticateRelease(b, Release{Version: p.Tag[1:], ManifestSHA256: ref.SHA})
	if err == nil && platformArchitecture(r.Platform()) != arch {
		err = ErrReleasePlatform
	}
	return r, err
}

func trialProductName(tag, arch string) string {
	return "open-habitat-" + tag[1:] + "-linux-" + arch + ".tar.gz"
}

func trialBinaryDigest(ctx context.Context, ref trialAssetRef, arch string, open trialOpenAsset) (string, error) {
	stem := strings.TrimSuffix(ref.Name, ".tar.gz")
	f, err := trialSpool(ctx, open, ref)
	if err != nil {
		return "", err
	}
	defer f.Close()
	gz, err := gzip.NewReader(f)
	if err != nil {
		return "", err
	}
	defer gz.Close()
	bounded := &io.LimitedReader{R: contextReader{ctx, gz}, N: (4 << 30) + 1}
	t := tar.NewReader(bounded)
	want := stem + "/bin/open-habitat"
	var digest string
	for {
		if err := ctx.Err(); err != nil {
			return "", err
		}
		h, err := t.Next()
		if err == io.EOF {
			break
		}
		if err != nil {
			return "", err
		}
		if h.Name != want {
			continue
		}
		if digest != "" || h.Typeflag != tar.TypeReg || h.Mode != 0755 {
			return "", errTrialPublication
		}
		header := make([]byte, 64)
		machine := elf.EM_X86_64
		if arch == "arm64" {
			machine = elf.EM_AARCH64
		}
		if _, err := io.ReadFull(t, header); err != nil || !bytes.Equal(header[:6], []byte("\x7fELF\x02\x01")) || binary.LittleEndian.Uint16(header[18:20]) != uint16(machine) {
			return "", ErrReleasePlatform
		}
		sum := sha256.New()
		sum.Write(header)
		if _, err := io.Copy(sum, t); err != nil {
			return "", err
		}
		digest = hex.EncodeToString(sum.Sum(nil))
	}
	// tar stops at its end marker; finish the bounded gzip stream so a
	// truncated or corrupt package never yields a usable executable pin.
	if digest == "" {
		return "", errTrialPublication
	}
	if _, err := io.Copy(io.Discard, bounded); err != nil || bounded.N == 0 {
		return "", errTrialPublication
	}
	return digest, nil
}

// The pin is a target property, not an opinion about an allowed source. The
// existing strict runtime closure inventories bind its exact bytes and path.
type trialWriterPin struct {
	Platform, Version, Path, SHA string
}

func trialTargetInventory(m ReleaseManifest) ([]byte, trialWriterPin, error) {
	m.Upgrade = nil
	b, err := EncodeRelease(m)
	version, path, sha := taskfleetPin(m)
	if err != nil || version == "" || path == "" || !digestRE.MatchString(sha) {
		return nil, trialWriterPin{}, errTrialPublication
	}
	return b, trialWriterPin{m.Platform, version, path, sha}, nil
}

type trialPins struct {
	SelectedAt                   time.Time
	Source, Target               Release
	SourceBinary, TargetBinary   string
	SourcePackage, TargetPackage trialAssetRef
	SourceWriter, Writer         trialWriterPin
	Archives                     []trialAssetRef
}

// Observe current under the same ownership checks as named-source upgrades.
// This supplies a candidate identity, not a trust pin: authenticateTrial must
// still independently bind the declaration, manifest, and executable to the
// publication. Never perform this observation on a partially switched resume.
func observeTrialSource(prefix string, declaration Site, owner uint32) (string, error) {
	generation, err := selectorTarget(filepath.Join(prefix, "current"), owner)
	if err != nil || !digestRE.MatchString(declaration.Release.ManifestSHA256) || generation != filepath.Join(prefix, "generations", declaration.Release.ManifestSHA256) {
		return "", errTrialPublication
	}
	installed, err := loadSite(filepath.Join(generation, "site.json"), owner)
	if err != nil || installed.Release != declaration.Release || !upgradeDeclarationSame(installed, declaration) {
		return "", errTrialPublication
	}
	return generation, nil
}

func authenticateTrialObserved(ctx context.Context, h trialHandoff, arch string, now time.Time, prefix string, declaration Site, owner uint32, open trialOpenAsset) (trialPins, error) {
	generation, err := observeTrialSource(prefix, declaration, owner)
	if err != nil {
		return trialPins{}, err
	}
	return authenticateTrial(ctx, h, arch, now, declaration.Release, generation, owner, open)
}

func authenticateTrial(ctx context.Context, h trialHandoff, arch string, now time.Time, observed Release, generation string, owner uint32, open trialOpenAsset) (trialPins, error) {
	pins := trialPins{SelectedAt: h.SelectedAt}
	if arch != "amd64" && arch != "arm64" || h.SelectedAt.IsZero() || h.SelectedAt.After(now) || h.InstalledTag != "v"+observed.Version || !trialStable.MatchString(h.InstalledTag) {
		return pins, errTrialPublication
	}
	head, err := trialHead(h.Metadata, h.SelectedAt)
	if err != nil || head.Tag != h.TargetTag || trialVersionOrder(head.Tag, h.InstalledTag) < 0 {
		return pins, errTrialPublication
	}
	byTag := map[string]trialPublication{}
	for _, p := range h.Metadata {
		if _, exists := byTag[p.Tag]; exists {
			return pins, errTrialPublication
		}
		byTag[p.Tag] = p
	}
	source := byTag[h.InstalledTag]
	sr, err := trialManifest(ctx, source, arch, h.SelectedAt, open)
	if err != nil || sr.digest != observed.ManifestSHA256 {
		return pins, errTrialPublication
	}
	b, err := trustedBytesAs(filepath.Join(generation, "release.json"), MaxReleaseManifestBytes, owner)
	if err != nil {
		return pins, err
	}
	if _, err := AuthenticateRelease(b, observed); err != nil {
		return pins, err
	}
	writerVersion, member, writerSHA := taskfleetPin(sr.manifest)
	if member == "" || !digestRE.MatchString(writerSHA) {
		return pins, errTrialPublication
	}
	pins.SourceWriter = trialWriterPin{sr.Platform(), writerVersion, member, writerSHA}
	pins.SourcePackage, err = source.asset(trialProductName(source.Tag, arch), h.SelectedAt)
	if err != nil {
		return pins, err
	}
	pins.SourceBinary, err = trialBinaryDigest(ctx, pins.SourcePackage, arch, open)
	if err != nil {
		return pins, err
	}
	if err := trialInstalledBinary(filepath.Join(generation, "open-habitat"), pins.SourceBinary, owner); err != nil {
		return pins, err
	}
	tr, err := trialManifest(ctx, head, arch, h.SelectedAt, open)
	if err != nil {
		return pins, err
	}
	pins.TargetPackage, err = head.asset(trialProductName(head.Tag, arch), h.SelectedAt)
	if err != nil {
		return pins, err
	}
	pins.TargetBinary, err = trialBinaryDigest(ctx, pins.TargetPackage, arch, open)
	if err != nil {
		return pins, err
	}
	pins.Source, pins.Target = observed, Release{tr.manifest.Version, tr.digest}
	version, path, sha := taskfleetPin(tr.manifest)
	if path == "" || !digestRE.MatchString(sha) || len(h.ArchiveTags) != len(tr.manifest.Artifacts) {
		return pins, errTrialPublication
	}
	pins.Writer = trialWriterPin{tr.Platform(), version, path, sha}
	for _, a := range tr.manifest.Artifacts {
		tag := a.ArchiveRelease
		if tag == "" {
			tag = head.Tag
		}
		if h.ArchiveTags[a.Archive] != tag {
			return pins, errTrialPublication
		}
		asset, err := byTag[tag].asset(a.Archive, h.SelectedAt)
		if err != nil || asset.SHA != a.SHA256 || asset.Size != a.Size {
			return pins, errTrialPublication
		}
		f, err := trialSpool(ctx, open, asset)
		if err != nil {
			return pins, err
		}
		f.Close()
		pins.Archives = append(pins.Archives, asset)
	}
	return pins, nil
}

func trialInstalledBinary(path, sha string, owner uint32) error {
	parent, err := openDir(filepath.Dir(path), owner, false)
	if err != nil {
		return err
	}
	defer unix.Close(parent)
	fd, err := unix.Openat(parent, filepath.Base(path), unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if err != nil {
		return err
	}
	f := os.NewFile(uintptr(fd), filepath.Base(path))
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Mode != unix.S_IFREG|0755 || st.Uid != owner || st.Nlink != 1 {
		return errTrialPublication
	}
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return err
	}
	if hex.EncodeToString(h.Sum(nil)) != sha {
		return errTrialPublication
	}
	return nil
}

func trialDigest(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}
