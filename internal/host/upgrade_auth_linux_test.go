//go:build linux

package host

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"slices"
	"strings"
	"testing"
)

func TestUpgradeReleaseAuthentication(t *testing.T) {
	m := ReleaseManifest{SchemaVersion: 2, Version: "2.0.0", Commit: strings.Repeat("a", 40), Platform: "ubuntu-24.04-amd64", Artifacts: []ReleaseArtifact{{Profile: "core", Archive: "core.tar.gz", SHA256: strings.Repeat("a", 64), Size: 1, ExpandedSize: 1024, Entries: 1, Requires: []string{}, Packages: []RuntimePackage{}}}, Upgrade: &ReleaseUpgrade{Protocol: 1, PredecessorBinarySHA256: strings.Repeat("e", 64), Predecessor: Release{"1.0.0", strings.Repeat("b", 64)}, Product: []ProductFile{{"open-habitat", strings.Repeat("c", 64), 0755}, {"web/index.html", strings.Repeat("d", 64), 0644}}}}
	// A retained predecessor from before the relay split remains readable.
	if _, e := EncodeRelease(m); e != nil {
		t.Fatal(e)
	}
	m.Upgrade.Product = append(m.Upgrade.Product, ProductFile{"open-habitat-mcp-relay", strings.Repeat("9", 64), 0755}, ProductFile{"iron-proxy", strings.Repeat("8", 64), 0755})
	b, e := EncodeRelease(m)
	if e != nil {
		t.Fatal(e)
	}
	h := sha256.Sum256(b)
	pin := Release{m.Version, hex.EncodeToString(h[:])}
	if _, e = AuthenticateRelease(b, pin); e != nil {
		t.Fatal(e)
	}
	// The predecessor and product bytes are both covered by the pinned digest.
	for _, change := range []func(*ReleaseManifest){func(m *ReleaseManifest) { m.Upgrade.Predecessor.ManifestSHA256 = strings.Repeat("e", 64) }, func(m *ReleaseManifest) { m.Upgrade.Product[0].SHA256 = strings.Repeat("f", 64) }, func(m *ReleaseManifest) { m.Upgrade.Product[2].SHA256 = strings.Repeat("f", 64) }, func(m *ReleaseManifest) { m.Upgrade.Product[3].SHA256 = strings.Repeat("f", 64) }} {
		var altered ReleaseManifest
		if e = json.Unmarshal(b, &altered); e != nil {
			t.Fatal(e)
		}
		change(&altered)
		data, _ := json.Marshal(altered)
		if _, e := AuthenticateRelease(data, pin); e == nil {
			t.Fatal("tampered transition authenticated")
		}
	}
	for _, change := range []func(*ReleaseManifest){
		func(m *ReleaseManifest) { m.Upgrade.Protocol = 2 },
		func(m *ReleaseManifest) { m.Upgrade.Predecessor.Version = m.Version },
		func(m *ReleaseManifest) { m.Upgrade.Product[0].Path = "../open-habitat" },
		func(m *ReleaseManifest) { m.Upgrade.Product[0].Mode = 0777 },
		func(m *ReleaseManifest) { m.Upgrade.Product[2].Mode = 0644 },
		func(m *ReleaseManifest) { m.Upgrade.Product[2].Path = "other-helper" },
		func(m *ReleaseManifest) { m.Upgrade.Product[3].Mode = 0644 },
		func(m *ReleaseManifest) { m.Upgrade.Product = append(m.Upgrade.Product, m.Upgrade.Product[0]) },
	} {
		var bad ReleaseManifest
		json.Unmarshal(b, &bad)
		change(&bad)
		if _, e := EncodeRelease(bad); e == nil {
			t.Fatal("unsafe upgrade metadata encoded")
		}
	}
}

