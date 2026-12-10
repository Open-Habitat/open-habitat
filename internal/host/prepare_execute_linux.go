//go:build linux

package host

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"time"

	policy "github.com/open-habitat/open-habitat"
	"github.com/open-habitat/open-habitat/internal/storagebaseline"
	"golang.org/x/sys/unix"
)

type prepareSources struct {
	inspect    inspectSources
	root       string
	home       string
	executable string
	probe      quotaProbeOps
	now        func() time.Time
	group      func(context.Context) (string, error)
}

func productionPrepareSources() prepareSources {
	exe, _ := os.Executable()
	return prepareSources{productionSources(), "/", "/home", exe, nativeQuotaProbeOps(), time.Now, procGroup}
}

type preparationProof struct {
	HomeUUID    string        `json:"home_uuid"`
	SiteID      string        `json:"site_id"`
	Binding     string        `json:"binding"`
	OperationID string        `json:"operation_id"`
	Probe       ProbeEvidence `json:"probe"`
	// NoUserQuota records a preparation that ran no quota probe because the
	// site declared none. Such a proof never satisfies a user-quota site.
	NoUserQuota bool `json:"no_user_quota,omitempty"`
}

// proves reports whether the proof covers this site's storage mode: the
// EDQUOT probe under user quotas, and no probe at all without them.
func (p preparationProof) proves(s Site) bool {
	if p.HomeUUID != s.Storage.HomeUUID || p.SiteID != s.SiteID || p.NoUserQuota == s.Storage.EnforceUserQuota {
		return false
	}
	if p.NoUserQuota {
		return p.Probe == ProbeEvidence{}
	}
	return p.Probe.EDQUOT && p.Probe.Cleaned && p.Probe.OperationID == p.OperationID
}

