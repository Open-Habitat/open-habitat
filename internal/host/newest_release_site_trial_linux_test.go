//go:build linux && newest_release_trial

package host

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestNewestReleaseTrialPlanBinding(t *testing.T) {
	s := trialSwitch{
		Pins: trialPins{Source: Release{"1.2.9", strings.Repeat("1", 64)}, Target: Release{"1.2.10", strings.Repeat("2", 64)}},
		Site: "/site.json", Before: trialDigest([]byte("site")), After: trialDigest([]byte("updated site")),
		Selectors: []trialSelector{{"current", "observed source", "staged target"}},
		Machine:   "machine", WorkDigest: trialWorkDigest([]upgradeUser{{Name: "fixture", UID: 12345}}),
	}
	id := s.approvalID()
	for _, change := range []func(*trialSwitch){
		func(s *trialSwitch) { s.Pins.SourceBinary = "different source" },
		func(s *trialSwitch) { s.Pins.TargetBinary = "different target" },
		func(s *trialSwitch) { s.Site = "/another-site.json" },
		func(s *trialSwitch) { s.Before = trialDigest([]byte("edited site")) },
		func(s *trialSwitch) { s.Selectors = []trialSelector{{"current", "different", "staged target"}} },
		func(s *trialSwitch) { s.Selectors = []trialSelector{{"current", "observed source", "different"}} },
		func(s *trialSwitch) { s.Machine = "other machine" },
		func(s *trialSwitch) { s.DoctorDigest = trialDigest([]byte("different doctor finding")) },
		func(s *trialSwitch) {
			s.WorkDigest = trialWorkDigest([]upgradeUser{{Name: "fixture", UID: 12345, ActiveTurns: 1}})
		},
	} {
		updated := s
		change(&updated)
		if updated.approvalID() == id {
			t.Fatal("drift did not change approval")
		}
	}
	alreadyCurrent := s
	alreadyCurrent.Pins.Target = alreadyCurrent.Pins.Source
	if !errors.Is(validateTrialStart(alreadyCurrent, uint32(os.Geteuid())), errTrialAlreadyCurrent) {
		t.Fatal("same-release plan proposed a switch")
	}
}

