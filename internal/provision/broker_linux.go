//go:build linux

package provision

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"os"
	"strconv"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/entryfence"
	"github.com/open-habitat/open-habitat/internal/storagebaseline"
)

// BrokerSocket is the only production listener. The installation transport owns its directory,
// socket ACL, root state and UID reservation; this code never creates or repairs
// them. The broker alone restores committed per-user runtime directories.
const BrokerSocket = "/run/open-habitat/broker.sock"
const brokerState = "/var/lib/open-habitat/broker"

var ErrBrokerStartup = errors.New("broker startup refused")

type brokerConfig struct {
	Version    int    `json:"version"`
	GatewayUID uint32 `json:"gateway_uid"`
	GatewayGID uint32 `json:"gateway_gid"`
	UIDMin     uint32 `json:"uid_min"`
	UIDMax     uint32 `json:"uid_max"`
	StateDir   string `json:"state_dir"`
	Admission  string `json:"admission,omitempty"`
}

// loadBrokerConfig accepts an exact root-owned private configuration file in
// the root-only state directory (not the daemon-readable /etc config directory).
// Its UID range is an operator declaration, not a built-in guess at the pool.
func loadBrokerConfig() (brokerConfig, error) {
	b, err := secureFile(brokerState, "broker.json", 0)
	if err != nil {
		return brokerConfig{}, ErrBrokerStartup
	}
	return parseBrokerConfig(b)
}

func parseBrokerConfig(b []byte) (brokerConfig, error) {
	var cfg brokerConfig
	if _, err := object(b, "version", "gateway_uid", "gateway_gid", "uid_min", "uid_max", "state_dir", "admission"); err != nil {
		return cfg, ErrBrokerStartup
	}
	if json.Unmarshal(b, &cfg) != nil || cfg.Version != 1 ||
		cfg.GatewayUID < 1000 || cfg.GatewayGID < 1000 || cfg.UIDMin < 1000 ||
		cfg.UIDMax > 60000 || cfg.UIDMax < cfg.UIDMin || cfg.UIDMax-cfg.UIDMin > 4095 ||
		cfg.GatewayUID >= cfg.UIDMin && cfg.GatewayUID <= cfg.UIDMax ||
		cfg.GatewayGID >= cfg.UIDMin && cfg.GatewayGID <= cfg.UIDMax ||
		cfg.StateDir != brokerState || (cfg.Admission != "" && cfg.Admission != "allowlist" && cfg.Admission != "any") {
		return cfg, ErrBrokerStartup
	}
	return cfg, nil
}

// Require a single systemd-named inherited descriptor. Explicitly reject
// manually passed FDs, extra descriptors and unrelated socket-activation roles.
func brokerFD() (*os.File, error) {
	pid, e1 := strconv.Atoi(os.Getenv("LISTEN_PID"))
	count, e2 := strconv.Atoi(os.Getenv("LISTEN_FDS"))
	if e1 != nil || e2 != nil || pid != os.Getpid() || count != 1 || os.Getenv("LISTEN_FDNAMES") != "broker" {
		return nil, ErrBrokerStartup
	}
	return os.NewFile(3, "broker-listener"), nil
}