func prepare(ctx context.Context, req PrepareRequest, src prepareSources) (PrepareResult, error) {
	observe := func(ctx context.Context, path string) (Plan, error) {
		p, err := buildPlanMode(ctx, path, src.inspect, true)
		if err != nil {
			return p, err
		}
		s, err := loadSite(path, src.inspect.owner)
		if err != nil {
			return p, err
		}
		policies, err := src.policies(ctx, s)
		if err != nil {
			return p, err
		}
		token, err := policyObservation(src.root, policies, src.inspect.owner)
		if err != nil {
			return p, err
		}
		if src.root == "/" {
			group, e := procGroup(ctx)
			if e != nil {
				return p, e
			}
			token += "\x00proc-group:" + group
		}
		for i, c := range p.Checks {
			if c.Code == "operation.fence" && c.Status != "pass" && c.Reason == "recovery_required" {
				o, ev, e := prepareContinuation(ctx, s, src)
				if e != nil {
					return p, e
				}
				raw, _ := json.Marshal(struct {
					Operation Operation
					Probe     ProbeEvidence
				}{o, ev})
				token += "\x00continuation:" + string(raw)
				p.Checks[i] = Check{"operation.fence", "pass", "prepare_session_continuation_verified"}
			}
		}
		sum := sha256.Sum256([]byte(p.PlanID + "\x00" + token))
		p.PlanID = hex.EncodeToString(sum[:])
		p.Checks = append(p.Checks, Check{"preparation.policy", "pass", "policy_files_observed"})
		return p, nil
	}
	r, err := preflightPrepare(ctx, req, observe)
	if r.Plan.PlanID != "" {
		s, e := loadSite(req.SitePath, src.inspect.owner)
		if e != nil {
			return r, e
		}
		for _, p := range preparePolicies(s) {
			r.PolicyFiles = append(r.PolicyFiles, p.Path)
		}
	}
	if err != nil {
		return r, err
	}
	if src.root == "/" {
		if _, e := trustedFileDigest(src.executable); e != nil {
			return r, ErrTrust
		}
		var st unix.Stat_t
		if unix.Lstat(src.executable, &st) != nil || st.Mode&0111 != 0111 {
			return r, ErrTrust
		}
	}
	if req.DryRun {
		s, e := loadSite(req.SitePath, src.inspect.owner)
		if e != nil {
			return r, e
		}
		binding, e := preparationBinding(s, r.Plan.Inspection, src.inspect)
		if e != nil {
			return r, e
		}
		fd, e := openDir(src.inspect.journal, src.inspect.owner, true)
		if e == nil {
			l := &Lock{fd: fd, owner: src.inspect.owner, now: src.now}
			policies, e := src.policies(ctx, s)
			if e != nil {
				unix.Close(fd)
				return r, e
			}
			if _, ok := completedPreparation(ctx, l, s, binding, src.root, policies); ok {
				r.Would = []Action{}
				r.Plan.Actions = []Action{}
			}
			unix.Close(fd)
		} else if !errors.Is(e, os.ErrNotExist) {
			return r, e
		}
		return r, nil
	}
	// Creating the lock's trust root is the only pre-revalidation write. No
	// quota, policy, or operation intent is changed until approval matches again.
	if err = ensurePolicyDir(filepath.Dir(src.inspect.journal), src.inspect.owner); err != nil {
		return r, err
	}
	l, err := openOperationLock(ctx, src.inspect.journal, src.inspect.owner, src.now)
	if err != nil {
		return r, err
	}
	defer l.Close()
	files := r.PolicyFiles
	r, err = preflightPrepare(ctx, req, observe)
	r.PolicyFiles = files
	if err != nil {
		return r, err
	}
	s, err := loadSite(req.SitePath, src.inspect.owner)
	if err != nil {
		return r, err
	}
	inspection, err := inspect(ctx, req.SitePath, src.inspect)
	if err != nil {
		return r, err
	}
	if inspection.storageIdentity != r.Plan.storageIdentity {
		return r, ErrStalePlan
	}
	hostID, err := hostIdentity(src.inspect)
	if err != nil {
		return r, err
	}
	binding, err := preparationBinding(s, inspection, src.inspect)
	if err != nil {
		return r, err
	}
	policies, err := src.policies(ctx, s)
	if err != nil {
		return r, err
	}
	if prior, ok := completedPreparation(ctx, l, s, binding, src.root, policies); ok {
		r.Outcome = "no_change"
		r.Operation = &prior
		r.Would = []Action{}
		r.Plan.Actions = []Action{}
		return r, nil
	}
	if err = ctx.Err(); err != nil {
		return r, err
	}
	home, err := openDir(src.home, src.inspect.owner, false)
	if err != nil {
		return r, err
	}
	defer unix.Close(home)
	// Opening /home again must resolve to the same mount, not an overmount that
	// appeared since the approved observation. The native probe also pins it.
	if src.root == "/" {
		b, e := os.ReadFile(src.inspect.mountInfo)
		if e != nil {
			return r, ErrHomeMount
		}
		m, status, _ := homeFilesystemFor(s, b)
		if status != "pass" {
			return r, ErrHomeMount
		}
		var sx unix.Statx_t
		var st unix.Stat_t
		if unix.Fstat(home, &st) != nil || fmtDevice(st.Dev) != m.device || unix.Statx(home, "", unix.AT_EMPTY_PATH, unix.STATX_MNT_ID, &sx) != nil || sx.Mask&unix.STATX_MNT_ID == 0 || uintString(sx.Mnt_id) != m.id {
			return r, ErrUnstable
		}
	}
	// Revalidate once more after opening the pinned mount and loading execution
	// inputs. Those reads must not silently select a newer, unapproved target.
	if _, err = preflightPrepare(ctx, req, observe); err != nil {
		return r, err
	}
	var o Operation
	var ev ProbeEvidence
	_, fence := observeJournal(src.inspect.journal, src.inspect.owner)
	continuing := fence == "recovery_required"
	if continuing {
		o, ev, err = prepareContinuation(ctx, s, src)
	} else {
		o, err = l.Begin("prepare", r.Plan.PlanID, s.Release)
	}
	if err != nil {
		return r, err
	}
	r.Operation = &o
	r.Outcome = "incomplete"
	// Any error after Begin leaves a running fence. Cleanup is attempted by the
	// probe. Only verified session-restart intent may continue with fresh approval.
	if !continuing {
		if s.Storage.EnforceUserQuota {
			if req.Progress != nil {
				if err = req.Progress("quota_probe"); err != nil {
					return r, err
				}
			}
			o, ev, err = prepareQuotaProbe(ctx, l, o, home, src.executable, src.probe)
			r.Operation = &o
			if err != nil {
				return r, err
			}
		}
		next, err := l.Advance(o, "policy_installing", "running", "")
		if err != nil {
			return r, err
		}
		o = next
		r.Operation = &o
		if req.Progress != nil {
			if err = req.Progress("policy_installing"); err != nil {
				return r, err
			}
		}
	}
	// Establish the exemption before installing anything that names it. Stock
	// systemd-sysusers is conditional and is not a guaranteed boot-time replay.
	groupPolicy := policyFile{"/etc/sysusers.d/open-habitat-proc.conf", "g open-habitat-proc -\n"}
	if err = installPolicy(src.root, groupPolicy, src.inspect.owner); err != nil {
		return r, err
	}
	if src.root == "/" {
		if err = ensureProcGroup(ctx); err != nil {
			return r, err
		}
		policies, err = nativePreparePolicies(ctx, s)
		if err != nil {
			return r, err
		}
	}
	for _, p := range policies {
		if err = ctx.Err(); err != nil {
			return r, err
		}
		if err = installPolicy(src.root, p, src.inspect.owner); err != nil {
			return r, err
		}
	}
	if !policiesMatch(src.root, policies, src.inspect.owner) {
		return r, ErrRecovery
	}
	{
		next, err := l.Advance(o, "session_restarting", "running", "")
		if err != nil {
			return r, err
		}
		o = next
		r.Operation = &o
		if req.Progress != nil {
			if err = req.Progress("session_restarting"); err != nil {
				return r, err
			}
		}
		if src.root == "/" {
			if err = restartSessionPolicy(ctx); err != nil {
				return r, err
			}
		}
	}
	// Reobserve storage and boot after writes. A completed preparation is not
	// installation readiness and does not certify a subsequent boot.
	after, err := inspect(ctx, req.SitePath, src.inspect)
	if err != nil {
		return r, err
	}
	afterHost, err := hostIdentity(src.inspect)
	if err != nil {
		return r, err
	}
	afterSite, e := loadSite(req.SitePath, src.inspect.owner)
	if e != nil {
		return r, e
	}
	beforeSite, _ := json.Marshal(s)
	currentSite, _ := json.Marshal(afterSite)
	if string(beforeSite) != string(currentSite) || afterHost != hostID || after.storageIdentity != inspection.storageIdentity {
		return r, ErrUnstable
	}
	for _, c := range after.Checks {
		if (c.Code == "storage.home" || c.Code == "storage.quota_format" || c.Code == "storage.enforcement") && c.Status != "pass" {
			return r, ErrQuotaEnforcement
		}
	}
	if err = ctx.Err(); err != nil {
		return r, err
	}
	proof, _ := json.Marshal(preparationProof{HomeUUID: s.Storage.HomeUUID, SiteID: s.SiteID, Binding: binding, OperationID: o.ID, Probe: ev, NoUserQuota: !s.Storage.EnforceUserQuota})
	if err = replacePrivateAt(l.fd, o.ID+"-preparation.json", proof); err != nil {
		return r, err
	}
	next, err := l.Advance(o, "completed", "completed", "")
	if err != nil {
		return r, err
	}
	o = next
	r.Operation = &o
	r.Outcome = "prepared"
	r.Would = []Action{}
	return r, nil
}
func completedPreparation(ctx context.Context, l *Lock, s Site, binding, root string, policies []policyFile) (Operation, bool) {
	var o Operation
	if root == "/" {
		group, e := procGroup(ctx)
		if e != nil || group == "absent" || sessionPolicyReady(ctx) != nil {
			return o, false
		}
	}
	b, err := readPrivateAt(l.fd, "active.json", l.owner)
	if err != nil || decodeOperation(b, &o) != nil || o.Kind != "prepare" || o.Status != "completed" || l.matchReceipt(o) != nil {
		return o, false
	}
	b, err = readPrivateAt(l.fd, o.ID+"-preparation.json", l.owner)
	var p preparationProof
	if err != nil || strictJSON(b) != nil || json.Unmarshal(b, &p) != nil || p.Binding != binding || p.OperationID != o.ID || !p.proves(s) {
		return o, false
	}
	return o, policiesMatch(root, policies, l.owner)
}

