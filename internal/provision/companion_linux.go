//go:build linux

package provision

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

// A person's secrets companion (ADR 0040) is a system account of its own,
// `<person>-secrets`, created by the broker beside a committed binding and
// recorded in that binding as companion_uid. It holds the person's isolated
// integration credentials, so it must never be the person, the gateway, root
// or a member of any group: what it can do is exactly what the kernel gives
// that one UID. The broker
//
//   - creates it for an admitted binding that has none, under the ledger lock,
//     and records its UID in the same lock (a binding committed before
//     companions existed gets one the same way, at broker startup);
//   - starts its control socket through the companion socket's own root
//     activation check, never pulling the service in through a dependency;
//   - stops its units with the person's listeners, and deletes its account
//     and state with the person.
//
// A companion that cannot be created or verified leaves the person's own
// binding, login and daemon untouched: the companion stays inactive and the
// broker reports a fixed guard. An existing account of the companion's name
// that the ledger does not record is never adopted.

const (
	companionHome      = "/nonexistent"
	companionShell     = "/usr/sbin/nologin"
	companionStateBase = "/var/lib/oh-secrets"
	companionBinary    = "/opt/open-habitat/current/open-habitat"
)

// companionName is the companion account of person, or "" when the suffixed
// name is not a valid account name (a person name longer than 24 bytes).
func companionName(person string) string {
	if !username(person) || strings.HasSuffix(person, companionSuffix) {
		return ""
	}
	name := person + companionSuffix
	if !username(name) {
		return ""
	}
	return name
}

// companionUIDValid accepts only the system account range: useradd
// --system allocates there, and the people's pool starts at 1000.
func companionUIDValid(uid uint32) bool { return uid >= 100 && uid < 1000 }

func companionSocketFor(person string) string {
	return filepath.Join(socketBase, person, "secrets.sock")
}

func companionStateFor(person string) string { return filepath.Join(companionStateBase, person) }

func companionUnits(person string) []string {
	return []string{"open-habitat-secrets@" + person + ".service", "open-habitat-secrets@" + person + ".socket"}
}

// companionUseUnit is the companion's Microsoft use socket (ADR 0042). Its
// template may be absent on an installation that predates it; when present,
// it is verified as exactly as the control socket, stopped with the
// companion, and started only for a connection that has been cut over.
func companionUseUnit(person string) string { return "open-habitat-secrets-use@" + person + ".socket" }

// companionHost is the companion part of the native executor. Test
// executors that do not implement it simply have no companions.
type companionHost interface {
	CreateCompanion(context.Context, ExecutorIdentity) (uint32, error)
	VerifyCompanion(context.Context, ExecutorIdentity) error
	StartCompanion(context.Context, ExecutorIdentity) error
	// StartCompanionUse starts the Microsoft use socket of a companion that
	// holds a connection; CompanionHolds says whether it holds one.
	StartCompanionUse(context.Context, ExecutorIdentity) error
	CompanionHolds(ExecutorIdentity) bool
	// StartCompanionService starts the service of a companion that holds a
	// static key, so its key route serves without waiting for the gateway;
	// CompanionHoldsKey says whether it holds one.
	StartCompanionService(context.Context, ExecutorIdentity) error
	CompanionHoldsKey(ExecutorIdentity) bool
}

var errCompanion = errors.New("companion refused")

