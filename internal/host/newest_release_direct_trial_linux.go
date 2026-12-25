//go:build linux && newest_release_trial

package host

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/upgradenotice"
	"golang.org/x/sys/unix"
)

func init() { directUpgradeHook = DirectUpgrade }

type trialPrepared struct {
	sourceSite Site
	sourceRaw  []byte
	sourceGen  string
	sourceR    AuthenticatedRelease
	sourceCore string
	targetSite Site
	targetRaw  []byte
	targetGen  string
	targetCore string
	targetR    AuthenticatedRelease
	pins       trialPins
	plan       UpgradePlan
	doctor     DoctorReport
	work       []upgradeUser
	timings    []PayloadTiming
	sitePath   string
}

func trialActiveOperation() (Operation, bool, error) {
	fd, err := openDir(operationDir, 0, true)
	if errors.Is(err, os.ErrNotExist) {
		return Operation{}, false, nil
	}
	if err != nil {
		return Operation{}, false, err
	}
	defer unix.Close(fd)
	b, err := readPrivateAt(fd, "active.json", 0)
	if errors.Is(err, os.ErrNotExist) {
		return Operation{}, false, nil
	}
	if err != nil {
		return Operation{}, false, ErrRecovery
	}
	var o Operation
	if decodeOperation(b, &o) != nil {
		return Operation{}, false, ErrRecovery
	}
	return o, true, nil
}

func trialLooseSwitch(plan string) (trialSwitch, Operation, bool, error) {
	fd, err := openDir(operationDir, 0, true)
	if errors.Is(err, os.ErrNotExist) {
		return trialSwitch{}, Operation{}, false, nil
	}
	if err != nil {
		return trialSwitch{}, Operation{}, false, err
	}
	defer unix.Close(fd)
	lock := &Lock{fd: fd, owner: 0}
	if b, err := readPrivateAt(fd, "active.json", 0); err == nil {
		var o Operation
		if decodeOperation(b, &o) == nil && o.Kind == "upgrade" && o.PlanID == plan {
			if o.Status != "running" && o.Status != "completed" {
				return trialSwitch{}, o, false, ErrRecovery
			}
			s, err := readTrialSwitch(lock, o)
			if err != nil {
				return trialSwitch{}, o, false, err
			}
			return s, o, true, nil
		}
	}
	// A later host operation may have replaced active.json. The switch receipt
	// still belongs to this exact approval and is the only resume evidence.
	scan, err := unix.Dup(fd)
	if err != nil {
		return trialSwitch{}, Operation{}, false, err
	}
	file := os.NewFile(uintptr(scan), "journal")
	names, err := file.Readdirnames(-1)
	file.Close()
	if err != nil {
		return trialSwitch{}, Operation{}, false, err
	}
	for _, name := range names {
		if !strings.HasSuffix(name, "-trial-switch.json") {
			continue
		}
		b, err := readPrivateAt(fd, name, 0)
		var s trialSwitch
		if err != nil || strictJSON(b) != nil || json.Unmarshal(b, &s) != nil || s.Plan != s.approvalID() {
			return trialSwitch{}, Operation{}, false, ErrRecovery
		}
		if s.Plan != plan {
			continue
		}
		o, exists, err := trialHistoricalReceipt(lock, s)
		if err != nil || !exists {
			continue
		}
		return s, o, true, nil
	}
	return trialSwitch{}, Operation{}, false, nil
}

func trialPrepareStored(s trialSwitch, sitePath string) (trialPrepared, error) {
	var p trialPrepared
	var err error
	p.sitePath = sitePath
	p.pins = s.Pins
	p.sourceGen = s.SourceGeneration
	p.targetGen = s.TargetGeneration
	p.targetRaw, err = trustedBytesAs(filepath.Join(s.TargetGeneration, "site.json"), MaxSiteBytes, 0)
	if err != nil || trialDigest(p.targetRaw) != s.After {
		return p, ErrRecovery
	}
	p.targetSite, err = ParseSite(p.targetRaw)
	if err != nil || p.targetSite.Release != s.Pins.Target || filepath.Base(s.TargetGeneration) != p.targetSite.Release.ManifestSHA256 {
		return p, ErrRecovery
	}
	p.sourceRaw, err = trustedBytesAs(filepath.Join(s.SourceGeneration, "site.json"), MaxSiteBytes, 0)
	if err != nil {
		return p, ErrRecovery
	}
	sourceSnapshot, err := ParseSite(p.sourceRaw)
	if err != nil || sourceSnapshot.Release != s.Pins.Source || filepath.Base(s.SourceGeneration) != sourceSnapshot.Release.ManifestSHA256 {
		return p, ErrRecovery
	}
	// The live declaration at preview is the target declaration with only the
	// release replaced; the source generation's copy is a staging-time snapshot.
	p.sourceSite = p.targetSite
	p.sourceSite.Release = s.Pins.Source
	p.sourceR, err = authenticateReleaseFile(s.SourceGeneration, p.pins.Source)
	if err != nil {
		return p, err
	}
	p.targetR, err = authenticateReleaseFile(s.TargetGeneration, p.pins.Target)
	if err != nil {
		return p, err
	}
	p.sourceCore, err = generationRuntime(s.SourceGeneration, "core")
	if err != nil {
		return p, err
	}
	p.targetCore, err = generationRuntime(s.TargetGeneration, "core")
	if err != nil {
		return p, err
	}
	p.plan = UpgradePlan{Protocol: "host.upgrade.v1", PlanID: s.Plan, Predecessor: s.Pins.Source, Target: s.Pins.Target,
		OwnerBinary: filepath.Join(s.TargetGeneration, "open-habitat"), Approvable: true, Checks: []Check{}, Actions: []Action{}}
	return p, nil
}

