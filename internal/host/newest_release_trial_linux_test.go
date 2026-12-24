//go:build linux && newest_release_trial

package host

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"encoding/binary"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func trialProductFixture(t *testing.T, tag, arch string) (string, []byte, []byte) {
	t.Helper()
	stem := "open-habitat-" + tag[1:] + "-linux-" + arch
	binaryBytes := append(make([]byte, 64), tag...)
	copy(binaryBytes, "\x7fELF\x02\x01")
	machine := uint16(62)
	if arch == "arm64" {
		machine = 183
	}
	binary.LittleEndian.PutUint16(binaryBytes[18:20], machine)
	var b bytes.Buffer
	gz := gzip.NewWriter(&b)
	tw := tar.NewWriter(gz)
	mustSelector(t, tw.WriteHeader(&tar.Header{Name: stem + "/bin/open-habitat", Mode: 0755, Size: int64(len(binaryBytes))}))
	_, err := tw.Write(binaryBytes)
	mustSelector(t, err)
	mustSelector(t, tw.Close())
	mustSelector(t, gz.Close())
	return stem + ".tar.gz", b.Bytes(), binaryBytes
}

func TestNewestReleaseTrialIndependentPins(t *testing.T) {
	for _, arch := range []string{"amd64", "arm64"} {
		t.Run(arch, func(t *testing.T) {
			for _, scenario := range []string{"pass", "incomplete head", "downgrade", "changed same tag", "mirror substitution", "installed executable", "installed manifest", "wrong architecture", "wrong archive tag", "bad reused bytes", "strict historical fields", "undated handoff"} {
				t.Run(scenario, func(t *testing.T) {
					ctx := t.Context()
					at := time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)
					dir, owner := operationFixture(t)
					mustSelector(t, os.Mkdir(dir, 0700))
					const oldTag, newTag = "v1.2.9", "v1.2.10"
					reuse := []byte("synthetic pinned archive")
					a := coreClosure(nil)
					a.Archive, a.SHA256, a.Size, a.ExpandedSize = "core.tar.gz", trialDigest(reuse), int64(len(reuse)), 1024
					a.Requires, a.Packages = []string{}, []RuntimePackage{}
					m := releaseManifest(a)
					m.Platform = "ubuntu-24.04-" + arch
					m.Version = oldTag[1:]
					sourceName, sourceProduct, sourceBinary := trialProductFixture(t, oldTag, arch)
					sum := trialDigest(sourceBinary)
					m.Upgrade = &ReleaseUpgrade{Protocol: 1, Predecessor: Release{"1.2.8", strings.Repeat("a", 64)}, PredecessorBinarySHA256: strings.Repeat("b", 64), Product: []ProductFile{{"open-habitat", sum, 0755}, {"web/index.html", sum, 0644}}}
					sourceManifest, err := EncodeRelease(m)
					mustSelector(t, err)
					observed := Release{m.Version, trialDigest(sourceManifest)}
					mustSelector(t, os.WriteFile(filepath.Join(dir, "release.json"), sourceManifest, 0600))
					mustSelector(t, os.WriteFile(filepath.Join(dir, "open-habitat"), sourceBinary, 0700))
					mustSelector(t, os.Chmod(filepath.Join(dir, "open-habitat"), 0755))
					m.Version = newTag[1:]
					m.Artifacts[0].ArchiveRelease = oldTag
					if scenario == "wrong architecture" {
						m.Platform = "ubuntu-24.04-" + map[string]string{"amd64": "arm64", "arm64": "amd64"}[arch]
					}
					targetManifest, writer, err := trialTargetInventory(m)
					mustSelector(t, err)
					if bytes.Contains(targetManifest, []byte(`"predecessor"`)) || writer.Path != isolatedTaskfleetFile {
						t.Fatalf("not a target-only writer inventory: %+v", writer)
					}
					targetName, targetProduct, _ := trialProductFixture(t, newTag, arch)
					manifestName := "release-linux-" + arch + ".json"
					if scenario == "changed same tag" {
						changed, err := AuthenticateRelease(sourceManifest, observed)
						mustSelector(t, err)
						changed.manifest.Commit = strings.Repeat("d", 40)
						sourceManifest, err = EncodeRelease(changed.manifest)
						mustSelector(t, err)
						if trialDigest(sourceManifest) == observed.ManifestSHA256 {
							t.Fatal("same-tag mutation did not change valid metadata")
						}
					}
					if scenario == "strict historical fields" {
						sourceManifest = append(append([]byte(nil), sourceManifest[:len(sourceManifest)-1]...), []byte(`,"unknown":true}`)...)
						observed.ManifestSHA256 = trialDigest(sourceManifest)
						mustSelector(t, os.WriteFile(filepath.Join(dir, "release.json"), sourceManifest, 0600))
					}
					bodies := map[string][]byte{
						oldTag + "/" + manifestName: sourceManifest, oldTag + "/" + sourceName: sourceProduct,
						oldTag + "/" + a.Archive:    reuse,
						newTag + "/" + manifestName: targetManifest, newTag + "/" + targetName: targetProduct,
					}
					asset := func(tag, name string) trialAsset {
						b := bodies[tag+"/"+name]
						return trialAsset{name, "sha256:" + trialDigest(b), int64(len(b))}
					}
					pub := func(tag string, names ...string) trialPublication {
						p := trialPublication{Tag: tag, Immutable: true, PublishedAt: at.Add(-time.Hour)}
						for _, name := range names {
							p.Assets = append(p.Assets, asset(tag, name))
						}
						return p
					}
					h := trialHandoff{at, newTag, oldTag, map[string]string{a.Archive: oldTag}, []trialPublication{
						pub(oldTag, manifestName, sourceName, a.Archive), pub(newTag, manifestName, targetName),
						{Tag: "v1.99.0", Draft: true}, {Tag: "v1.99.1", Prerelease: true},
					}}
					switch scenario {
					case "incomplete head":
						h.TargetTag = "v1.2.11"
						h.Metadata = append(h.Metadata, pub(h.TargetTag))
					case "downgrade":
						h.InstalledTag = "v1.2.11"
						observed.Version = "1.2.11"
					case "mirror substitution":
						bodies[newTag+"/"+targetName] = sourceProduct
					case "bad reused bytes":
						bodies[oldTag+"/"+a.Archive] = []byte("different pinned archive")
					case "installed executable":
						mustSelector(t, os.WriteFile(filepath.Join(dir, "open-habitat"), []byte("not the published source"), 0600))
					case "installed manifest":
						mustSelector(t, os.WriteFile(filepath.Join(dir, "release.json"), targetManifest, 0600))
					case "wrong archive tag":
						h.ArchiveTags[a.Archive] = newTag
					case "undated handoff":
						h.SelectedAt = time.Time{}
					}
					var requested []string
					open := func(_ context.Context, ref trialAssetRef) (io.ReadCloser, error) {
						key := ref.Tag + "/" + ref.Name
						requested = append(requested, key)
						b, ok := bodies[key]
						if !ok {
							return nil, os.ErrNotExist
						}
						return io.NopCloser(bytes.NewReader(b)), nil
					}
					if scenario == "pass" {
						generated, err := trialOfflineHandoff(ctx, h.Metadata, at, oldTag, arch, open)
						mustSelector(t, err)
						if generated.TargetTag != h.TargetTag || generated.ArchiveTags[a.Archive] != oldTag || generated.InstalledTag != oldTag || generated.SelectedAt != at {
							t.Fatalf("dated handoff lost a source: %+v", generated)
						}
						h = generated
					}
					pins, err := authenticateTrial(ctx, h, arch, at.Add(time.Hour), observed, dir, owner, open)
					if scenario != "pass" {
						if err == nil {
							t.Fatalf("accepted %s", scenario)
						}
						if scenario == "incomplete head" && strings.Contains(strings.Join(requested, " "), newTag+"/") {
							t.Fatal("fell back from incomplete head")
						}
						if scenario == "changed same tag" && (len(requested) != 1 || requested[0] != oldTag+"/"+manifestName) {
							t.Fatalf("changed same-tag manifest was used to request product: %v", requested)
						}
						return
					}
					mustSelector(t, err)
					prefix := filepath.Join(filepath.Dir(dir), "install")
					gen := filepath.Join(prefix, "generations", observed.ManifestSHA256)
					mustSelector(t, os.MkdirAll(filepath.Dir(gen), 0700))
					mustSelector(t, os.Rename(dir, gen))
					mustSelector(t, os.Symlink(gen, filepath.Join(prefix, "current")))
					raw := example(t)
					site, err := ParseSite(raw)
					mustSelector(t, err)
					raw = bytes.Replace(bytes.Clone(raw), []byte(`"`+site.Release.Version+`"`), []byte(`"`+observed.Version+`"`), 1)
					raw = bytes.Replace(raw, []byte(site.Release.ManifestSHA256), []byte(observed.ManifestSHA256), 1)
					mustSelector(t, os.WriteFile(filepath.Join(gen, "site.json"), raw, 0600))
					site.Release = observed
					if checked, err := authenticateTrialObserved(ctx, h, arch, at.Add(time.Hour), prefix, site, owner, open); err != nil || checked.SourceBinary != pins.SourceBinary || checked.Target != pins.Target {
						t.Fatalf("current did not authenticate against the publication: %+v %v", checked, err)
					}
					alreadyCurrent, err := trialOfflineHandoff(ctx, h.Metadata[:1], at, oldTag, arch, open)
					mustSelector(t, err)
					checked, err := authenticateTrialObserved(ctx, alreadyCurrent, arch, at.Add(time.Hour), prefix, site, owner, open)
					mustSelector(t, err)
					if checked.Source != checked.Target || checked.SourceBinary != checked.TargetBinary {
						t.Fatal("already-current source and target did not have identical pins")
					}
					if pins.Source != observed || pins.SourceBinary != sum || pins.Target.Version != newTag[1:] || pins.Writer != writer || len(pins.Archives) != 1 || pins.Archives[0].Tag != oldTag {
						t.Fatalf("incorrect separate pins: %+v", pins)
					}
					target, err := AuthenticateRelease(targetManifest, pins.Target)
					mustSelector(t, err)
					old, err := AuthenticateRelease(sourceManifest, observed)
					mustSelector(t, err)
					if _, err := taskfleetEdge(old, target); !errors.Is(err, ErrTaskfleetCutover) {
						t.Fatalf("ordinary upgrade accepted a target-only trial: %v", err)
					}
				})
			}
		})
	}
}
