//go:build linux

package provision

import (
	"context"
	"os"
	"slices"
	"sort"
	"time"

	"golang.org/x/sys/unix"
)

// Withdrawal and root's revocation stop what Habitat started for the web:
// the person's daemon service, and with it the Pi conversations in its
// cgroup, and both of their sockets. A withdrawal through the gateway also
// locks the account unless asked to keep it (lockRevoked): the person's user
// manager, terminal tmux, Taskfleet workers, lingering, cron and SSH end with
// it, and an admission undoes it (unlockAdmitted). Root's revocation through
// site.json stops the listeners only. The home, credentials and files stay
// either way. A listener left running for a person
// no source admits would keep the daemon's processes alive with no route to
// them, and an installation's activation gate may rightly refuse every later
// socket start while one is.

// revoked is a committed binding's subject that no admission source admits
// any more and whom a withdrawal or root's publication revoked. A person
// whom only a removed runtime team admitted keeps the listeners, as does
// someone whose membership stopped admitting after a sign-in. The gateway
// rechecks browser sessions separately, without stopping native work.
func (a allowFile) revoked(id string) bool {
	if a.admits(id) {
		return false
	}
	for _, x := range a.Runtime {
		if x.ID == id && x.State == "withdrawn" {
			return true
		}
	}
	return slices.Contains(a.Revoked, id)
}

// keepRevoked records root's revocation in next, the admission file about
// to be committed: bound ids that current admitted and next does not are
// added, and every id next admits through any source is dropped. A runtime
// caller passes no bound set, so it only drops readmitted ids.
func keepRevoked(current allowFile, next *allowFile, bound map[string]bool) {
	out := []string{}
	for _, id := range current.Revoked {
		if !next.admits(id) {
			out = append(out, id)
		}
	}
	for id := range bound {
		if current.admits(id) && !next.admits(id) && !slices.Contains(out, id) {
			out = append(out, id)
		}
	}
	sort.Strings(out)
	next.Revoked = out
	if len(out) == 0 {
		next.Revoked = nil
	}
}

// stopRevoked stops the listeners of id's committed binding, or of every
// revoked binding when id is empty. Which bindings qualify is read again
// from committed state under the ledger lock, so the stop never acts on a
// name or path a request carried, nor on anyone some source admits. The
// stop itself runs outside the ledger lock, because the daemon may take a
// while to end, but holds the activation slot: a socket start the broker
// asks for, such as an ensure after a concurrent restore, waits until the
// stop has finished instead of being undone by it. report, when given,
// receives each binding's outcome. The returned state is what the bindings
// were chosen from.
func (w Writer) stopRevoked(ctx context.Context, id string, report func(string, error)) (revokedState, error) {
	if ctx == nil || w.activation == nil || !w.valid() {
		return revokedState{}, ErrInvalid
	}
	select {
	case w.activation.slot <- struct{}{}:
		defer func() { <-w.activation.slot }()
	case <-ctx.Done():
		return revokedState{}, ctx.Err()
	}
	state, bindings, err := w.revokedBindings(ctx, id)
	if err != nil {
		return revokedState{}, err
	}
	var failed error
	for _, b := range bindings {
		err := w.Executor.StopListeners(ctx, b)
		if report != nil {
			report(b.username, err)
		}
		if err != nil {
			failed = err
		}
	}
	return state, failed
}

// revokedState is the committed state a stop chose its bindings from.
type revokedState struct {
	runtimeAdmission  bool
	generation, epoch uint64
}

// revokedBindings reads, under the ledger lock, the committed bindings whose
// subject is revoked.
func (w Writer) revokedBindings(ctx context.Context, id string) (revokedState, []ExecutorIdentity, error) {
	return w.bindingsWhere(ctx, id, func(a allowFile, id string) bool { return a.revoked(id) })
}

