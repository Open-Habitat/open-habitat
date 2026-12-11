//go:build linux

package provision

import (
	"context"
	"os"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

// OpCompanionUse starts the person's Microsoft use socket (ADR 0042) for a
// connection being moved into their secrets companion. The gateway asks for
// it from the person's own admitted Settings session after the companion
// holds a fresh sign-in; the request names only the person, and the broker
// derives everything else from the committed binding. It widens the broker's
// systemd authority by exactly the stop of that companion's service and the
// start of its use socket, behind the socket's own root activation check.
const OpCompanionUse = "companion_use"

// companionUseBudget bounds the whole start: the control socket if it is
// not yet active, the service's stop, and the use socket's activation check,
// which waits for the ledger lock.
const companionUseBudget = 80 * time.Second

// handleCompanionUse authorizes the person as an authorize does, starts the
// use socket outside the ledger lock (the activation check takes it), and
// authorizes again, so a withdrawal or rebinding meanwhile never returns a
// route. A companion that holds no connection gets no use socket.
func (w Writer) handleCompanionUse(ctx context.Context, r Request) Reply {
	authorize := Request{Version: 1, Operation: "authorize", Provider: r.Provider, ID: r.ID}
	checked := w.handleLocked(ctx, authorize)
	if checked.Route == nil {
		return checked
	}
	host, ok := w.Executor.(companionHost)
	if !ok {
		return failure(StateUnavailable)
	}
	ids := w.companionIdentities(ctx, r.ID)
	if len(ids) != 1 || ids[0].username != checked.Route.Username || ids[0].uid != checked.Route.UID {
		return failure(StateUnavailable)
	}
	start, cancel := context.WithTimeout(ctx, companionUseBudget)
	err := host.StartCompanionUse(start, ids[0])
	cancel()
	if w.CompanionEvent != nil {
		w.CompanionEvent(ids[0].username, err == nil)
	}
	if err != nil || ctx.Err() != nil {
		w.guard("companion_use_unavailable")
		return failure(StateUnavailable)
	}
	again := w.handleLocked(ctx, authorize)
	if again.Route == nil || again.Route.UID != checked.Route.UID || again.Route.Username != checked.Route.Username || again.Generation < checked.Generation || again.Epoch != checked.Epoch {
		return failure(StateUnavailable)
	}
	return again
}

// StartCompanionUse starts the use socket of a verified companion that holds
// at least one Microsoft connection. systemd hands a service the sockets
// that are active when it starts, so a running companion is stopped first;
// the next control or use connection starts it again with both. An active
// use socket is left as it is. The template must be installed: an
// installation that predates it has nothing to start.
func (e *LinuxHostExecutor) StartCompanionUse(ctx context.Context, i ExecutorIdentity) error {
	if e.VerifyCompanion(ctx, i) != nil {
		return errCompanion
	}
	return e.startUse(ctx, i, e.StartCompanion)
}

// holdsCheck is companionHolds for the installation's state; a test
// replaces it, since only root owns the real parent.
var holdsCheck = func(i ExecutorIdentity) bool {
	return companionHolds(companionStateBase, 0, i.username, i.companionUID)
}

// startUse is StartCompanionUse after the companion verified; control
// starts the control socket the same way StartCompanion does.
func (e *LinuxHostExecutor) startUse(ctx context.Context, i ExecutorIdentity, control func(context.Context, ExecutorIdentity) error) error {
	use := companionUseUnit(i.username)
	b, err := e.command(ctx, systemctl, "show", use, "--property=LoadState", "--no-pager")
	if err != nil || string(b) != "LoadState=loaded\n" {
		return errCompanion
	}
	b, err = e.command(ctx, systemctl, "show", use, "--property=ActiveState", "--no-pager")
	if err != nil {
		return errCompanion
	}
	switch string(b) {
	case "ActiveState=active\n":
		return control(ctx, i)
	case "ActiveState=inactive\n", "ActiveState=failed\n":
	default:
		return errCompanion
	}
	if !holdsCheck(i) {
		return errCompanion
	}
	if err := control(ctx, i); err != nil {
		return err
	}
	service := companionUnits(i.username)[0]
	if _, err := e.command(ctx, systemctl, "stop", service); err != nil {
		return errCompanion
	}
	_, _ = e.command(ctx, systemctl, "reset-failed", use)
	if _, err := e.command(ctx, systemctl, "start", use); err != nil {
		return errCompanion
	}
	b, err = e.command(ctx, systemctl, "show", use, "--property=ActiveState", "--no-pager")
	if err != nil || string(b) != "ActiveState=active\n" {
		return errCompanion
	}
	return ctx.Err()
}

// companionHoldsKey reports whether the companion's state holds a stored
// static key: <base>/<person>/egress/key, a private regular file of the
// companion's, as the companion itself requires before it serves one. The
// file is only stat'ed, never opened.
func companionHoldsKey(base string, rootUID uint32, person string, companionUID uint32) bool {
	fd, ok := companionStore(base, rootUID, person, "egress", companionUID)
	if !ok {
		return false
	}
	defer unix.Close(fd)
	var st unix.Stat_t
	return unix.Fstatat(fd, "key", &st, unix.AT_SYMLINK_NOFOLLOW) == nil && st.Mode&unix.S_IFMT == unix.S_IFREG &&
		st.Uid == companionUID && st.Mode&0077 == 0
}

// keyCheck is companionHoldsKey for the installation's state; a test
// replaces it, since only root owns the real parent.
var keyCheck = func(i ExecutorIdentity) bool {
	return companionHoldsKey(companionStateBase, 0, i.username, i.companionUID)
}

// CompanionHoldsKey is companionHoldsKey for the installation's state.
func (e *LinuxHostExecutor) CompanionHoldsKey(i ExecutorIdentity) bool {
	return os.Geteuid() == 0 && companionUIDValid(i.companionUID) && keyCheck(i)
}

// StartCompanionService starts the service of a verified companion that
// holds a static key. The companion is otherwise started by the first
// connection to its control socket, but its key route (iron) must serve
// after a reboot before the gateway first talks to it. Its control socket
// must already be active, so the service starts with it; a running service
// is left as it is.
func (e *LinuxHostExecutor) StartCompanionService(ctx context.Context, i ExecutorIdentity) error {
	if e.VerifyCompanion(ctx, i) != nil {
		return errCompanion
	}
	return e.startService(ctx, i)
}

// startService is StartCompanionService after the companion verified.
func (e *LinuxHostExecutor) startService(ctx context.Context, i ExecutorIdentity) error {
	if !keyCheck(i) {
		return errCompanion
	}
	units := companionUnits(i.username)
	b, err := e.command(ctx, systemctl, "show", units[1], "--property=ActiveState", "--no-pager")
	if err != nil || string(b) != "ActiveState=active\n" {
		return errCompanion
	}
	if _, err := e.command(ctx, systemctl, "start", units[0]); err != nil {
		return errCompanion
	}
	b, err = e.command(ctx, systemctl, "show", units[0], "--property=ActiveState", "--no-pager")
	if err != nil || string(b) != "ActiveState=active\n" {
		return errCompanion
	}
	return ctx.Err()
}

// CompanionHolds is companionHolds for the installation's state.
func (e *LinuxHostExecutor) CompanionHolds(i ExecutorIdentity) bool {
	return os.Geteuid() == 0 && companionUIDValid(i.companionUID) && holdsCheck(i)
}

// companionStore opens <base>/<person>/<store> by descriptor without
// following a link, below a parent root owns and only root can write, with
// both directories the companion's. The caller closes the descriptor.
func companionStore(base string, rootUID uint32, person, store string, companionUID uint32) (int, bool) {
	fd, err := unix.Open(base, unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if err != nil {
		return -1, false
	}
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Uid != rootUID || st.Mode&0022 != 0 {
		unix.Close(fd)
		return -1, false
	}
	for _, name := range []string{person, store} {
		next, err := unix.Openat(fd, name, unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_RDONLY|unix.O_CLOEXEC, 0)
		unix.Close(fd)
		if err != nil {
			return -1, false
		}
		fd = next
		if unix.Fstat(fd, &st) != nil || st.Uid != companionUID {
			unix.Close(fd)
			return -1, false
		}
	}
	return fd, true
}

// companionHolds reports whether the companion's state holds a Microsoft
// connection: a directory of the companion's under
// <base>/<person>/microsoft named as a connection is named. Only names are
// read; nothing the companion wrote is parsed.
func companionHolds(base string, rootUID uint32, person string, companionUID uint32) bool {
	fd, ok := companionStore(base, rootUID, person, "microsoft", companionUID)
	if !ok {
		return false
	}
	defer unix.Close(fd)
	var st unix.Stat_t
	dup, err := unix.Dup(fd)
	if err != nil {
		return false
	}
	f := os.NewFile(uintptr(dup), "microsoft")
	defer f.Close()
	// The store holds at most 64 connections beside a few staging
	// entries; a directory beyond that is not read to its end.
	for range 8 {
		names, err := f.Readdirnames(64)
		for _, n := range names {
			if strings.HasPrefix(n, ".") || !strings.Contains(n, "~") {
				continue
			}
			if unix.Fstatat(fd, n, &st, unix.AT_SYMLINK_NOFOLLOW) == nil && st.Mode&unix.S_IFMT == unix.S_IFDIR && st.Uid == companionUID {
				return true
			}
		}
		if err != nil {
			return false
		}
	}
	return false
}
