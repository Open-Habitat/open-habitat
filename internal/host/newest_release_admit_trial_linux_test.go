//go:build linux && newest_release_trial

package host

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestTrialRetentionAndPerHomeGuard(t *testing.T) {
	journal, owner := operationFixture(t)
	prefix := filepath.Dir(journal)
	mustSelector(t, os.Mkdir(journal, 0700))
	payload := func(c string) string { return filepath.Join(prefix, "payloads", strings.Repeat(c, 64)) }
	for _, c := range []string{"a", "b", "c"} {
		mustSelector(t, os.MkdirAll(payload(c), 0700))
	}
	p := trialHomePlans{
		Dir: prefix, Target: trialHomeArtifact{Path: filepath.Join(payload("a"), "taskfleet")},
		Artifacts: []trialHomeArtifact{{Path: filepath.Join(payload("b"), "retained-taskfleet")}},
		Homes: []trialBoundHome{
			{Name: "settled", UID: 12345, GID: 12345, Home: "/home/settled/.taskfleet", Identity: "settled mount"},
			{Name: "waiting", UID: 23456, GID: 23456, Home: "/home/waiting/.taskfleet", Identity: "waiting mount"},
		},
	}
	s := trialSwitch{
		Operation: strings.Repeat("d", 32), Taskfleet: &p, Site: "/example/site.json",
		TargetGeneration: "/example/generations/target", Selectors: []trialSelector{},
		Pins: trialPins{Archives: []trialAssetRef{}},
	}
	s.Plan = s.approvalID()
	b, err := json.Marshal(s)
	mustSelector(t, err)
	mustSelector(t, strictJSON(b))
	mustSelector(t, os.WriteFile(filepath.Join(journal, s.Operation+"-trial-switch.json"), b, 0600))
	paths, err := trialOperationPaths(journal, owner)
	mustSelector(t, err)
	mustSelector(t, collectPayloads(prefix, nil, owner, paths...))
	for _, c := range []string{"a", "b"} {
		_, err := os.Stat(payload(c))
		mustSelector(t, err)
	}
	if _, err := os.Stat(payload("c")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("unrelated payload survived: %v", err)
	}
	for _, h := range p.Homes {
		r := trialHomeResult{Account: h.Name, State: "done"}
		if h.Name == "waiting" {
			r.State, r.Retry = "pending", trialHomeRetry(s)
		}
		b, err := json.Marshal(r)
		mustSelector(t, err)
		// These are synthetic account identities; the fixture owns both files.
		mustSelector(t, trialPublishHome(p.Dir, trialHomeKey(s.Operation, h.UID)+".status", uint32(os.Getgid()), b))
	}
	bind := func(context.Context, trialBoundHome) error { return nil }
	_, err = p.launch(t.Context(), s, owner, p.Homes[0], bind)
	mustSelector(t, err)
	denied, err := p.launch(t.Context(), s, owner, p.Homes[1], bind)
	if !errors.Is(err, ErrTaskfleetCutover) || denied.Retry != trialHomeRetry(s) {
		t.Fatalf("pending home bypassed its guard or has no retry: %+v %v", denied, err)
	}
	changed := p.Homes[0]
	changed.Identity = "replacement filesystem"
	if _, err := p.launch(t.Context(), s, owner, changed, bind); err == nil {
		t.Fatal("an unrelated mount reused the old grant")
	}
}

