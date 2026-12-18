//go:build linux

package host

import (
	"archive/tar"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Model the published layout, not the size or contents of Chromium: v0.1.20
// still has a selected browser artifact, but nothing under browser/runtime.
func browserSelectorArtifact(t *testing.T, profile, runtimeFile string) (ReleaseArtifact, []byte) {
	t.Helper()
	paths := []string{"licenses/NOTICE", "qualification/wheels/fixture.whl"}
	if runtimeFile != "" {
		paths = append(paths, "runtime/"+runtimeFile)
	}
	var headers []*tar.Header
	var files []RuntimeFile
	var records strings.Builder
	for _, path := range paths {
		headers = append(headers, &tar.Header{Name: path, Typeflag: tar.TypeReg, Mode: 0644, Size: 4})
		sum := closureSum("xxxx")
		files = append(files, RuntimeFile{Path: path, SHA256: sum, Component: "fixture", Mode: 0644})
		records.WriteString(sum + " " + path + "\n")
	}
	a, archive := releaseFixture(t, headers...)
	a.Profile, a.Archive = profile, profile+".tar.gz"
	a.Closure = &RuntimeClosure{Files: files, Components: []RuntimeComponent{{Name: "fixture", Kind: "native", Version: "1", SHA256: closureSum(records.String()), LicenseFiles: paths[:1]}}}
	return a, archive
}

type selectorFixture struct {
	selectorUpgrade
	archives map[string][]byte
	base     []ReleaseArtifact
}

func newSelectorFixture(t *testing.T, d upgradeDriver, optional string) *selectorFixture {
	t.Helper()
	prefix := filepath.Dir(d.journal) + "/install"
	mkdirs(t, prefix+"/profiles")
	s, err := ParseSite(example(t))
	mustSelector(t, err)
	core, archive := runtimeInstallFixture(t)
	integrations, tools := browserSelectorArtifact(t, "integrations", "bin/fixture")
	return &selectorFixture{
		selectorUpgrade: selectorUpgrade{prefix: prefix, owner: d.owner, profiles: []string{"core", "integrations", optional}, immutable: s.Immutable()},
		base:            []ReleaseArtifact{core, integrations}, archives: map[string][]byte{core.SHA256: archive, integrations.SHA256: tools},
	}
}

func (f *selectorFixture) release(t *testing.T, version, runtimeFile string, pred AuthenticatedRelease) AuthenticatedRelease {
	t.Helper()
	a, archive := browserSelectorArtifact(t, f.profiles[2], runtimeFile)
	f.archives[a.SHA256] = archive
	m := releaseManifest(append(f.base, a)...)
	m.Version = version
	if pred.digest != "" {
		sum := closureSum("synthetic product")
		m.Upgrade = &ReleaseUpgrade{Protocol: 1, Predecessor: releasePin(pred), PredecessorBinarySHA256: sum, Product: []ProductFile{{"open-habitat", sum, 0755}, {"web/index.html", sum, 0644}}}
	}
	return authenticatedFixture(t, m)
}

func releasePin(r AuthenticatedRelease) Release { return Release{r.manifest.Version, r.digest} }

func (f *selectorFixture) stage(t *testing.T, r AuthenticatedRelease, inline bool) string {
	t.Helper()
	parent, err := openGenerationStage(f.prefix+"/staging", f.prefix+"/generations", f.owner)
	if err != nil {
		t.Fatal(err)
	}
	defer parent.Close()
	artifacts, err := r.Select(f.profiles)
	if err != nil {
		t.Fatal(err)
	}
	open := func(name string) (io.ReadCloser, error) {
		for _, a := range artifacts {
			if name == a.Archive {
				return archiveOpener(f.archives[a.SHA256])(name)
			}
		}
		return nil, os.ErrNotExist
	}
	gen := f.generation(r)
	var payloads string
	if inline {
		name, err := r.stageRelease(context.Background(), f.profiles, parent, open, f.owner)
		if err != nil {
			t.Fatal(err)
		}
		mustSelector(t, os.Rename(f.prefix+"/staging/"+name, gen))
		payloads = gen + "/payloads"
	} else {
		payloads, _, err = r.ensurePayloads(context.Background(), artifacts, f.prefix, parent, open, f.owner, func() int64 { return 0 })
		if err != nil {
			t.Fatal(err)
		}
		mkdirs(t, gen)
		mustSelector(t, linkPayloads(gen, payloads))
	}
	s, err := ParseSite(example(t))
	mustSelector(t, err)
	s.Release, s.Profiles = releasePin(r), f.profiles
	b, err := json.Marshal(s)
	mustSelector(t, err)
	mustSelector(t, os.WriteFile(gen+"/site.json", b, 0600))
	b, err = EncodeRelease(r.manifest)
	mustSelector(t, err)
	mustSelector(t, os.WriteFile(gen+"/release.json", b, 0600))
	return payloads
}

func mustSelector(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func assertSelector(t *testing.T, path, want string) {
	t.Helper()
	have, err := os.Readlink(path)
	if err != nil || have != want {
		t.Fatalf("selector %s = %q, %v; want %q", filepath.Base(path), have, err, want)
	}
}

func (f *selectorFixture) install(t *testing.T, payloads string) {
	t.Helper()
	mustSelector(t, os.Symlink(f.generation(f.predecessor), f.prefix+"/current"))
	mustSelector(t, os.Symlink(payloads+"/core/runtime", f.prefix+"/core"))
	mustSelector(t, os.Symlink(payloads+"/integrations/runtime", f.prefix+"/profiles/integrations"))
}

// The journal, approval/owner routing and selector code are real. Native
// systemd, proof capture and entry reopening are the synthetic driver's steps.
func (f *selectorFixture) driver(t *testing.T, d *upgradeDriver) {
	t.Helper()
	plan := d.plan
	d.plan = func(ctx context.Context, site string) (UpgradePlan, error) {
		p, err := plan(ctx, site)
		if err != nil {
			return p, err
		}
		p.Predecessor, p.Target = releasePin(f.predecessor), releasePin(f.successor)
		if current, err := os.Readlink(f.prefix + "/current"); err != nil || current != f.generation(f.predecessor) {
			return p, ErrUpgradeTarget // after a partial switch, use only the recorded approval
		}
		p.checkUpgradeSelectors(ctx, f.selectorUpgrade)
		return p, nil
	}
}

func TestUpgradeNamedAddsOptionalBrowserRuntime(t *testing.T) {
	for _, mode := range []string{"absent", "historical inline", "historical store", "already selected successor"} {
		t.Run(mode, func(t *testing.T) {
			ctx := context.Background()
			d, req, events, owner := upgradeTestDriver(t)
			f := newSelectorFixture(t, d, "browser")
			f.predecessor = f.release(t, "0.1.20", "", AuthenticatedRelease{})
			f.successor = f.release(t, "0.1.21", "browsers/shell", f.predecessor)
			old := f.stage(t, f.predecessor, false)
			f.install(t, old)
			path := f.prefix + "/profiles/browser"
			var want string
			switch mode {
			case "historical inline", "historical store":
				historical := f.release(t, "0.1.18", "browsers/old-shell", AuthenticatedRelease{})
				past := f.stage(t, historical, mode == "historical inline")
				mustSelector(t, os.Symlink(past+"/browser/runtime", path))
			case "already selected successor":
				want = f.stage(t, f.successor, false) + "/browser/runtime"
				mustSelector(t, os.Symlink(want, path))
				// An empty predecessor directory used in a repair isn't an
				// authenticated runtime and is not required for this edge.
				mkdirs(t, old+"/browser/runtime")
				mustSelector(t, os.Chmod(old+"/browser/runtime", 0755))
			}
			f.driver(t, &d)
			d.stage = func(context.Context) error {
				if want == "" {
					want = f.stage(t, f.successor, false) + "/browser/runtime"
				}
				return nil
			}
			stop := errors.New("interrupted after select")
			interrupted := false
			d.steps[1].run = func(ctx context.Context, _ *Lock, _ Operation) error {
				if !interrupted {
					interrupted = true
					// Stop after publishing current but before switching profiles,
					// as the failed named upgrade did.
					mustSelector(t, replaceUpgradeLink(f.prefix+"/current", f.generation(f.predecessor), f.generation(f.successor)))
					return stop
				}
				return f.switchLinks(ctx)
			}
			d.verifyComplete = func(context.Context, *Lock, Operation) (bool, error) {
				assertSelector(t, f.prefix+"/current", f.generation(f.successor))
				assertSelector(t, f.prefix+"/core", strings.TrimSuffix(want, "/browser/runtime")+"/core/runtime")
				assertSelector(t, path, want)
				return true, nil
			}
			preview := req
			preview.DryRun = true
			if r, err := executeUpgrade(ctx, preview, d); err != nil || !r.Plan.Approvable || want != "" && mode != "already selected successor" {
				t.Fatalf("preview: %+v %v", r, err)
			}
			r, err := executeUpgrade(ctx, req, d)
			if !errors.Is(err, stop) || r.EntryClosure != "verified_closed" || r.Operation == nil || r.Operation.Phase != "activating" {
				t.Fatalf("interruption: %+v %v", r, err)
			}
			id := r.Operation.ID
			*owner = false
			if _, err = executeUpgrade(ctx, req, d); !errors.Is(err, ErrUpgradeOwner) {
				t.Fatalf("foreign owner: %v", err)
			}
			*owner = true
			r, err = executeUpgrade(ctx, req, d)
			if err != nil || r.Outcome != "upgraded" || r.Operation.ID != id {
				t.Fatalf("continuation: %+v %v", r, err)
			}
			*events = nil
			r, err = executeUpgrade(ctx, req, d)
			if err != nil || r.Outcome != "no_change" || r.Operation.ID != id || len(*events) != 0 {
				t.Fatalf("exact repeat: %+v %v; steps %v", r, err, *events)
			}
		})
	}
}

func TestUpgradeNamedFromHandRepairedBrowserSelection(t *testing.T) {
	ctx := context.Background()
	d, req, _, _ := upgradeTestDriver(t)
	f := newSelectorFixture(t, d, "browser")
	historical := f.release(t, "0.1.18", "browsers/old-shell", AuthenticatedRelease{})
	v20 := f.release(t, "0.1.20", "", AuthenticatedRelease{})
	f.predecessor = f.release(t, "0.1.21", "browsers/shell", v20)
	f.successor = f.release(t, "0.1.22", "browsers/next-shell", f.predecessor)
	old := f.stage(t, f.predecessor, false)
	f.install(t, old)
	path := f.prefix + "/profiles/browser"
	past := f.stage(t, historical, false) + "/browser/runtime"
	mustSelector(t, os.Symlink(past, path+".preserved"))
	mustSelector(t, os.Symlink(old+"/browser/runtime", path))
	f.driver(t, &d)
	var want string
	d.stage = func(context.Context) error {
		if want == "" {
			want = f.stage(t, f.successor, false) + "/browser/runtime"
		}
		return nil
	}
	d.steps[1].run = func(ctx context.Context, _ *Lock, _ Operation) error { return f.switchLinks(ctx) }
	if r, err := executeUpgrade(ctx, req, d); err != nil || r.Outcome != "upgraded" {
		t.Fatalf("repaired predecessor: %+v %v", r, err)
	}
	assertSelector(t, path, want)
	assertSelector(t, path+".preserved", past)
}

func TestUpgradePreviewRefusesUnsupportedSelectorBeforeQuiescence(t *testing.T) {
	for _, tc := range []struct{ name, profile, reason string }{
		{"nonbrowser addition", "media", "runtime_addition_unsupported"},
		{"missing expected runtime", "browser", "predecessor_runtime_invalid"},
		{"corrupt expected runtime", "browser", "predecessor_runtime_invalid"},
		{"missing staged runtime", "browser", "successor_runtime_invalid"},
		{"unrelated store entry", "browser", "historical_runtime_unverified"},
		{"foreign historical generation", "browser", "historical_runtime_unverified"},
		{"corrupt historical runtime", "browser", "historical_runtime_unverified"},
		{"unsafe staged selector", "browser", "selector_unexpected"},
		{"nonlink selector", "browser", "selector_unexpected"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d, req, events, _ := upgradeTestDriver(t)
			f := newSelectorFixture(t, d, tc.profile)
			oldFile := ""
			if strings.HasSuffix(tc.name, "expected runtime") {
				oldFile = "old-shell"
			}
			f.predecessor = f.release(t, "0.1.20", oldFile, AuthenticatedRelease{})
			f.successor = f.release(t, "0.1.21", "shell", f.predecessor)
			old := f.stage(t, f.predecessor, false)
			f.install(t, old)
			path := f.prefix + "/profiles/" + tc.profile
			if oldFile != "" {
				mustSelector(t, os.Symlink(old+"/browser/runtime", path))
			}
			switch tc.name {
			case "missing expected runtime":
				mustSelector(t, os.RemoveAll(old+"/browser/runtime"))
			case "corrupt expected runtime":
				mustSelector(t, os.WriteFile(old+"/browser/runtime/old-shell", []byte("yyyy"), 0644))
			case "missing staged runtime":
				next := f.stage(t, f.successor, false)
				mustSelector(t, os.RemoveAll(next+"/browser/runtime"))
			case "unrelated store entry", "foreign historical generation", "corrupt historical runtime":
				hist := f.release(t, "0.1.18", "older-shell", AuthenticatedRelease{})
				histPayload := f.stage(t, hist, false)
				switch tc.name {
				case "unrelated store entry":
					mustSelector(t, os.RemoveAll(f.generation(hist)))
				case "foreign historical generation":
					path := f.generation(hist) + "/site.json"
					b, err := os.ReadFile(path)
					mustSelector(t, err)
					mustSelector(t, os.WriteFile(path, []byte(strings.Replace(string(b), `"site_id":"example-site"`, `"site_id":"foreign-site"`, 1)), 0600))
				case "corrupt historical runtime":
					mustSelector(t, os.WriteFile(histPayload+"/browser/runtime/older-shell", []byte("yyyy"), 0644))
				}
				mustSelector(t, os.Symlink(histPayload+"/browser/runtime", path))
			case "unsafe staged selector":
				mustSelector(t, os.Symlink("/unrelated", path+".next"))
			case "nonlink selector":
				mkdirs(t, path)
			}
			f.driver(t, &d)
			for _, dry := range []bool{true, false} {
				req.DryRun = dry
				r, err := executeUpgrade(context.Background(), req, d)
				want := Check{"upgrade.selector." + tc.profile, "fail", tc.reason}
				if !errors.Is(err, ErrUpgradeBlocked) || r.Operation != nil || len(*events) != 0 || len(r.Plan.Checks) != 1 || r.Plan.Checks[0] != want {
					t.Fatalf("dry-run %v: %+v %v; steps %v", dry, r, err, *events)
				}
			}
			assertSelector(t, f.prefix+"/current", f.generation(f.predecessor))
		})
	}
}