func trialEffectsDigest(s Site, sitePath string) string {
	pastLimit, legacy := publicLinkImpact(s.Gateway.UID, upgradePublicLinkDays(s))
	b, _ := json.Marshal([]any{pastLimit, legacy, SiteRulesWarnings(sitePath)})
	return trialDigest(b)
}

func DirectUpgrade(ctx context.Context, req UpgradeRequest) (UpgradeResult, error) {
	if os.Geteuid() != 0 {
		return UpgradeResult{}, ErrTrust
	}
	if !absolute(req.SitePath) || filepath.Clean(req.SitePath) != req.SitePath || req.SitePath == "/" {
		return UpgradeResult{}, siteError("--site", "require canonical absolute non-root path")
	}
	if req.ApprovedPlan != "" && !digestRE.MatchString(req.ApprovedPlan) {
		return UpgradeResult{}, siteError("--approved-plan", "require 64 lowercase hexadecimal characters")
	}
	if !req.DryRun && req.ApprovedPlan == "" {
		return UpgradeResult{}, siteError("--approved-plan", "required for a real run")
	}
	if !req.DryRun && !req.ApproveMaintenance {
		return UpgradeResult{}, ErrMaintenanceApproval
	}
	if req.Immediate && req.LeadTime != 0 || req.LeadTime != 0 && (req.LeadTime < upgradenotice.MinLead || req.LeadTime > upgradenotice.MaxLead) {
		return UpgradeResult{}, siteError("--lead-time", "require a duration from 1m to 60m, and not with --immediate")
	}
	sourceSite, err := LoadSite(req.SitePath)
	if err != nil {
		return UpgradeResult{}, err
	}
	im, exists, err := installedImmutable()
	if err != nil {
		return UpgradeResult{}, err
	}
	if !exists || im != sourceSite.Immutable() {
		return UpgradeResult{}, ErrImmutable
	}
	sourceRaw, err := trustedBytesAs(req.SitePath, MaxSiteBytes, 0)
	if err != nil {
		return UpgradeResult{}, err
	}

	active, activeExists, err := trialActiveOperation()
	if err != nil {
		return UpgradeResult{}, err
	}
	var stored trialSwitch
	var storedOp Operation
	var found bool
	if req.ApprovedPlan != "" {
		stored, storedOp, found, err = trialLooseSwitch(req.ApprovedPlan)
		if err != nil {
			return UpgradeResult{}, err
		}
		if found && storedOp.Status == "completed" && storedOp.Reason == "precondition_changed" {
			r := UpgradeResult{DryRun: req.DryRun, Outcome: "replan_required", Operation: &storedOp,
				Plan: UpgradePlan{Protocol: "host.upgrade.v1", PlanID: stored.Plan, Predecessor: stored.Pins.Source, Target: stored.Pins.Target,
					OwnerBinary: filepath.Join(stored.TargetGeneration, "open-habitat")}}
			return r, ErrStalePlan
		}
	}
	if activeExists && active.Status == "running" && (active.Kind != "upgrade" || active.PlanID != req.ApprovedPlan || !found) {
		return UpgradeResult{}, ErrRecovery
	}
	var prepared trialPrepared
	var draft *trialSwitch
	if found {
		prepared, err = trialPrepareStored(stored, req.SitePath)
		if err != nil {
			return UpgradeResult{}, err
		}
		draft = &stored
	} else {
		prepared, draft, err = trialPrepareFresh(ctx, req, sourceSite, sourceRaw)
		if err != nil {
			var blocked *trialBlockedPlan
			if errors.As(err, &blocked) {
				return UpgradeResult{DryRun: req.DryRun, Plan: blocked.plan, Outcome: "planned"}, ErrUpgradeBlocked
			}
			return UpgradeResult{}, err
		}
		if draft == nil {
			r := UpgradeResult{DryRun: req.DryRun, Outcome: "no_change", Plan: prepared.plan}
			return r, nil
		}
	}

	n := &nativeUpgrade{site: prepared.targetSite, request: req, n: &nativeApply{site: prepared.targetSite, verifySelectedRelease: true},
		trialSource: prepared.pins.Source.ManifestSHA256, captureBroker: provision.CaptureBrokerBaseline,
		verifyBroker: provision.VerifyBrokerPreserved, gatewayDigest: gatewayStateDigest}
	n.n.keepPayloadPaths = draftRetention(draft)
	n.afterClose = func(ctx context.Context) error {
		s, err := trialCurrentSwitch(draft, req.ApprovedPlan)
		if err != nil || s.Taskfleet == nil {
			return err
		}
		return s.Taskfleet.publishPendingGrants(*s, 0)
	}
	n.trialReady = func(ctx context.Context) error {
		return trialDoctorTargetReady(ctx, prepared.targetSite, req.SitePath, prepared.targetR)
	}

	var reportMu []trialHomeResult
	report := func(results []trialHomeResult) {
		reportMu = append([]trialHomeResult{}, results...)
	}
	checks := trialRealHomeChecks(prepared.sourceSite, prepared.targetSite, prepared.targetR, prepared.targetCore)
	closedHomes := func(ctx context.Context) ([]upgradeUser, error) {
		return boundUpgradeUsers(ctx)
	}

	freshWork := func(ctx context.Context) ([]upgradeUser, error) {
		return observeUpgradeWork(ctx, prepared.sourceSite, filepath.Join(prepared.sourceGen, "open-habitat"))
	}
	freshDoctor := func(ctx context.Context) (DoctorReport, error) {
		return Doctor(ctx, req.SitePath)
	}
	currentDraft := func() *trialSwitch {
		return draft
	}
	planFn := func(ctx context.Context, path string) (UpgradePlan, error) {
		d := currentDraft()
		var work []upgradeUser
		var doctor DoctorReport
		if d == nil || d.Operation == "" {
			work, doctor = prepared.work, prepared.doctor
		}
		machine, err := trialMachineIdentity()
		if err != nil {
			return UpgradePlan{}, err
		}
		approval := trialPlanApproval(req.ApprovedPlan, d.Operation, d.Plan)
		binding, err := bindTrialSwitch(ctx, operationDir, approval, path, machine, work, doctor, d, 0, trialBoundUserCommand)
		if err != nil {
			if req.DryRun && d.Operation == "" && !prepared.plan.Approvable {
				return prepared.plan, nil
			}
			return UpgradePlan{}, err
		}
		if d.Operation != "" {
			p := prepared.plan
			p.PlanID = binding
			p.Approvable = true
			return p, nil
		}
		p := prepared.plan
		p.PlanID = binding
		if prepared.doctor.Ready && len(prepared.work) > 0 {
			// Keep the preview's observations and findings; drift already refused.
		}
		return p, nil
	}
	bindingFn := func(ctx context.Context, path string) (string, error) {
		d := currentDraft()
		if d == nil {
			return "", ErrStalePlan
		}
		machine, err := trialMachineIdentity()
		if err != nil {
			return "", err
		}
		if d.Operation != "" {
			_, err := bindTrialSwitch(ctx, operationDir, req.ApprovedPlan, path, machine, nil, DoctorReport{}, d, 0, trialBoundUserCommand)
			if err != nil {
				return "", err
			}
			return d.Plan, nil
		}
		work, err := freshWork(ctx)
		if err != nil {
			return "", err
		}
		doctor, err := freshDoctor(ctx)
		if err != nil {
			return "", err
		}
		return bindTrialSwitch(ctx, operationDir, req.ApprovedPlan, path, machine, work, doctor, d, 0, trialBoundUserCommand)
	}
	isOwner := func() bool {
		exe, err := os.Executable()
		if err != nil {
			return false
		}
		target := currentDraft()
		if target == nil {
			s, err := trialCurrentSwitch(draft, req.ApprovedPlan)
			if err != nil {
				return false
			}
			target = s
		}
		owner := filepath.Join(target.TargetGeneration, "open-habitat")
		return exe == owner && trialInstalledBinary(exe, target.Pins.TargetBinary, 0) == nil
	}
	recordInputs := func(l *Lock, o Operation) error {
		d := currentDraft()
		if d == nil {
			return ErrRecovery
		}
		record := *d
		record.Operation = o.ID
		record.Plan = o.PlanID
		if err := recordTrialSwitch(l, o, record); err != nil {
			return err
		}
		d.Operation = o.ID
		return nil
	}
	verifyComplete := func(ctx context.Context, l *Lock, o Operation) (bool, error) {
		s, err := readTrialSwitch(l, o)
		if err != nil {
			return false, err
		}
		count, err := trialSwitchEndpoints(s, l.owner)
		if err != nil || count != len(s.Selectors)+1 {
			return false, errors.Join(ErrRecovery, err)
		}
		if err := verifyTrialGenerations(s, l.owner); err != nil {
			return false, err
		}
		return n.complete(ctx, l, o)
	}
	preQuiesce := func(ctx context.Context, l *Lock, o Operation) (Operation, error) {
		s, err := readTrialSwitch(l, o)
		if err != nil {
			return o, err
		}
		if s.EffectsDigest != "" && s.EffectsDigest != trialEffectsDigest(prepared.sourceSite, req.SitePath) {
			closed, err := l.Advance(o, "completed", "completed", "precondition_changed")
			if err != nil {
				return o, recoveryAs(err, "publication_split")
			}
			return closed, ErrStalePlan
		}
		work, err := freshWork(ctx)
		if err != nil {
			return o, err
		}
		doctor, err := freshDoctor(ctx)
		if err != nil {
			return o, err
		}
		return checkTrialBeforeQuiescing(ctx, l, o, work, doctor, trialBoundUserCommand)
	}
	stage := func(ctx context.Context) error {
		if err := verifyTrialGeneration(prepared.targetGen, prepared.targetCore, prepared.pins.TargetBinary, prepared.pins.Target, prepared.pins.Writer, 0); err != nil {
			return err
		}
		_ = collectPayloads(installPrefix, map[string]bool{}, 0, draftRetention(draft)...)
		return nil
	}
	steps := []upgradeStep{
		{"quiescing", n.quiesce},
		{"activating", func(ctx context.Context, l *Lock, o Operation) error {
			return trialActivate(ctx, l, o, n, prepared)
		}},
		{"verifying", n.verify},
		{"verified", func(ctx context.Context, l *Lock, o Operation) error {
			if err := n.open(ctx, l, o); err != nil {
				return err
			}
			return trialMarkAdmissionOpen()
		}},
	}
	finishAccepted := func(ctx context.Context, l *Lock, o Operation) (bool, error) {
		done, err := n.finishAccepted(ctx, l, o)
		if err == nil && done {
			if markErr := trialMarkAdmissionOpen(); markErr != nil {
				return false, markErr
			}
		}
		return done, err
	}
	d := upgradeDriver{journal: operationDir, owner: 0, now: time.Now, plan: planFn, binding: bindingFn,
		stage: stage, payloads: func() []PayloadTiming { return prepared.timings }, isOwner: isOwner,
		prepare: n.prepare, preQuiesce: preQuiesce, fence: n.failureFence, verifyComplete: verifyComplete,
		finishAccepted: finishAccepted, notice: upgradenotice.Path, reach: func() []upgradeUser { return n.proof.Users },
		daemonsActive: daemonsActive, removing: removalUnderWay, recordInputs: recordInputs, steps: steps}
	if n.trialReady == nil {
		return UpgradeResult{}, ErrRecovery
	}
	if draft != nil {
		r := prepared.plan
		if draft.Plan != "" {
			r.PlanID = draft.Plan
			r.Approvable = true
		}
		prepared.plan = r
		// Execute the trial staging hook before publication even if a previous
		// generation existed from an earlier attempt.
		d.stage = func(ctx context.Context) error { return stage(ctx) }
	}
	d = withTrialHomeAdmission(d, draft, checks, closedHomes, report)
	r, err := executeTrialUpgrade(ctx, req, d)
	if len(reportMu) > 0 {
		r.TaskfleetHomes = make([]taskfleetHomeOutcome, 0, len(reportMu))
		for _, h := range reportMu {
			status := h.State
			if status == "done" {
				status = "activated"
			}
			reason := h.Reason
			if h.State != "done" && h.Retry != "" {
				reason += "; retry: " + h.Retry
				if r.TaskfleetRetries == nil {
					r.TaskfleetRetries = map[string]string{}
				}
				r.TaskfleetRetries[h.Account] = h.Retry
			}
			r.TaskfleetHomes = append(r.TaskfleetHomes, taskfleetHomeOutcome{Account: h.Account, Status: status, Reason: reason})
		}
	}
	if len(prepared.timings) > 0 && r.RuntimePayloads == nil {
		r.RuntimePayloads = prepared.timings
	}
	if err == nil && (r.Outcome == "upgraded" || r.Outcome == "no_change") {
		if markErr := trialMarkAdmissionOpen(); markErr != nil {
			err = markErr
		}
	}
	r.ServerBrowser, err = browserAfterTransition(ctx, req.DryRun, r.Outcome, err, req.Progress, InstallServerBrowser)
	if r.ServerBrowser != nil {
		r.Warnings = SiteRulesWarnings(req.SitePath)
		r.Warnings = r.ServerBrowser.appendWarnings(r.Warnings)
	}
	return r, err
}