func TestUpgradeDeclarationUsesNativeMutableTruth(t *testing.T) {
	old := Site{SiteID: "fixture", Profiles: []string{"core"}, Identities: Identities{UIDMin: 21032, UIDMax: 21035, Admission: []string{"42"}}}
	current := old
	current.Identities.Admission = []string{"42", "43"}
	current.Identities.Administrators = []string{"42"}
	limit := uint64(64 << 20)
	current.Storage.DefaultLimitBytes = &limit
	if !upgradeDeclarationSame(old, current) {
		t.Fatal("initial generation became a second mutable-state registry")
	}
	current.Identities.UIDMax++
	if upgradeDeclarationSame(old, current) {
		t.Fatal("identity migration accepted")
	}
}

// An administrator may raise the quota default in the browser after the last
// apply. A release upgrade converges no administration, so it must neither
// refuse that predecessor nor carry site.json's older default back.
func TestUpgradeAcceptsBrowserChangedQuotaDefault(t *testing.T) {
	declared := uint64(20 << 30)
	s := Site{Identities: Identities{Administrators: []string{"42", "43"}}}
	s.Storage.EnforceUserQuota, s.Storage.DefaultLimitBytes = true, &declared
	live := applySettings{Version: 1, Administrators: []string{"42"}, DefaultLimitBytes: 40 << 30, Pending: []string{"43"}}
	bound := []string{"42", "44"}
	if _, reason := administrationMatches(s, live, bound, administrationConverged); reason != "default_limit_not_applied" {
		t.Fatalf("apply readback accepted an unconverged default: %q", reason)
	}
	roles, reason := administrationMatches(s, live, bound, administrationDeclared)
	if reason != "" {
		t.Fatalf("browser-changed default refused the upgrade: %q", reason)
	}
	if !slices.Equal(roles, []AdministratorOutcome{{"42", "granted"}, {"43", "deferred_until_bound"}}) {
		t.Fatal(roles)
	}
	for name, c := range map[string]struct {
		change func(*applySettings, *Site)
		reason string
	}{
		"version":            {func(a *applySettings, _ *Site) { a.Version = 2 }, "administration_version_unsupported"},
		"zero default":       {func(a *applySettings, _ *Site) { a.DefaultLimitBytes = 0 }, "default_limit_invalid"},
		"unaligned default":  {func(a *applySettings, _ *Site) { a.DefaultLimitBytes = 40<<30 + 1 }, "default_limit_invalid"},
		"undeclared role":    {func(a *applySettings, _ *Site) { a.Administrators = []string{"42", "44"} }, "administrators_not_applied"},
		"missing role":       {func(a *applySettings, _ *Site) { a.Administrators = nil }, "administrators_not_applied"},
		"undeclared pending": {func(a *applySettings, _ *Site) { a.Pending = []string{"45"} }, "administrators_not_applied"},
		"browser designation": {func(a *applySettings, _ *Site) {
			a.Administrators, a.Designated = []string{"42", "44"}, []applyDesignation{{"44"}, {"46"}}
		}, ""},
		"no quotas": {func(a *applySettings, s *Site) {
			s.Storage.EnforceUserQuota, s.Storage.DefaultLimitBytes, a.DefaultLimitBytes = false, nil, 0
		}, ""},
	} {
		a, site := live, s
		c.change(&a, &site)
		if _, reason := administrationMatches(site, a, bound, administrationDeclared); reason != c.reason {
			t.Fatalf("%s: got %q, want %q", name, reason, c.reason)
		}
	}
}