// bindingsWhere reads, under the ledger lock, the committed bindings of id
// (of everyone when id is empty) for which want holds in the committed
// admission file.
func (w Writer) bindingsWhere(ctx context.Context, id string, want func(allowFile, string) bool) (revokedState, []ExecutorIdentity, error) {
	var none revokedState
	fd, err := lockedDir(ctx, w.Dir, w.owner)
	if err != nil {
		return none, nil, err
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	for _, n := range []string{"pending.json", "pending.json.next", "bindings.json.next", "head.json.next", "allowlist.json.next"} {
		if !absent(fd, n) {
			return none, nil, ErrInvalid
		}
	}
	a, l, _, _, err := stateAt(ctx, fd, w.owner)
	if err != nil {
		return none, nil, ErrInvalid
	}
	// A rolled-back admission file could name as revoked someone since
	// restored; refuse it as every other reader does.
	hb, err := readAt(fd, "head.json", w.owner)
	var h head
	if err != nil || decode(hb, &h, "version", "epoch", "generation") != nil || h.Version != 1 || h.Epoch == 0 || h.Epoch > a.Epoch || h.Generation != l.Generation {
		return none, nil, ErrInvalid
	}
	state := revokedState{runtimeAdmission: a.RuntimeAdmission, generation: l.Generation, epoch: a.Epoch}
	if w.AdmitAny {
		return state, nil, nil
	}
	var out []ExecutorIdentity
	for _, b := range l.Bindings {
		if id != "" && b.ID != id || !want(a, b.ID) {
			continue
		}
		if b.UID < w.UIDMin || b.UID > w.UIDMax {
			return none, nil, ErrInvalid
		}
		out = append(out, b.identity())
	}
	return state, out, ctx.Err()
}

// lockRevoked closes id's revoked binding out of the host as a removal does
// before its data stage (account expired, lingering off, user manager and
// every process of the UID ended) and leaves the home and its files. Like
// the stop it holds the activation slot and reads committed state, so a
// person restored in the meantime is not locked and a socket start waits.
func (w Writer) lockRevoked(ctx context.Context, id string) error {
	if ctx == nil || w.activation == nil || !w.valid() || w.RemovalHost == nil || id == "" {
		return ErrInvalid
	}
	select {
	case w.activation.slot <- struct{}{}:
		defer func() { <-w.activation.slot }()
	case <-ctx.Done():
		return ctx.Err()
	}
	_, bindings, err := w.revokedBindings(ctx, id)
	if err != nil {
		return err
	}
	for _, b := range bindings {
		bounded, cancel := context.WithTimeout(ctx, 2*time.Minute)
		err = w.RemovalHost.CloseOut(bounded, b)
		cancel()
		if w.LockEvent != nil {
			w.LockEvent(b.username, true, err == nil)
		}
		if err != nil {
			return err
		}
	}
	// Root's publication admits people without the activation slot: one that
	// landed after the committed read above must not leave its person
	// locked.
	_, admitted, err := w.bindingsWhere(ctx, id, func(a allowFile, id string) bool { return a.admits(id) })
	if err != nil {
		return err
	}
	for _, b := range admitted {
		if err = w.RemovalHost.Reopen(ctx, b); err != nil {
			return err
		}
	}
	return nil
}

// unlockAdmitted undoes lockRevoked for id's binding once an admission
// source admits it again: the account is unexpired, and lingering returns
// with the person's next sign-in. An account that was never locked is left
// as it is. Repeating is safe.
func (w Writer) unlockAdmitted(ctx context.Context, id string) error {
	if ctx == nil || w.activation == nil || !w.valid() || id == "" {
		return ErrInvalid
	}
	if w.RemovalHost == nil {
		return nil
	}
	select {
	case w.activation.slot <- struct{}{}:
		defer func() { <-w.activation.slot }()
	case <-ctx.Done():
		return ctx.Err()
	}
	_, bindings, err := w.bindingsWhere(ctx, id, func(a allowFile, id string) bool { return a.admits(id) })
	if err != nil {
		return err
	}
	for _, b := range bindings {
		err = w.RemovalHost.Reopen(ctx, b)
		if w.LockEvent != nil {
			w.LockEvent(b.username, false, err == nil)
		}
		if err != nil {
			return err
		}
	}
	return nil
}

func listenerUnits(name string) []string {
	return []string{"open-habitat-daemon@" + name + ".service", "open-habitat-daemon@" + name + ".socket", "open-habitat-agent@" + name + ".socket", "open-habitat-guest@" + name + ".socket"}
}

// StopListeners widens the broker's systemd authority by exactly the stop
// of one committed person's daemon service and three sockets, and of their
// secrets companion's service and its control socket. It takes the
// name only from the committed binding and does not verify the account
// first: ending a revoked person's daemon must not depend on their home
// or NSS entry being intact. A stop that ran into the service's stop
// timeout can leave a unit failed; resetting that lets a later restore and
// the broker's startup see an ordinary inactive binding. The person counts
// as stopped only when all four units, and the companion's two, are
// inactive.
func (e *LinuxHostExecutor) StopListeners(ctx context.Context, i ExecutorIdentity) error {
	if os.Geteuid() != 0 || ctx == nil || ctx.Err() != nil || !username(i.username) || i.uid < 1000 || i.uid > 60000 {
		return ErrInvalid
	}
	units := listenerUnits(i.username)
	_, _ = e.command(ctx, systemctl, append([]string{"stop"}, units...)...)
	_, _ = e.command(ctx, systemctl, append([]string{"reset-failed"}, units...)...)
	// The person's secrets companion stops with them (ADR 0040), in a call
	// of its own: an installation without the companion templates cannot
	// load those instances, and a refused name must not keep the daemon's
	// stop from running. A unit that cannot load reads as inactive.
	companion := companionUnits(i.username)
	_, _ = e.command(ctx, systemctl, append([]string{"stop"}, companion...)...)
	_, _ = e.command(ctx, systemctl, append([]string{"reset-failed"}, companion...)...)
	for _, unit := range append(units, companion...) {
		b, err := e.command(ctx, systemctl, "show", unit, "--property=ActiveState", "--no-pager")
		if err != nil || string(b) != "ActiveState=inactive\n" {
			return ErrInvalid
		}
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	return retireCompanionUse(i)
}

func (w Writer) stopReport(user string, err error) {
	if w.StopEvent != nil {
		w.StopEvent(user, err == nil)
	}
}

// handleStopRevoked answers root's revocation, relayed by the gateway after
// host apply published a site.json that no longer admits someone: it stops
// every revoked binding's listeners and replies with an empty access page.
// The request names nobody, so the gateway can ask for nothing the broker's
// own start would not do. A failed stop is unavailable; the revocation is
// already committed and stays, and asking again repeats only the stop.
func (w Writer) handleStopRevoked(ctx context.Context) Reply {
	state, err := w.stopRevoked(ctx, "", w.stopReport)
	if err != nil {
		return failure(StateUnavailable)
	}
	mode := "allowlist"
	if w.AdmitAny {
		mode = "any"
	}
	return Reply{Version: 1, Access: &AccessPage{Mode: mode, RuntimeAdmission: state.runtimeAdmission, Rows: []AccessRow{}}, Generation: state.generation, Epoch: state.epoch}
}