// Policies are published before approved session-policy restarts. Socket
// instance restoration remains exclusively in the broker.
type policyFile struct{ Path, Content string }

func preparePolicies(s Site) []policyFile {
	storage := storagebaseline.PolicyBytes(s.Storage.HomeUUID, s.Storage.EnforceUserQuota)
	return []policyFile{
		{"/etc/open-habitat/storage-policy.json", string(storage)},
		{"/etc/tmpfiles.d/open-habitat.conf", policy.Tmpfiles},
		{"/etc/sysusers.d/open-habitat-proc.conf", "g open-habitat-proc -\n"},
		{"/etc/systemd/system/open-habitat-proc.service", policy.ProcService},
		{"/etc/systemd/system/open-habitat-storage.service", policy.StorageService},
		{"/etc/systemd/system/open-habitat-binding@.service", policy.BindingService},
		{"/etc/systemd/system/open-habitat-broker.socket", policy.BrokerSocket},
		{"/etc/systemd/system/open-habitat-broker.service", policy.BrokerService},
		{"/etc/systemd/system/open-habitat-daemon@.socket", policy.DaemonSocket},
		{"/etc/systemd/system/open-habitat-agent@.socket", policy.AgentSocket},
		{"/etc/systemd/system/open-habitat-guest@.socket", policy.GuestSocket},
		{"/etc/systemd/system/open-habitat-secrets@.socket", policy.SecretsSocket},
		{"/etc/systemd/system/open-habitat-secrets@.service", policy.SecretsService},
		{"/etc/systemd/system/open-habitat-secrets-use@.socket", policy.SecretsUseSocket},
		{"/etc/systemd/system/systemd-logind.service.d/open-habitat-proc.conf", policy.LogindDropIn},
		{"/etc/systemd/system/polkit.service.d/open-habitat-proc.conf", policy.PolkitDropIn},
	}
}
func policyPath(root, path string) string { return filepath.Join(root, path) }
func ensurePolicyDir(path string, owner uint32) error {
	fd, err := openDir(path, owner, false)
	if err == nil {
		unix.Close(fd)
		return nil
	}
	if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if err = ensurePolicyDir(filepath.Dir(path), owner); err != nil {
		return err
	}
	parent, err := openDir(filepath.Dir(path), owner, false)
	if err != nil {
		return err
	}
	defer unix.Close(parent)
	err = unix.Mkdirat(parent, filepath.Base(path), 0755)
	created := err == nil
	if err != nil && err != unix.EEXIST {
		return err
	}
	fd, err = openDir(path, owner, false)
	if err != nil {
		return err
	}
	defer unix.Close(fd)
	// Public policy/generation ancestors must remain traversable even when
	// deliberate root maintenance uses umask 077. Never widen an existing
	// parent: secret/state callers retain their separately chosen privacy.
	if created {
		if err = unix.Fchmod(fd, 0755); err != nil {
			return err
		}
		if err = unix.Fsync(fd); err != nil {
			return err
		}
	}
	if unix.Fsync(parent) != nil {
		return ErrRecovery
	}
	return nil
}