// Apply (the incoming release directory) and upgrade (an installed generation)
// both authenticate release.json by the site's pin alone; another file beside
// it, such as one an earlier release cut left in a generation, is not read.
func TestReleaseFileAuthenticatesByPinAlone(t *testing.T) {
	if os.Geteuid() != 0 || os.Getenv("HOST_INIT_UID_CONTAINER") != "1" {
		t.Skip("root-owned trusted release directory requires disposable root container")
	}
	if HostPlatform() == "" {
		t.Skip("unsupported build architecture")
	}
	a, _ := releaseFixture(t)
	m := releaseManifest(a)
	m.Platform = HostPlatform()
	b, e := EncodeRelease(m)
	if e != nil {
		t.Fatal(e)
	}
	pin := Release{m.Version, releaseDigest(b)}
	for _, layout := range []struct {
		name  string
		stray bool
	}{{"incoming", false}, {"generation with a stray file", true}} {
		dir, e := os.MkdirTemp("/opt", "release-pin-")
		if e != nil {
			t.Fatal(e)
		}
		defer os.RemoveAll(dir)
		if e = os.Chmod(dir, 0755); e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(dir+"/release.json", b, 0644); e != nil {
			t.Fatal(e)
		}
		if layout.stray {
			if e = os.WriteFile(dir+"/release.extra", []byte("not part of the release"), 0644); e != nil {
				t.Fatal(e)
			}
		}
		if r, e := authenticateReleaseFile(dir, pin); e != nil || r.Platform() != m.Platform {
			t.Fatalf("%s refused by its pin: %v", layout.name, e)
		}
		for name, wrong := range map[string]Release{
			"other digest":  {m.Version, strings.Repeat("0", 64)},
			"other version": {"1.2.4", pin.ManifestSHA256},
			"unpinned":      {m.Version, ""},
		} {
			if _, e := authenticateReleaseFile(dir, wrong); !errors.Is(e, ErrReleaseTarget) {
				t.Fatalf("%s accepted with %s: %v", layout.name, name, e)
			}
		}
		// Valid bytes swapped in after the pin was taken refuse.
		m2 := m
		m2.Commit = strings.Repeat("b", 40)
		other, e := EncodeRelease(m2)
		if e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(dir+"/release.json", other, 0644); e != nil {
			t.Fatal(e)
		}
		if _, e := authenticateReleaseFile(dir, pin); !errors.Is(e, ErrReleaseTarget) {
			t.Fatalf("%s accepted swapped manifest: %v", layout.name, e)
		}
	}
}

// A predecessor generation that saved a unit this release retired (the
// Microsoft use socket) still upgrades, whether or not the old file remains.
func TestPredecessorMayListARetiredUnit(t *testing.T) {
	expected := append(preparePolicies(Site{}), applyUnitPolicies(Site{})...)
	retired := policyFile{"/etc/systemd/system/open-habitat-secrets-use@.socket", "[Socket]\n"}
	saved := append(slices.Clone(expected), retired)
	if predecessorPolicyPaths(saved, expected) {
		t.Fatal("a retired unit is not one of this release's paths")
	}
	if got := dropRetiredPolicies(saved); !predecessorPolicyPaths(got, expected) || len(got) != len(expected) {
		t.Fatal("retired unit not tolerated:", len(got))
	}
	for _, p := range expected {
		if retiredPolicies[p.Path] {
			t.Fatal("this release ships a retired unit", p.Path)
		}
	}
}

// A predecessor generation saved before the guest socket existed is still a
// valid predecessor; nothing else may be missing, unknown or doubled.
func TestPredecessorPoliciesMayLackOnlyNewUnits(t *testing.T) {
	expected := append(preparePolicies(Site{}), applyUnitPolicies(Site{})...)
	guest := "/etc/systemd/system/open-habitat-guest@.socket"
	var before []policyFile
	for _, p := range expected {
		if p.Path != guest {
			before = append(before, p)
		}
	}
	if len(before) != len(expected)-1 {
		t.Fatal("guest socket policy not shipped")
	}
	if !predecessorPolicyPaths(expected, expected) || !predecessorPolicyPaths(before, expected) {
		t.Fatal("valid predecessor refused")
	}
	for name, saved := range map[string][]policyFile{
		"another unit missing": before[1:],
		"doubled":              append(slices.Clone(before), before[0]),
		"unknown":              append(slices.Clone(expected), policyFile{"/etc/systemd/system/other.service", "x"}),
		"empty content":        append([]policyFile{{before[0].Path, ""}}, before[1:]...),
	} {
		if predecessorPolicyPaths(saved, expected) {
			t.Fatal("accepted:", name)
		}
	}
}
