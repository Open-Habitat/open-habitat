//go:build linux

package provision

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/storagequota"
	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

// ExecutorIdentity is a value snapshot of the authorized root-owned binding.
// Its fields cannot be changed by an injected executor; the provider is fixed
// by the validated broker protocol, the ID comes from the authenticated gateway request or committed
// ledger, and the name/UID are assigned by the writer, never the browser.
// It is not an independent attestation of the remote GitHub user.
type ExecutorIdentity struct {
	provider string
	id       string
	username string
	uid      uint32
	// companionUID is the recorded secrets companion, 0 when none is.
	companionUID uint32
}

func (i ExecutorIdentity) Provider() string { return i.provider }

// person reports whether the identity names a valid subject under its own
// provider, which is what the daemon's configuration is written from.
func (i ExecutorIdentity) person() bool {
	return i.provider != "" && subject.Provider(i.id) == i.provider
}
func (i ExecutorIdentity) ID() string       { return i.id }
func (i ExecutorIdentity) Username() string { return i.username }
func (i ExecutorIdentity) UID() uint32      { return i.uid }

// CompanionUID is the recorded secrets companion's UID, 0 when none is.
func (i ExecutorIdentity) CompanionUID() uint32 { return i.companionUID }

// HostExecutor is deliberately not implemented by this package. Available must
// inspect NSS (user AND group), home, socket, config and unit instance for both
// the name and UID/GID; Verify must check the committed account's NSS identity,
// home, socket ACL, config and unit, without repairing any of them. Operators
// must reserve the configured UID range from independent account creation.
// Each Step must perform only its named operation, and fail on existing state.
// Step and Verify receive the same authorized subject as the journal/ledger;
// Verify on an existing binding uses the committed ID even after login rename.
// An injected executor must honor ctx while waiting and between irreversible
// steps. Cancellation cannot undo a host syscall already in progress; an
// interrupted mutation may leave its journal for operator reconciliation.
type HostExecutor interface {
	// NameAvailable answers whether nothing on the host holds the account
	// name, whatever the UID; Available answers for one name and UID pair.
	NameAvailable(context.Context, string) (bool, error)
	Available(context.Context, string, uint32) (bool, error)
	Step(context.Context, string, ExecutorIdentity) error
	Verify(context.Context, ExecutorIdentity) error
	// Ready is called only by ensure, outside the ledger lock: the systemd
	// pre-start policy takes the same lock and must observe a committed binding.
	Ready(context.Context, ExecutorIdentity) error
	RouteReady(context.Context, ExecutorIdentity) error
	// EnableLinger targets only a committed binding, never a provisioning step.
	EnableLinger(context.Context, ExecutorIdentity) error
	// SyncAtBoot and StartDaemon are called only by the broker's restore,
	// after the committed binding's socket is active: the first reports
	// whether the person's integrations boot signal is present, without
	// following links or reading inside it, and the second starts that
	// person's daemon service and nothing else.
	SyncAtBoot(context.Context, ExecutorIdentity) (bool, error)
	StartDaemon(context.Context, ExecutorIdentity) error
	// StopListeners is called only for a committed binding whose admission
	// was withdrawn, after the withdrawal is committed: it stops that
	// person's daemon service and both sockets, starts nothing, and reports
	// an error unless all three are inactive afterwards.
	StopListeners(context.Context, ExecutorIdentity) error
}

var phases = []string{"account", "home", "config", "socket", "unit", "quota"}

// QuotaOperations are the kernel's quota records. Charged reads what the
// kernel charges a UID in bytes and inodes, limit or not; Clear ends a
// record that charges nothing. Both serve a person's removal and the
// allocator's proof that a returned UID owns nothing (ADR 0037).
type QuotaOperations interface {
	Read(uint32) (storagequota.Quota, error)
	Set(uint32, uint64) error
	Charged(uint32) (uint64, uint64, error)
	Clear(uint32) error
}
type nativeQuota struct{}

func (nativeQuota) Read(uid uint32) (storagequota.Quota, error) { return storagequota.Read(uid) }
func (nativeQuota) Set(uid uint32, limit uint64) error          { return storagequota.Set(uid, limit) }
func (nativeQuota) Charged(uid uint32) (uint64, uint64, error)  { return storagequota.Charged(uid) }
func (nativeQuota) Clear(uid uint32) error                      { return storagequota.Clear(uid) }

type journal struct {
	Version    int    `json:"version"`
	ID         string `json:"id"`
	Username   string `json:"username"`
	UID        uint32 `json:"uid"`
	Phase      string `json:"phase"`
	Epoch      uint64 `json:"epoch"`
	Generation uint64 `json:"generation"`
}
type head struct {
	Version    int    `json:"version"`
	Epoch      uint64 `json:"epoch"`
	Generation uint64 `json:"generation"`
}

