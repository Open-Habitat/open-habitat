//go:build linux && newest_release_trial

package host

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"

	"golang.org/x/sys/unix"
)

// A trial caller binds the observation and passes it back under the existing
// upgrade operation lock and lease. It must not derive the source from current
// on continuation. The site stores references, but this record needs only the
// exact endpoint digests, not copies of configuration.
type trialSwitch struct {
	Operation, Plan, Site, Before, After string
	SourceGeneration, TargetGeneration   string
	SourceRuntime, TargetRuntime         string
	Machine, WorkDigest, DoctorDigest    string
	EffectsDigest                        string `json:",omitempty"`
	JournalSalt                          string `json:",omitempty"`
	Pins                                 trialPins
	Selectors                            []trialSelector
	Taskfleet                            *trialHomePlans `json:",omitempty"`
}

type trialSelector struct{ Path, Before, After string }

var errTrialAlreadyCurrent = errors.New("newest_release_trial: authenticated target is already selected")

func (s trialSwitch) approvalID() string {
	// Bind the entire exact transition, not just the pins or the before
	// endpoints. Neither the record's ID nor its Plan field can grant consent.
	s.Operation, s.Plan = "", ""
	b, _ := json.Marshal(s)
	return trialDigest(b)
}

func trialWorkDigest(work []upgradeUser) string {
	// The daemon's announcement receipt changes because the operator told
	// people; consent is for the work counts, not that advisory receipt.
	normalized := slices.Clone(work)
	for i := range normalized {
		normalized[i].Notice = nil
		normalized[i].UserUnits = nil
		normalized[i].UserUnitsObservable = false
	}
	b, _ := json.Marshal(normalized)
	return trialDigest(b)
}