func TestNewestReleaseTrialJournalEndpoints(t *testing.T) {
	for _, scenario := range []string{"before site rename", "after site rename", "before selector switch", "after selector switch", "unknown site", "unknown selector", "changed original binary", "other owner", "unfinished prior operation", "completed operation with pending home", "known target before fresh start", "changed source before fresh start", "changed target before journal", "changed writer before probe", "invalid site endpoint", "missing current switch", "stop before journal", "changed work before quiescing", "changed doctor before quiescing", "socket still open", "doctor failed", "wrong running bytes", "missing listeners", "worker guard missing", "inactive source", "home blocker while serving", "late home after closure", "home reply lost", "home continuity missing", "home guard unverified", "home already accepted"} {
		t.Run(scenario, func(t *testing.T) {
			ctx := t.Context()
			d, req, events, owner := upgradeTestDriver(t)
			root := filepath.Dir(d.journal)
			req.SitePath = filepath.Join(root, "site.json")
			original := append(bytes.Clone(example(t)), []byte("\n   \n")...)
			site, err := ParseSite(original)
			mustSelector(t, err)
			archive := []byte("pinned synthetic core archive")
			artifact := coreClosure(nil)
			artifact.Archive, artifact.SHA256, artifact.Size, artifact.ExpandedSize = "core.tar.gz", trialDigest(archive), int64(len(archive)), 1024
			artifact.Requires, artifact.Packages = []string{}, []RuntimePackage{}
			manifest := releaseManifest(artifact)
			manifest.Version = site.Release.Version
			sourceManifest, err := EncodeRelease(manifest)
			mustSelector(t, err)
			manifest.Version = "9.8.7"
			targetManifest, err := EncodeRelease(manifest)
			mustSelector(t, err)
			arch := platformArchitecture(manifest.Platform)
			sourceTag, targetTag := "v"+site.Release.Version, "v"+manifest.Version
			sourceName, sourceProduct, sourceBinary := trialProductFixture(t, sourceTag, arch)
			targetName, targetProduct, targetBinary := trialProductFixture(t, targetTag, arch)
			pin := trialPins{Source: Release{site.Release.Version, trialDigest(sourceManifest)}, Target: Release{manifest.Version, trialDigest(targetManifest)}}
			original = bytes.Replace(original, []byte(site.Release.ManifestSHA256), []byte(pin.Source.ManifestSHA256), 1)
			site, err = ParseSite(original)
			mustSelector(t, err)
			after, err := trialSiteRelease(original, pin.Source, pin.Target)
			mustSelector(t, err)
			// Prove full content, not merely a round-trip through the current
			// decoder: whitespace and optional settings outside release survive.
			strip := func(b []byte, r Release) string {
				return strings.Replace(strings.Replace(string(b), r.Version, "{version}", 1), r.ManifestSHA256, "{digest}", 1)
			}
			beforeRelease := strings.Index(string(original), `"release"`)
			if beforeRelease < 0 || !bytes.Equal(original[:beforeRelease], after[:beforeRelease]) || !bytes.HasSuffix(after, []byte("\n   \n")) {
				t.Fatal("rewrote unrelated site bytes")
			}
			normalize := func(s string) string { return strings.Join(strings.Fields(s), "") }
			if normalize(strip(original, pin.Source)) != normalize(strip(after, pin.Target)) {
				t.Fatal("changed another site setting")
			}
			mustSelector(t, os.WriteFile(req.SitePath, original, 0600))
			sourceGen, targetGen := filepath.Join(root, "generations", pin.Source.ManifestSHA256), filepath.Join(root, "generations", pin.Target.ManifestSHA256)
			for _, v := range []struct {
				path                    string
				site, manifest, product []byte
			}{
				{sourceGen, original, sourceManifest, sourceBinary},
				{targetGen, after, targetManifest, targetBinary},
			} {
				mustSelector(t, os.MkdirAll(v.path, 0700))
				mustSelector(t, os.WriteFile(filepath.Join(v.path, "release.json"), v.manifest, 0600))
				mustSelector(t, os.WriteFile(filepath.Join(v.path, "site.json"), v.site, 0600))
				p := filepath.Join(v.path, "open-habitat")
				mustSelector(t, os.WriteFile(p, v.product, 0600))
				mustSelector(t, os.Chmod(p, 0755))
			}
			var links []trialSelector
			for _, name := range []string{"current", "core"} {
				path := filepath.Join(root, name)
				before, after := sourceGen, targetGen
				if name != "current" {
					before, after = filepath.Join(sourceGen, name), filepath.Join(targetGen, name)
				}
				mustSelector(t, os.Symlink(before, path))
				links = append(links, trialSelector{path, before, after})
			}
			now := d.now()
			manifestName := "release-linux-" + arch + ".json"
			metadata := []trialPublication{}
			assets := make(map[string][]byte)
			for _, v := range []struct {
				tag, packageName  string
				manifest, product []byte
			}{
				{sourceTag, sourceName, sourceManifest, sourceProduct},
				{targetTag, targetName, targetManifest, targetProduct},
			} {
				p := trialPublication{Tag: v.tag, Immutable: true, PublishedAt: now.Add(-time.Hour)}
				for name, data := range map[string][]byte{manifestName: v.manifest, v.packageName: v.product, artifact.Archive: archive} {
					assets[v.tag+"/"+name] = data
					p.Assets = append(p.Assets, trialAsset{Name: name, Digest: "sha256:" + trialDigest(data), Size: int64(len(data))})
				}
				metadata = append(metadata, p)
			}
			open := func(_ context.Context, ref trialAssetRef) (io.ReadCloser, error) {
				return io.NopCloser(bytes.NewReader(assets[ref.Tag+"/"+ref.Name])), nil
			}
			handoff, err := trialOfflineHandoff(ctx, metadata, now, sourceTag, arch, open)
			mustSelector(t, err)
			pin, err = authenticateTrialObserved(ctx, handoff, arch, now, root, site, d.owner, open)
			mustSelector(t, err)
			sourceRuntime, targetRuntime := filepath.Join(sourceGen, "core", "runtime"), filepath.Join(targetGen, "core", "runtime")
			member := pin.SourceWriter.Path
			for _, generation := range []string{sourceGen, targetGen} {
				writer := filepath.Join(generation, "core", member)
				mustSelector(t, os.MkdirAll(filepath.Dir(writer), 0700))
				mustSelector(t, os.WriteFile(writer, []byte(member), 0600))
				mustSelector(t, os.Chmod(writer, 0755))
			}
			s := trialSwitch{Site: req.SitePath, Before: trialDigest(original), After: trialDigest(after), SourceGeneration: sourceGen, TargetGeneration: targetGen, SourceRuntime: sourceRuntime, TargetRuntime: targetRuntime, Machine: "synthetic machine", Pins: pin, Selectors: links}
			draft := &s
			priorPending := scenario == "completed operation with pending home"
			sourceWriter := filepath.Join(sourceGen, "core", member)
			homes := []upgradeUser{{Name: "fixture", UID: 12345}}
			withHomes := strings.HasPrefix(scenario, "home ") || scenario == "late home after closure"
			if withHomes {
				homes[0].UID, homes[0].GID = d.owner, uint32(os.Getgid())
				dir := filepath.Join(root, "native-plans")
				mustSelector(t, os.Mkdir(dir, 0711))
				s.Taskfleet = &trialHomePlans{
					Dir: dir, Nonce: strings.Repeat("d", 32),
					Target: trialHomeArtifact{filepath.Join(targetGen, "core", member), pin.Writer.SHA, pin.Writer.Version},
					Homes:  []trialBoundHome{{Name: homes[0].Name, UID: homes[0].UID, GID: homes[0].GID, Home: "/home/fixture/.taskfleet", Identity: "fixture mount"}},
				}
			}
			s.WorkDigest = trialWorkDigest(homes)
			doctor := DoctorReport{Serving: "gateway_active_unfenced", Ready: true, Findings: []Finding{}}
			if scenario == "inactive source" {
				doctor.Serving = "gateway_inactive"
			}
			doctor.add(Finding{Outcome: "repairable", Condition: "managed_policy_legacy"})
			s.DoctorDigest = doctorDigest(doctor)
			if scenario == "invalid site endpoint" {
				s.After = trialDigest(append(bytes.Clone(original), ' '))
			}
			if scenario == "missing current switch" {
				s.Selectors = links[1:]
			}
			s.Plan = s.approvalID()
			req.ApprovedPlan = s.Plan
			probes := 0
			run := func(_ context.Context, u upgradeUser, path string, args ...string) ([]byte, []byte, error) {
				probes++
				if u.UID != homes[0].UID || path != "/bin/sh" || args[3] != sourceWriter || args[4] != "4" {
					t.Fatalf("pending admission probe used different writer or authority: %v %v %v", u, path, args)
				}
				if priorPending {
					return nil, nil, ErrTaskfleetCutover
				}
				return []byte("empty\n"), nil, nil
			}
			d.binding = func(ctx context.Context, path string) (string, error) {
				return bindTrialSwitch(ctx, d.journal, req.ApprovedPlan, path, "synthetic machine", homes, doctor, draft, d.owner, run)
			}
			d.plan = func(ctx context.Context, path string) (UpgradePlan, error) {
				binding, err := d.binding(ctx, path)
				if err != nil {
					return UpgradePlan{}, err
				}
				return UpgradePlan{PlanID: binding, Target: pin.Target, Approvable: true}, nil
			}
			interrupted := errors.New("synthetic interruption")
			d.recordInputs = func(l *Lock, o Operation) error {
				if draft == nil {
					return ErrRecovery
				}
				record := *draft
				record.Operation = o.ID
				if err := recordTrialSwitch(l, o, record); err != nil {
					return err
				}
				if scenario == "stop before journal" {
					return interrupted
				}
				return nil
			}
			d.prepare = func(_ context.Context, l *Lock, o Operation) error {
				_, err := readTrialSwitch(l, o)
				return err
			}
			d.preQuiesce = func(ctx context.Context, l *Lock, o Operation) (Operation, error) {
				return checkTrialBeforeQuiescing(ctx, l, o, homes, doctor, run)
			}
			if scenario == "unfinished prior operation" || scenario == "completed operation with pending home" {
				lock, err := openOperationLock(ctx, d.journal, d.owner, d.now)
				mustSelector(t, err)
				prior, err := lock.Begin("upgrade", strings.Repeat("e", 64), site.Release)
				mustSelector(t, err)
				if priorPending {
					_, err = lock.Advance(prior, "completed", "completed", "")
					mustSelector(t, err)
				}
				mustSelector(t, lock.Close())
				if _, err := executeUpgrade(ctx, req, d); err == nil || len(*events) != 0 || priorPending && !errors.Is(err, ErrTaskfleetCutover) {
					t.Fatalf("new request bypassed prior operation or pending admission: %v %v", err, *events)
				}
				if priorPending {
					priorPending = false
					if _, err := d.plan(ctx, req.SitePath); err != nil {
						t.Fatalf("prior owner's completion did not unblock preview: %v", err)
					}
				}
				return
			}
			switch scenario {
			case "known target before fresh start", "changed source before fresh start", "changed target before journal", "changed writer before probe", "invalid site endpoint", "missing current switch", "stop before journal":
				switch scenario {
				case "known target before fresh start":
					mustSelector(t, os.WriteFile(req.SitePath, after, 0600))
				case "changed source before fresh start":
					mustSelector(t, os.WriteFile(filepath.Join(sourceGen, "open-habitat"), []byte("replaced"), 0600))
				case "changed target before journal":
					mustSelector(t, os.WriteFile(filepath.Join(targetGen, "open-habitat"), []byte("replaced"), 0600))
				case "changed writer before probe":
					mustSelector(t, os.WriteFile(sourceWriter, []byte("replaced"), 0600))
				}
				if _, err := executeUpgrade(ctx, req, d); err == nil || len(*events) != 0 && strings.Join(*events, ",") != "stage" {
					t.Fatalf("fresh request did not refuse before outage: %v %v", err, *events)
				}
				if _, err := os.Stat(filepath.Join(d.journal, "active.json")); !errors.Is(err, os.ErrNotExist) {
					t.Fatalf("an unresumable operation was published: %v", err)
				}
				if scenario == "changed writer before probe" && probes != 0 {
					t.Fatal("executed a replacement writer")
				}
				return
			case "changed work before quiescing", "changed doctor before quiescing":
				d.prepare = func(context.Context, *Lock, Operation) error { return interrupted }
				r, err := executeUpgrade(ctx, req, d)
				if !errors.Is(err, interrupted) || r.Operation == nil || r.Operation.Phase != "started" || strings.Join(*events, ",") != "stage" {
					t.Fatalf("did not stop before quiescing: %+v %v %v", r, err, *events)
				}
				priorID := r.Operation.ID
				draft = nil
				if scenario == "changed work before quiescing" {
					homes[0].ActiveTurns++
				} else {
					doctor.add(Finding{Outcome: "advisory", Condition: "changed plan"})
				}
				*events = nil
				d.prepare = func(_ context.Context, l *Lock, o Operation) error {
					_, err := readTrialSwitch(l, o)
					return err
				}
				r, err = executeUpgrade(ctx, req, d)
				if !errors.Is(err, ErrStalePlan) || r.Operation == nil || r.Operation.ID != priorID || r.Operation.Status != "completed" || r.Operation.Reason != "precondition_changed" || r.Outcome != "replan_required" || len(*events) != 0 {
					t.Fatalf("started operation did not close unchanged on work drift: %+v %v %v", r, err, *events)
				}
				s.WorkDigest = trialWorkDigest(homes)
				s.DoctorDigest = doctorDigest(doctor)
				s.Plan = s.approvalID()
				req.ApprovedPlan, draft = s.Plan, &s
				d.prepare = func(context.Context, *Lock, Operation) error { return interrupted }
				r, err = executeUpgrade(ctx, req, d)
				if !errors.Is(err, interrupted) || r.Operation == nil || r.Operation.ID == priorID || r.Operation.PlanID != s.Plan || r.Operation.Phase != "started" || strings.Join(*events, ",") != "stage" {
					t.Fatalf("changed work did not permit a new approved plan: %+v %v %v", r, err, *events)
				}
				return
			}
			boundary := scenario
			if scenario == "unknown site" || scenario == "unknown selector" || scenario == "changed original binary" || scenario == "other owner" || scenario == "inactive source" {
				boundary = "after site rename"
			}
			stopped, repaired := false, false
			failOnce := func(point string) error {
				if scenario == point && !stopped {
					stopped = true
					return interrupted
				}
				return nil
			}
			d.steps[1].run = func(ctx context.Context, l *Lock, o Operation) error {
				closed := func() error { return failOnce("socket still open") }
				repair := func() error {
					return runDoctorRepair(ctx, func(context.Context) Finding {
						if repaired {
							return Finding{}
						}
						return doctor.Findings[0]
					}, func(context.Context) error {
						if err := failOnce("doctor failed"); err != nil {
							return err
						}
						repaired = true
						return nil
					}, func() error { return nil })
				}
				return publishTrialSwitch(l, o, closed, repair, func(point string) error {
					if point == boundary && !stopped {
						stopped = true
						return interrupted
					}
					return nil
				})
			}
			opened := false
			d.steps[2].run = func(context.Context, *Lock, Operation) error {
				for _, condition := range []string{"wrong running bytes", "missing listeners", "worker guard missing"} {
					if err := failOnce(condition); err != nil {
						return err
					}
				}
				return nil
			}
			d.steps[3].run = func(context.Context, *Lock, Operation) error { opened = true; return nil }
			d.verifyComplete = func(_ context.Context, l *Lock, o Operation) (bool, error) {
				stored, err := readTrialSwitch(l, o)
				if err != nil {
					return false, err
				}
				n, err := trialSwitchEndpoints(stored, d.owner)
				return n == len(links)+1, err
			}
			if withHomes {
				pending := scenario == "home reply lost" || scenario == "home continuity missing" || scenario == "home already accepted"
				accepted := false
				if scenario == "home already accepted" {
					d.steps[3].run = func(_ context.Context, l *Lock, o Operation) error {
						b, err := json.Marshal(upgradeAcceptance{1, o.ID, o.OwnerGeneration})
						mustSelector(t, err)
						mustSelector(t, replacePrivateAt(l.fd, o.ID+"-upgrade-accepted.json", b))
						accepted = true
						return interrupted
					}
				}
				d.finishAccepted = func(context.Context, *Lock, Operation) (bool, error) {
					if !accepted {
						t.Fatal("an unaccepted operation entered accepted recovery")
					}
					opened = true
					return true, nil
				}
				var state []trialHomeResult
				applyCalls := 0
				bind := func(_ context.Context, h trialBoundHome) error {
					if h.Identity != "fixture mount" || h.Home != "/home/fixture/.taskfleet" {
						return ErrTrust
					}
					return nil
				}
				d = withTrialHomeAdmission(d, draft, trialHomeChecks{
					binding: bind,
					guard: func(context.Context, trialSwitch) error {
						if scenario == "home guard unverified" {
							return ErrTrust
						}
						return nil
					},
					run: func(_ context.Context, who upgradeUser, exe string, args ...string) ([]byte, []byte, error) {
						if who.Name != homes[0].Name || who.UID != homes[0].UID || exe != "/bin/sh" || args[4] != s.Taskfleet.Target.Path {
							t.Fatalf("wrong native invocation %v %q %v", who, exe, args)
						}
						dry := args[len(args)-1] == "--dry-run"
						if !dry {
							applyCalls++
							if pending {
								return nil, nil, interrupted
							}
						} else if accepted || scenario == "home blocker while serving" || scenario == "home continuity missing" && applyCalls > 0 && pending {
							return nil, []byte(`{"schema_version":1,"error":{"code":"foreign_inhibit","details":{"contract":1,"next":"original-owner","inhibited":true}}}`), interrupted
						}
						status := "done"
						if dry && applyCalls > 0 && !pending {
							status = "current"
						} else if dry {
							status = "ready"
						}
						operation := s.Taskfleet.plan(s.Taskfleet.Homes[0]).Operation
						return fmt.Appendf(nil, `{"schema_version":1,"data":{"contract":1,"dry_run":%t,"operation":%q,"state":%q,"after":"isolated-5","required":[],"would":[],"inhibited":false}}`, dry, operation, status), nil, nil
					},
				}, func(context.Context) ([]upgradeUser, error) {
					if scenario == "late home after closure" {
						return append(homes[:len(homes):len(homes)], upgradeUser{Name: "new-fixture", UID: 23456, GID: 23456}), nil
					}
					return homes, nil
				}, func(results []trialHomeResult) { state = results })
				r, err := executeUpgrade(ctx, req, d)
				switch scenario {
				case "home blocker while serving":
					if err == nil || len(*events) != 0 || applyCalls != 0 || len(state) != 1 || state[0].Reason != "foreign_inhibit" {
						t.Fatalf("serving preview did not report native refusal: %+v %v %v %+v", r, err, *events, state)
					}
				case "late home after closure", "home continuity missing", "home guard unverified":
					if err == nil || opened || r.EntryClosure != "verified_closed" || scenario == "late home after closure" && applyCalls != 0 {
						t.Fatalf("unproved acceptance escaped the site fence: %+v %v %v", r, err, *events)
					}
					if scenario == "home continuity missing" {
						if r.Operation.Phase != "verified" {
							t.Fatalf("fixture did not reach pre-acceptance: %+v", r)
						}
						pending = false
						resumed, err := executeUpgrade(ctx, req, d)
						if err != nil || !opened || resumed.Operation.ID != r.Operation.ID || applyCalls != 2 {
							t.Fatalf("unaccepted retry deadlocked behind acceptance: %+v %v", resumed, err)
						}
					}
				case "home already accepted":
					if !errors.Is(err, interrupted) || !accepted || opened {
						t.Fatalf("did not stop after durable acceptance: %+v %v", r, err)
					}
					*events = nil
					r, err = executeUpgrade(ctx, req, d)
					if err != nil || !opened || r.Outcome != "upgraded" || applyCalls != 1 || len(*events) != 0 {
						t.Fatalf("accepted recovery re-fenced on the pending home: %+v %v %v", r, err, *events)
					}
				case "home reply lost":
					if err != nil || !opened || r.Outcome != "upgraded" || applyCalls != 1 || len(state) != 1 || state[0].State != "pending" {
						t.Fatalf("safe deferral held the site closed: %+v %v %+v", r, err, state)
					}
					s.Operation = r.Operation.ID
					h := s.Taskfleet.Homes[0]
					denied, e := s.Taskfleet.launch(ctx, s, d.owner, h, bind)
					if e == nil || denied.Retry != trialHomeRetry(s) {
						t.Fatalf("pending home started or lost its retry: %+v %v", denied, e)
					}
					l, err := openOperationLock(ctx, d.journal, d.owner, d.now)
					mustSelector(t, err)
					other, err := l.Begin("apply", strings.Repeat("e", 64), s.Pins.Target)
					mustSelector(t, err)
					other, err = l.Advance(other, "completed", "completed", "")
					mustSelector(t, err)
					if err := checkTrialPriorAdmission(ctx, l, other, &s, homes, run); !errors.Is(err, ErrTaskfleetCutover) {
						t.Fatalf("another journal operation hid pending admission: %v", err)
					}
					mustSelector(t, l.Close())
					pending = false
					*events = nil
					r, err = executeTrialUpgrade(ctx, req, d)
					if err != nil || r.Outcome != "no_change" || applyCalls != 2 || len(*events) != 0 {
						t.Fatalf("home retry took another outage: %+v %v %v", r, err, *events)
					}
					_, err = s.Taskfleet.launch(ctx, s, d.owner, h, bind)
					mustSelector(t, err)
				}
				return
			}
			r, err := executeUpgrade(ctx, req, d)
			if !errors.Is(err, interrupted) || r.Operation == nil || (r.Operation.Phase != "activating" && r.Operation.Phase != "verifying") || r.EntryClosure != "verified_closed" || opened {
				t.Fatalf("did not record and fence interruption: %+v %v", r, err)
			}
			// On resume the fresh release selection refuses (the previously
			// selected tag is no longer the newest). Only the stored operation
			// can continue, and the existing owner check still applies.
			draft = nil // a new process has no prior preview or in-memory inputs
			d.plan = func(context.Context, string) (UpgradePlan, error) { return UpgradePlan{}, ErrStalePlan }
			switch scenario {
			case "unknown site":
				mustSelector(t, os.WriteFile(req.SitePath, []byte("unrecognized configuration"), 0600))
			case "unknown selector":
				mustSelector(t, os.Remove(links[1].Path))
				mustSelector(t, os.Symlink(filepath.Join(root, "foreign"), links[1].Path))
			case "changed original binary":
				mustSelector(t, os.WriteFile(filepath.Join(sourceGen, "open-habitat"), []byte("replaced"), 0600))
			case "other owner":
				*owner = false
			}
			if scenario == "unknown site" || scenario == "unknown selector" || scenario == "changed original binary" || scenario == "other owner" {
				before, err := os.Readlink(links[0].Path)
				mustSelector(t, err)
				if r, err := executeUpgrade(ctx, req, d); err == nil || r.Outcome == "upgraded" {
					t.Fatalf("resumed without matching evidence: %+v %v", r, err)
				}
				got, err := os.Readlink(links[0].Path)
				mustSelector(t, err)
				if got != before {
					t.Fatal("switched a known endpoint with unknown operation state")
				}
				return
			}
			r, err = executeUpgrade(ctx, req, d)
			if err != nil || r.Outcome != "upgraded" || r.Operation.Target != pin.Target {
				t.Fatalf("original operation did not complete: %+v %v", r, err)
			}
			published, err := os.ReadFile(req.SitePath)
			mustSelector(t, err)
			if !bytes.Equal(published, after) {
				t.Fatal("site did not reach exact planned endpoint")
			}
			*events = nil
			r, err = executeUpgrade(ctx, req, d)
			if err != nil || r.Outcome != "no_change" || len(*events) != 0 {
				t.Fatalf("repeat was not inert: %+v %v %v", r, err, *events)
			}
		})
	}
}