// CreateCompanion creates the companion account of a committed person that
// has none recorded, and returns its UID. Only a name, group and state path
// that are all absent are accepted: an existing companion-named account, or
// a leftover state directory, is drift for an operator, never adopted.
func (e *LinuxHostExecutor) CreateCompanion(ctx context.Context, i ExecutorIdentity) (uint32, error) {
	if os.Geteuid() != 0 || ctx == nil || ctx.Err() != nil || i.companionUID != 0 || !e.removalIdentity(i) {
		return 0, errCompanion
	}
	name := companionName(i.username)
	if name == "" {
		return 0, errCompanion
	}
	if checkCompanionUseVacant(i) != nil {
		return 0, errCompanion
	}
	for _, pair := range [][2]string{{"passwd", name}, {"group", name}} {
		ok, err := e.vacant(ctx, pair[0], pair[1])
		if err != nil || !ok {
			return 0, errCompanion
		}
	}
	if e.noSupplementaryGroups(ctx, name) != nil {
		return 0, errCompanion
	}
	// systemd creates /var/lib/oh-secrets with the first companion's
	// StateDirectory; until then only its parents can be checked.
	if safeParents(companionStateBase) != nil {
		return 0, errCompanion
	}
	if gone, err := missing(companionStateBase); err != nil {
		return 0, errCompanion
	} else if !gone {
		if st, err := statNoFollow(companionStateBase); err != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Uid != 0 || st.Mode&0022 != 0 {
			return 0, errCompanion
		}
		if gone, err := missing(companionStateFor(i.username)); err != nil || !gone {
			return 0, errCompanion
		}
	}
	if _, err := e.command(ctx, useradd, "--system", "--user-group", "--no-create-home", "--home-dir", companionHome, "--shell", companionShell, "--comment", "", "--", name); err != nil {
		return 0, errCompanion
	}
	record, found, err := e.lookup(ctx, "passwd", name)
	if err != nil || !found {
		return 0, errCompanion
	}
	parts := strings.Split(record, ":")
	if len(parts) != 7 {
		return 0, errCompanion
	}
	uid, ok := parseUID(parts[2])
	if !ok {
		return 0, errCompanion
	}
	i.companionUID = uid
	if e.companionRecord(ctx, i) != nil {
		return 0, errCompanion
	}
	return uid, ctx.Err()
}

func parseUID(s string) (uint32, bool) {
	if !numericID(s) || len(s) > 5 {
		return 0, false
	}
	var n uint32
	for _, c := range s {
		n = n*10 + uint32(c-'0')
	}
	return n, number(n) == s
}

// companionRecord checks every NSS field of the recorded companion: its own
// name and UID, its own group with no members, no supplementary group, no
// home and no login shell, and none of the person's or gateway's IDs.
func (e *LinuxHostExecutor) companionRecord(ctx context.Context, i ExecutorIdentity) error {
	name := companionName(i.username)
	if name == "" || !companionUIDValid(i.companionUID) || i.companionUID == i.uid || i.companionUID == e.GatewayUID {
		return errCompanion
	}
	byName, ok, err := e.lookup(ctx, "passwd", name)
	if err != nil || !ok {
		return errCompanion
	}
	byID, ok, err := e.lookup(ctx, "passwd", number(i.companionUID))
	if err != nil || !ok || byID != byName {
		return errCompanion
	}
	parts := strings.Split(byName, ":")
	if len(parts) != 7 || parts[0] != name || parts[2] != number(i.companionUID) || parts[5] != companionHome || parts[6] != companionShell {
		return errCompanion
	}
	gid, ok := parseUID(parts[3])
	if !ok || gid == 0 || gid == i.uid || gid == e.GatewayGID {
		return errCompanion
	}
	g, ok, err := e.lookup(ctx, "group", name)
	if err != nil || !ok {
		return errCompanion
	}
	fields := strings.Split(g, ":")
	if len(fields) != 4 || fields[0] != name || fields[2] != number(gid) || fields[3] != "" {
		return errCompanion
	}
	byGID, ok, err := e.lookup(ctx, "group", number(gid))
	if err != nil || !ok || byGID != g {
		return errCompanion
	}
	if e.noSupplementaryGroups(ctx, name) != nil {
		return errCompanion
	}
	return ctx.Err()
}

