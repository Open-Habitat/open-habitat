//go:build linux

package provision

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"slices"
	"sort"
	"strings"

	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

// Initialization is installation policy, not an identity binding. The offline
// operator may seed an empty broker; only Writer may ever create bindings.
type Initialization struct {
	GatewayUID uint32 `json:"gateway_uid"`
	GatewayGID uint32 `json:"gateway_gid"`
	UIDMin     uint32 `json:"uid_min"`
	UIDMax     uint32 `json:"uid_max"`
}

// InstallationState reports the durable policy and watermark separately. A
// published epoch is not evidence that the running broker has observed it.
type InstallationState struct {
	Policy        Initialization `json:"policy"`
	Admission     []string       `json:"admission"`
	BoundSubjects []string       `json:"bound_subjects"`
	// AccountNames are the published operator alternates (ADR 0004): the
	// account name an operator-admitted subject gets at first sign-in.
	AccountNames map[string]string `json:"account_names"`
	// BoundAccounts is each bound subject's committed account name, which
	// never changes; a declared name is checked against it.
	BoundAccounts map[string]string `json:"bound_accounts"`
	// Host-local observations need the committed UID, not an NSS lookup by name.
	BoundUIDs     map[string]uint32 `json:"-"`
	Epoch         uint64            `json:"epoch"`
	ObservedEpoch uint64            `json:"observed_epoch"`
	Generation    uint64            `json:"generation"`
	Token         string            `json:"token"`
	// RuntimeAdmission is the switch as published; Runtime is the site_admin
	// source, which host apply reports but never converges.
	RuntimeAdmission bool           `json:"runtime_admission"`
	OIDCAdmission    bool           `json:"oidc_admission,omitempty"`
	Runtime          []RuntimeEntry `json:"runtime"`
	DeclaredTeams    []DeclaredTeam `json:"declared_teams,omitempty"`
	teams            []teamSource
	// TeamAdmitted are the ids a listed team's member record admits; like
	// Runtime, the broker's and never converged by host apply.
	TeamAdmitted []string `json:"team_admitted"`
	// Removing are the subjects whose removal has entered its data stage
	// (removing): under way, unlike a removal still waiting for its due
	// time. A host upgrade does not start while there is one.
	Removing []string `json:"removing"`
	// Link is the source redeemed sign-in grants wrote (ADR 0041), with each
	// person's committed account; like Runtime, never converged by host
	// apply. SignInGrant is the latest grant `host sign-in-link` wrote,
	// without its secret's hash, or nil.
	Link        []LinkEntry       `json:"link"`
	SignInGrant *SignInGrantState `json:"sign_in_grant,omitempty"`
}

// LinkEntry is one person a sign-in link admitted. Account is empty for an
// entry whose setup did not finish, which admits nobody.
type LinkEntry struct {
	ID      string `json:"id"`
	Account string `json:"account,omitempty"`
	At      string `json:"at"`
}

// SignInGrantState is what root may read of a grant: what it does, for
// which account, and when it was made, expires and was used.
type SignInGrantState struct {
	Kind     string `json:"kind"`
	Account  string `json:"account,omitempty"`
	Created  string `json:"created"`
	Expires  string `json:"expires"`
	Redeemed string `json:"redeemed,omitempty"`
}

// RuntimeEntry is a site_admin admission as host plan reports it.
type RuntimeEntry struct {
	ID        string `json:"id"`
	State     string `json:"state"`
	Bound     bool   `json:"bound"`
	LoginHint string `json:"login_hint"`
	Actor     string `json:"actor"`
	At        string `json:"at"`
}

// Admits is the effective admission, the union of both sources.
func (s InstallationState) Admits(id string) bool {
	if slices.Contains(s.Admission, id) {
		return true
	}
	return s.RuntimeAdmits(id)
}

// RuntimeAdmits reports whether the broker's own sources admit id: a
// sign-in link's entry, the site_admin entries or a listed team's member
// record.
func (s InstallationState) RuntimeAdmits(id string) bool {
	for _, x := range s.Link {
		if x.ID == id {
			return true
		}
	}
	for _, x := range s.Runtime {
		if x.ID == id {
			return x.State == "admitted"
		}
	}
	return s.OIDCAdmission && subject.OIDC(id) || slices.Contains(s.TeamAdmitted, id)
}

// InspectInstallation is root-local and read-only, including on failure. It
// shares the broker's directory lock and strict state parser.
func InspectInstallation(ctx context.Context) (InstallationState, error) {
	if os.Geteuid() != 0 {
		return InstallationState{}, ErrInvalid
	}
	return inspectInstallation(ctx, brokerState, 0)
}

