package host

import (
	"bytes"
	"crypto/sha256"
	"fmt"
	"strings"
	"testing"
)

func TestRouterQualificationManifest(t *testing.T) {
	const platform = "ubuntu-24.04-amd64"
	for _, q := range qualifiedTaskfleetRouters[platform] {
		t.Run(q.SuccessorVersion, func(t *testing.T) { testRouterQualificationManifest(t, platform, q) })
	}
}

func testRouterQualificationManifest(t *testing.T, platform string, q TaskfleetRouterQualification) {
	artifact := func(version, pin string) ReleaseArtifact {
		a := coreClosure(func(_ map[string]RuntimeFile, versions map[string]string) { versions["taskfleet"] = version })
		var inputs strings.Builder
		for i := range a.Closure.Files {
			f := &a.Closure.Files[i]
			if f.Path == isolatedTaskfleetFile {
				f.SHA256 = pin
			}
			if f.Component == "taskfleet" {
				fmt.Fprintf(&inputs, "%s %s\n", f.SHA256, f.Path)
			}
		}
		for i := range a.Closure.Components {
			if a.Closure.Components[i].Name == "taskfleet" {
				a.Closure.Components[i].SHA256 = closureSum(inputs.String())
			}
		}
		a.Archive, a.SHA256, a.Size, a.ExpandedSize = "core.tar.gz", strings.Repeat("a", 64), 100, 1024
		a.Requires, a.Packages = []string{}, []RuntimePackage{}
		return a
	}
	m := ReleaseManifest{SchemaVersion: 2, Version: "0.2.1", Commit: strings.Repeat("a", 40), Platform: platform,
		Artifacts: []ReleaseArtifact{artifact(q.SuccessorVersion, q.SuccessorSHA)}}
	m.TaskfleetRouterQualification = QualifyTaskfleetRouter(m)
	if m.TaskfleetRouterQualification == nil || *m.TaskfleetRouterQualification != q {
		t.Fatal("runtime-only manifest lacks the native qualification")
	}
	b, err := EncodeRelease(m)
	if err != nil {
		t.Fatal(err)
	}
	auth := func(raw []byte) error {
		_, err := AuthenticateRelease(raw, Release{m.Version, fmt.Sprintf("%x", sha256.Sum256(raw))})
		return err
	}
	if err := auth(b); err != nil {
		t.Fatal(err)
	}
	for name, raw := range map[string][]byte{
		"version": bytes.Replace(b, []byte(`"contract_version":1`), []byte(`"contract_version":true`), 1),
		"pin":     bytes.Replace(b, []byte(q.PredecessorSHA), []byte(strings.Repeat("b", 64)), 1),
		"reverse": bytes.Replace(b, []byte(fmt.Sprintf(`"predecessor_version":%q`, q.PredecessorVersion)), []byte(fmt.Sprintf(`"predecessor_version":%q`, q.SuccessorVersion)), 1),
		"alias":   bytes.Replace(b, []byte(`"predecessor_version"`), []byte(`"Predecessor_Version"`), 1),
	} {
		t.Run(name, func(t *testing.T) {
			if bytes.Equal(b, raw) || auth(raw) == nil {
				t.Fatal("accepted malformed or unqualified metadata")
			}
		})
	}
	for _, a := range []ReleaseArtifact{artifact(q.SuccessorVersion, strings.Repeat("c", 64)), artifact(q.PredecessorVersion, strings.Repeat("d", 64))} {
		wrong := m
		wrong.Artifacts = []ReleaseArtifact{a}
		if QualifyTaskfleetRouter(wrong) != nil {
			t.Fatal("emitted qualification for other router bytes")
		}
	}
	wrong := m
	wrong.Platform = "ubuntu-24.04-arm64"
	if QualifyTaskfleetRouter(wrong) != nil {
		t.Fatal("emitted qualification on an unqualified platform")
	}
	m.Upgrade = &ReleaseUpgrade{Predecessor: Release{"0.2.0", strings.Repeat("e", 64)},
		TaskfleetCutover: &TaskfleetCutover{1, "isolated-5", "router-only-v1", q.PredecessorSHA, q.SuccessorSHA}}
	old := AuthenticatedRelease{manifest: ReleaseManifest{Platform: platform, Version: m.Upgrade.Predecessor.Version,
		Artifacts: []ReleaseArtifact{artifact(q.PredecessorVersion, q.PredecessorSHA)}}, digest: m.Upgrade.Predecessor.ManifestSHA256}
	if _, err := taskfleetEdge(old, AuthenticatedRelease{manifest: m}); err != nil {
		t.Fatal(err)
	}
	m.Upgrade.TaskfleetCutover.PredecessorSHA = strings.Repeat("f", 64)
	if QualifyTaskfleetRouter(m) != nil {
		t.Fatal("emitted qualification for inconsistent owner descriptor")
	}
}