func trialMarkAdmissionOpen() error {
	if st, err := os.Lstat(trialAdmissionDir); err != nil || !st.IsDir() {
		return nil
	}
	return publishTrialAdmissionMode(trialAdmissionDir, "open")
}

func draftRetention(d *trialSwitch) []string {
	if d == nil || d.Taskfleet == nil {
		return nil
	}
	return d.Taskfleet.retained()
}

func trialCurrentSwitch(draft *trialSwitch, approval string) (*trialSwitch, error) {
	if draft != nil && draft.Plan == approval {
		return draft, nil
	}
	s, _, found, err := trialLooseSwitch(approval)
	if err != nil || !found {
		return nil, ErrRecovery
	}
	return &s, nil
}

type trialBlockedPlan struct{ plan UpgradePlan }

func (b *trialBlockedPlan) Error() string { return ErrUpgradeBlocked.Error() }

func trialPrepareFresh(ctx context.Context, req UpgradeRequest, sourceSite Site, sourceRaw []byte) (trialPrepared, *trialSwitch, error) {
	var prep trialPrepared
	prep.sourceSite = sourceSite
	prep.sourceRaw = sourceRaw
	prep.sitePath = req.SitePath
	gen, err := observeTrialSource(installPrefix, sourceSite, 0)
	if err != nil {
		return prep, nil, err
	}
	prep.sourceGen = gen
	arch, err := trialArch()
	if err != nil {
		return prep, nil, err
	}
	open := trialAssetOpener(ctx, req.AssetDir)
	var handoff trialHandoff
	if req.MetadataDir != "" {
		catalog, err := trialReadMetadataDir(req.MetadataDir, req.SelectedAt)
		if err != nil {
			return prep, nil, err
		}
		handoff, err = trialOfflineHandoff(ctx, catalog, req.SelectedAt, "v"+sourceSite.Release.Version, arch, open)
		if err != nil {
			return prep, nil, err
		}
	} else {
		now := time.Now().UTC()
		catalog, err := trialOfficialCatalog(ctx, &http.Client{}, now)
		if err != nil {
			return prep, nil, err
		}
		// Use the newest publication timestamp present in the official list
		// as the dated selection. It is stable across preview and live
		// invocations until the published list actually changes.
		asOf := time.Time{}
		for _, p := range catalog {
			if !p.Draft && !p.Prerelease && trialStable.MatchString(p.Tag) && p.PublishedAt.After(asOf) && !p.PublishedAt.After(now) {
				asOf = p.PublishedAt
			}
		}
		if asOf.IsZero() {
			return prep, nil, errTrialPublication
		}
		handoff, err = trialOfflineHandoff(ctx, catalog, asOf, "v"+sourceSite.Release.Version, arch, open)
		if err != nil {
			return prep, nil, err
		}
	}
	pins, err := authenticateTrialObserved(ctx, handoff, arch, time.Now().UTC(), installPrefix, sourceSite, 0, open)
	if err != nil {
		return prep, nil, err
	}
	prep.pins = pins
	exe, err := os.Executable()
	if err != nil || trialInstalledBinary(exe, pins.TargetBinary, 0) != nil {
		return prep, nil, errTrialPublication
	}
	if pins.Source == pins.Target {
		return trialAlreadyCurrent(ctx, req, prep, handoff, arch, open)
	}
	targetR, err := trialTargetRelease(ctx, handoff, arch, open)
	if err != nil {
		return prep, nil, err
	}
	prep.targetR = targetR
	targetRaw, err := trialSiteRelease(sourceRaw, pins.Source, pins.Target)
	if err != nil {
		return prep, nil, err
	}
	targetSite, err := ParseSite(targetRaw)
	if err != nil || targetSite.Release != pins.Target || !upgradeDeclarationSame(sourceSite, targetSite) {
		return prep, nil, ErrUpgradeTarget
	}
	prep.targetSite = targetSite
	prep.targetRaw = targetRaw
	prep.targetGen = generationPath(targetSite)
	if err := targetR.RequireIntegrationTools(); err != nil {
		return prep, nil, err
	}
	if err := targetR.RequireCoreRuntime(); err != nil {
		return prep, nil, err
	}
	if slices.Contains(targetSite.Profiles, "browser") {
		if err := targetR.RequireBrowserRuntime(); err != nil {
			return prep, nil, err
		}
	}
	targetArtifacts, err := targetR.Select(targetSite.Profiles)
	if err != nil {
		return prep, nil, err
	}
	prep.targetCore = filepath.Join(payloadStore(prep.targetGen), payloadsName(targetArtifacts), "core", "runtime")
	prep.sourceR, err = authenticateReleaseFile(prep.sourceGen, pins.Source)
	if err != nil {
		return prep, nil, err
	}
	prep.sourceCore, err = generationRuntime(prep.sourceGen, "core")
	if err != nil {
		return prep, nil, err
	}
	spaceChecks := trialStageSpace(targetR, pins.TargetPackage.Size)
	blockedChecks := []Check{}
	for _, c := range spaceChecks {
		if c.Status != "pass" {
			blockedChecks = append(blockedChecks, c)
		}
	}
	if len(blockedChecks) > 0 {
		return prep, nil, &trialBlockedPlan{UpgradePlan{Protocol: "host.upgrade.v1", Predecessor: pins.Source, Target: pins.Target, Checks: spaceChecks, Actions: []Action{}, Approvable: false}}
	}
	prereqChecks, actions := trialPrerequisiteChecks(ctx, targetSite, targetR)
	approvable := true
	for _, c := range prereqChecks {
		if c.Status != "pass" {
			approvable = false
		}
	}
	if !approvable {
		return prep, nil, &trialBlockedPlan{UpgradePlan{Protocol: "host.upgrade.v1", Predecessor: pins.Source, Target: pins.Target, Checks: append(spaceChecks, prereqChecks...), Actions: actions, Approvable: false}}
	}
	lock, err := openOperationLock(ctx, operationDir, 0, time.Now)
	if err != nil {
		return prep, nil, err
	}
	timings, err := trialStageTarget(ctx, targetSite, targetRaw, targetR, pins, open, func() int64 { return time.Now().UnixMilli() })
	lock.Close()
	if err != nil {
		return prep, nil, err
	}
	prep.timings = timings
	u := selectorUpgrade{installPrefix, targetSite.Profiles, prep.sourceR, targetR, 0, sourceSite.Immutable()}
	changes, check := u.changes(ctx, false)
	if check.Status == "fail" {
		return prep, nil, selectorRefusal(check)
	}
	selectors := make([]trialSelector, 0, len(changes))
	for _, c := range changes {
		selectors = append(selectors, trialSelector{c.path, c.have, c.want})
	}
	if len(selectors) == 0 || selectors[0].Path != filepath.Join(installPrefix, "current") {
		return prep, nil, ErrStalePlan
	}
	work, err := observeUpgradeWork(ctx, sourceSite, filepath.Join(prep.sourceGen, "open-habitat"))
	if err != nil {
		p := UpgradePlan{Protocol: "host.upgrade.v1", Predecessor: pins.Source, Target: pins.Target, OwnerBinary: filepath.Join(prep.targetGen, "open-habitat"),
			Checks: append(spaceChecks, append(prereqChecks, Check{"upgrade.work", "unavailable", "work_inventory_unavailable"})...), Actions: actions, Approvable: false}
		return prep, nil, &trialBlockedPlan{p}
	}
	prep.work = work
	doctor, err := Doctor(ctx, req.SitePath)
	if err != nil {
		return prep, nil, err
	}
	prep.doctor = doctor
	plans, homeFindings, err := trialSurveyHomePlans(ctx, sourceSite, targetSite, pins, prep.targetCore, work)
	if err != nil {
		return prep, nil, err
	}
	machine, err := trialMachineIdentity()
	if err != nil {
		return prep, nil, err
	}
	salt, err := trialJournalSalt()
	if err != nil {
		return prep, nil, err
	}
	sw := trialSwitch{
		Site: req.SitePath, Before: trialDigest(sourceRaw), After: trialDigest(targetRaw),
		SourceGeneration: prep.sourceGen, TargetGeneration: prep.targetGen,
		SourceRuntime: prep.sourceCore, TargetRuntime: prep.targetCore,
		Machine: machine, WorkDigest: trialWorkDigest(work), DoctorDigest: doctorDigest(doctor),
		EffectsDigest: trialEffectsDigest(sourceSite, req.SitePath), JournalSalt: salt,
		Pins: pins, Selectors: selectors, Taskfleet: plans,
	}
	trialSetNonce(&sw)
	findings := append([]Finding{}, doctor.Findings...)
	findings = append(findings, homeFindings...)
	allChecks := append(spaceChecks, prereqChecks...)
	allChecks = append(allChecks, Check{"upgrade.release_verified", "pass", "independent_publication_pins_verified"})
	pastLimit, legacy := publicLinkImpact(sourceSite.Gateway.UID, upgradePublicLinkDays(sourceSite))
	if legacy {
		actions = append(actions, Action{"upgrade.view_addresses", "planned", "old_share_links_stop_working"})
	}
	actions = append([]Action{{"upgrade.stage", "planned", "authenticated_target_generation"}, {"upgrade.quiesce", "planned", "explicit_maintenance_required"}, {"upgrade.activate", "planned", "restart_native_consumers"}, {"upgrade.verify", "planned", "structural_acceptance_required"}}, actions...)
	actions = append(actions, serverBrowserAction(), chromeUpdatesAction())
	for _, f := range findings {
		if f.Outcome == "repairable" {
			actions = append(actions, Action{"doctor.repair_gateway_unit", "planned", f.Condition})
		}
		if f.Outcome == "blocked" {
			approvable = false
		}
	}
	if !doctor.Ready {
		approvable = false
	}
	p := UpgradePlan{Protocol: "host.upgrade.v1", PlanID: sw.Plan, Predecessor: pins.Source, Target: pins.Target,
		OwnerBinary: filepath.Join(prep.targetGen, "open-habitat"), Checks: allChecks, Approvable: approvable,
		InterruptionRequired: interruptionRequired(work), Work: work, Actions: actions, Findings: findings,
		PublicLinksPastSiteLimit: pastLimit}
	prep.plan = p
	return prep, &sw, nil
}