// Writer is inert without a separately reviewed executor and service wiring.
// NewWriter requires an explicit server-selected UID/GID range. The unexported
// owner override below exists solely for hermetic tests; production requires root.
type Writer struct {
	Dir            string
	UIDMin, UIDMax uint32
	Executor       HostExecutor
	Quota          QuotaOperations
	QuotaEnabled   func() error
	Capacity       func() (storagequota.Filesystem, error)
	// NoUserQuota is root's installed storage policy without per-user limits:
	// accounts get no quota, none is checked, and quota reads report that
	// limits are not in use. Production sets it only from the policy file
	// preparation wrote; the zero value is the user-quota installation.
	NoUserQuota bool
	// AdmitAny is an explicit root-only test-installation policy. The gateway
	// must enforce signed Access assertions before the operator enables it.
	AdmitAny bool
	// GuardEvent is root-local diagnostic output, never included in a reply.
	// Only internally selected fixed literals are passed to it.
	GuardEvent func(string)
	// StartupSkip names a committed account whose binding startup did not
	// verify, with the fixed stage that refused it. The account name is the
	// committed one; host errors and paths are never passed.
	StartupSkip func(user, stage string)
	// LingerEvent reports only the committed username and success, not host errors.
	LingerEvent func(string, bool)
	// CompanionEvent reports a companion socket start by committed username
	// and success only (ADR 0040).
	CompanionEvent func(string, bool)
	// Published is called only after the binding and head are durable. It is
	// diagnostic only and must not affect the result of an ensure.
	Published func(string)
	// Now stamps runtime admission and integration changes; nil is the
	// system clock.
	Now func() time.Time
	// IntegrationsFile and HostLock override the production integrations
	// file and host operation lock directory in hermetic tests only.
	IntegrationsFile, HostLock string
	// LiveLimitsFile overrides the production live-limits file in hermetic
	// tests only.
	LiveLimitsFile string
	// IntegrationEvent reports a committed integration write: the operation,
	// provider and actor, never a field value.
	IntegrationEvent func(operation, provider, actor string)
	// StopEvent reports each revoked binding's listener stop: the
	// committed username and whether all its units are inactive.
	StopEvent func(string, bool)
	// LockEvent reports a withdrawal's closing out of the host (locked
	// true) or an admission's reopening (locked false), and whether it
	// finished.
	LockEvent func(user string, locked, ok bool)
	// RemovalHost performs the host side of a person's removal (ADR 0037);
	// nil refuses removal. RemovalEvent reports each removal stage: the
	// subject, committed username, stage, outcome and fixed reason.
	RemovalHost  RemovalExecutor
	RemovalEvent func(id, user, stage, outcome, reason string)
	// UpgradeFenced reports a host upgrade in progress (its fence marker
	// present or unreadable). A removal changes the admission and ledger an
	// upgrade requires preserved, so none starts or advances while it holds;
	// the hourly sweep after the upgrade's acceptance takes them up again.
	// nil is never fenced (tests and hosts without upgrades).
	UpgradeFenced func() bool
	owner         uint32
	activation    *activationState
	removal       *removalState
}

// A single broker serializes activations, including login ensures. An
// uncertain submitted systemd job fences later starts until an operator has
// investigated the unit state; an expired exchange never clears that fence.
type activationState struct {
	slot      chan struct{}
	uncertain bool // accessed only while holding slot
}

func NewWriter(dir string, min, max uint32, executor HostExecutor) Writer {
	return Writer{Dir: dir, UIDMin: min, UIDMax: max, Executor: executor, Quota: nativeQuota{}, QuotaEnabled: storagequota.Enabled, Capacity: storagequota.Capacity, activation: &activationState{slot: make(chan struct{}, 1)}, removal: newRemovalState()}
}
func failure(f Failure) Reply { return Reply{Version: 1, Failure: f} }