// companionUnitPolicy checks the effective properties of the companion's
// two units, so a drop-in that adds a TCP listener, widens the socket, runs
// the service as someone else or gives it a group is refused.
func (e *LinuxHostExecutor) companionUnitPolicy(ctx context.Context, i ExecutorIdentity) error {
	name := companionName(i.username)
	if name == "" {
		return errCompanion
	}
	service, socket := companionUnits(i.username)[0], companionUnits(i.username)[1]
	b, err := e.command(ctx, systemctl, "show", socket, "--property=LoadState,FragmentPath,SocketMode,DirectoryMode,SocketUser,SocketGroup,RemoveOnStop,FileDescriptorName,Triggers,Listen,Accept,ExecStartPre,DropInPaths", "--no-pager")
	if err != nil || !properties(b, map[string]string{"LoadState": "loaded", "SocketMode": "0660", "DirectoryMode": "0710", "SocketUser": name, "SocketGroup": "open-habitat-gateway", "RemoveOnStop": "yes", "FileDescriptorName": "secrets", "Triggers": service, "Listen": companionSocketFor(i.username) + " (Stream)", "Accept": "no", "DropInPaths": ""}) || !strings.Contains(string(b), "FragmentPath=/") {
		return errCompanion
	}
	// The socket's root activation check must stay exactly the one command:
	// a drop-in that resets or replaces it would bind without the check.
	if !exactExec(b, "ExecStartPre", companionBinary+" secrets-activation-check "+i.username) {
		return errCompanion
	}
	if err := e.companionUsePolicy(ctx, i, name, service); err != nil {
		return err
	}
	b, err = e.command(ctx, systemctl, "show", service, "--property=LoadState,User,Group,SupplementaryGroups,NoNewPrivileges,ProtectHome,DynamicUser,DropInPaths,ExecStart,EnvironmentFiles,KillMode", "--no-pager")
	// No drop-in may change either unit: the shipped templates, which host
	// maintenance verifies byte for byte, are the whole policy, so a
	// capability, group or path a drop-in would add cannot pass.
	if err != nil || !properties(b, map[string]string{"LoadState": "loaded", "User": name, "Group": name, "SupplementaryGroups": "", "NoNewPrivileges": "yes", "ProtectHome": "yes", "DynamicUser": "no", "DropInPaths": "", "KillMode": "control-group", "EnvironmentFiles": filepath.Join(companionUseBase, usePinName(i)) + " (ignore_errors=no)"}) {
		return errCompanion
	}
	if !exactExec(b, "ExecStart", companionBinary+" secrets exec --person "+i.username) {
		return errCompanion
	}
	return ctx.Err()
}

// companionUsePolicy checks the Microsoft use socket when its template is
// installed: bound by root at exactly the use path, with no SocketUser or
// SocketGroup (systemd's chown of a path in the companion's directory would
// follow a link the companion put there), behind the same root activation check, passing its descriptor only
// to the companion's service. An absent template is an installation that
// predates it, where nothing can bind the use path but the companion itself,
// whose directory the activation check keeps empty of anything else.
func (e *LinuxHostExecutor) companionUsePolicy(ctx context.Context, i ExecutorIdentity, name, service string) error {
	b, err := e.command(ctx, systemctl, "show", companionUseUnit(i.username), "--property=LoadState,FragmentPath,SocketMode,SocketUser,SocketGroup,RemoveOnStop,FileDescriptorName,Triggers,Listen,Accept,ExecStartPre,DropInPaths", "--no-pager")
	if err != nil {
		return errCompanion
	}
	if properties(b, map[string]string{"LoadState": "not-found", "FragmentPath": "", "DropInPaths": "", "Triggers": ""}) {
		return nil
	}
	if !properties(b, map[string]string{"LoadState": "loaded", "SocketMode": "0660", "SocketUser": "", "SocketGroup": "", "RemoveOnStop": "yes", "FileDescriptorName": "microsoft", "Triggers": service, "Listen": companionMicrosoftSocketFor(i.username) + " (Stream)", "Accept": "no", "DropInPaths": ""}) || !strings.Contains(string(b), "FragmentPath=/") {
		return errCompanion
	}
	if !exactExec(b, "ExecStartPre", companionBinary+" secrets-activation-check "+i.username) {
		return errCompanion
	}
	return nil
}