func initializationConfig(p Initialization) brokerConfig {
	return brokerConfig{Version: 1, GatewayUID: p.GatewayUID, GatewayGID: p.GatewayGID, UIDMin: p.UIDMin, UIDMax: p.UIDMax, StateDir: brokerState, Admission: "allowlist"}
}
func installationAt(ctx context.Context, fd int, owner uint32) (InstallationState, error) {
	var s InstallationState
	// Unknown files may be operator evidence. Never repair or erase them; known
	// incomplete transactions always block, including allowlist staging.
	for _, n := range []string{"pending.json", "pending.json.next", "bindings.json.next", "head.json.next", "allowlist.json.next"} {
		if !absent(fd, n) {
			return s, ErrInvalid
		}
	}
	cb, e := readAt(fd, "broker.json", owner)
	if e != nil {
		return s, e
	}
	cfg, e := parseBrokerConfig(cb)
	if e != nil || cfg.Admission != "allowlist" {
		return s, ErrInvalid
	}
	a, l, ab, lb, e := stateAt(ctx, fd, owner)
	if e != nil {
		return s, e
	}
	hb, e := readAt(fd, "head.json", owner)
	if e != nil {
		return s, e
	}
	var h head
	if decode(hb, &h, "version", "epoch", "generation") != nil || h.Version != 1 || h.Epoch == 0 || h.Epoch > a.Epoch || h.Generation != l.Generation {
		return s, ErrInvalid
	}
	s.Policy = Initialization{cfg.GatewayUID, cfg.GatewayGID, cfg.UIDMin, cfg.UIDMax}
	s.Admission = []string{}
	s.BoundSubjects = []string{}
	s.AccountNames = map[string]string{}
	s.BoundAccounts = map[string]string{}
	s.BoundUIDs = map[string]uint32{}
	for _, x := range a.IDs {
		if x.Alternate != "" {
			s.AccountNames[x.ID] = x.Alternate
		}
		s.Admission = append(s.Admission, x.ID)
	}
	for _, x := range l.Bindings {
		if x.UID < cfg.UIDMin || x.UID > cfg.UIDMax {
			return InstallationState{}, ErrInvalid
		}
		s.BoundSubjects = append(s.BoundSubjects, x.ID)
		s.BoundAccounts[x.ID] = x.Username
		s.BoundUIDs[x.ID] = x.UID
	}
	sort.Strings(s.Admission)
	sort.Strings(s.BoundSubjects)
	s.RuntimeAdmission, s.OIDCAdmission = a.RuntimeAdmission, a.OIDCAdmission
	s.DeclaredTeams = declaredTeams(a)
	s.teams = a.Teams
	s.Runtime = []RuntimeEntry{}
	for _, x := range a.Runtime {
		s.Runtime = append(s.Runtime, RuntimeEntry{ID: x.ID, State: x.State, Bound: slices.Contains(s.BoundSubjects, x.ID), LoginHint: x.LoginHint, Actor: x.Actor, At: x.At})
	}
	s.TeamAdmitted = []string{}
	for _, x := range a.Members {
		if a.teamAdmits(x.ID) {
			s.TeamAdmitted = append(s.TeamAdmitted, x.ID)
		}
	}
	s.Removing = []string{}
	for _, x := range a.Removals {
		if x.Stage == RemovalRemoving {
			s.Removing = append(s.Removing, x.ID)
		}
	}
	s.Link = []LinkEntry{}
	for _, x := range a.Link {
		s.Link = append(s.Link, LinkEntry{ID: x.ID, Account: s.BoundAccounts[x.ID], At: x.At})
	}
	// The grant is beside the transaction files, not one of them: an
	// unreadable one is reported as none and never blocks host maintenance.
	if g, e := readGrant(fd, owner); e == nil && g != nil {
		s.SignInGrant = &SignInGrantState{Kind: g.Kind, Account: g.Username, Created: g.Created, Expires: g.Expires, Redeemed: g.Redeemed}
	}
	s.Epoch = a.Epoch
	s.ObservedEpoch = h.Epoch
	s.Generation = l.Generation
	sum := sha256.New()
	for _, b := range [][]byte{cb, ab, lb, hb} {
		sum.Write(b)
		sum.Write([]byte{0})
	}
	s.Token = hex.EncodeToString(sum.Sum(nil))
	return s, nil
}
func inspectInstallation(ctx context.Context, dir string, owner uint32) (InstallationState, error) {
	fd, e := lockedDir(ctx, dir, owner)
	if e != nil {
		return InstallationState{}, e
	}
	defer unix.Close(fd)
	return installationAt(ctx, fd, owner)
}