func trialMachineIdentity() (string, error) {
	return trialMachineIdentityFrom(productionSources())
}

func trialMachineIdentityFrom(src inspectSources) (string, error) {
	a, err := os.ReadFile(src.machineID)
	if err != nil || len(a) > 128 || !regexp.MustCompile(`^[0-9a-f]{32}$`).MatchString(strings.TrimSpace(string(a))) {
		return "", ErrTrust
	}
	sum := sha256.Sum256([]byte(strings.TrimSpace(string(a))))
	return hex.EncodeToString(sum[:]), nil
}

func trialPlanApproval(requested, operation, draft string) string {
	if requested != "" {
		return requested
	}
	if operation == "" {
		return draft
	}
	return draft
}

func trialSetNonce(sw *trialSwitch) {
	if sw.Taskfleet != nil && sw.Taskfleet.Nonce == "" {
		sw.Taskfleet.Nonce = ""
		b, _ := json.Marshal(sw)
		sw.Taskfleet.Nonce = trialDigest(b)[:32]
	}
	sw.Plan = sw.approvalID()
}

func trialJournalSalt() (string, error) {
	fd, err := openDir(operationDir, 0, true)
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	defer unix.Close(fd)
	scan, err := unix.Dup(fd)
	if err != nil {
		return "", err
	}
	file := os.NewFile(uintptr(scan), "journal")
	names, err := file.Readdirnames(-1)
	file.Close()
	if err != nil {
		return "", err
	}
	slices.Sort(names)
	return trialDigest([]byte(strings.Join(names, "\n"))), nil
}