// exactExec accepts exactly one structured key line running argv (a
// space-joined command line of the fixed binary), failing on errors.
func exactExec(b []byte, key, argv string) bool {
	want := key + "={ path=" + companionBinary + " ; argv[]=" + argv + " ;"
	count := 0
	for _, line := range strings.Split(string(b), "\n") {
		if strings.HasPrefix(line, key+"=") {
			count++
			if !strings.HasPrefix(line, want) || strings.Count(line, "argv[]=") != 1 || strings.Count(line, "{ path=") != 1 || !strings.Contains(line, "ignore_errors=no") {
				return false
			}
		}
	}
	return count == 1
}

// VerifyCompanion is the companion's whole check: its NSS record and its
// units. It never repairs either.
func (e *LinuxHostExecutor) VerifyCompanion(ctx context.Context, i ExecutorIdentity) error {
	if os.Geteuid() != 0 || ctx == nil || ctx.Err() != nil || !e.removalIdentity(i) {
		return errCompanion
	}
	if err := e.companionRecord(ctx, i); err != nil {
		return err
	}
	return e.companionUnitPolicy(ctx, i)
}

// StartCompanion starts the companion's control socket of a committed,
// admitted person whose companion verifies. The socket's own root check
// (secrets-activation-check) repeats the verification under the ledger lock
// before systemd binds it; the service then starts only when the gateway
// connects. An active socket is left as it is.
func (e *LinuxHostExecutor) StartCompanion(ctx context.Context, i ExecutorIdentity) error {
	if e.VerifyCompanion(ctx, i) != nil {
		return errCompanion
	}
	socket := companionUnits(i.username)[1]
	b, err := e.command(ctx, systemctl, "show", socket, "--property=ActiveState", "--no-pager")
	if err != nil {
		return errCompanion
	}
	switch string(b) {
	case "ActiveState=active\n":
		base, err := openCompanionUseBase()
		if err != nil {
			return errCompanion
		}
		defer unix.Close(base)
		return reconcileCompanionUse(base, i, false)
	case "ActiveState=inactive\n", "ActiveState=failed\n":
	default:
		return errCompanion
	}
	start, cancel := context.WithTimeout(context.WithoutCancel(ctx), 45*time.Second)
	defer cancel()
	if ctx.Err() != nil {
		return errCompanion
	}
	if _, err := e.command(start, systemctl, "start", socket); err != nil {
		return errCompanion
	}
	return nil
}

// removeCompanion is part of a person's removal artifacts: it ends the
// companion's processes, deletes its state directory by descriptor and its
// account and group, observing before each step so a repeat continues.
// Nothing is deleted by name alone: the account must be exactly the
// recorded companion.
func (e *LinuxHostExecutor) removeCompanion(ctx context.Context, i ExecutorIdentity) error {
	if i.companionUID == 0 {
		return nil
	}
	name := companionName(i.username)
	if name == "" || !companionUIDValid(i.companionUID) || i.companionUID == i.uid || i.companionUID == e.GatewayUID {
		return ErrInvalid
	}
	byName, nameFound, err := e.lookup(ctx, "passwd", name)
	if err != nil {
		return ErrInvalid
	}
	byID, idFound, err := e.lookup(ctx, "passwd", number(i.companionUID))
	if err != nil {
		return ErrInvalid
	}
	if nameFound || idFound {
		if !nameFound || !idFound || byName != byID {
			return ErrInvalid
		}
		parts := strings.Split(byName, ":")
		if len(parts) != 7 || parts[0] != name || parts[2] != number(i.companionUID) || parts[5] != companionHome {
			return ErrInvalid
		}
	}
	// Only now, with the name and UID observed to be exactly the recorded
	// companion or both free, are its processes ended and its state deleted.
	if e.endProcesses(ctx, i.companionUID) != nil {
		return ErrInvalid
	}
	if removeCompanionState(i.username, i.companionUID) != nil {
		return ErrInvalid
	}
	if nameFound {
		if _, err := e.command(ctx, userdel, "--", name); err != nil {
			return ErrInvalid
		}
	}
	g, found, err := e.lookup(ctx, "group", name)
	if err != nil {
		return ErrInvalid
	}
	if found {
		fields := strings.Split(g, ":")
		if len(fields) != 4 || fields[0] != name || fields[3] != "" {
			return ErrInvalid
		}
		if _, err := e.command(ctx, groupdel, "--", name); err != nil {
			return ErrInvalid
		}
	}
	for _, pair := range [][2]string{{"passwd", name}, {"passwd", number(i.companionUID)}, {"group", name}} {
		if ok, err := e.vacant(ctx, pair[0], pair[1]); err != nil || !ok {
			return ErrInvalid
		}
	}
	return ctx.Err()
}