// lockedDir checks each directory component and takes an exclusive advisory
// lock on the private state directory inode. Every admission/ledger writer
// must take this same lock.
func lockedDir(ctx context.Context, path string, owner uint32) (int, error) {
	if err := ctx.Err(); err != nil {
		return -1, err
	}
	if !filepath.IsAbs(path) || filepath.Clean(path) != path || path == "/" {
		return -1, ErrInvalid
	}
	fd, e := unix.Open("/", unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if e != nil {
		return -1, e
	}
	for _, p := range strings.Split(strings.TrimPrefix(path, "/"), "/") {
		if p == "" || p == "." || p == ".." {
			unix.Close(fd)
			return -1, ErrInvalid
		}
		n, err := unix.Openat(fd, p, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
		unix.Close(fd)
		if err != nil {
			return -1, ErrInvalid
		}
		fd = n
		var st unix.Stat_t
		if unix.Fstat(fd, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || (st.Uid != 0 && st.Uid != owner) || st.Mode&0022 != 0 {
			unix.Close(fd)
			return -1, ErrInvalid
		}
	}
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Uid != owner || st.Mode&0077 != 0 {
		unix.Close(fd)
		return -1, ErrInvalid
	}
	// Nonblocking flock keeps cancellation and the exchange deadline effective.
	for {
		if err := ctx.Err(); err != nil {
			unix.Close(fd)
			return -1, err
		}
		err := unix.Flock(fd, unix.LOCK_EX|unix.LOCK_NB)
		if err == nil {
			if err = ctx.Err(); err == nil {
				return fd, nil
			}
			unix.Flock(fd, unix.LOCK_UN)
			unix.Close(fd)
			return -1, err
		}
		if err != unix.EWOULDBLOCK && err != unix.EAGAIN {
			unix.Close(fd)
			return -1, err
		}
		select {
		case <-ctx.Done():
			unix.Close(fd)
			return -1, ctx.Err()
		case <-time.After(10 * time.Millisecond):
		}
	}
}
func readAt(fd int, name string, owner uint32) ([]byte, error) {
	f, e := unix.Openat(fd, name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if e != nil {
		return nil, ErrInvalid
	}
	defer unix.Close(f)
	var st unix.Stat_t
	if unix.Fstat(f, &st) != nil || st.Uid != owner || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0077 != 0 || st.Nlink != 1 || st.Size < 1 || st.Size > fileLimit(name) {
		return nil, ErrInvalid
	}
	b := make([]byte, st.Size)
	off := 0
	for off < len(b) {
		n, e := unix.Read(f, b[off:])
		if e != nil || n <= 0 {
			return nil, ErrInvalid
		}
		off += n
	}
	return b, nil
}
func absent(fd int, name string) bool {
	var st unix.Stat_t
	return unix.Fstatat(fd, name, &st, unix.AT_SYMLINK_NOFOLLOW) == unix.ENOENT
}
func durable(fd int) error { return unix.Fsync(fd) }
func writeNew(fd int, name string, b []byte) error {
	if len(b) == 0 || int64(len(b)) > fileLimit(name) {
		return ErrInvalid
	}
	f, e := unix.Openat(fd, name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if e != nil {
		return ErrInvalid
	}
	file := os.NewFile(uintptr(f), name)
	n, e := file.Write(b)
	if e == nil && n != len(b) {
		e = io.ErrShortWrite
	}
	if e == nil {
		e = file.Sync()
	}
	if closeErr := file.Close(); e == nil {
		e = closeErr
	}
	if e != nil {
		return e
	}
	return durable(fd)
}

// replace writes a unique fixed staging name. Any interrupted staging file
// blocks subsequent operations; only an operator may reconcile it.
func replace(fd int, name string, b []byte) error {
	next := name + ".next"
	if err := writeNew(fd, next, b); err != nil {
		return err
	}
	if err := unix.Renameat(fd, next, fd, name); err != nil {
		return err
	}
	return durable(fd)
}
func marshal(v any) []byte { b, _ := json.Marshal(v); return b }
func stateAt(ctx context.Context, fd int, owner uint32) (allowFile, ledgerFile, []byte, []byte, error) {
	var a allowFile
	var l ledgerFile
	// Reuse the strict parser without reopening a possibly replaced directory:
	// parse via the same validation rules below.
	if err := ctx.Err(); err != nil {
		return a, l, nil, nil, err
	}
	ab, e := readAt(fd, "allowlist.json", owner)
	if e != nil {
		return a, l, nil, nil, e
	}
	if err := ctx.Err(); err != nil {
		return a, l, nil, nil, err
	}
	lb, e := readAt(fd, "bindings.json", owner)
	if e != nil {
		return a, l, nil, nil, e
	}
	ar, e := objectSized(ab, maxAllowlist, allowFields...)
	if e != nil {
		return a, l, nil, nil, e
	}
	if e = validRuntime(ar["runtime"]); e != nil {
		return a, l, nil, nil, e
	}
	if e = validTeams(ar["teams"], ar["members"]); e != nil {
		return a, l, nil, nil, e
	}
	if e = validRevoked(ar["revoked"]); e != nil {
		return a, l, nil, nil, e
	}
	if e = validRemovals(ar["removals"]); e != nil {
		return a, l, nil, nil, e
	}
	if e = validLink(ar["link"]); e != nil {
		return a, l, nil, nil, e
	}
	lr, e := objectSized(lb, maxBindings, "version", "generation", "bindings")
	if e != nil {
		return a, l, nil, nil, e
	}
	if json.Unmarshal(ab, &a) != nil || json.Unmarshal(lb, &l) != nil || a.Version != 1 || l.Version != 1 || a.Epoch == 0 || l.Generation == 0 {
		return a, l, nil, nil, ErrInvalid
	}
	aa, e := checkArray(ar["ids"], "ids")
	if e != nil {
		return a, l, nil, nil, e
	}
	bb, e := checkArray(lr["bindings"], "bindings")
	if e != nil {
		return a, l, nil, nil, e
	}
	ids := map[string]bool{}
	alts := map[string]bool{}
	for _, raw := range aa {
		var x allowed
		if decode(raw, &x, "id", "alternate") != nil || !subjectID(x.ID) || ids[x.ID] || x.Alternate != "" && (!githubSubject(x.ID) || !username(x.Alternate) || alts[x.Alternate]) {
			return a, l, nil, nil, ErrInvalid
		}
		ids[x.ID] = true
		if x.Alternate != "" {
			alts[x.Alternate] = true
		}
	}
	if validBindings(bb, l) != nil {
		return a, l, nil, nil, ErrInvalid
	}
	return a, l, ab, lb, nil
}
func (w Writer) valid() bool {
	return w.Executor != nil && w.activation != nil && w.Quota != nil && w.QuotaEnabled != nil && w.Capacity != nil && w.UIDMin >= 1000 && w.UIDMax >= w.UIDMin && w.UIDMax-w.UIDMin <= 4095
}

// Handle serializes every authorize and ensure. A pending journal or interrupted
// staging write denies ALL routes, including previously committed bindings.
// Broker callers must pass the per-exchange context through without replacing it.
func (w Writer) Handle(ctx context.Context, r Request) Reply {
	// Authorize remains a read-only, short-deadline check. Ensure may start
	// a socket, but only after the durable publish and release of the ledger
	// lock (the native pre-start gate itself takes that lock).
	if r.Operation == OpStopRevoked {
		return w.handleStopRevoked(ctx)
	}
	if removalOperation(r.Operation) {
		return w.handleRemoval(ctx, r)
	}
	if accessOperation(r.Operation) {
		reply := w.handleAccess(ctx, r)
		// A committed or repeated withdrawal of a bound person then stops
		// their listeners, after the ledger lock is released. Until that
		// succeeds the reply is unavailable, which the gateway treats as
		// uncertain and keeps its deny; repeating the withdrawal, or the
		// broker's next start, repeats only the stop.
		if r.Operation == "withdraw" && r.ID != "" && reply.Failure == "" && reply.Access != nil && len(reply.Access.Rows) == 1 && reply.Access.Rows[0].State == StateWithdrawn {
			if _, err := w.stopRevoked(ctx, r.ID, w.stopReport); err != nil {
				return failure(StateUnavailable)
			}
			// Unless the administrator kept the account, the withdrawal
			// closes the person out of the host too, so that nothing they
			// left running keeps working. An unreachable host step is as
			// uncertain as a failed stop: repeating repeats only the steps.
			if !r.KeepAccount && w.lockRevoked(ctx, r.ID) != nil {
				return failure(StateUnavailable)
			}
		}
		// An admission, whether a restore or a first admission, returns the
		// account to use: whatever a withdrawal locked is unlocked.
		if r.Operation == "admit" && reply.Failure == "" && reply.Access != nil && len(reply.Access.Rows) == 1 && reply.Access.Rows[0].State == StateJoined {
			if w.unlockAdmitted(ctx, r.ID) != nil {
				return failure(StateUnavailable)
			}
		}
		return reply
	}
	if r.Operation == OpSiteRulesList || r.Operation == OpSiteRuleEdit {
		return w.handleSiteRuleAdmin(ctx, r)
	}
	if r.Operation == OpSiteTextSet {
		return w.handleSiteText(ctx, r)
	}
	if integrationOperation(r.Operation) {
		return w.handleIntegrations(ctx, r)
	}
	if liveOperation(r.Operation) {
		return w.handleLiveLimits(ctx, r)
	}
	// A redeemed setup grant commits a binding and starts nothing: the
	// owner's sign-in that follows is an ensure like anyone's.
	if inviteOperation(r.Operation) {
		return w.handleInvite(ctx, r)
	}
	if grantOperation(r.Operation) {
		return w.handleGrant(ctx, r)
	}
	if r.Operation != "ensure" && r.Operation != OpEnsureExisting {
		return w.handleLocked(ctx, r)
	}
	result := w.handleLocked(ctx, r)
	if ctx.Err() != nil {
		return failure(StateUnavailable)
	}
	if result.Route == nil {
		return result
	}
	identity := ExecutorIdentity{provider: r.Provider, id: r.ID, username: result.Route.Username, uid: result.Route.UID}
	// A person root admits again through site.json comes back with a locked
	// account if a withdrawal locked it; their sign-in is the occasion to
	// unlock it. Best effort: an account that was never locked is a no-op,
	// and a lookup that fails must not refuse the sign-in.
	_ = w.unlockAdmitted(ctx, r.ID)
	if w.activate(ctx, identity) != nil {
		// No token has crossed the boundary. Keep the committed binding and
		// require another explicit ensure; never retry an OAuth handoff.
		return failure(StateUnavailable)
	}
	// Recheck the complete policy and binding under lock after activation.
	// Never return a route based on a stale pre-start allowlist snapshot.
	checked := w.handleLocked(ctx, Request{Version: 1, Operation: "authorize", Provider: r.Provider, ID: r.ID})
	if checked.Route == nil || checked.Route.UID != result.Route.UID || checked.Route.Username != result.Route.Username || checked.Generation < result.Generation || checked.Epoch != result.Epoch {
		return failure(StateUnavailable)
	}
	w.enableLinger(ctx, identity)
	// The person's secrets companion is created and started off the
	// sign-in's path, with its own bound: it never delays, fails or
	// changes the route this ensure returns (ADR 0040).
	if _, ok := w.Executor.(companionHost); ok {
		go func(id string) {
			bounded, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*time.Minute)
			defer cancel()
			w.startCompanions(bounded, id, nil)
		}(r.ID)
	}
	// Only the call that committed the binding reports it. A failed
	// activation above already returned without it, so the plan it gates
	// is never replayed by a later ensure.
	checked.Created = result.Created
	return checked
}

// activate waits outside the ledger lock. Cancellation while waiting cannot
// submit a systemd job; cancellation after submission is reported by Ready as
// uncertain and latches the broker closed to further activation attempts.
func (w Writer) activate(ctx context.Context, identity ExecutorIdentity) error {
	if ctx == nil || w.activation == nil {
		return ErrInvalid
	}
	select {
	case w.activation.slot <- struct{}{}:
		defer func() { <-w.activation.slot }()
	case <-ctx.Done():
		return ctx.Err()
	}
	if ctx.Err() != nil || w.activation.uncertain {
		return ErrInvalid
	}
	err := w.Executor.Ready(ctx, identity)
	if errors.Is(err, errActivationUncertain) {
		w.activation.uncertain = true
		if w.GuardEvent != nil {
			w.GuardEvent("activation_uncertain")
		}
	}
	return err
}

func (w Writer) handleLocked(ctx context.Context, r Request) Reply {
	if ctx == nil || !w.valid() {
		return failure(StateUnavailable)
	}
	if _, e := EncodeRequest(r); e != nil {
		return failure(Invalid)
	}
	fd, e := lockedDir(ctx, w.Dir, w.owner)
	if e != nil {
		return failure(StateUnavailable)
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	if ctx.Err() != nil {
		return failure(StateUnavailable)
	}
	for _, n := range []string{"pending.json", "pending.json.next", "bindings.json.next", "head.json.next", "allowlist.json.next"} {
		if !absent(fd, n) {
			return failure(StateUnavailable)
		}
	}
	a, l, ab, lb, e := stateAt(ctx, fd, w.owner)
	if e != nil {
		return failure(StateUnavailable)
	}
	if ctx.Err() != nil {
		return failure(StateUnavailable)
	}
	hb, e := readAt(fd, "head.json", w.owner)
	if e != nil {
		return failure(StateUnavailable)
	}
	var h head
	if decode(hb, &h, "version", "epoch", "generation") != nil || h.Version != 1 || h.Epoch == 0 || h.Generation == 0 || a.Epoch < h.Epoch || l.Generation != h.Generation {
		return failure(StateUnavailable)
	}
	if ctx.Err() != nil {
		return failure(StateUnavailable)
	}
	// Record the highest observed epoch before any route or mutation. Rollbacks
	// below this watermark are rejected even after restart.
	if a.Epoch > h.Epoch {
		h.Epoch = a.Epoch
		if replace(fd, "head.json", marshal(h)) != nil {
			return failure(StateUnavailable)
		}
	}
	if r.Operation == OpSessionRecheck {
		reply := a.recheckSession(l, r.ID, w.AdmitAny, w.UIDMin, w.UIDMax)
		if !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
			return failure(StateUnavailable)
		}
		return reply
	}
	if r.Operation == OpQuotaFilesystem {
		if ctx.Err() != nil {
			return failure(StateUnavailable)
		}
		fs, err := w.Capacity()
		if err != nil || fs.Capacity == 0 || fs.Free > fs.Capacity || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
			return failure(StateUnavailable)
		}
		return Reply{Version: 1, Filesystem: &FilesystemReply{CapacityBytes: fs.Capacity, FreeBytes: fs.Free}}
	}
	if r.Operation == "quota_list" {
		offset := 0
		if r.Candidate != "" {
			offset, _ = strconv.Atoi(r.Candidate)
		}
		if offset > len(l.Bindings) {
			return failure(Invalid)
		}
		fs, err := w.Capacity()
		if err != nil || fs.Capacity == 0 || fs.Free > fs.Capacity || !w.NoUserQuota && w.QuotaEnabled() != nil {
			return failure(StateUnavailable)
		}
		if w.NoUserQuota {
			// No per-user rows exist to page: only the shared filesystem.
			if offset != 0 || ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
				return failure(StateUnavailable)
			}
			return Reply{Version: 1, Quotas: &QuotaPage{Rows: []QuotaRow{}, CapacityBytes: fs.Capacity, FreeBytes: fs.Free, NotInUse: true}, Generation: l.Generation, Epoch: a.Epoch}
		}
		end := offset + QuotaPageSize
		if end > len(l.Bindings) {
			end = len(l.Bindings)
		}
		page := &QuotaPage{Rows: make([]QuotaRow, 0, end-offset), CapacityBytes: fs.Capacity, FreeBytes: fs.Free}
		// Bound subprocess fan-out rather than paying each account's unit latency
		// serially. The ledger stays locked until all observations finish.
		verified := make([]bool, end-offset)
		var workers sync.WaitGroup
		jobs := make(chan int)
		for worker := 0; worker < 8; worker++ {
			workers.Add(1)
			go func() {
				defer workers.Done()
				for index := range jobs {
					b := l.Bindings[offset+index]
					// A binding under removal is not verified: its account
					// and home may already be partly gone.
					if ctx.Err() == nil && b.UID >= w.UIDMin && b.UID <= w.UIDMax && a.removal(b.ID) == nil {
						verified[index] = w.Executor.Verify(ctx, b.identity()) == nil
					}
				}
			}()
		}
		for i := range verified {
			jobs <- i
		}
		close(jobs)
		workers.Wait()
		for index, b := range l.Bindings[offset:end] {
			if ctx.Err() != nil {
				return failure(StateUnavailable)
			}
			if e := a.removal(b.ID); e != nil && e.UID == b.UID && b.UID >= w.UIDMin && b.UID <= w.UIDMax {
				page.Rows = append(page.Rows, w.removalQuotaRow(b, *e))
				continue
			}
			row := QuotaRow{BoundUser: BoundUser{ID: b.ID, Username: b.Username}, Unavailable: true}
			if verified[index] {
				if q, err := w.Quota.Read(b.UID); err == nil && validLimit(q.Limit) {
					row.UsageBytes, row.LimitBytes, row.Unavailable = q.Usage, q.Limit, false
				}
			}
			page.Rows = append(page.Rows, row)
		}

		if ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
			return failure(StateUnavailable)
		}
		result := Reply{Version: 1, Quotas: page, Generation: l.Generation, Epoch: a.Epoch}
		if end < len(l.Bindings) {
			result.Next = strconv.Itoa(end)
		}
		if _, err := EncodeReply(result); err != nil {
			return failure(StateUnavailable)
		}
		return result
	}

	if r.Operation == "list" || r.Operation == "lookup" || r.Operation == "list_census" {
		offset := 0
		if r.Operation != "lookup" && r.Candidate != "" {
			offset, _ = strconv.Atoi(r.Candidate)
		}
		if offset > len(l.Bindings) {
			return failure(Invalid)
		}
		users := make([]BoundUser, 0)
		next := ""
		if r.Operation != "lookup" {
			limit := 30
			if r.Operation == "list_census" {
				limit = 20 // private rows also carry the numeric UID
			}
			end := offset + limit
			if end > len(l.Bindings) {
				end = len(l.Bindings)
			}
			for _, b := range l.Bindings[offset:end] {
				u := BoundUser{ID: b.ID, Username: b.Username}
				if r.Operation == "list_census" {
					u.UID = b.UID
				}
				users = append(users, u)
			}
			if end < len(l.Bindings) {
				next = strconv.Itoa(end)
			}
		} else {
			for _, b := range l.Bindings {
				if b.ID == r.ID {
					users = append(users, BoundUser{ID: b.ID, Username: b.Username})
					break
				}
			}
			if len(users) == 0 {
				return failure(Denied)
			}
		}
		result := Reply{Version: 1, Users: &users, Next: next, Generation: l.Generation, Epoch: a.Epoch}
		if _, err := EncodeReply(result); err != nil {
			return failure(StateUnavailable)
		}
		return result
	}
	var entry *allowed
	for i := range a.IDs {
		if a.IDs[i].ID == r.ID {
			entry = &a.IDs[i]
			break
		}
	}
	// Admission governs login, not administration of an account that already
	// exists. A revoked binding still owns blocks and must remain visible to
	// an administrator; quota operations below can only target the ledger UID.
	if entry == nil && a.runtimeAdmits(r.ID) {
		entry = &allowed{ID: r.ID}
	}
	if entry == nil && r.Operation != "quota_read" && r.Operation != "quota_set" {
		if !w.AdmitAny {
			return failure(Denied)
		}
		entry = &allowed{ID: r.ID}
	}
	for _, b := range l.Bindings {
		if b.ID == r.ID {
			if b.UID < w.UIDMin || b.UID > w.UIDMax {
				return failure(Drift)
			}
			// A binding under removal routes nobody and changes no limit,
			// even if some source admits the subject again (ADR 0037).
			if a.removal(b.ID) != nil {
				return failure(RemovalPending)
			}
			if ctx.Err() != nil {
				return failure(StateUnavailable)
			}
			identity := b.identity()
			if e := w.Executor.Verify(ctx, identity); e != nil {
				return failure(Drift)
			}
			if (r.Operation == "authorize" || r.Operation == "ensure" || r.Operation == OpEnsureExisting) && !w.NoUserQuota {
				q, err := w.Quota.Read(b.UID)
				if err != nil || !validLimit(q.Limit) {
					return failure(StateUnavailable)
				}
			}
			if (r.Operation == "quota_read" || r.Operation == "quota_set") && w.NoUserQuota {
				if r.Operation == "quota_set" {
					return failure(QuotaNotInUse)
				}
				fs, err := w.Capacity()
				if err != nil || fs.Capacity == 0 || fs.Free > fs.Capacity || ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
					return failure(StateUnavailable)
				}
				return Reply{Version: 1, Quota: &QuotaReply{CapacityBytes: fs.Capacity, FreeBytes: fs.Free, NotInUse: true}, Generation: l.Generation, Epoch: a.Epoch}
			}
			if r.Operation == "quota_read" || r.Operation == "quota_set" {
				if r.Operation == "quota_set" && w.Quota.Set(b.UID, *r.LimitBytes) != nil {
					return failure(StateUnavailable)
				}
				q, err := w.Quota.Read(b.UID)
				if err != nil || !validLimit(q.Limit) || (r.Operation == "quota_set" && q.Limit != *r.LimitBytes) || ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
					return failure(StateUnavailable)
				}
				fs, err := w.Capacity()
				if err != nil || fs.Capacity == 0 || fs.Free > fs.Capacity {
					return failure(StateUnavailable)
				}
				return Reply{Version: 1, Quota: &QuotaReply{UsageBytes: q.Usage, LimitBytes: q.Limit, CapacityBytes: fs.Capacity, FreeBytes: fs.Free}, Generation: l.Generation, Epoch: a.Epoch}
			}
			if r.Operation == "authorize" && w.Executor.RouteReady(ctx, identity) != nil {
				// An inactive socket is not mapping drift. Deny this request but
				// retain the session for an operator-gated restart or new ensure.
				return failure(StateUnavailable)
			}
			// Do not return a route after a concurrent operator rewrite, even when
			// the executor's verification was in flight.
			if ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
				return failure(StateUnavailable)
			}
			owner := subject.Local(r.ID) && a.linkAdmits(r.ID)
			return Reply{Version: 1, Route: &Route{UID: b.UID, Username: b.Username, Socket: socketFor(b.Username)}, Generation: l.Generation, Epoch: a.Epoch, LinkOwner: owner}
		}
	}
	// Only an explicit creation ensure for an enabled provider creates an
	// account. A migration or a local sign-in only activates an existing one.
	oidc := subject.OIDC(r.ID)
	if r.Operation != "ensure" || r.Candidate == "" || !(githubSubject(r.ID) || oidc && a.OIDCAdmission) {
		return failure(Denied)
	}
	// Under user quotas no account exists without its limit. Without them a
	// gateway's remaining administrative default is ignored, never applied.
	if r.DefaultLimitBytes == nil && !w.NoUserQuota {
		return failure(Invalid)
	}
	name := strings.ToLower(r.Candidate)
	if oidc {
		// Use the pinned account subject, never a provider email, name or login.
		name = "oh-" + r.ID[len("oidc:"):len("oidc:")+20]
	} else if !username(name) {
		// The numeric provider ID is stable even when its login contains
		// characters or a length unsuitable for a Unix account name.
		name = "gh" + r.ID
	}
	if entry.Alternate != "" {
		name = entry.Alternate
	}
	if !username(name) {
		return failure(NameCollision)
	}
	return w.createBinding(ctx, fd, a, l, h, ab, lb, entry.ID, name, r.DefaultLimitBytes)
}