// The socket inode and its ancestors are checked before Serve; systemd's
// DirectoryMode fallback is not an authorization or boot-time ACL recipe.
func brokerSocketSafe(gid uint32) bool {
	for _, p := range []string{"/run", "/run/open-habitat"} {
		var st unix.Stat_t
		if unix.Lstat(p, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Uid != 0 || st.Mode&0022 != 0 {
			return false
		}
		if p == "/run/open-habitat" && (st.Gid != gid || st.Mode&07777 != 0750) {
			return false
		}
	}
	var st unix.Stat_t
	return unix.Lstat(BrokerSocket, &st) == nil && st.Mode&unix.S_IFMT == unix.S_IFSOCK && st.Uid == 0 && st.Gid == gid && st.Mode&07777 == 0660
}

// ServeBroker refuses non-root invocation and all missing/drifted state before
// accepting requests. The transport passes its bounded per-exchange context
// directly into Writer.Handle; neither Store.Evaluate nor a fixture listener is
// reachable here. There is no HTTP, token or network path in this role.
func ServeBroker(ctx context.Context) error {
	if os.Geteuid() != 0 || ctx == nil {
		return ErrBrokerStartup
	}
	notify := takeNotifySocket()
	cfg, err := loadBrokerConfig()
	if err != nil || !brokerSocketSafe(cfg.GatewayGID) {
		return ErrBrokerStartup
	}
	fd, err := brokerFD()
	if err != nil {
		return err
	}
	defer fd.Close()
	// Refuse unsafe state, including pending writes, rollback, NSS/ACL/unit
	// drift, even when there are no incoming clients. Restart is not repair.
	// The boot gate has just verified home storage against this same policy;
	// an unreadable one is a deployment fault, not an installation without quotas.
	storage, err := storagebaseline.Installed()
	if err != nil {
		return ErrBrokerStartup
	}
	writer := NewWriter(cfg.StateDir, cfg.UIDMin, cfg.UIDMax, NewLinuxHostExecutor(cfg.GatewayUID, cfg.GatewayGID))
	writer.NoUserQuota = !storage.UserQuota
	writer.AdmitAny = cfg.Admission == "any"
	log := diagnostic.New(os.Stderr, "broker")
	writer.Published = func(user string) {
		log.Info("binding_published", "outcome", "published", "operation", "ensure", "user", user)
	}
	writer.LingerEvent = lingerLogger(log)
	writer.CompanionEvent = func(user string, started bool) {
		if started {
			log.Info("broker_companion_start", "outcome", "ready", "user", user)
		} else {
			log.Warn("broker_companion_start", "outcome", "rejected", "reason", "companion_unavailable", "user", user)
		}
	}
	writer.StopEvent = func(user string, stopped bool) {
		if stopped {
			log.Info("broker_withdrawal_stop", "outcome", "stopped", "user", user)
		} else {
			log.Warn("broker_withdrawal_stop", "outcome", "rejected", "reason", "units_running", "user", user)
		}
	}
	writer.LockEvent = func(user string, locked, ok bool) {
		op := "account_unlocked"
		if locked {
			op = "account_locked"
		}
		if ok {
			log.Info("broker_withdrawal_account", "outcome", op, "user", user)
		} else {
			log.Warn("broker_withdrawal_account", "outcome", "rejected", "reason", op+"_failed", "user", user)
		}
	}
	// Replacing or removing an application every person's sign-in uses is
	// logged with who asked; the values never are.
	writer.IntegrationEvent = func(operation, provider, actor string) {
		log.Info("integration_app", "outcome", "committed", "operation", operation, "provider", provider, "actor", actor)
	}
	writer.GuardEvent = func(stage string) {
		// Writer supplies fixed literals only. Never log request, candidate,
		// UID, route, path, command output or raw host errors.
		if stage != "persistent_identity" && stage != "home_policy" && stage != "shared_host_state" && stage != "availability_error" && stage != "no_available_binding" && stage != "name_occupied" && stage != "name_bound" && stage != "name_reserved_suffix" && stage != "invalid_executor" && stage != "nss_probe" && stage != "group_probe" && stage != "parent_policy" && stage != "acl_policy" && stage != "path_probe" && stage != "unit_probe" && stage != "slice_dropin" && stage != "quota_not_enforced" && stage != "binding_quota_missing" && stage != "activation_uncertain" && stage != "quota_charged" && stage != "companion_unavailable" && stage != "companion_unrecorded" && stage != "removal_upgrade_deferred" {
			return
		}
		log.Warn("broker_guard", "outcome", "rejected", "reason", stage)
	}
	writer.StartupSkip = func(user, stage string) {
		if stage != "persistent_identity" && stage != "home_policy" && stage != "acl_policy" && stage != "unit_probe" && stage != "binding_unverified" {
			stage = "binding_unverified"
		}
		log.Warn("broker_guard", "outcome", "skipped", "reason", stage, "user", user)
	}
	// A withdrawal or revocation whose stop failed or outlasted its budget
	// is stopped before startup verifies bindings: a daemon still
	// deactivating from an earlier stop would otherwise fail that
	// verification and keep the broker, and so this retry, from starting.
	// A removal interrupted between its ledger and watermark writes is
	// finished first; startup would otherwise refuse the ledger.
	writer.RecoverRemoval(ctx)
	_, _ = writer.stopRevoked(withStartupProbes(ctx), "", writer.stopReport)
	bindings, err := writer.startupBindings(ctx)
	if err != nil {
		return ErrBrokerStartup
	}
	// Removals: due data stages and unconfirmed close-outs, now and hourly.
	writer.RemovalHost = writer.Executor.(*LinuxHostExecutor)
	writer.RemovalEvent = func(id, user, stage, outcome, reason string) {
		if reason == "" {
			log.Info("broker_removal", "outcome", outcome, "stage", stage, "subject", id, "user", user)
		} else {
			log.Warn("broker_removal", "outcome", outcome, "stage", stage, "reason", reason, "subject", id, "user", user)
		}
	}
	writer.UpgradeFenced = func() bool { return entryfence.Closed(entryfence.UpgradePath) }
	go writer.removalLoop(ctx)
	if ctx.Err() != nil {
		return ErrBrokerStartup
	}
	// Readiness follows startup's verification and slice writes. Every socket
	// start below waits on it through the binding gate's ordering, so none is
	// submitted before it.
	if notifyReady(notify) != nil {
		return ErrBrokerStartup
	}
	// Activation is outside the ledger lock: the native binding gate takes
	// that same lock before systemd starts each socket. A failure for one binding
	// must not prevent the broker serving the others.
	// Companions (ADR 0040) come after every person's own sockets: a
	// binding committed before companions existed gets one here, and none
	// of it can hold up a person's restore.
	// Only people startup verified get a companion: one it left out stays
	// without one until a later start verifies them.
	verified := make(map[string]bool, len(bindings))
	for _, b := range bindings {
		verified[b.ID()] = true
	}
	go func() {
		writer.restoreSockets(ctx, bindings, restored(log), synced(log))
		writer.startCompanions(withStartupProbes(ctx), "", verified)
	}()
	log.Info("service_ready", "outcome", "ready")
	return (Server{GatewayUID: cfg.GatewayUID, SocketPath: BrokerSocket, Handler: loggedBrokerHandler(writer.Handle, log)}).Serve(ctx, []*os.File{fd})
}

func restored(log *slog.Logger) func(string, error) {
	return func(user string, err error) {
		if err == nil {
			log.Info("broker_socket_restore", "outcome", "ready", "user", user)
		} else {
			reason := "activation_unavailable"
			if errors.Is(err, errActivationUncertain) {
				reason = "activation_uncertain"
			}
			log.Warn("broker_socket_restore", "outcome", "rejected", "reason", reason, "user", user)
		}
	}
}

func synced(log *slog.Logger) func(string, bool, error) {
	return func(user string, started bool, err error) {
		switch {
		case started:
			log.Info("broker_sync_start", "outcome", "started", "user", user)
		case errors.Is(err, errDaemonStart):
			log.Warn("broker_sync_start", "outcome", "rejected", "reason", "start_failed", "user", user)
		case errors.Is(err, errBootSignalUnsafe):
			log.Warn("broker_sync_start", "outcome", "rejected", "reason", "signal_unsafe", "user", user)
		case err != nil:
			log.Warn("broker_sync_start", "outcome", "rejected", "reason", "signal_unavailable", "user", user)
		}
	}
}

func loggedBrokerHandler(handle Handler, log *slog.Logger) Handler {
	return func(ctx context.Context, r Request) Reply {
		reply := handle(ctx, r)
		// Only the broker-verified route supplies a user. A denied request
		// does not establish the caller's claimed identity.
		switch {
		case reply.Failure != "":
			log.Warn("broker_exchange", "outcome", "rejected", "operation", r.Operation, "reason", string(reply.Failure))
		case reply.Route != nil:
			log.Info("broker_exchange", "outcome", "accepted", "operation", r.Operation, "user", reply.Route.Username)
		case reply.Grant != nil && reply.Grant.Redeemed:
			// A used sign-in link is on record with what it did and for
			// which account; its secret never is.
			log.Info("broker_exchange", "outcome", "accepted", "operation", r.Operation, "grant", reply.Grant.Kind, "user", reply.Grant.Username)
		case reply.Grant != nil:
			log.Info("broker_exchange", "outcome", "accepted", "operation", r.Operation, "grant", reply.Grant.Kind)
		case reply.Quota != nil || reply.Quotas != nil || reply.Access != nil || reply.Integrations != nil || reply.LiveLimits != nil || reply.Invites != nil:
			log.Info("broker_exchange", "outcome", "accepted", "operation", r.Operation)
		case reply.Users != nil:
			// list and lookup return Users, not a route; even an empty list
			// is successful. Do not attribute a request ID as a verified user.
			log.Info("broker_exchange", "outcome", "accepted", "operation", r.Operation)
		default:
			log.Warn("broker_exchange", "outcome", "rejected", "operation", r.Operation, "reason", "invalid_reply")
		}
		return reply
	}
}

// startupSharedChecker is the native executor's check of host state shared
// by every binding. An executor without one has no shared state to check.
type startupSharedChecker interface {
	startupShared(context.Context) error
}

// Startup inspects every committed binding, not only the identity requested by
// the first caller. A corrupt ledger or drifted shared host state blocks the
// service; one account that does not verify is left out and named.
func (w Writer) Startup(ctx context.Context) error {
	_, err := w.startupBindings(ctx)
	return err
}

// startupBindings returns only identities from a fully verified ledger. It
// reconstructs absent runtime directories under that lock, but never starts
// units while holding it (the per-listener gate needs the same lock).
//
// A binding whose own account, home or runtime objects do not verify is left
// out: it is not restored, and every request for that person is refused by the
// same verification at request time and by the activation gate. A person
// controls their own home and socket inodes, so refusing the whole broker for
// one of them would let any one person stop sign-in for everyone. Before a
// binding is left out, the shared host state it depends on is checked, so a
// fault that is not one person's still refuses startup.
func (w Writer) startupBindings(ctx context.Context) ([]ExecutorIdentity, error) {
	if ctx == nil || !w.valid() {
		return nil, ErrBrokerStartup
	}
	ctx = withStartupProbes(ctx)
	fd, err := lockedDir(ctx, w.Dir, w.owner)
	if err != nil {
		return nil, ErrBrokerStartup
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	for _, n := range []string{"pending.json", "pending.json.next", "bindings.json.next", "head.json.next", "allowlist.json.next"} {
		if !absent(fd, n) {
			return nil, ErrBrokerStartup
		}
	}
	a, l, _, _, err := stateAt(ctx, fd, w.owner)
	if err != nil {
		return nil, ErrBrokerStartup
	}
	hb, err := readAt(fd, "head.json", w.owner)
	var h head
	if err != nil || decode(hb, &h, "version", "epoch", "generation") != nil || h.Version != 1 || h.Epoch == 0 || h.Generation != l.Generation || a.Epoch < h.Epoch {
		return nil, ErrBrokerStartup
	}
	// Empty installations must reject a filesystem with no active user
	// accounting before any first-login operation can create host state.
	if ctx.Err() != nil {
		return nil, ErrBrokerStartup
	}
	if !w.NoUserQuota && w.QuotaEnabled() != nil {
		if w.GuardEvent != nil {
			w.GuardEvent("quota_not_enforced")
		}
		return nil, ErrBrokerStartup
	}
	if fs, e := w.Capacity(); e != nil || fs.Capacity == 0 || fs.Free > fs.Capacity {
		return nil, ErrBrokerStartup
	}
	bindings := make([]ExecutorIdentity, 0, len(l.Bindings))
	sharedChecked := false
	verifiedCount, hostLike := 0, false
	for _, b := range l.Bindings {
		if ctx.Err() != nil || b.UID < w.UIDMin || b.UID > w.UIDMax {
			return nil, ErrBrokerStartup
		}
		// A binding under removal is neither verified nor activated: its
		// quota record, account and home may already be partly gone, and
		// the removal runner observes and continues it (ADR 0037).
		if e := a.removal(b.ID); e != nil && e.UID == b.UID && e.Username == b.Username {
			continue
		}
		// A binding on a filesystem that lost quota accounting must not be
		// authorized just because its NSS identity and socket still exist.
		if !w.NoUserQuota {
			q, err := w.Quota.Read(b.UID)
			if err != nil || !validLimit(q.Limit) {
				if w.GuardEvent != nil {
					w.GuardEvent("binding_quota_missing")
				}
				return nil, ErrBrokerStartup
			}
		}
		i := b.identity()
		// The broker owns each binding's daemon slice drop-in and the
		// verification below requires it. A binding committed before the
		// drop-in existed gets it here, under the ledger lock, whatever
		// installed the new release: host upgrade writes it too, but an
		// operator's own upgrade path need not. A foreign file in that
		// directory is refused, never repaired.
		if s, ok := w.Executor.(daemonSliceWriter); ok {
			if err := s.ensureDaemonSlice(ctx, i); err != nil {
				if w.GuardEvent != nil {
					w.GuardEvent("slice_dropin")
				}
				return nil, ErrBrokerStartup
			}
		}
		var verifyErr error
		if native, ok := w.Executor.(*LinuxHostExecutor); ok {
			verifyErr = native.startupIdentity(ctx, i, w.AdmitAny || a.admits(b.ID))
		} else {
			verifyErr = w.Executor.Verify(ctx, i)
		}
		if verifyErr != nil {
			stage, ok := verifyErr.(availabilityGuard)
			if !ok {
				stage = "binding_unverified"
			}
			if ctx.Err() != nil {
				return nil, ErrBrokerStartup
			}
			if !sharedChecked {
				if s, ok := w.Executor.(startupSharedChecker); ok && s.startupShared(ctx) != nil {
					if w.GuardEvent != nil {
						w.GuardEvent("shared_host_state")
					}
					return nil, ErrBrokerStartup
				}
				sharedChecked = true
			}
			if w.StartupSkip != nil {
				w.StartupSkip(b.Username, string(stage))
			}
			if stage != "home_policy" && stage != "acl_policy" {
				hostLike = true
			}
			continue
		}
		verifiedCount++
		// Preserve and verify revoked bindings, but never ask the gate to
		// activate one the broker would deny under current admission.
		if w.AdmitAny || a.admits(b.ID) {
			bindings = append(bindings, b.identity())
		}
	}
	if ctx.Err() != nil {
		return nil, ErrBrokerStartup
	}
	// Shared state the check above does not enumerate, such as a unit
	// template, fails every binding. When nobody verifies and a failure is not
	// in an inode the person owns (home, runtime sockets), it is taken as
	// that. One person cannot cause it while anyone else's binding verifies.
	if verifiedCount == 0 && hostLike {
		if w.GuardEvent != nil {
			w.GuardEvent("shared_host_state")
		}
		return nil, ErrBrokerStartup
	}
	return bindings, nil
}

// restoreSockets runs off the serving path and starts units serially. A
// definite gate failure does not stop later attempts; an uncertain submitted
// systemd job must stop all further starts until its outcome is diagnosed. Once a
// person's socket is active, their daemon is started too if they have a
// syncing integration, so sync resumes without waiting for a sign-in; synced
// reports each such check. Restore still runs in the busy boot, so its probes
// get startup budgets inside each activation's own bound.
func (w Writer) restoreSockets(ctx context.Context, bindings []ExecutorIdentity, report func(string, error), synced func(string, bool, error)) {
	ctx = withStartupProbes(ctx)
	for _, b := range bindings {
		if ctx.Err() != nil {
			return
		}
		activation, cancel := context.WithTimeout(ctx, 90*time.Second)
		err := w.activate(activation, b)
		cancel()
		report(b.username, err)
		if errors.Is(err, errActivationUncertain) {
			return
		}
		if err == nil {
			w.enableLinger(ctx, b)
			started, err := w.startSyncing(ctx, b)
			synced(b.username, started, err)
		}
	}
}