func TestTrialNativeUpgradeHome(t *testing.T) {
	target := os.Getenv("OH_TEST_UPGRADE_HOME_TARGET")
	releases := []string{"0.28.1", "0.29.1", "0.33.0", "0.34.0"}
	assets, stub := os.Getenv("OH_TEST_UPGRADE_HOME_RELEASES"), os.Getenv("OH_TEST_UPGRADE_HOME_SYSTEMD_STUB")
	if target == "" || assets == "" || stub == "" || os.Geteuid() == 0 {
		t.Skip("requires scratch native target, authenticated released writers and native user-manager test stub, as a non-root UID")
	}
	journal, uid := operationFixture(t)
	base := filepath.Dir(journal)
	dir := filepath.Join(base, "plans")
	mustSelector(t, os.Mkdir(dir, 0711))
	install := func(from, version string) trialHomeArtifact {
		t.Helper()
		b, err := os.ReadFile(from)
		mustSelector(t, err)
		path := filepath.Join(base, "taskfleet-"+version)
		mustSelector(t, os.WriteFile(path, b, 0755))
		mustSelector(t, os.Chmod(path, 0755))
		return trialHomeArtifact{path, trialDigest(b), version}
	}
	p := trialHomePlans{Dir: dir, Nonce: strings.Repeat("a", 32), Target: install(target, "target")}
	for _, v := range releases {
		p.Artifacts = append(p.Artifacts, install(filepath.Join(assets, v, "taskfleet"), v))
	}
	// Use a stable launcher alias as the legacy source; its canonical target
	// must also stay in the inventory on preview, application and retry.
	link := filepath.Join(base, "retained-runtime")
	mustSelector(t, os.Symlink(base, link))
	alias := p.Artifacts[0]
	alias.Path = filepath.Join(link, filepath.Base(alias.Path))
	p.Artifacts = append(p.Artifacts, alias)
	cases := []struct {
		name, store string
		source      *trialHomeArtifact
	}{
		{"fresh", "", nil}, {"legacy", "runs", &alias}, {"empty-four", "", &p.Artifacts[1]},
		{"earlier-five", "formats/5/records", &p.Artifacts[2]}, {"previous-five", "formats/5/records", &p.Artifacts[3]},
	}
	for i, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			ctx := t.Context()
			account, err := os.MkdirTemp("", "th-") // short Unix notification socket path
			mustSelector(t, err)
			t.Cleanup(func() { _ = os.RemoveAll(account) })
			runtime := filepath.Join(account, "run")
			mustSelector(t, os.Mkdir(runtime, 0700))
			h := trialBoundHome{Name: tc.name, UID: uid, GID: uint32(os.Getgid()), Home: filepath.Join(account, ".taskfleet"), Identity: "fixture mount"}
			if tc.source != nil {
				h.Source = &tc.source.Path
			}
			p := p
			p.Nonce = trialHomeKey(p.Nonce, uint32(i))
			p.Homes = []trialBoundHome{h}
			s := trialSwitch{Operation: trialHomeKey(strings.Repeat("b", 32), uint32(i)), Plan: strings.Repeat("c", 64), TargetGeneration: base, Site: filepath.Join(base, "site.json"), Taskfleet: &p}
			invoke := func(ctx context.Context, path string, args ...string) ([]byte, []byte, error) {
				cmd := exec.CommandContext(ctx, path, args...)
				cmd.Dir = account
				cmd.Env = []string{"HOME=" + account, "TASKFLEET_HOME=" + h.Home, "TMPDIR=" + account, "PATH=/usr/bin:/bin", "LANG=C", "TASKFLEET_LOG=off", "GIT_CONFIG_NOSYSTEM=1", "SYSTEMD_RUN_BIN=" + stub, "XDG_RUNTIME_DIR=" + runtime}
				var stderr bytes.Buffer
				cmd.Stderr = &stderr
				b, err := cmd.Output()
				return b, stderr.Bytes(), err
			}
			data := func(path string, args ...string) map[string]any {
				t.Helper()
				b, stderr, err := invoke(ctx, path, append(args, "--json")...)
				if err != nil {
					t.Fatalf("%v: %v: %s %s", args, err, b, stderr)
				}
				var r struct{ Data map[string]any }
				mustSelector(t, json.Unmarshal(b, &r))
				return r.Data
			}
			create := func(exe string) string {
				return data(exe, "run", "create", "--kind", "spinoff", "--skip-materialize", "--title", "Fixture work")["run_id"].(string)
			}
			var oldEventsPath string
			var oldEvents []byte
			if tc.source != nil && tc.name != "legacy" {
				data(tc.source.Path, "run", "init-isolated")
			}
			if tc.store != "" {
				repo := filepath.Join(account, "source")
				for _, args := range [][]string{{"init", "-qb", "main", repo}, {"-C", repo, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "--allow-empty", "-qm", "base"}} {
					b, stderr, err := invoke(ctx, "/usr/bin/git", args...)
					if err != nil {
						t.Fatalf("fixture git: %v: %s %s", err, b, stderr)
					}
				}
				old := data(tc.source.Path, "run", "create", "--kind", "spinoff", "--agent-owner", "caller", "--source-repo", repo, "--source-branch", "main", "--title", "Existing work", "--task", "Fixture", "--idempotency-key", "original-work")
				id := old["run_id"].(string)
				run := filepath.Join(h.Home, tc.store, id)
				data(tc.source.Path, "run", "cancel", id, "--settlement-key", "settle-fixture", "--note", "Fixture finished before maintenance")
				deadline := time.Now().Add(8 * time.Second)
				for {
					_, pidErr := os.Stat(filepath.Join(run, "supervisor.pid"))
					log, logErr := os.ReadFile(filepath.Join(run, "supervisor.stderr.log"))
					if errors.Is(pidErr, os.ErrNotExist) && logErr == nil && len(log) > 0 {
						break
					}
					if time.Now().After(deadline) {
						t.Fatal("original fixture supervisor did not finish")
					}
					time.Sleep(20 * time.Millisecond)
				}
				oldEventsPath = filepath.Join(run, "events.jsonl")
				oldEvents, err = os.ReadFile(oldEventsPath)
				mustSelector(t, err)
			}
			loseReply := tc.name == "legacy"
			calls := 0
			var input []byte
			check := func(_ context.Context, got trialBoundHome) error {
				if got.UID != uid || got.Home != h.Home || got.Identity != h.Identity {
					return ErrTrust
				}
				return nil
			}
			checks := trialHomeChecks{binding: check, run: func(ctx context.Context, u upgradeUser, path string, args ...string) ([]byte, []byte, error) {
				if u.UID != uid || u.GID != h.GID || u.Name != h.Name {
					t.Fatal("wrong bound user")
				}
				calls++
				b, err := os.ReadFile(args[8])
				mustSelector(t, err)
				if input != nil && !bytes.Equal(b, input) {
					t.Fatal("preview and retry sent different plan bytes")
				}
				input = b
				b, stderr, err := invoke(ctx, path, args...)
				if loseReply && !slices.Contains(args, "--dry-run") && err == nil {
					loseReply = false
					return nil, nil, errors.New("reply lost after native publication")
				}
				return b, stderr, err
			}}
			preview, err := p.run(ctx, s, uid, true, checks)
			if err != nil || len(preview) != 1 || preview[0].State == "blocked" {
				t.Fatalf("native preview: %+v %v", preview, err)
			}
			if tc.name == "fresh" {
				if _, err := os.Lstat(h.Home); !errors.Is(err, os.ErrNotExist) {
					t.Fatalf("preview created a home: %v", err)
				}
			}
			got, err := p.run(ctx, s, uid, false, checks)
			if tc.name == "legacy" {
				if err != nil || len(got) != 1 || got[0].State != "pending" {
					t.Fatalf("lost native response was not deferred: %+v %v", got, err)
				}
				if r, launchErr := p.launch(ctx, s, uid, h, check); launchErr == nil || r.Retry != trialHomeRetry(s) {
					t.Fatalf("native policy without installer admission let a launch through: %+v %v", r, launchErr)
				}
				got, err = p.run(ctx, s, uid, false, checks)
			}
			if err != nil || len(got) != 1 || got[0].State != "done" {
				t.Fatalf("native admission: %+v %v", got, err)
			}
			if tc.name == "legacy" {
				if !slices.Contains(preview[0].Required, alias.Path) || !slices.Contains(got[0].Required, p.Artifacts[0].Path) {
					t.Fatalf("lost legacy link or target: %+v %+v", preview, got)
				}
				if _, err := os.Stat(filepath.Join(h.Home, "formats/4")); !errors.Is(err, os.ErrNotExist) {
					t.Fatalf("legacy created an intermediate format: %v", err)
				}
			}
			if oldEventsPath != "" {
				current, err := os.ReadFile(oldEventsPath)
				if err != nil || !bytes.Equal(current, oldEvents) {
					t.Fatal("existing event bytes or location changed")
				}
			}
			_, err = p.launch(ctx, s, uid, h, check)
			mustSelector(t, err)
			id := create(p.Target.Path)
			_, err = os.Stat(filepath.Join(h.Home, "formats/5/records", id, "manifest.json"))
			mustSelector(t, err)
			before := calls
			_, err = p.run(ctx, s, uid, false, checks)
			if err != nil || calls != before {
				t.Fatalf("completed repeat was not inert: %v", err)
			}
		})
	}
}