type policySnapshot struct {
	Content string
	Mode    uint32
}

func policyBytes(root string, p policyFile, owner uint32) (policySnapshot, error) {
	fd, err := openDir(filepath.Dir(policyPath(root, p.Path)), owner, false)
	if err != nil {
		return policySnapshot{}, err
	}
	defer unix.Close(fd)
	f, err := unix.Openat(fd, filepath.Base(p.Path), unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if err != nil {
		return policySnapshot{}, err
	}
	file := os.NewFile(uintptr(f), "policy")
	defer file.Close()
	var st unix.Stat_t
	if unix.Fstat(f, &st) != nil || st.Uid != owner || st.Mode&0022 != 0 || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Nlink != 1 || st.Size > MaxSiteBytes {
		return policySnapshot{}, ErrTrust
	}
	b, e := io.ReadAll(io.LimitReader(file, MaxSiteBytes+1))
	return policySnapshot{string(b), st.Mode & 0777}, e
}
func policyObservation(root string, ps []policyFile, owner uint32) (string, error) {
	var state []any
	for _, p := range ps {
		b, err := policyBytes(root, p, owner)
		if err != nil && !errors.Is(err, os.ErrNotExist) {
			return "", err
		}
		if err != nil {
			state = append(state, "absent")
		} else {
			state = append(state, b)
		}
		stage, stageErr := policyBytes(root, policyFile{Path: p.Path + ".next"}, owner)
		if stageErr != nil && !errors.Is(stageErr, os.ErrNotExist) {
			return "", stageErr
		}
		if stageErr != nil {
			state = append(state, "absent")
		} else {
			state = append(state, stage)
		}
		state = append(state, p.Path, p.Content)
	}
	b, _ := json.Marshal(state)
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:]), nil
}
func policiesMatch(root string, ps []policyFile, owner uint32) bool {
	for _, p := range ps {
		b, e := policyBytes(root, p, owner)
		if e != nil || b.Content != p.Content || b.Mode != 0644 {
			return false
		}
	}
	return true
}
func installPolicy(root string, p policyFile, owner uint32) error {
	path := policyPath(root, p.Path)
	if err := ensurePolicyDir(filepath.Dir(path), owner); err != nil {
		return err
	}
	// Revalidate the target at write time; never follow a symlink or replace a
	// foreign-owned/writable policy, even after a previously valid preview.
	if _, err := policyBytes(root, p, owner); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	fd, err := openDir(filepath.Dir(path), owner, false)
	if err != nil {
		return err
	}
	defer unix.Close(fd)
	staged, e := policyBytes(root, policyFile{Path: p.Path + ".next"}, owner)
	if e == nil {
		// Only a complete same-input unpublished policy is resumable. Never
		// overwrite an unknown/partial stage or a native identity record.
		if staged.Content != p.Content || staged.Mode != 0644 {
			return ErrRecovery
		}
		if e = unix.Renameat(fd, filepath.Base(path)+".next", fd, filepath.Base(path)); e != nil {
			return e
		}
		return unix.Fsync(fd)
	}
	if !errors.Is(e, os.ErrNotExist) {
		return e
	}
	return replaceAtMode(fd, filepath.Base(path), []byte(p.Content), 0644)
}

func uintString(n uint64) string { return strconv.FormatUint(n, 10) }

func preparationBinding(s Site, inspection Inspection, src inspectSources) (string, error) {
	hostID, err := hostIdentity(src)
	if err != nil {
		return "", err
	}
	raw, _ := json.Marshal(struct {
		Site          Site
		Host, Storage string
	}{s, hostID, inspection.storageIdentity})
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:]), nil
}