func trialSiteRelease(raw []byte, from, to Release) ([]byte, error) {
	site, err := ParseSite(raw)
	if err != nil || site.Release != from {
		return nil, ErrStalePlan
	}
	if from == to {
		return raw, nil
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	if _, err := d.Token(); err != nil {
		return nil, err
	}
	for d.More() {
		key, err := d.Token()
		if err != nil {
			return nil, err
		}
		var value json.RawMessage
		if err := d.Decode(&value); err != nil {
			return nil, err
		}
		if key != "release" {
			continue
		}
		end := int(d.InputOffset())
		release, err := json.Marshal(to)
		if err != nil {
			return nil, err
		}
		result := append(bytes.Clone(raw[:end-len(value)]), release...)
		result = append(result, raw[end:]...)
		if after, err := ParseSite(result); err != nil || after.Release != to {
			return nil, ErrUpgradeTarget
		}
		return result, nil
	}
	return nil, ErrUpgradeTarget
}

// Record in Lock.begin's before hook, so no running operation can require
// this evidence unless it was already made durable. An orphan record whose
// operation was never published authorizes nothing.
func recordTrialSwitch(l *Lock, o Operation, s trialSwitch) error {
	if o.Kind != "upgrade" || o.Phase != "started" || o.Status != "running" || s.Operation != o.ID || s.Plan != o.PlanID || s.Plan != s.approvalID() || s.Pins.Target != o.Target {
		return ErrRecovery
	}
	if err := validateTrialStart(s, l.owner); err != nil {
		return err
	}
	if err := verifyTrialGeneration(s.TargetGeneration, s.TargetRuntime, s.Pins.TargetBinary, s.Pins.Target, s.Pins.Writer, l.owner); err != nil {
		return err
	}
	if err := s.verifyTrialTaskfleet(l.owner); err != nil {
		return err
	}
	name := o.ID + "-trial-switch.json"
	if _, err := readPrivateAt(l.fd, name, l.owner); !errors.Is(err, os.ErrNotExist) {
		return ErrRecovery
	}
	b, err := json.Marshal(s)
	if err != nil || len(b) > MaxSiteBytes {
		return ErrRecovery
	}
	return replacePrivateAt(l.fd, name, b)
}

func readTrialSwitch(l *Lock, o Operation) (trialSwitch, error) {
	var s trialSwitch
	name := o.ID + "-trial-switch.json"
	b, err := readPrivateAt(l.fd, name, l.owner)
	if err != nil || unix.Fstatat(l.fd, name+".next", &unix.Stat_t{}, unix.AT_SYMLINK_NOFOLLOW) != unix.ENOENT || strictJSON(b) != nil || json.Unmarshal(b, &s) != nil || s.Operation != o.ID || s.Plan != o.PlanID || s.Plan != s.approvalID() || s.Pins.Target != o.Target || !digestRE.MatchString(s.Before) || !digestRE.MatchString(s.After) || !absolute(s.Site) {
		return s, ErrRecovery
	}
	return s, nil
}

// trialSwitchEndpoints accepts only the recorded site followed by the recorded
// selector prefix. Check all endpoints before writing any, including on resume.
func trialSwitchEndpoints(s trialSwitch, owner uint32) (int, error) {
	fd, err := openDir(filepath.Dir(s.Site), owner, false)
	if err != nil {
		return 0, err
	}
	defer unix.Close(fd)
	name := filepath.Base(s.Site)
	raw, err := readPrivateAt(fd, name, owner)
	if err != nil {
		return 0, err
	}
	digest := trialDigest(raw)
	next := 0
	if digest == s.After {
		next = 1
	} else if digest != s.Before {
		return 0, ErrRecovery
	}
	if staged, err := readPrivateAt(fd, name+".next", owner); err == nil {
		if next != 0 || trialDigest(staged) != s.After {
			return 0, ErrRecovery
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return 0, err
	}
	for i, c := range s.Selectors {
		have, err := selectorTarget(c.Path, owner)
		if err != nil || have != c.Before && have != c.After {
			return 0, upgradeRecovery("selector_unexpected")
		}
		stage, err := selectorTarget(c.Path+".next", owner)
		if err != nil || stage != "" && (stage != c.After || next != i+1 || have == c.After) {
			return 0, upgradeRecovery("selector_unexpected")
		}
		if have == c.After && c.Before != c.After {
			if next != i+1 {
				return 0, upgradeRecovery("selector_unexpected")
			}
			next++
		} else if c.Before == c.After && next == i+1 {
			next++
		}
	}
	return next, nil
}

func validateTrialStart(s trialSwitch, owner uint32) error {
	if s.Pins.Source == s.Pins.Target {
		return errTrialAlreadyCurrent
	}
	base := filepath.Dir(s.SourceGeneration)
	if filepath.Base(base) != "generations" || s.SourceGeneration != filepath.Join(base, s.Pins.Source.ManifestSHA256) || s.TargetGeneration != filepath.Join(base, s.Pins.Target.ManifestSHA256) || len(s.Selectors) == 0 || s.Selectors[0] != (trialSelector{filepath.Join(filepath.Dir(base), "current"), s.SourceGeneration, s.TargetGeneration}) {
		return ErrStalePlan
	}
	before, err := trustedBytesAs(s.Site, MaxSiteBytes, owner)
	if err != nil {
		return err
	}
	after, err := trialSiteRelease(before, s.Pins.Source, s.Pins.Target)
	if err != nil || trialDigest(before) != s.Before || trialDigest(after) != s.After {
		return ErrStalePlan
	}
	if next, err := trialSwitchEndpoints(s, owner); err != nil || next != 0 {
		return ErrStalePlan
	}
	// Recognizable staged bytes are not evidence that a fresh operation
	// owns them. Only an existing matching intent can continue a rename.
	paths := map[string]bool{s.Site: true}
	for _, c := range s.Selectors {
		if !absolute(c.Path) || paths[c.Path] {
			return ErrStalePlan
		}
		paths[c.Path] = true
	}
	for path := range paths {
		if _, err := os.Lstat(path + ".next"); !errors.Is(err, os.ErrNotExist) {
			return ErrRecovery
		}
	}
	return verifyTrialGeneration(s.SourceGeneration, s.SourceRuntime, s.Pins.SourceBinary, s.Pins.Source, s.Pins.SourceWriter, owner)
}

// Read-only binding for the existing executor, which checks the active journal
// again under exclusion. A resume with a matching owner needs no fresh draft.
// A different running operation or ambiguous evidence takes precedence over
// any new release selection.
// A completed switch may be repeated after a later host apply changed site
// settings unrelated to the release and immutable identity. Its selectors
// must already name the exact target endpoints.
func trialCompletedEndpoints(s trialSwitch, owner uint32) error {
	rawTarget, err := trustedBytesAs(filepath.Join(s.TargetGeneration, "site.json"), MaxSiteBytes, owner)
	if err != nil {
		return ErrRecovery
	}
	targetSite, err := ParseSite(rawTarget)
	if err != nil || targetSite.Release != s.Pins.Target || filepath.Base(s.TargetGeneration) != targetSite.Release.ManifestSHA256 {
		return ErrRecovery
	}
	rawLive, err := trustedBytesAs(s.Site, MaxSiteBytes, owner)
	if err != nil {
		return ErrRecovery
	}
	live, err := ParseSite(rawLive)
	if err != nil || live.Release != s.Pins.Target || !upgradeDeclarationSame(live, targetSite) {
		return ErrRecovery
	}
	for _, c := range s.Selectors {
		have, err := selectorTarget(c.Path, owner)
		if err != nil || c.Before != c.After && have != c.After {
			return ErrRecovery
		}
	}
	return nil
}

func bindTrialSwitch(ctx context.Context, journal, approval, sitePath, machine string, work []upgradeUser, doctor DoctorReport, draft *trialSwitch, owner uint32, run trialUserCommand) (string, error) {
	checkHomes := func(s trialSwitch) error {
		if s.WorkDigest != trialWorkDigest(work) {
			return ErrStalePlan
		}
		if s.Taskfleet != nil {
			return s.Taskfleet.matchScope(work)
		}
		return trialPriorHomes(ctx, s.Pins.SourceWriter, s.SourceRuntime, owner, work, run)
	}
	fd, err := openDir(journal, owner, true)
	if err == nil {
		defer unix.Close(fd)
		raw, err := readPrivateAt(fd, "active.json", owner)
		if err == nil {
			l := &Lock{fd: fd, owner: owner}
			var o Operation
			if decodeOperation(raw, &o) != nil || l.matchReceipt(o) != nil || unix.Fstatat(fd, "active.json.next", &unix.Stat_t{}, unix.AT_SYMLINK_NOFOLLOW) != unix.ENOENT {
				return "", ErrRecovery
			}
			if o.Kind == "upgrade" && o.PlanID == approval {
				if o.Status == "completed" && o.Reason == "precondition_changed" {
					return "", ErrStalePlan
				}
				s, err := readTrialSwitch(l, o)
				if err != nil {
					return "", err
				}
				if s.Site != sitePath || s.Machine != machine {
					return "", ErrStalePlan
				}
				if o.Phase == "started" {
					if err := validateTrialStart(s, owner); err != nil {
						return "", err
					}
				}
				if o.Status == "completed" {
					if err := trialCompletedEndpoints(s, owner); err != nil {
						return "", err
					}
				} else if _, err := trialSwitchEndpoints(s, owner); err != nil {
					return "", err
				}
				if err := verifyTrialGenerations(s, owner); err != nil {
					return "", err
				}
				return s.Plan, nil
			}
			if o.Status != "completed" {
				return "", ErrRecovery
			}
			if err := checkTrialPriorAdmission(ctx, l, o, draft, work, run); err != nil {
				return "", err
			}
		} else if !errors.Is(err, os.ErrNotExist) {
			return "", err
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return "", err
	}
	if draft == nil || draft.Plan != approval || draft.approvalID() != approval || draft.Site != sitePath || draft.Machine != machine || !doctor.Ready || draft.DoctorDigest != doctorDigest(doctor) {
		return "", ErrStalePlan
	}
	if err := checkHomes(*draft); err != nil {
		return "", err
	}
	if err := validateTrialStart(*draft, owner); err != nil {
		return "", err
	}
	return draft.Plan, nil
}

// Recheck work under the recorded owner, lock and lease immediately before
// quiescing. If only pre-outage observations have drifted, close the unchanged
// intent durably so the operator can replan. Unknown endpoints or different
// owner bytes are recovery cases, not permission to close or take over.
func checkTrialBeforeQuiescing(ctx context.Context, l *Lock, o Operation, work []upgradeUser, doctor DoctorReport, run trialUserCommand) (Operation, error) {
	if o.Phase != "started" || o.Status != "running" || l.matchReceipt(o) != nil {
		return o, ErrRecovery
	}
	s, err := readTrialSwitch(l, o)
	if err != nil {
		return o, err
	}
	if err := validateTrialStart(s, l.owner); err != nil {
		return o, err
	}
	if err := verifyTrialGeneration(s.TargetGeneration, s.TargetRuntime, s.Pins.TargetBinary, s.Pins.Target, s.Pins.Writer, l.owner); err != nil {
		return o, err
	}
	if s.WorkDigest != trialWorkDigest(work) || !doctor.Ready || s.DoctorDigest != doctorDigest(doctor) {
		err = ErrStalePlan
	} else if s.Taskfleet != nil {
		err = s.Taskfleet.matchScope(work)
	} else {
		err = trialPriorHomes(ctx, s.Pins.SourceWriter, s.SourceRuntime, l.owner, work, run)
	}
	if ctx.Err() != nil {
		return o, ctx.Err()
	}
	if err == nil {
		return o, nil
	}
	closed, closeErr := l.Advance(o, "completed", "completed", "precondition_changed")
	if closeErr != nil {
		return o, recoveryAs(closeErr, "publication_split")
	}
	return closed, err
}

// Verify the immutable staged inputs again, not a new release selection or a
// path through current. A replacement must be refused even after a switch.
func verifyTrialGenerations(s trialSwitch, owner uint32) error {
	if err := verifyTrialGeneration(s.SourceGeneration, s.SourceRuntime, s.Pins.SourceBinary, s.Pins.Source, s.Pins.SourceWriter, owner); err != nil {
		return err
	}
	return verifyTrialGeneration(s.TargetGeneration, s.TargetRuntime, s.Pins.TargetBinary, s.Pins.Target, s.Pins.Writer, owner)
}

func verifyTrialGeneration(path, runtime, binary string, release Release, writer trialWriterPin, owner uint32) error {
	if !absolute(path) || !digestRE.MatchString(binary) {
		return ErrRecovery
	}
	raw, err := trustedBytesAs(filepath.Join(path, "release.json"), MaxReleaseManifestBytes, owner)
	if err != nil {
		return err
	}
	r, err := AuthenticateRelease(raw, release)
	if err != nil {
		return err
	}
	version, member, sha := taskfleetPin(r.manifest)
	if writer != (trialWriterPin{r.Platform(), version, member, sha}) {
		return ErrTaskfleetCutover
	}
	if _, err := verifyTrialWriter(writer, runtime, owner); err != nil {
		return err
	}
	return trialInstalledBinary(filepath.Join(path, "open-habitat"), binary, owner)
}

func doctorDigest(r DoctorReport) string {
	b, _ := json.Marshal([]any{r, r.storageIdentity})
	return trialDigest(b)
}

// The approved trial uses the same repair interpreter as explicit repair.
// Publication cannot proceed without both independent closure and doctor
// succeeding in this attempt, even if a previous attempt switched selectors.
func publishTrialSwitch(l *Lock, o Operation, closed, doctor func() error, stop func(string) error) error {
	if o.Phase != "activating" || o.Status != "running" || l.matchReceipt(o) != nil || closed == nil || doctor == nil {
		return ErrRecovery
	}
	s, err := readTrialSwitch(l, o)
	if err != nil {
		return err
	}
	if err := verifyTrialGenerations(s, l.owner); err != nil {
		return err
	}
	next, err := trialSwitchEndpoints(s, l.owner)
	if err != nil {
		return err
	}
	if err := closed(); err != nil {
		return err
	}
	if err := doctor(); err != nil {
		return err
	}
	if next == 0 {
		if err := publishTrialSite(s, l.owner, stop); err != nil {
			return err
		}
	} else if err := syncDirectory(filepath.Dir(s.Site)); err != nil {
		return err // a stop after rename may have preceded directory sync
	}
	for i, c := range s.Selectors {
		if i+1 < next || c.Before == c.After {
			continue
		}
		if err := stop("before selector switch"); err != nil {
			return err
		}
		if err := replaceUpgradeLink(c.Path, c.Before, c.After); err != nil {
			return err
		}
		if err := stop("after selector switch"); err != nil {
			return err
		}
	}
	return nil
}

func publishTrialSite(s trialSwitch, owner uint32, stop func(string) error) error {
	fd, err := openDir(filepath.Dir(s.Site), owner, false)
	if err != nil {
		return err
	}
	defer unix.Close(fd)
	name := filepath.Base(s.Site)
	raw, err := readPrivateAt(fd, name, owner)
	if err != nil || trialDigest(raw) != s.Before {
		return ErrRecovery
	}
	after, err := trialSiteRelease(raw, s.Pins.Source, s.Pins.Target)
	if err != nil || trialDigest(after) != s.After {
		return ErrRecovery
	}
	stage := name + ".next"
	if b, err := readPrivateAt(fd, stage, owner); errors.Is(err, os.ErrNotExist) {
		f, err := unix.Openat(fd, stage, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
		if err != nil {
			return err
		}
		file := os.NewFile(uintptr(f), stage)
		_, err = file.Write(after)
		if err == nil {
			err = file.Sync()
		}
		if err := errors.Join(err, file.Close()); err != nil {
			return err
		}
	} else if err != nil || !bytes.Equal(b, after) {
		return ErrRecovery
	} else {
		// Bytes could have been observed from cache after a stop before the
		// prior writer synced the staged file. Sync again before rename.
		f, err := unix.Openat(fd, stage, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
		if err != nil {
			return err
		}
		if err := errors.Join(unix.Fsync(f), unix.Close(f)); err != nil {
			return err
		}
	}
	if err := stop("before site rename"); err != nil {
		return err
	}
	if err := unix.Renameat(fd, stage, fd, name); err != nil {
		return err
	}
	if err := stop("after site rename"); err != nil {
		return err
	}
	return unix.Fsync(fd)
}