// removeCompanionState deletes /var/lib/oh-secrets/<person>, which must be a
// directory the companion owns, below a root-owned parent, without following
// a link or crossing a mount.
func removeCompanionState(person string, uid uint32) error {
	base, err := unix.Open(companionStateBase, unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if errors.Is(err, unix.ENOENT) {
		return nil
	}
	if err != nil {
		return err
	}
	defer unix.Close(base)
	var parent unix.Stat_t
	if unix.Fstat(base, &parent) != nil || parent.Uid != 0 || parent.Mode&0022 != 0 {
		return ErrInvalid
	}
	var st unix.Stat_t
	if err := unix.Fstatat(base, person, &st, unix.AT_SYMLINK_NOFOLLOW); err == unix.ENOENT {
		return nil
	} else if err != nil {
		return err
	}
	if st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Uid != uid || st.Dev != parent.Dev {
		return ErrInvalid
	}
	fd, err := openDir(base, person)
	if err != nil {
		return err
	}
	err = removeContents(context.Background(), fd, st.Dev)
	unix.Close(fd)
	if err != nil {
		return err
	}
	return unix.Unlinkat(base, person, unix.AT_REMOVEDIR)
}

// provideCompanions creates the companion of every admitted binding that has
// none (only one subject when only is set), records each UID in the ledger,
// and returns the identities whose companion is recorded. The ledger lock is
// taken for one companion at a time and the state is read again each time,
// as a first sign-in holds it for one account: a batch after an upgrade never
// keeps other people's authorizations waiting for all of it. A failure for
// one person is reported and skipped; it never fails the broker, a login or
// another person.
func (w Writer) provideCompanions(ctx context.Context, only string) []ExecutorIdentity {
	host, ok := w.Executor.(companionHost)
	if !ok || ctx == nil || !w.valid() {
		return nil
	}
	tried := map[string]bool{}
	for ctx.Err() == nil {
		id, more := w.provideNextCompanion(ctx, host, only, tried)
		if !more {
			break
		}
		tried[id] = true
	}
	return w.companionIdentities(ctx, only)
}

// companionCandidate is a binding that may have a companion now: committed,
// admitted, not under removal and in the people's pool.
func (w Writer) companionCandidate(a allowFile, b binding, only string) bool {
	return (only == "" || b.ID == only) && b.UID >= w.UIDMin && b.UID <= w.UIDMax && a.removal(b.ID) == nil && (w.AdmitAny || a.admits(b.ID))
}

// lockedLedger opens the committed state under the ledger lock, refusing
// pending or staged writes. The caller closes it.
func (w Writer) lockedLedger(ctx context.Context) (int, allowFile, ledgerFile, []byte, []byte, head, error) {
	var h head
	fd, err := lockedDir(ctx, w.Dir, w.owner)
	if err != nil {
		return -1, allowFile{}, ledgerFile{}, nil, nil, h, err
	}
	fail := func() (int, allowFile, ledgerFile, []byte, []byte, head, error) {
		unix.Flock(fd, unix.LOCK_UN)
		unix.Close(fd)
		return -1, allowFile{}, ledgerFile{}, nil, nil, h, ErrInvalid
	}
	for _, n := range []string{"pending.json", "pending.json.next", "bindings.json.next", "head.json.next", "allowlist.json.next"} {
		if !absent(fd, n) {
			return fail()
		}
	}
	a, l, ab, lb, err := stateAt(ctx, fd, w.owner)
	if err != nil {
		return fail()
	}
	hb, err := readAt(fd, "head.json", w.owner)
	if err != nil || decode(hb, &h, "version", "epoch", "generation") != nil || h.Version != 1 || h.Generation != l.Generation {
		return fail()
	}
	return fd, a, l, ab, lb, h, nil
}

// provideNextCompanion creates and records at most one companion under one
// hold of the ledger lock. It reports the subject it worked on and whether
// another pass may find more; a ledger it cannot read or write ends the run.
func (w Writer) provideNextCompanion(ctx context.Context, host companionHost, only string, tried map[string]bool) (string, bool) {
	fd, a, l, ab, lb, h, err := w.lockedLedger(ctx)
	if err != nil {
		return "", false
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	for idx, b := range l.Bindings {
		if tried[b.ID] || b.CompanionUID != 0 || !w.companionCandidate(a, b, only) {
			continue
		}
		if ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) || l.Generation == ^uint64(0) {
			return "", false
		}
		uid, err := host.CreateCompanion(ctx, b.identity())
		if err != nil || !companionUIDValid(uid) || l.uidTaken(uid) {
			w.guard("companion_unavailable")
			if w.CompanionEvent != nil {
				w.CompanionEvent(b.Username, false)
			}
			return b.ID, true
		}
		next := l
		next.Bindings = append([]binding{}, l.Bindings...)
		next.Bindings[idx].CompanionUID = uid
		next.Generation++
		if replace(fd, "bindings.json", marshal(next)) != nil {
			w.guard("companion_unrecorded")
			return "", false
		}
		h.Generation = next.Generation
		if replace(fd, "head.json", marshal(h)) != nil || durable(fd) != nil {
			w.guard("companion_unrecorded")
			return "", false
		}
		return b.ID, true
	}
	return "", false
}

// companionIdentities reads, under the lock, the candidates whose companion
// is recorded.
func (w Writer) companionIdentities(ctx context.Context, only string) []ExecutorIdentity {
	if ctx.Err() != nil {
		return nil
	}
	fd, a, l, _, _, _, err := w.lockedLedger(ctx)
	if err != nil {
		return nil
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	var out []ExecutorIdentity
	for _, b := range l.Bindings {
		if b.CompanionUID != 0 && w.companionCandidate(a, b, only) {
			out = append(out, b.identity())
		}
	}
	return out
}

func (l ledgerFile) uidTaken(uid uint32) bool {
	for _, b := range l.Bindings {
		if b.UID == uid || b.CompanionUID == uid {
			return true
		}
	}
	return false
}

func (w Writer) guard(stage string) {
	if w.GuardEvent != nil {
		w.GuardEvent(stage)
	}
}

// startCompanions provides and then starts companions, outside the ledger
// lock (the socket's activation check takes it). It runs off the serving
// path: after the broker's startup restore, and after a sign-in.
func (w Writer) startCompanions(ctx context.Context, only string) {
	host, ok := w.Executor.(companionHost)
	if !ok || ctx == nil {
		return
	}
	for _, i := range w.provideCompanions(ctx, only) {
		if ctx.Err() != nil {
			return
		}
		start, cancel := context.WithTimeout(ctx, 60*time.Second)
		err := host.StartCompanion(start, i)
		cancel()
		// A companion holding Microsoft connections gets its use socket
		// back after a reboot or broker restart, so the person's held
		// connections do not wait for a visit to Settings.
		if err == nil && host.CompanionHolds(i) {
			use, cancel := context.WithTimeout(ctx, companionUseBudget)
			err = host.StartCompanionUse(use, i)
			cancel()
		}
		// A companion holding a static key runs at once, after any use
		// socket so the service starts with every socket it is owed.
		if err == nil && host.CompanionHoldsKey(i) {
			service, cancel := context.WithTimeout(ctx, 60*time.Second)
			err = host.StartCompanionService(service, i)
			cancel()
		}
		if w.CompanionEvent != nil {
			w.CompanionEvent(i.username, err == nil)
		}
	}
}