// InitializeBroker publishes a complete empty broker in a single no-replace
// rename. Its trusted private parent must already exist. Interrupted staging is
// preserved for diagnosis, never mistaken for permission to reseed. Availability
// checks for the reserved pool belong to the caller's host preflight.
func InitializeBroker(ctx context.Context, p Initialization, ids []string) (bool, error) {
	if os.Geteuid() != 0 {
		return false, ErrInvalid
	}
	return initializeBroker(ctx, "/var/lib/open-habitat", "broker", p, ids, 0, nil)
}
func validAdmission(ids []string) bool {
	if ids == nil || len(ids) > 128 {
		return false
	}
	seen := map[string]bool{}
	for _, id := range ids {
		if !subjectID(id) || seen[id] {
			return false
		}
		seen[id] = true
	}
	return true
}

// validAccountNames accepts operator alternates only for listed operator
// GitHub subjects, whose first sign-in creates the account: valid, unique
// account names without the secrets companion
// suffix (ADR 0040), so no declared name is another's companion either.
func validAccountNames(ids []string, names map[string]string) bool {
	if len(names) > len(ids) {
		return false
	}
	taken := map[string]bool{}
	for id, name := range names {
		if !slices.Contains(ids, id) || !githubSubject(id) || !username(name) || strings.HasSuffix(name, companionSuffix) || taken[name] {
			return false
		}
		taken[name] = true
	}
	return true
}
func initializeBroker(ctx context.Context, parent, name string, p Initialization, ids []string, owner uint32, after func(string) error) (bool, error) {
	cfg := initializationConfig(p)
	if _, e := parseBrokerConfig(marshal(cfg)); e != nil || !validAdmission(ids) || name != "broker" {
		return false, ErrInvalid
	}
	fd, e := lockedDir(ctx, parent, owner)
	if e != nil {
		return false, e
	}
	defer unix.Close(fd)
	stage := ".broker-initialize"
	if !absent(fd, stage) {
		return false, ErrInvalid
	}
	if !absent(fd, name) {
		s, e := inspectInstallation(ctx, parent+"/"+name, owner)
		if e != nil || s.Policy != p {
			return false, ErrInvalid
		}
		// A repeat never resets policy, epochs or bindings. Admission convergence is
		// a separate monotonic transaction, not another initializer invocation.
		want := append([]string{}, ids...)
		sort.Strings(want)
		if !equalStrings(s.Admission, want) {
			return false, ErrInvalid
		}
		return false, nil
	}
	a := allowFile{Version: 1, Epoch: 1, IDs: []allowed{}}
	sorted := append([]string{}, ids...)
	sort.Strings(sorted)
	for _, id := range sorted {
		a.IDs = append(a.IDs, allowed{ID: id})
	}
	files := []struct {
		name  string
		value any
	}{{"broker.json", cfg}, {"allowlist.json", a}, {"bindings.json", ledgerFile{Version: 1, Generation: 1, Bindings: []binding{}}}, {"head.json", head{Version: 1, Epoch: 1, Generation: 1}}}
	for _, f := range files {
		if int64(len(marshal(f.value))) > fileLimit(f.name) {
			return false, ErrInvalid
		}
	}
	if ctx.Err() != nil {
		return false, ctx.Err()
	}
	if unix.Mkdirat(fd, stage, 0700) != nil || durable(fd) != nil {
		return false, ErrInvalid
	}
	sf, e := unix.Openat(fd, stage, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if e != nil {
		return false, e
	}
	defer unix.Close(sf)
	for _, f := range files {
		if ctx.Err() != nil {
			return false, ctx.Err()
		}
		if e = writeNew(sf, f.name, marshal(f.value)); e != nil {
			return false, e
		}
		if after != nil {
			if e = after(f.name); e != nil {
				return false, e
			}
		}
	}
	if ctx.Err() != nil {
		return false, ctx.Err()
	}
	if e = unix.Renameat2(fd, stage, fd, name, unix.RENAME_NOREPLACE); e != nil {
		return false, e
	}
	if e = durable(fd); e != nil {
		return false, e
	}
	if after != nil {
		if e = after("published"); e != nil {
			return false, e
		}
	}
	return true, nil
}
func equalStrings(a, b []string) bool { return bytes.Equal(marshal(a), marshal(b)) }

// PublishAdmission is a compare-and-publish transaction, not an admission API on
// the broker listener. It replaces the operator people, team declarations and
// runtime-admission switch; site_admin person entries are carried over.
// The caller must keep entry points closed and revoke subjects the new
// effective admission drops *before* this call. It must then wait for
// ObservedEpoch; this function never advances the broker's head on its behalf.
// names are the operator alternates, keyed by subject; each subject must be
// in ids. An existing account is never renamed: a name that differs from a
// bound subject's account, or the removal of a bound subject's published
// name while the subject stays in ids, is refused. Dropping the subject from
// ids drops its inert alternate; the binding keeps its name.
func PublishAdmission(ctx context.Context, expectedToken string, ids []string, names map[string]string, runtimeAdmission, oidcAdmission bool, teams ...DeclaredTeam) (InstallationState, error) {
	if os.Geteuid() != 0 {
		return InstallationState{}, ErrInvalid
	}
	return publishAdmission(ctx, brokerState, 0, expectedToken, ids, names, runtimeAdmission, oidcAdmission, teams...)
}

// PreviewAdmission reports which subjects must be revoked while the old
// policy still authorizes them. PublishAdmission must compare the same token
// after revocation, so an observation cannot change the drop set in between.
func PreviewAdmission(ctx context.Context, ids []string, names map[string]string, runtimeAdmission, oidcAdmission bool, teams []DeclaredTeam) (InstallationState, []string, error) {
	if os.Geteuid() != 0 {
		return InstallationState{}, nil, ErrInvalid
	}
	return previewAdmission(ctx, brokerState, 0, ids, names, runtimeAdmission, oidcAdmission, teams)
}

func previewAdmission(ctx context.Context, dir string, owner uint32, ids []string, names map[string]string, runtimeAdmission, oidcAdmission bool, teams []DeclaredTeam) (InstallationState, []string, error) {
	fd, err := lockedDir(ctx, dir, owner)
	if err != nil {
		return InstallationState{}, nil, err
	}
	defer unix.Close(fd)
	s, err := installationAt(ctx, fd, owner)
	if err != nil {
		return InstallationState{}, nil, err
	}
	current, next, err := planAdmissionAt(ctx, fd, owner, s, ids, names, runtimeAdmission, oidcAdmission, teams)
	if err != nil {
		return InstallationState{}, nil, err
	}
	var drop []string
	for _, id := range next.Revoked {
		if !slices.Contains(current.Revoked, id) {
			drop = append(drop, id)
		}
	}
	return s, drop, nil
}

// operatorPublication is the admission file host apply stages. Bound ids it
// drops with nothing else admitting them are recorded as revoked, so the
// broker stops their listeners (stopRevoked).
func operatorPublication(current allowFile, ids []string, names map[string]string, runtimeAdmission, oidcAdmission bool, bound map[string]bool, teams ...DeclaredTeam) (allowFile, error) {
	want := append([]string{}, ids...)
	sort.Strings(want)
	next := allowFile{Version: 1, Epoch: current.Epoch + 1, IDs: []allowed{}, RuntimeAdmission: runtimeAdmission, OIDCAdmission: oidcAdmission, Runtime: current.Runtime, Removals: current.Removals, Link: current.Link}
	if err := publishTeams(current, &next, teams); err != nil {
		return allowFile{}, err
	}
	for _, id := range want {
		next.IDs = append(next.IDs, allowed{ID: id, Alternate: names[id]})
	}
	keepRevoked(current, &next, bound)
	return next, nil
}

// ErrAdmissionRemovalPending refuses a site.json admission of a person
// whose removal is scheduled.
var ErrAdmissionRemovalPending = errors.New("admission of a person whose removal is pending")

// ErrAccountNameBound refuses a declared account name that would rename an
// existing account: a different name for a bound subject, or removing the
// published name of a bound subject who stays admitted.
var ErrAccountNameBound = errors.New("declared account name differs from an existing account")

// ErrAccountNameTaken refuses a declared name that is another person's
// account or that person's secrets companion.
var ErrAccountNameTaken = errors.New("declared account name belongs to another person")

// accountNamesConflict is the broker-state half of a declaration's check;
// host occupancy is the operator's preflight and the writer's at sign-in.
func accountNamesConflict(s InstallationState, ids []string, names map[string]string) error {
	for _, id := range ids {
		account, bound := s.BoundAccounts[id]
		if !bound {
			continue
		}
		declared, ok := names[id]
		if ok && declared != account || !ok && s.AccountNames[id] != "" {
			return ErrAccountNameBound
		}
	}
	for id, name := range names {
		if _, bound := s.BoundAccounts[id]; bound {
			continue
		}
		for other, account := range s.BoundAccounts {
			if other != id && (account == name || companionName(account) == name) {
				return ErrAccountNameTaken
			}
		}
	}
	return nil
}

// AccountNamesConflict reports, without changing anything, whether
// publishing names would be refused against the broker state s.
func AccountNamesConflict(s InstallationState, ids []string, names map[string]string) error {
	if !validAccountNames(ids, names) {
		return ErrInvalid
	}
	return accountNamesConflict(s, ids, names)
}

func equalNames(a, b map[string]string) bool {
	if len(a) != len(b) {
		return false
	}
	for k, v := range a {
		if b[k] != v {
			return false
		}
	}
	return true
}

func publishAdmission(ctx context.Context, dir string, owner uint32, token string, ids []string, names map[string]string, runtimeAdmission, oidcAdmission bool, teams ...DeclaredTeam) (InstallationState, error) {
	fd, e := lockedDir(ctx, dir, owner)
	if e != nil {
		return InstallationState{}, e
	}
	defer unix.Close(fd)
	s, e := installationAt(ctx, fd, owner)
	if e != nil {
		return s, e
	}
	if token == "" || s.Token != token || s.ObservedEpoch != s.Epoch {
		return InstallationState{}, ErrInvalid
	}
	current, next, e := planAdmissionAt(ctx, fd, owner, s, ids, names, runtimeAdmission, oidcAdmission, teams)
	if e != nil {
		return InstallationState{}, e
	}
	if current.Epoch == next.Epoch {
		return s, nil
	}
	if ctx.Err() != nil {
		return InstallationState{}, ctx.Err()
	}
	if e = replace(fd, "allowlist.json", marshal(next)); e != nil {
		return InstallationState{}, e
	}
	return installationAt(ctx, fd, owner)
}

func planAdmissionAt(ctx context.Context, fd int, owner uint32, s InstallationState, ids []string, names map[string]string, runtimeAdmission, oidcAdmission bool, teams []DeclaredTeam) (allowFile, allowFile, error) {
	if !validAdmission(ids) || !validAccountNames(ids, names) || !ValidDeclaredTeams(teams) || s.Epoch != s.ObservedEpoch {
		return allowFile{}, allowFile{}, ErrInvalid
	}
	current, ledger, _, _, e := stateAt(ctx, fd, owner)
	if e != nil || current.Epoch != s.Epoch {
		return allowFile{}, allowFile{}, ErrInvalid
	}
	want := slices.Clone(ids)
	sort.Strings(want)
	wantTeams := slices.Clone(teams)
	slices.SortFunc(wantTeams, compareDeclaredTeams)
	if slices.Equal(s.Admission, want) && equalNames(s.AccountNames, names) && s.RuntimeAdmission == runtimeAdmission && s.OIDCAdmission == oidcAdmission && slices.Equal(s.DeclaredTeams, wantTeams) {
		return current, current, nil
	}
	if e = accountNamesConflict(s, ids, names); e != nil {
		return allowFile{}, allowFile{}, e
	}
	if s.Epoch == ^uint64(0) {
		return allowFile{}, allowFile{}, ErrInvalid
	}
	bound := map[string]bool{}
	for _, b := range ledger.Bindings {
		bound[b.ID] = true
	}
	// A person whose removal is scheduled is not admitted again by
	// site.json until the removal is cancelled (ADR 0037): the data stage
	// may already be deleting their home.
	for _, id := range ids {
		if current.removal(id) != nil {
			return allowFile{}, allowFile{}, ErrAdmissionRemovalPending
		}
	}
	next, e := operatorPublication(current, ids, names, runtimeAdmission, oidcAdmission, bound, teams...)
	if e == nil && len(marshal(next)) > maxAllowlist {
		e = ErrInvalid
	}
	return current, next, e
}

// MaintenanceIdentities exposes verified committed native identities to the
// deliberate root operator. It never creates/restores an account or socket and
// includes revoked bindings: their native services can still consume a runtime.
func MaintenanceIdentities(ctx context.Context) ([]ExecutorIdentity, error) {
	if os.Geteuid() != 0 {
		return nil, ErrInvalid
	}
	fd, e := lockedDir(ctx, brokerState, 0)
	if e != nil {
		return nil, e
	}
	defer unix.Close(fd)
	state, e := installationAt(ctx, fd, 0)
	if e != nil {
		return nil, e
	}
	_, ledger, _, _, e := stateAt(ctx, fd, 0)
	if e != nil {
		return nil, e
	}
	executor := NewLinuxHostExecutor(state.Policy.GatewayUID, state.Policy.GatewayGID)
	ids := []ExecutorIdentity{}
	for _, b := range ledger.Bindings {
		i := b.identity()
		if e = executor.persistentIdentity(ctx, i); e != nil {
			return nil, e
		}
		ids = append(ids, i)
	}
	return ids, nil
}