// createBinding creates the account for id under name and commits its
// binding: the one place an account is made, for a GitHub person's first
// ensure and for a redeemed setup grant (ADR 0041). The caller holds the
// directory lock and has decided that id may have an account; a, l, h, ab
// and lb are the state it read under that lock. limit is the account's
// quota, required under user quotas.
func (w Writer) createBinding(ctx context.Context, fd int, a allowFile, l ledgerFile, h head, ab, lb []byte, id, name string, limit *uint64) Reply {
	uid, refused := w.reserveBinding(ctx, a, l, id, name, limit)
	if refused != nil {
		return *refused
	}
	return w.commitBinding(ctx, fd, a, l, h, ab, lb, id, name, uid, limit)
}

// reserveBinding is everything createBinding decides before it writes: the
// name is free, a UID in the pool is free and charged nothing, quotas are
// in force and enough of the exchange's budget is left. It changes nothing
// on the host or in the broker's state, so a refusal here leaves both as
// they were.
func (w Writer) reserveBinding(ctx context.Context, a allowFile, l ledgerFile, id, name string, limit *uint64) (uint32, *Reply) {
	refuse := func(r Reply) (uint32, *Reply) { return 0, &r }
	if limit == nil && !w.NoUserQuota || !username(name) {
		return refuse(failure(Invalid))
	}
	// Every refusal of the name names it to the gateway, so the operator's
	// journal says which account is in the way. An existing account is never
	// adopted or reused: the person's way forward is the operator's.
	collision := func(stage string) Reply {
		if w.GuardEvent != nil {
			w.GuardEvent(stage)
		}
		return Reply{Version: 1, Failure: NameCollision, Name: name}
	}
	// A person's name never takes the companion suffix: "bob-secrets" is
	// bob's secrets companion (ADR 0040), so such a login needs an
	// operator-approved alternative.
	if strings.HasSuffix(name, companionSuffix) {
		return refuse(collision("name_reserved_suffix"))
	}
	for _, b := range l.Bindings {
		if b.Username == name || companionName(b.Username) == name {
			return refuse(collision("name_bound"))
		}
	}
	for _, x := range a.IDs {
		if x.ID != id && x.Alternate == name {
			return refuse(collision("name_bound"))
		}
	}
	if ctx.Err() != nil {
		return refuse(failure(StateUnavailable))
	}
	// One name-only probe first: an occupied name is answered at once and
	// told apart from a full UID pool, instead of probing every free UID
	// under the global lock before reporting it.
	vacant, err := w.Executor.NameAvailable(ctx, name)
	if err != nil {
		if w.GuardEvent != nil {
			stage := "availability_error"
			if guard, ok := err.(availabilityGuard); ok {
				stage = string(guard)
			}
			w.GuardEvent(stage)
		}
		return refuse(failure(Drift))
	}
	if !vacant {
		return refuse(collision("name_occupied"))
	}
	var uid uint32
	for n := w.UIDMin; ; n++ {
		used := false
		for _, b := range l.Bindings {
			if b.UID == n {
				used = true
				break
			}
		}
		if !used {
			if ctx.Err() != nil {
				return refuse(failure(StateUnavailable))
			}
			ok, err := w.Executor.Available(ctx, name, n)
			if err != nil {
				if w.GuardEvent != nil {
					stage := "availability_error"
					if guard, ok := err.(availabilityGuard); ok {
						stage = string(guard)
					}
					w.GuardEvent(stage)
				}
				return refuse(failure(Drift))
			}
			// Under user quotas a UID returned by a removal is reused only
			// when the kernel charges it nothing on the home filesystem.
			if ok && !w.NoUserQuota {
				bytes, inodes, err := w.Quota.Charged(n)
				if err != nil {
					if w.GuardEvent != nil {
						w.GuardEvent("quota_charged")
					}
					return refuse(failure(Drift))
				}
				ok = bytes == 0 && inodes == 0
			}
			if ok {
				uid = n
				break
			}
		}
		if n == w.UIDMax {
			break
		}
	}
	if uid == 0 {
		if w.GuardEvent != nil {
			w.GuardEvent("no_available_binding")
		}
		return refuse(failure(UIDsExhausted))
	}
	// A queued ensure must not begin irreversible work with its whole
	// mutation budget already spent waiting for the global lock. This is
	// admission only, not a promise that host commands will finish in time.
	if deadline, ok := ctx.Deadline(); ok && time.Until(deadline) < 60*time.Second {
		return refuse(failure(StateUnavailable))
	}
	// Do not leave an account and pending journal merely because the home
	// filesystem never had user-quota accounting enabled. The final Set and
	// readback remain authoritative if support disappears after this probe.
	if !w.NoUserQuota && w.QuotaEnabled() != nil || ctx.Err() != nil {
		return refuse(failure(StateUnavailable))
	}
	return uid, nil
}