func trialAlreadyCurrent(ctx context.Context, req UpgradeRequest, prep trialPrepared, handoff trialHandoff, arch string, open trialOpenAsset) (trialPrepared, *trialSwitch, error) {
	pins := prep.pins
	targetR, err := trialTargetRelease(ctx, handoff, arch, open)
	if err != nil {
		return prep, nil, err
	}
	prep.targetR = targetR
	prep.targetSite = prep.sourceSite
	prep.targetRaw = prep.sourceRaw
	prep.targetGen = prep.sourceGen
	artifacts, err := targetR.Select(prep.sourceSite.Profiles)
	if err != nil {
		return prep, nil, err
	}
	prep.targetCore = filepath.Join(payloadStore(prep.targetGen), payloadsName(artifacts), "core", "runtime")
	prep.sourceCore = prep.targetCore
	work, err := boundUpgradeUsers(ctx)
	if err != nil {
		return prep, nil, err
	}
	if err := trialPriorHomes(ctx, pins.Writer, prep.targetCore, 0, work, trialBoundUserCommand); err != nil {
		return prep, nil, err
	}
	// A deferred home receipt from an earlier switch must not disappear behind
	// a healthy repeat. Report it instead of claiming no change.
	fd, err := openDir(operationDir, 0, true)
	if err == nil {
		defer unix.Close(fd)
		switches, serr := trialSwitches(fd, 0)
		if serr != nil {
			return prep, nil, serr
		}
		lock := &Lock{fd: fd, owner: 0}
		for _, s := range switches {
			if s.Pins.Target != pins.Target || s.Taskfleet == nil {
				continue
			}
			o, exists, err := trialHistoricalReceipt(lock, s)
			if err != nil {
				return prep, nil, err
			}
			if !exists || o.Reason == "precondition_changed" {
				continue
			}
			for _, h := range s.Taskfleet.Homes {
				if r, err := s.Taskfleet.status(s, h, 0); err != nil || r.State != "done" {
					return prep, nil, fmt.Errorf("%w: pending_home_admission retry: %s", ErrTaskfleetCutover, trialHomeRetry(s))
				}
			}
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return prep, nil, err
	}
	doctor, err := Doctor(ctx, req.SitePath)
	if err != nil {
		return prep, nil, err
	}
	if !doctor.Ready {
		return prep, nil, ErrUpgradeBlocked
	}
	prep.plan = UpgradePlan{Protocol: "host.upgrade.v1", PlanID: trialDigest([]byte("already-current")), Predecessor: pins.Source, Target: pins.Target,
		OwnerBinary: filepath.Join(prep.targetGen, "open-habitat"), Checks: []Check{}, Actions: []Action{}, Approvable: true}
	return prep, nil, nil
}

func trialDoctorAfterClosure(ctx context.Context, sourceSite, targetSite Site, sitePath string, targetR AuthenticatedRelease) error {
	return runDoctorRepair(ctx,
		func(ctx context.Context) Finding { return doctorUnitCheck(ctx, sourceSite, sitePath) },
		func(ctx context.Context) error { return repairGatewayUnit(ctx, sourceSite) },
		doctorRulesReady)
}

func trialDoctorTargetReady(ctx context.Context, targetSite Site, sitePath string, targetR AuthenticatedRelease) error {
	if err := doctorRulesReady(); err != nil {
		return err
	}
	if f := doctorUnitCheck(ctx, targetSite, sitePath); f.Outcome != "" {
		return ErrUnitPolicy
	}
	state, err := provision.InspectInstallation(ctx)
	if err != nil {
		return err
	}
	if reason := doctorRepairPreconditions(ctx, targetSite, targetR, state); reason != "" {
		return ErrUpgradeBlocked
	}
	return nil
}

func trialIronInstalled() bool {
	for _, path := range []string{"/etc/systemd/system/open-habitat-iron.service", "/usr/lib/systemd/system/open-habitat-iron.service"} {
		if _, err := os.Lstat(path); err == nil {
			return true
		}
	}
	return false
}

func trialActivate(ctx context.Context, l *Lock, o Operation, n *nativeUpgrade, prep trialPrepared) error {
	s, err := readTrialSwitch(l, o)
	if err != nil {
		return err
	}
	if s.Pins.Target != prep.pins.Target || s.TargetGeneration != prep.targetGen {
		return ErrRecovery
	}
	if err := n.preserved(ctx); err != nil {
		return err
	}
	r, err := n.n.structureRelease()
	if err != nil {
		return err
	}
	if err := generationPayloadMatches(ctx, prep.targetSite, r); err != nil {
		return err
	}
	if err := generationProductMatches(prep.targetSite, r); err != nil {
		return err
	}
	if err := installRuntimePackages(ctx, prep.targetSite, r, prep.targetGen); err != nil {
		return errors.Join(ErrRuntimePackages, err)
	}
	closed := func() error {
		return verifyDoctorClosure(n.proof.Users, trialIronInstalled())
	}
	doctor := func() error {
		next, err := trialSwitchEndpoints(s, l.owner)
		if err != nil {
			return err
		}
		if next == len(s.Selectors)+1 {
			// Doctor repair was already proved before publication; a resume
			// after the switch verifies target acceptance later instead of
			// re-running the source repair.
			return nil
		}
		return trialDoctorAfterClosure(ctx, prep.sourceSite, prep.targetSite, prep.sitePath, r)
	}
	stop := func(string) error { return ctx.Err() }
	if err := publishTrialSwitch(l, o, closed, doctor, stop); err != nil {
		return err
	}
	if err := trialPublishRetentionLinks(s); err != nil {
		return err
	}
	if err := finishGenerationPolicies(prep.targetSite); err != nil {
		return err
	}
	ps, err := nativePreparePolicies(ctx, prep.targetSite)
	if err != nil {
		return err
	}
	for _, p := range ps {
		if err := installPolicy("/", p, 0); err != nil {
			return err
		}
	}
	gateway := upgradeUser{Name: gatewayAccount, UID: prep.targetSite.Gateway.UID, GID: prep.targetSite.Gateway.GID}
	if _, err := userCommand(ctx, gateway, generationPath(prep.targetSite)+"/open-habitat", "upgrade-view-addresses"); err != nil {
		return err
	}
	if err := n.n.activate(ctx); err != nil {
		return err
	}
	for _, u := range n.proof.Users {
		if !u.Admitted {
			continue
		}
		if _, err := nativeCommand(ctx, "/usr/bin/systemctl", append([]string{"start"}, listenerSockets(u.Name)...)...); err != nil {
			return err
		}
		if u.Daemon {
			if _, err := nativeCommand(ctx, "/usr/bin/systemctl", "start", "open-habitat-daemon@"+u.Name+".service"); err != nil {
				return err
			}
		}
	}
	return nil
}
