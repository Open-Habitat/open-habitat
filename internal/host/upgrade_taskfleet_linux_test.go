//go:build linux

package host

import (
	"context"
	"crypto/sha256"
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

func TestTaskfleetUpgradeEdge(t *testing.T) {
	oldSHA, newSHA := strings.Repeat("a", 64), strings.Repeat("b", 64)
	pred := Release{"0.1.21", strings.Repeat("c", 64)}
	artifact := func(version, member, digest string) ReleaseArtifact {
		return ReleaseArtifact{Profile: "core", Closure: &RuntimeClosure{Files: []RuntimeFile{{member, digest, "taskfleet", 0755}}, Components: []RuntimeComponent{{Name: "taskfleet", Version: version}}}}
	}
	old := AuthenticatedRelease{ReleaseManifest{Version: pred.Version, Platform: "ubuntu-24.04-amd64", Artifacts: []ReleaseArtifact{artifact("0.28.1", legacyTaskfleetFile, oldSHA)}}, pred.ManifestSHA256}
	successor := func(c *TaskfleetCutover) AuthenticatedRelease {
		return AuthenticatedRelease{manifest: ReleaseManifest{Version: "0.1.22", Platform: old.manifest.Platform, Upgrade: &ReleaseUpgrade{Predecessor: pred, TaskfleetCutover: c}, Artifacts: []ReleaseArtifact{artifact("0.29.1", isolatedTaskfleetFile, newSHA)}}}
	}
	policy := TaskfleetCutover{1, "isolated-4", "staged-per-home-v1", oldSHA, newSHA}
	if got, e := taskfleetEdge(old, successor(&policy)); e != nil || *got != policy {
		t.Fatalf("edge: %+v %v", got, e)
	}
	wrongPredecessor, wrongSuccessor := policy, policy
	wrongPredecessor.PredecessorSHA = newSHA
	wrongSuccessor.SuccessorSHA = oldSHA
	for _, next := range []AuthenticatedRelease{successor(nil), successor(&wrongPredecessor), successor(&wrongSuccessor)} {
		if _, e := taskfleetEdge(old, next); e == nil {
			t.Fatalf("accepted unqualified transition: %+v", next)
		}
	}
	changed := old
	changed.digest = newSHA
	if _, e := taskfleetEdge(changed, successor(&policy)); e == nil {
		t.Fatal("accepted different predecessor manifest")
	}

	four := old
	four.manifest.Artifacts = []ReleaseArtifact{artifact("0.29.1", isolatedTaskfleetFile, oldSHA)}
	five := TaskfleetCutover{1, "isolated-5", "staged-per-home-v2", oldSHA, newSHA}
	next := successor(&five)
	for _, version := range []string{"0.30.0", "0.31.0", "0.32.0", "0.33.0", "0.34.0", "0.35.0", "0.36.0", bundledTaskfleet} {
		next.manifest.Artifacts = []ReleaseArtifact{artifact(version, isolatedTaskfleetFile, newSHA)}
		if got, e := taskfleetEdge(four, next); e != nil || got == nil || *got != five {
			t.Fatalf("isolated-5 edge to %s: %+v %v", version, got, e)
		}
		if _, e := taskfleetEdge(old, next); e == nil {
			t.Fatalf("accepted direct 0.28.1 to %s edge", version)
		}
		next.manifest.Artifacts = []ReleaseArtifact{artifact(version, legacyTaskfleetFile, newSHA)}
		if _, e := taskfleetEdge(four, next); e == nil {
			t.Fatalf("accepted %s shim as the router", version)
		}
	}
	fiveOld := old
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.30.0", isolatedTaskfleetFile, oldSHA)}
	routerOnly := five
	routerOnly.OwnerProtocol = "router-only-v1"
	sameFormat := func(c *TaskfleetCutover) AuthenticatedRelease {
		n := successor(c)
		n.manifest.Artifacts = []ReleaseArtifact{artifact("0.31.0", isolatedTaskfleetFile, newSHA)}
		return n
	}
	if got, e := taskfleetEdge(fiveOld, sameFormat(&routerOnly)); e != nil || got == nil || *got != routerOnly {
		t.Fatalf("same-format router upgrade: %+v %v", got, e)
	}
	for _, c := range []*TaskfleetCutover{nil, &five} {
		if _, e := taskfleetEdge(fiveOld, sameFormat(c)); e == nil {
			t.Fatalf("changed same-format router accepted without router-only protocol: %+v", c)
		}
	}
	if _, e := taskfleetEdge(four, sameFormat(&routerOnly)); e == nil {
		t.Fatal("isolated-4 predecessor cannot skip staged admission")
	}
	fiveNew := sameFormat(&routerOnly)
	fiveNew.manifest.Artifacts = []ReleaseArtifact{artifact("0.32.0", isolatedTaskfleetFile, newSHA)}
	if _, e := taskfleetEdge(fiveOld, fiveNew); e == nil {
		t.Fatal("accepted unqualified direct router-only edge from 0.30.0")
	}
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.31.0", isolatedTaskfleetFile, oldSHA)}
	if got, e := taskfleetEdge(fiveOld, fiveNew); e != nil || got == nil || *got != routerOnly {
		t.Fatalf("0.31.0 router upgrade: %+v %v", got, e)
	}

	fiveNew.manifest.Artifacts = []ReleaseArtifact{artifact("0.34.0", isolatedTaskfleetFile, newSHA)}
	if _, e := taskfleetEdge(fiveOld, fiveNew); e == nil {
		t.Fatal("accepted unqualified direct router-only edge from 0.31.0 to 0.34.0")
	}
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.32.0", isolatedTaskfleetFile, oldSHA)}
	if got, e := taskfleetEdge(fiveOld, fiveNew); e != nil || got == nil || *got != routerOnly {
		t.Fatalf("0.32.0 router upgrade: %+v %v", got, e)
	}
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.33.0", isolatedTaskfleetFile, oldSHA)}
	if _, e := taskfleetEdge(fiveOld, fiveNew); e == nil {
		t.Fatal("accepted an unqualified 0.33.0 predecessor for 0.34.0")
	}

	fiveNew.manifest.Artifacts = []ReleaseArtifact{artifact("0.36.0", isolatedTaskfleetFile, newSHA)}
	if _, e := taskfleetEdge(fiveOld, fiveNew); e == nil {
		t.Fatal("accepted direct router-only edge from 0.33.0 to the bundled release")
	}
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.32.0", isolatedTaskfleetFile, oldSHA)}
	if _, e := taskfleetEdge(fiveOld, fiveNew); e == nil {
		t.Fatal("accepted direct router-only edge from 0.32.0 to the bundled release")
	}
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.35.0", isolatedTaskfleetFile, oldSHA)}
	if _, e := taskfleetEdge(fiveOld, fiveNew); e == nil {
		t.Fatal("accepted the unshipped 0.35.0 predecessor")
	}
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.34.0", isolatedTaskfleetFile, oldSHA)}
	if got, e := taskfleetEdge(fiveOld, fiveNew); e != nil || got == nil || *got != routerOnly {
		t.Fatalf("0.34.0 router upgrade: %+v %v", got, e)
	}
	fiveNew.manifest.Artifacts = []ReleaseArtifact{artifact(bundledTaskfleet, isolatedTaskfleetFile, newSHA)}
	if _, e := taskfleetEdge(fiveOld, fiveNew); e == nil {
		t.Fatal("accepted the skipped 0.34.0 predecessor for 0.37.0")
	}
	fiveOld.manifest.Artifacts = []ReleaseArtifact{artifact("0.36.0", isolatedTaskfleetFile, oldSHA)}
	if got, e := taskfleetEdge(fiveOld, fiveNew); e != nil || got == nil || *got != routerOnly {
		t.Fatalf("0.36.0 router upgrade: %+v %v", got, e)
	}

	// A carried core must preserve the older launchers' authenticated digest.
	threeSHA := strings.Repeat("d", 64)
	prior := TaskfleetCutover{1, "isolated-4", "staged-per-home-v1", threeSHA, oldSHA}
	four.manifest.Upgrade = &ReleaseUpgrade{TaskfleetCutover: &prior}
	carried := four
	carried.manifest.Version = "0.1.23"
	carried.manifest.Upgrade = &ReleaseUpgrade{Predecessor: pred}
	load := func(Release) (AuthenticatedRelease, error) { return four, nil }
	if got := taskfleetSchemaThreePin(carried, load); got != threeSHA {
		t.Fatalf("same-router successor lost schema-3 provenance: %q", got)
	}
	changed = four
	changed.digest = newSHA
	if got := taskfleetSchemaThreePin(carried, func(Release) (AuthenticatedRelease, error) { return changed, nil }); got != "" {
		t.Fatal("accepted schema-3 provenance from a different predecessor")
	}
}

func TestTaskfleetUpgradeReleasedProbes(t *testing.T) {
	// Unmodified version --json output from the pinned release archives,
	// captured with a clean environment and an uninitialized synthetic home.
	read := func(version string) string {
		t.Helper()
		b, err := os.ReadFile("testdata/taskfleet-" + version + "-version.json")
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	old, next := read("0.28.1"), read("0.29.1")
	bundledProbe := read(bundledTaskfleet)
	readFixture := func(name string) string {
		t.Helper()
		b, err := os.ReadFile("testdata/" + name)
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	for _, tc := range []struct{ version, body string }{
		{"0.28.1", old}, {"0.29.1", next}, {"0.31.0", read("0.31.0")}, {"0.32.0", read("0.32.0")}, {"0.34.0", read("0.34.0")},
		{"0.36.0", read("0.36.0")}, {"0.36.0", readFixture("taskfleet-0.36.0-version-admitted.json")},
		{"0.36.0", readFixture("taskfleet-0.36.0-version-retained.json")},
		{bundledTaskfleet, bundledProbe}, {bundledTaskfleet, readFixture("taskfleet-0.37.0-version-admitted.json")},
		{bundledTaskfleet, readFixture("taskfleet-0.37.0-version-retained.json")},
	} {
		if !qualifiedTaskfleetProbe([]byte(tc.body), tc.version) {
			t.Errorf("rejected released Taskfleet %s probe", tc.version)
		}
	}
	for _, tc := range []struct{ from, to string }{
		{`"version": "0.28.1"`, `"version": "0.28.0"`},
		{`"state_schema_version": 3`, `"state_schema_version": 4`},
		{`"supported_state_schemas": [`, `"state_transition": {}, "supported_state_schemas": [`},
	} {
		bad := strings.Replace(old, tc.from, tc.to, 1)
		if bad == old || qualifiedTaskfleetProbe([]byte(bad), "0.28.1") {
			t.Errorf("predecessor mutation missing or accepted: %s", tc.from)
		}
	}
	if strictJSON([]byte(next)) == nil {
		t.Error("ordinary strict JSON accepted null")
	}
	for _, tc := range []struct{ name, from, to string }{
		{"wrong version", `"version": "0.29.1"`, `"version": "0.29.0"`},
		{"wrong state schema", `"state_schema_version": 4`, `"state_schema_version": 3`},
		{"wrong envelope schema", "{\n  \"schema_version\": 1", "{\n  \"schema_version\": 2"},
		{"duplicate key", `"active_policy": null`, `"active_policy": null, "active_policy": null`},
		{"truncated value", `"active_policy": null`, `"active_policy": nul`},
		{"wrong policy type", `"active_policy": null`, `"active_policy": []`},
		{"null inside policy", `"active_policy": null`, `"active_policy": {"legacy_writer": null}`},
		{"null outside transition", `"warnings": []`, `"warnings": null`},
		{"null below another object", `"warnings": []`, `"other": {"data": {"state_transition": {"active_policy": null}}}`},
		{"null contract version", `"contract_version": 1`, `"contract_version": null`},
		{"wrong continuation", `"write_schema": 3`, `"write_schema": 4`},
		{"extra platform", `"qualified_platforms": [`, `"qualified_platforms": ["darwin",`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			bad := strings.Replace(next, tc.from, tc.to, 1)
			if bad == next || qualifiedTaskfleetProbe([]byte(bad), "0.29.1") {
				t.Fatal("probe mutation missing or accepted")
			}
		})
	}
	if qualifiedTaskfleetProbe([]byte(next+`{}`), "0.29.1") {
		t.Error("accepted a trailing JSON document")
	}
	inactive := strings.Replace(isolatedTransitionFixture, `"active_policy":{"policy":"isolated-4","new_run_store":"formats/4/records","legacy_writer":"retained-predecessor"}`, `"active_policy":null`, 1)
	for _, writer := range []string{"unqualified", "retained-predecessor"} {
		if activeTaskfleetWriter([]byte(inactive), "isolated-4", writer == "retained-predecessor") {
			t.Errorf("inactive policy proved writer %s", writer)
		}
	}
}

func TestStrictJSONNullableFieldIsAnObjectMember(t *testing.T) {
	path := []string{"member"}
	if err := strictJSONWithNullableFields([]byte(`{"member":null}`), path); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{`{"member":[null]}`, `[{"member":null}]`} {
		if strictJSONWithNullableFields([]byte(bad), path) == nil {
			t.Errorf("accepted null inside an array: %s", bad)
		}
	}
	if strictJSONWithNullableFields([]byte(`null`), []string{}) == nil {
		t.Error("empty path accepted a null document")
	}
	if strictJSONWithNullableFields([]byte(`{"items":[null]}`), []string{"items", "[]"}) == nil {
		t.Error("an array step cannot make array elements nullable")
	}
	arrayPath := []string{"items", "[]", "member"}
	if err := strictJSONWithNullableFields([]byte(`{"items":[{"member":null},{"member":null}]}`), arrayPath); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{`{"items":{"[]":{"member":null}}}`, `{"items":[[{"member":null}]]}`, `{"items":[null]}`} {
		if strictJSONWithNullableFields([]byte(bad), arrayPath) == nil {
			t.Errorf("accepted null outside the array member path: %s", bad)
		}
	}
}

func TestTaskfleetUpgradePlanContinuation(t *testing.T) {
	ctx := context.Background()
	journal, uid := operationFixture(t)
	open := func() *Lock {
		t.Helper()
		l, e := openOperationLock(ctx, journal, uid, time.Now)
		if e != nil {
			t.Fatal(e)
		}
		return l
	}
	l := open()
	o, e := l.Begin("upgrade", strings.Repeat("a", 64), Release{"0.1.22", strings.Repeat("b", 64)})
	if e != nil {
		t.Fatal(e)
	}
	p := taskfleetUpgradePlan{Legacy: "/previous/taskfleet", Router: "/successor/taskfleet", Owner: "/successor/open-habitat"}
	if e = recordTaskfleetPlan(l, o, p); e != nil {
		t.Fatal(e)
	}
	o, e = l.Advance(o, "activating", "running", "")
	if e != nil {
		t.Fatal(e)
	}
	l.Close()
	l = open()
	defer l.Close()
	if e = recordTaskfleetPlan(l, o, p); e != nil {
		t.Fatal(e)
	}
	p.Legacy = "/different/taskfleet"
	if e = recordTaskfleetPlan(l, o, p); !errors.Is(e, ErrTaskfleetCutover) {
		t.Fatalf("changed path: %v", e)
	}
	if e = os.Remove(filepath.Join(journal, o.ID+"-taskfleet-plan.json")); e != nil {
		t.Fatal(e)
	}
	if e = recordTaskfleetPlan(l, o, p); !errors.Is(e, ErrTaskfleetCutover) {
		t.Fatalf("recreated missing evidence: %v", e)
	}
}

func TestTaskfleetUpgradeManifestClosure(t *testing.T) {
	const guard = "runtime/taskfleet/bin/taskfleet"
	core := coreClosure(nil)
	core.Archive, core.SHA256, core.Size, core.ExpandedSize = "core.tar.gz", strings.Repeat("a", 64), 100, 1024
	core.Requires, core.Packages = []string{}, []RuntimePackage{}
	bad := coreClosure(func(f map[string]RuntimeFile, _ map[string]string) {
		f[legacyTaskfleetFile] = f[isolatedTaskfleetFile]
	})
	if !validCoreRuntime(core) || validCoreRuntime(bad) {
		t.Fatal("raw router must be outside agent PATH")
	}
	m := ReleaseManifest{SchemaVersion: 2, Version: "0.1.22", Commit: strings.Repeat("c", 40), Platform: "ubuntu-24.04-amd64", Artifacts: []ReleaseArtifact{core}, Upgrade: &ReleaseUpgrade{
		Protocol: 1, PredecessorBinarySHA256: strings.Repeat("d", 64), Predecessor: Release{"0.1.21", strings.Repeat("e", 64)},
		Product:          []ProductFile{{"open-habitat", strings.Repeat("f", 64), 0755}, {"web/index.html", strings.Repeat("a", 64), 0644}},
		TaskfleetCutover: &TaskfleetCutover{1, "isolated-4", "staged-per-home-v1", strings.Repeat("b", 64), closureSum(isolatedTaskfleetFile)},
	}}
	b, e := EncodeRelease(m)
	if e != nil {
		t.Fatal(e)
	}
	if _, e = AuthenticateRelease(b, Release{m.Version, fmt.Sprintf("%x", sha256.Sum256(b))}); e != nil {
		t.Fatal(e)
	}
	m.Upgrade.TaskfleetCutover.SuccessorSHA = closureSum(guard)
	if _, e = EncodeRelease(m); e == nil {
		t.Fatal("authenticated the wrapper instead of the bundled writer")
	}
}

const isolatedTransitionFixture = `{"contract_version":1,"policy":"isolated-4","new_run_store":"formats/4/records","empty_home_init_platforms":["linux"],"active_policy":{"policy":"isolated-4","new_run_store":"formats/4/records","legacy_writer":"retained-predecessor"},"continuations":[{"records":"runs","write_schema":3,"writer":"retained-predecessor"},{"records":"formats/4/records","write_schema":4,"writer":"native"}],"qualified_predecessors":["0.28.0","0.28.1"],"qualified_predecessor_layout":"unpartitioned-3","qualified_platforms":["linux"]}`

func TestTaskfleetUpgradeReadback(t *testing.T) {
	if qualifiedTaskfleetTransition([]byte(isolatedTransitionFixture)) == nil {
		t.Fatal("rejected qualified edge")
	}
	for _, bad := range []string{strings.Replace(isolatedTransitionFixture, `"linux"`, `"linux","darwin"`, 1), strings.Replace(isolatedTransitionFixture, `"writer":"retained-predecessor"`, `"writer":"native"`, 1)} {
		if qualifiedTaskfleetTransition([]byte(bad)) != nil {
			t.Fatalf("accepted %s", bad)
		}
	}
	ctx := context.Background()
	plan := taskfleetUpgradePlan{TaskfleetCutover{1, "isolated-4", "staged-per-home-v1", strings.Repeat("1", 64), strings.Repeat("2", 64)}, "/retained/old", "/staged/router", "/staged/product", ""}
	u := upgradeUser{Name: "fixture", UID: 1001, GID: 1001}
	for _, tc := range []struct {
		body, stderr, status, reason string
		err                          error
	}{
		{`{"schema_version":1,"data":{"command_exit":0,"state_schema_version":4,"state_transition":` + isolatedTransitionFixture + `}}`, "", "activated", "", nil},
		{`{"schema_version":1,"data":{"state_schema_version":4,"state_transition":` + isolatedTransitionFixture + `}}`, "", "pending", "gate_readback_unverified", nil},
		{"", `{"error":{"code":"upgrade_state_unverifiable","message":"never report private paths"}}`, "pending", "upgrade_state_unverifiable", ErrNativeApply},
	} {
		got := stageTaskfleetHome(ctx, plan, u, func(_ context.Context, user upgradeUser, path string, args ...string) ([]byte, []byte, error) {
			if args[2] == "taskfleet-init-gate" {
				return nil, []byte(`{"error":{"code":"upgrade_empty_home_required"}}`), ErrNativeApply
			}
			if args[2] == "taskfleet-home-readback" {
				return nil, nil, nil
			}
			if user.Name != u.Name || user.UID != u.UID || user.GID != u.GID || path != "/bin/sh" || args[3] != plan.Router || args[4] != plan.Legacy {
				t.Fatalf("wrong invoker: %v %v", user, args)
			}
			return []byte(tc.body), []byte(tc.stderr), tc.err
		})
		if got != (taskfleetHomeOutcome{u.Name, tc.status, tc.reason}) {
			t.Fatalf("outcome: %+v", got)
		}
	}
	for _, tc := range []struct{ policy, status string }{{"unqualified", "activated"}, {"unknown", "pending"}} {
		got := stageTaskfleetHome(ctx, plan, u, func(_ context.Context, _ upgradeUser, _ string, args ...string) ([]byte, []byte, error) {
			if args[2] != "taskfleet-init-gate" {
				t.Fatal("empty or unverified policy fell through to legacy activation")
			}
			t := strings.Replace(isolatedTransitionFixture, `"legacy_writer":"retained-predecessor"`, `"legacy_writer":"`+tc.policy+`"`, 1)
			return []byte(`{"schema_version":1,"data":{"state_transition":` + t + `}}`), nil, nil
		})
		if got.Status != tc.status {
			t.Fatalf("empty-home outcome: %+v", got)
		}
	}
}

func TestTaskfleetUpgradeReleasedGates(t *testing.T) {
	// Unmodified Linux amd64 release replies. Only the approved owner
	// readback can complete a retained-writer activation.
	read := func(name string) []byte {
		t.Helper()
		b, err := os.ReadFile("testdata/taskfleet-0.29.1-" + name + ".json")
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	stagePolicy := func(t *testing.T, policy string, init, gate []byte, ownerErr error, wantCommands string, wantActive bool) {
		t.Helper()
		var commands []string
		got := stageTaskfleetHome(t.Context(), taskfleetUpgradePlan{Cutover: TaskfleetCutover{Policy: policy}, Owner: "/staged/product"}, upgradeUser{Name: "fixture"},
			func(_ context.Context, _ upgradeUser, _ string, args ...string) ([]byte, []byte, error) {
				commands = append(commands, args[2])
				switch args[2] {
				case "taskfleet-init-gate":
					if init != nil {
						return init, nil, nil
					}
					return nil, []byte(`{"error":{"code":"upgrade_empty_home_required"}}`), ErrNativeApply
				case "taskfleet-home-gate":
					return gate, nil, nil
				case "taskfleet-home-readback":
					if args[3] != "/staged/product" || args[4] != "upgrade-taskfleet-home" || args[5] != "approved" {
						t.Fatalf("wrong owner readback: %v", args)
					}
					return nil, nil, ownerErr
				default:
					t.Fatalf("unexpected command: %v", args)
					return nil, nil, ErrNativeApply
				}
			})
		want := taskfleetHomeOutcome{"fixture", "pending", "gate_readback_unverified"}
		if wantActive {
			want = taskfleetHomeOutcome{"fixture", "activated", ""}
		}
		if calls := strings.Join(commands, " "); calls != wantCommands || got != want {
			t.Fatalf("outcome %+v, calls %q; want %+v, calls %q", got, calls, want, wantCommands)
		}
	}
	stage := func(t *testing.T, init, gate []byte, ownerErr error, wantCommands string, wantActive bool) {
		t.Helper()
		stagePolicy(t, "isolated-4", init, gate, ownerErr, wantCommands, wantActive)
	}
	const initOnly = "taskfleet-init-gate"
	const throughGate = initOnly + " taskfleet-home-gate"
	const throughOwner = throughGate + " taskfleet-home-readback"
	stage(t, read("init-fresh"), nil, nil, initOnly, true)
	stage(t, read("init-retained"), []byte("already_activated\n"), nil, throughOwner, true)
	readReleased := func(name string) []byte {
		t.Helper()
		b, err := os.ReadFile("testdata/" + name)
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	stagePolicy(t, "isolated-5", readReleased("taskfleet-0.36.0-init-fresh.json"), nil, nil, initOnly, true)
	stagePolicy(t, "isolated-5", readReleased("taskfleet-0.37.0-init-fresh.json"), nil, nil, initOnly, true)
	var calls []string
	got := stageTaskfleetHome(t.Context(), taskfleetUpgradePlan{Cutover: TaskfleetCutover{Policy: "isolated-5"}, Owner: "/staged/product"}, upgradeUser{Name: "fixture"},
		func(_ context.Context, _ upgradeUser, _ string, args ...string) ([]byte, []byte, error) {
			calls = append(calls, args[2])
			switch args[2] {
			case "taskfleet-init-gate":
				return nil, readReleased("taskfleet-0.37.0-init-predecessor-required.json"), ErrNativeApply
			case "taskfleet-home-gate":
				return readReleased("taskfleet-0.37.0-upgrade-quiescent.json"), nil, nil
			case "taskfleet-home-readback":
				return nil, nil, nil
			default:
				t.Fatalf("unexpected command: %v", args)
				return nil, nil, ErrNativeApply
			}
		})
	if got != (taskfleetHomeOutcome{"fixture", "activated", ""}) || strings.Join(calls, " ") != throughOwner {
		t.Fatalf("0.37 staged gate: outcome %+v, calls %q", got, calls)
	}
	for _, name := range []string{"quiescent", "live", "recovery", "waiting-resident"} {
		t.Run(name, func(t *testing.T) {
			reply := read("upgrade-" + name)
			stage(t, nil, reply, nil, throughOwner, true)
			stage(t, nil, reply, ErrNativeApply, throughOwner, false)
		})
	}
	for _, tc := range []struct{ name, from, to string }{
		{"null exit", `"command_exit": 0`, `"command_exit": null`},
		{"nonzero exit", `"command_exit": 0`, `"command_exit": 1`},
		{"wrong state", `"state_schema_version": 4`, `"state_schema_version": 3`},
		{"wrong envelope", `"schema_version": 1`, `"schema_version": 2`},
		{"wrong writer", `"legacy_writer": "retained-predecessor"`, `"legacy_writer": "unqualified"`},
		{"duplicate receipt", `"receipt": null`, `"receipt": null, "receipt": null`},
		{"receipt array", `"receipt": null`, `"receipt": [null]`},
		{"receipt at a different depth", `"warnings": []`, `"extra": {"data": {"receipt": null}}`},
		{"null warnings", `"warnings": []`, `"warnings": null`},
		{"null sibling", `"supervisor_stopped": false`, `"supervisor_stopped": null`},
		{"null array element", `"waiting_residents": [`, `"waiting_residents": [null,`},
		{"null policy", `"active_policy": {`, `"active_policy": null, "extra": {`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			waiting := string(read("upgrade-waiting-resident"))
			bad := strings.Replace(waiting, tc.from, tc.to, 1)
			if bad == waiting {
				t.Fatal("fixture mutation did not apply")
			}
			stage(t, nil, []byte(bad), nil, throughGate, false)
		})
	}
	stage(t, nil, append(read("upgrade-quiescent"), []byte(`{}`)...), nil, throughGate, false)
}

// The opt-in fixture starts from the legacy inline payload layout retained by a
// v0.1.21-shaped generation. It uses only synthetic homes and copied binaries.
func TestTaskfleetUpgradeNativeFixture(t *testing.T) {
	oldPath, routerPath, owner := os.Getenv("OH_TEST_TASKFLEET_0281"), os.Getenv("OH_TEST_TASKFLEET_ROUTER"), os.Getenv("OH_TEST_TASKFLEET_OWNER")
	previousGuard := os.Getenv("OH_TEST_TASKFLEET_0291_GUARD")
	if oldPath == "" || routerPath == "" || owner == "" || previousGuard == "" || os.Geteuid() == 0 {
		t.Skip("requires both Taskfleet binaries and the built product, as a non-root fixture UID")
	}
	base := t.TempDir()
	install := func(path, source string) string {
		t.Helper()
		if e := os.MkdirAll(filepath.Dir(path), 0700); e != nil {
			t.Fatal(e)
		}
		b, e := os.ReadFile(source)
		if e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(path, b, 0700); e != nil {
			t.Fatal(e)
		}
		return fmt.Sprintf("%x", sha256.Sum256(b))
	}
	old := filepath.Join(base, "generations", "predecessor", "payloads", "core", legacyTaskfleetFile)
	next := filepath.Join(base, "payloads", "successor", "core", isolatedTaskfleetFile)
	personal := filepath.Join(base, "personal", "taskfleet")
	oldSHA, newSHA := install(old, oldPath), install(next, routerPath)
	install(personal, oldPath)
	wrap := filepath.Join(filepath.Dir(next), "bin", "taskfleet")
	install(wrap, previousGuard)
	legacyLink := filepath.Join(base, "retained-legacy")
	if e := os.Symlink(old, legacyLink); e != nil {
		t.Fatal(e)
	}
	shim := filepath.Join(filepath.Dir(filepath.Dir(next)), "agent-bin", "taskfleet")
	install(shim, "../../runtime/core/agent-bin/taskfleet-legacy-launcher")
	b, e := os.ReadFile(shim)
	if e != nil {
		t.Fatal(e)
	}
	if e = os.WriteFile(shim, []byte(strings.ReplaceAll(string(b), taskfleetLegacyLink, legacyLink)), 0700); e != nil {
		t.Fatal(e)
	}
	// Keep the callback executable path and bytes unchanged across the retry,
	// and fail once after it records proof but before Taskfleet clears inhibition.
	fault := filepath.Join(base, "callback-interrupted")
	if e := os.WriteFile(fault, nil, 0600); e != nil {
		t.Fatal(e)
	}
	callbackOwner := filepath.Join(base, "owner")
	callback := fmt.Sprintf("#!/bin/sh\n%q \"$@\" || exit $?\nif [ \"$2\" = commit ] && [ -f %q ]; then exit 1; fi\n", owner, fault)
	if e := os.WriteFile(callbackOwner, []byte(callback), 0700); e != nil {
		t.Fatal(e)
	}
	plan := taskfleetUpgradePlan{TaskfleetCutover{1, "isolated-4", "staged-per-home-v1", oldSHA, newSHA}, old, next, callbackOwner, ""}
	home := filepath.Join(base, "home")
	if e := os.Mkdir(home, 0700); e != nil {
		t.Fatal(e)
	}
	root := filepath.Join(home, ".taskfleet")
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	command := func(path string, args ...string) *exec.Cmd {
		c := exec.CommandContext(ctx, path, args...)
		c.Dir = home
		c.Env = []string{"HOME=" + home, "TASKFLEET_HOME=" + root, "PATH=" + filepath.Dir(personal) + ":/usr/bin:/bin", "LANG=C"}
		return c
	}
	data := func(path string, args ...string) map[string]any {
		t.Helper()
		c := command(path, append(args, "--json")...)
		b, e := c.Output()
		if e != nil {
			t.Fatalf("%s %v: %v: %s", filepath.Base(path), args, e, e.(*exec.ExitError).Stderr)
		}
		var envelope struct {
			Data map[string]any `json:"data"`
		}
		if e = json.Unmarshal(b, &envelope); e != nil {
			t.Fatal(e)
		}
		return envelope.Data
	}
	create := func(path, title string) string {
		t.Helper()
		return data(path, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", title, "--idempotency-key", title)["run_id"].(string)
	}
	legacy := create(old, "legacy")
	if b, e := command(wrap, "run", "list", "--json").CombinedOutput(); e == nil || !strings.Contains(string(b), "taskfleet_cutover_pending") {
		t.Fatalf("unqualified legacy home became visible: %s %v", b, e)
	}
	// The predecessor process remains alive while the owner provisions its home.
	supervisor := command(old, "supervise", legacy)
	supervisor.Stdout, supervisor.Stderr = io.Discard, io.Discard
	if e := supervisor.Start(); e != nil {
		t.Fatal(e)
	}
	defer func() { _ = supervisor.Process.Kill(); _ = supervisor.Wait() }()
	until := time.Now().Add(4 * time.Second)
	for {
		show := data(old, "run", "show", legacy)
		if show["supervisor"].(map[string]any)["state"] == "alive" {
			break
		}
		if time.Now().After(until) {
			t.Fatalf("predecessor supervisor not reported alive: %+v", show["supervisor"])
		}
		time.Sleep(40 * time.Millisecond)
	}
	run := func(_ context.Context, _ upgradeUser, path string, args ...string) (stdout, stderr []byte, e error) {
		stdout, e = command(path, args...).Output()
		if exit, ok := e.(*exec.ExitError); ok {
			stderr = exit.Stderr
			t.Logf("gate: %s", stderr)
		}
		return
	}
	if got := stageTaskfleetHome(ctx, plan, upgradeUser{Name: "fixture"}, run); got.Status != "pending" || got.Reason != "upgrade_command_failed" {
		t.Fatalf("interrupted gate: %+v", got)
	}
	if b, e := command(wrap, "run", "list", "--json").CombinedOutput(); e == nil || !strings.Contains(string(b), "taskfleet_cutover_pending") {
		t.Fatalf("inhibited home became visible: %s %v", b, e)
	}
	if got := data(shim, "run", "show", legacy)["run_id"]; got != legacy {
		t.Fatalf("legacy PATH shim: got %v", got)
	}
	if e := os.Remove(fault); e != nil {
		t.Fatal(e)
	}
	if got := stageTaskfleetHome(ctx, plan, upgradeUser{Name: "fixture"}, run); got.Status != "activated" {
		t.Fatalf("gate: %+v", got)
	}
	if show := data(wrap, "run", "show", legacy); show["supervisor"].(map[string]any)["state"] != "alive" {
		t.Fatalf("legacy supervisor no longer reported alive: %+v", show["supervisor"])
	}
	isolated := create(wrap, "isolated")
	late := create(personal, "late")
	for _, r := range []struct {
		id     string
		schema float64
		store  string
	}{{legacy, 3, "runs"}, {late, 3, "runs"}, {isolated, 4, "formats/4/records"}} {
		show := data(wrap, "run", "show", r.id)
		if show["manifest"].(map[string]any)["schema_version"] != r.schema {
			t.Fatalf("wrong writer schema: %+v", show)
		}
		if _, e := os.Stat(filepath.Join(root, r.store, r.id, "manifest.json")); e != nil {
			t.Fatal(e)
		}
	}
	if b, e := command(personal, "run", "show", isolated, "--json").CombinedOutput(); e == nil {
		t.Fatalf("legacy CLI saw isolated record: %s", b)
	}
}

// Exercise the installed guard, not just the raw binary. The legacy binary
// here stands in for a person's later installation, not a bundled writer.
func TestTaskfleetUpgradeEmptyHomeFixture(t *testing.T) {
	core, old := os.Getenv("OH_CORE_ARTIFACT_DIR"), os.Getenv("OH_TEST_TASKFLEET_0281")
	if core == "" || old == "" || os.Geteuid() == 0 {
		t.Skip("requires the built core and released 0.28.1, as a non-root fixture UID")
	}
	runtime := filepath.Join(core, "payload", "runtime")
	router := filepath.Join(core, "payload", isolatedTaskfleetFile)
	wrap := filepath.Join(runtime, "taskfleet", "bin", "taskfleet")
	home := t.TempDir()
	root := filepath.Join(home, ".taskfleet")
	command := func(path string, args ...string) *exec.Cmd {
		cmd := exec.CommandContext(t.Context(), path, args...)
		cmd.Dir = home
		cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin", "LANG=C"}
		return cmd
	}
	data := func(path string, args ...string) map[string]any {
		t.Helper()
		b, e := command(path, append(args, "--json")...).CombinedOutput()
		var reply struct{ Data map[string]any }
		if e != nil || json.Unmarshal(b, &reply) != nil {
			t.Fatalf("%v: %v: %s", args, e, b)
		}
		return reply.Data
	}
	absent := func(member string) {
		t.Helper()
		if _, e := os.Lstat(filepath.Join(root, member)); !os.IsNotExist(e) {
			t.Fatalf("unexpected %s: %v", member, e)
		}
	}
	create := func(bin, title string) string {
		t.Helper()
		return data(bin, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", title, "--idempotency-key", title)["run_id"].(string)
	}
	absent(".")
	id := create(wrap, "first-use")
	if _, e := os.Stat(filepath.Join(root, "formats", "5", "records", id, "manifest.json")); e != nil {
		t.Fatal(e)
	}
	absent("runs")
	absent("formats/4/continuation.json")
	absent("formats/4/.habitat-admitted")
	state := data(wrap, "version")["state_transition"].(map[string]any)["active_policy"].(map[string]any)
	if state["legacy_writer"] != "unqualified" {
		t.Fatalf("unexpected policy: %v", state)
	}
	shim := filepath.Join(home, "legacy-shim")
	launcher, e := os.ReadFile(filepath.Join(core, "payload", legacyTaskfleetFile))
	if e != nil {
		t.Fatal(e)
	}
	if e = os.WriteFile(shim, []byte(strings.ReplaceAll(string(launcher), taskfleetLegacyLink, old)), 0700); e != nil {
		t.Fatal(e)
	}
	if b, e := command(shim, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "stale-terminal", "--json").CombinedOutput(); e == nil || !strings.Contains(string(b), "taskfleet_legacy_path_stale") {
		t.Fatalf("old selector PATH should not create legacy work in an initialized empty home: %v %s", e, b)
	}
	absent("runs")
	legacy := create(old, "late-personal-legacy")
	writer, e := os.ReadFile(old)
	if e != nil {
		t.Fatal(e)
	}
	if b, e := command(wrap, "run", "--output", "json", "upgrade-lock", "--legacy-predecessor", old,
		"--predecessor-sha256", fmt.Sprintf("%x", sha256.Sum256(writer)), "--", "/bin/true").CombinedOutput(); e == nil || !strings.Contains(string(b), "taskfleet_upgrade_owner_required") {
		t.Fatalf("guard let a normal command bypass the upgrade owner: %v %s", e, b)
	}
	if got := data(wrap, "run", "show", legacy)["run_id"]; got != legacy {
		t.Fatalf("router no longer sees personal legacy work: %v", got)
	}
	if b, e := command(wrap, "run", "cancel", legacy, "--json").CombinedOutput(); e == nil || !strings.Contains(string(b), "legacy_writer_unqualified") {
		t.Fatalf("router did not refuse legacy mutation: %v %s", e, b)
	}
	marker := filepath.Join(root, ".worker-admission-inhibited")
	if e := os.WriteFile(marker, nil, 0600); e != nil {
		t.Fatal(e)
	}
	if b, e := command(wrap, "run", "list", "--json").CombinedOutput(); e == nil || !strings.Contains(string(b), "taskfleet_cutover_pending") {
		t.Fatalf("unrelated inhibition was ignored: %v %s", e, b)
	}
	if _, e := os.Stat(marker); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(marker, []byte(`{"init_isolated":2}`), 0600); e != nil {
		t.Fatal(e)
	}
	data(wrap, "run", "list")
	absent(".worker-admission-inhibited")
	absent("formats/4/continuation.json")

	home = t.TempDir()
	root = filepath.Join(home, ".taskfleet")
	run := func(_ context.Context, _ upgradeUser, path string, args ...string) (b, stderr []byte, e error) {
		b, e = command(path, args...).Output()
		if exit, ok := e.(*exec.ExitError); ok {
			stderr = exit.Stderr
		}
		return
	}
	// The upgrade owner must prefer initialization too; this synthetic binding
	// cannot invoke the staged callback because it has no predecessor.
	if got := stageTaskfleetHome(t.Context(), taskfleetUpgradePlan{Cutover: TaskfleetCutover{Policy: "isolated-5"}, Router: router}, upgradeUser{Name: "new-binding"}, run); got.Status != "activated" {
		t.Fatalf("empty binding: %+v", got)
	}
	absent("formats/4/continuation.json")
	data(wrap, "run", "list")
}