// commitBinding makes the account reserveBinding found room for: the
// journal, each host step, verification and the ledger. An interruption
// from here on leaves the journal for the operator.
func (w Writer) commitBinding(ctx context.Context, fd int, a allowFile, l ledgerFile, h head, ab, lb []byte, id, name string, uid uint32, limit *uint64) Reply {
	if ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
		return failure(StateUnavailable)
	}
	identity := ExecutorIdentity{provider: subject.Provider(id), id: id, username: name, uid: uid}
	j := journal{Version: 1, ID: identity.ID(), Username: identity.Username(), UID: identity.UID(), Epoch: a.Epoch, Generation: l.Generation, Phase: "reserved"}
	if e := writeNew(fd, "pending.json", marshal(j)); e != nil {
		return failure(StateUnavailable)
	}
	for _, phase := range phases {
		j.Phase = phase
		if replace(fd, "pending.json", marshal(j)) != nil {
			return failure(StateUnavailable)
		}
		// Recheck external policy before each irreversible host operation.
		if ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
			return failure(StateUnavailable)
		}
		if ctx.Err() != nil {
			return failure(StateUnavailable)
		}
		if phase == "quota" {
			if w.NoUserQuota {
				continue
			}
			if e := w.Quota.Set(uid, *limit); e != nil {
				return failure(Drift)
			}
		} else if e := w.Executor.Step(ctx, phase, identity); e != nil {
			return failure(Drift)
		}
	}
	j.Phase = "verify"
	if replace(fd, "pending.json", marshal(j)) != nil {
		return failure(StateUnavailable)
	}
	if ctx.Err() != nil {
		return failure(StateUnavailable)
	}
	if e := w.Executor.Verify(ctx, identity); e != nil {
		return failure(Drift)
	}
	if ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
		return failure(StateUnavailable)
	}
	l.Generation++
	if l.Generation == 0 {
		return failure(StateUnavailable)
	}
	l.Bindings = append(l.Bindings, binding{ID: identity.ID(), UID: identity.UID(), Username: identity.Username()})
	j.Phase = "publish"
	if replace(fd, "pending.json", marshal(j)) != nil {
		return failure(StateUnavailable)
	}
	if e := replace(fd, "bindings.json", marshal(l)); e != nil {
		return failure(StateUnavailable)
	}
	h.Generation = l.Generation
	if replace(fd, "head.json", marshal(h)) != nil {
		return failure(StateUnavailable)
	}
	if ctx.Err() != nil || !sameAllow(ctx, fd, w.owner, ab) {
		return failure(StateUnavailable)
	}
	if unix.Unlinkat(fd, "pending.json", 0) != nil || durable(fd) != nil {
		return failure(StateUnavailable)
	}
	if w.Published != nil {
		w.Published(name)
	}
	return Reply{Version: 1, Route: &Route{UID: uid, Username: name, Socket: socketFor(name)}, Generation: l.Generation, Epoch: a.Epoch, Created: true}
}
func sameAllow(ctx context.Context, fd int, owner uint32, ab []byte) bool {
	if ctx.Err() != nil {
		return false
	}
	now, e := readAt(fd, "allowlist.json", owner)
	return e == nil && bytes.Equal(now, ab)
}
func sameState(ctx context.Context, fd int, owner uint32, ab, lb []byte, epoch uint64) bool {
	if !sameAllow(ctx, fd, owner, ab) {
		return false
	}
	if ctx.Err() != nil {
		return false
	}
	now, e := readAt(fd, "bindings.json", owner)
	if e != nil || !bytes.Equal(now, lb) {
		return false
	}
	// Epoch is compared via the exact allowlist bytes above.
	return epoch != 0
}
