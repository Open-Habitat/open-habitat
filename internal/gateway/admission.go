package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
)

// Runtime admission (ADR 0030). The broker owns both admission sources; the
// gateway may only ask it to admit or withdraw site_admin entries, after its
// own administrator check. The gateway's part is the order that keeps every
// crash point closed: withdrawal records a durable deny and removes the
// subject's sessions before the broker withdraws; restore removes leftover
// sessions and clears the deny only after the broker confirms. Nothing here
// is retried automatically, and an unconfirmed outcome is reported as such.

// maxDenied bounds the deny list: at most every runtime entry plus slack for
// operator removals that a withdrawal raced.
const maxDenied = 512

// AccessRow and AccessPage mirror the broker's admission list.
type AccessRow struct {
	ID, Source, State, Username, LoginHint, Actor, At string
	// TeamState and Teams are the person's team member record, when one
	// exists: member, left or unconfirmed, and the pinned team ids.
	TeamState string
	Teams     []string
	// Removal is the broker's scheduled removal of the bound person.
	Removal *RemovalState
}
type AccessPage struct {
	Mode             string
	RuntimeAdmission bool
	Rows             []AccessRow
}

// AccessBroker is the broker's admission surface. Admit and Withdraw return
// ErrAccessUncertain when no definite reply arrived.
type AccessBroker interface {
	AccessList(context.Context) (AccessPage, error)
	AccessRead(context.Context, string) (AccessPage, error)
	Admit(ctx context.Context, id, loginHint, actor string) (AccessRow, error)
	Withdraw(ctx context.Context, id, actor string, keepAccount bool) (AccessRow, error)
}

// RevocationStopper is the broker's stop of every revoked person's daemon
// and sockets. Root's host apply asks for it, through the control socket,
// once a site.json that no longer admits someone is published and observed.
// It names nobody: the broker picks the people from its committed state.
type RevocationStopper interface {
	StopRevoked(context.Context) error
}

// Definite broker refusals; nothing changed. ErrAccessUncertain means the
// change may or may not have been committed.
var (
	ErrAccessUncertain = errors.New("access change outcome uncertain")
	ErrAccessDisabled  = errors.New("runtime admission is switched off")
	ErrAccessFull      = errors.New("runtime admission is full")
	ErrAccessOpen      = errors.New("installation admits anyone")
	ErrOperatorOwned   = errors.New("admission belongs to site.json")
	ErrAccessDrift     = errors.New("binding failed verification")
	ErrAccessRefused   = errors.New("broker refused access change")
)

// GitHubUser is the public account a login or id resolves to.
type GitHubUser struct {
	ID, Login, Name, Type string
}

// UserDirectory resolves GitHub accounts through the public users API as the
// OAuth app, never with a person's token.
type UserDirectory interface {
	LookupLogin(context.Context, string) (GitHubUser, error)
	LookupID(context.Context, string) (GitHubUser, error)
}

var (
	ErrGitHubUserNotFound = errors.New("github user not found")
	ErrGitHubNotUser      = errors.New("github account is not a user")
	ErrGitHubLookup       = errors.New("github lookup unavailable")
	// ErrGitHubSignInAbsent refuses root's lookup and admission of a GitHub
	// person on an installation whose sign-in source is local (ADR 0041):
	// there is no provider to ask, and nobody so admitted could sign in.
	ErrGitHubSignInAbsent = errors.New("installation has no github sign-in")
)

func (a *Auth) deniedLocked(subject string) bool {
	return slices.Contains(a.settings.Denied, subject)
}

// subjectClosedLocked is true for a login flow started before the subject's
// sessions were revoked, or for any flow while the subject is denied.
func (a *Auth) subjectClosedLocked(subject string, serial uint64) bool {
	return serial <= a.revoked[subject] || a.deniedLocked(subject)
}

func (a *Auth) accessBroker() (AccessBroker, bool) {
	b, ok := a.broker.(AccessBroker)
	return b, ok
}

func (a *Auth) directory() (UserDirectory, bool) {
	d, ok := a.provider.(UserDirectory)
	return d, ok
}

// actorFor names the requester as the broker records it: the administrator's
// GitHub id, or root for the local control socket.
func actorFor(caller string) string {
	if caller == "" {
		return "root"
	}
	return caller
}

// setDenyLocked adds or removes subject from the durable deny list. Call
// under mu with the administrator check already made.
func (a *Auth) setDenyLocked(subject string, denied bool) error {
	if !a.administrationHealthy() {
		return ErrAdministrationState
	}
	if a.deniedLocked(subject) == denied {
		return nil
	}
	next := a.settings
	next.Denied = slices.DeleteFunc(append([]string{}, next.Denied...), func(id string) bool { return id == subject })
	if denied {
		next.Denied = append(next.Denied, subject)
		slices.Sort(next.Denied)
	}
	if len(next.Denied) == 0 {
		next.Denied = nil
	}
	return a.commitAdministration(next)
}

func (a *Auth) clearDeny(subject string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.setDenyLocked(subject, false)
}

// withdrawAccess ends a runtime-admitted person's web access: sessions go,
// iron stops honouring their token, and the broker stops their daemon and
// sockets and, unless keepAccount, locks the Unix account (SSH and cron
// included) and ends their user manager and lingering. The home and its
// files stay either way, and a restore undoes all of it. A stop that fails
// comes back as uncertain: the deny stays and repeating the withdrawal
// repeats only the stop. caller is the administrator's subject, or empty for
// root's control socket.
func (a *Auth) withdrawAccess(ctx context.Context, caller, subject string, keepAccount bool) (AccessRow, error) {
	if !a.accessSubject(subject) {
		return AccessRow{}, errors.New("invalid subject")
	}
	broker, ok := a.accessBroker()
	if !ok {
		return AccessRow{}, errBrokerRead
	}
	a.accessMu.Lock()
	defer a.accessMu.Unlock()
	if caller != "" && !a.isAdministrator(caller) {
		return AccessRow{}, errAdminDenied
	}
	// Refuse what the broker would refuse before touching anything, so that
	// trying to remove someone root admits never signs them out.
	page, err := broker.AccessRead(ctx, subject)
	if err != nil {
		return AccessRow{}, errBrokerRead
	}
	if page.Mode == "any" {
		return AccessRow{}, ErrAccessOpen
	}
	if len(page.Rows) == 1 && page.Rows[0].Source == "operator" {
		return AccessRow{}, ErrOperatorOwned
	}
	// (1) durable deny and (2) session removal under one lock: a login that
	// races this either created its session before (removed here) or checks
	// the deny after (refused).
	a.mu.Lock()
	if caller != "" && !a.isAdministratorLocked(caller) {
		a.mu.Unlock()
		return AccessRow{}, errAdminDenied
	}
	if err = a.setDenyLocked(subject, true); err != nil {
		a.mu.Unlock()
		return AccessRow{}, err
	}
	removed, err := a.revokeSessionsLocked(ctx, subject)
	a.mu.Unlock()
	if err != nil {
		// The deny already refuses every lookup; the person is closed out,
		// but the broker was not asked.
		return AccessRow{}, ErrAccessUncertain
	}
	a.log.Info("access_withdrawal", "outcome", "accepted", "reason", "denied", "subject", subject, "sessions_removed", removed)
	// (3) iron stops honouring the token: agents the person left running
	// must not go on spending the site's provider keys.
	already := a.keys.WasSuspended(subject)
	if a.keys.Suspend(ctx, subject) != nil {
		return AccessRow{}, ErrAccessUncertain
	}
	// (4) the broker withdraws.
	row, err := broker.Withdraw(ctx, subject, actorFor(caller), keepAccount)
	switch {
	case err == nil:
	case errors.Is(err, ErrAccessUncertain):
		a.log.Warn("access_withdrawal", "outcome", "uncertain", "reason", "broker_reply_missing", "subject", subject)
		return AccessRow{}, ErrAccessUncertain
	default:
		// A definite refusal withdrew nothing (root admitted the id since the
		// read, or the mode changed). Lift the deny so access matches the
		// broker again; the removed sessions stay removed.
		if !already && a.keys.Resume(ctx, subject) != nil || a.clearDeny(subject) != nil {
			return AccessRow{}, ErrAccessUncertain
		}
		return AccessRow{}, err
	}
	// A never-bound id leaves nothing behind, not even the deny, so a later
	// site.json admission of the same id is not silently refused.
	if row.State == "removed" && (!already && a.keys.Resume(ctx, subject) != nil || a.clearDeny(subject) != nil) {
		// Withdrawn, but the deny the operation promised to drop remains.
		return AccessRow{}, ErrAccessUncertain
	}
	if row.State == "removed" {
		a.mu.Lock()
		err = a.dropDesignationLocked(subject)
		a.mu.Unlock()
		if err != nil {
			// The admission is gone; the designation stays listed, unlisted.
			return AccessRow{}, ErrAccessUncertain
		}
	}
	a.log.Info("access_withdrawal", "outcome", "accepted", "reason", "withdrawn", "subject", subject)
	return row, nil
}

// admitAccess admits a new GitHub id or restores a withdrawn one to the
// account its committed binding still names.
func (a *Auth) admitAccess(ctx context.Context, caller, subject string) (AccessRow, error) {
	if !a.accessSubject(subject) {
		return AccessRow{}, errors.New("invalid subject")
	}
	broker, ok := a.accessBroker()
	if !ok {
		return AccessRow{}, errBrokerRead
	}
	a.accessMu.Lock()
	defer a.accessMu.Unlock()
	if caller != "" && !a.isAdministrator(caller) {
		return AccessRow{}, errAdminDenied
	}
	page, err := broker.AccessRead(ctx, subject)
	if err != nil {
		return AccessRow{}, errBrokerRead
	}
	if page.Mode == "any" {
		return AccessRow{}, ErrAccessOpen
	}
	var current *AccessRow
	if len(page.Rows) == 1 {
		current = &page.Rows[0]
	}
	if (!githubSubject(subject) || a.oidc != nil) && (current == nil || (current.Source != "site_admin" && current.Source != "oidc") || current.Username == "") {
		return AccessRow{}, ErrAccessRefused
	}
	// A person under removal comes back only after a cancel; one whose
	// removal finished is admitted as a new account.
	if current != nil && current.Removal != nil {
		return AccessRow{}, ErrRemovalPending
	}
	a.settleRemoval(current, subject)
	hint := ""
	switch {
	case current != nil && (current.Source == "operator" || current.Source == "oidc"):
		// Root already admits it; only a leftover deny can stand in the way.
	case current != nil && current.LoginHint != "":
		hint = current.LoginHint
	default:
		directory, ok := a.directory()
		if !ok {
			return AccessRow{}, ErrGitHubLookup
		}
		user, err := directory.LookupID(ctx, subject)
		if err != nil {
			return AccessRow{}, err
		}
		if user.Type != "User" || user.ID != subject {
			return AccessRow{}, ErrGitHubNotUser
		}
		hint = user.Login
	}
	a.mu.Lock()
	if caller != "" && !a.isAdministratorLocked(caller) {
		a.mu.Unlock()
		return AccessRow{}, errAdminDenied
	}
	denied := a.deniedLocked(subject)
	if denied {
		// Session records left from before the withdrawal must never come
		// back to life once the deny is lifted.
		if _, err = a.revokeSessionsLocked(ctx, subject); err != nil {
			a.mu.Unlock()
			return AccessRow{}, errors.New("session store unavailable")
		}
	}
	a.mu.Unlock()
	row := AccessRow{}
	if current != nil && (current.Source == "operator" || current.Source == "oidc") {
		row = *current
	} else {
		row, err = broker.Admit(ctx, subject, hint, actorFor(caller))
		if errors.Is(err, ErrAccessUncertain) {
			a.log.Warn("access_admission", "outcome", "uncertain", "reason", "broker_reply_missing", "subject", subject)
			return AccessRow{}, ErrAccessUncertain
		}
		if err != nil {
			return AccessRow{}, err
		}
	}
	if denied && a.clearDeny(subject) != nil {
		// Admitted by the broker, still refused here: repeating is safe.
		return AccessRow{}, ErrAccessUncertain
	}
	// The person's token works again, the same one their daemon holds.
	if a.keys.Resume(ctx, subject) != nil {
		return AccessRow{}, ErrAccessUncertain
	}
	a.log.Info("access_admission", "outcome", "accepted", "reason", "admitted", "subject", subject)
	return row, nil
}

// AccessEntry is the row shared by the browser API and root's admin CLI.
type AccessEntry struct {
	ID            string `json:"id"`
	Source        string `json:"source"`
	State         string `json:"state"`
	Username      string `json:"username,omitempty"`
	LoginHint     string `json:"login_hint,omitempty"`
	DisplayName   string `json:"display_name,omitempty"`
	Actor         string `json:"actor,omitempty"` // root or the administrator's subject, not a permission claim.
	At            string `json:"at,omitempty"`
	LastSeen      string `json:"last_seen,omitempty"`
	Administrator bool   `json:"administrator"`
	Denied        bool   `json:"denied"`
	// Onboarding is the sign-in receipt of the account-creating login.
	Onboarding *onboardingReceipt `json:"onboarding,omitempty"`
	// SiteKeyCopy is the site key copy the site gave this person.
	SiteKeyCopy *copyView `json:"site_key_copy,omitempty"`
	// AdministratorRole is the role root or an administrator gave, granted
	// or waiting for the sign-in that binds the id.
	AdministratorRole *roleEntry `json:"administrator_role,omitempty"`
	// TeamState and Teams are the latest sign-in's team answer, the teams
	// named organisation/slug.
	TeamState string   `json:"team_state,omitempty"`
	Teams     []string `json:"teams,omitempty"`
	// Removal is the person's scheduled removal (ADR 0037).
	Removal *removalView `json:"removal,omitempty"`
}

// AccessListReply joins broker admission with gateway administration.
type AccessListReply struct {
	SchemaVersion    int           `json:"schema_version"`
	Mode             string        `json:"mode"`
	RuntimeAdmission bool          `json:"runtime_admission"`
	Teams            []teamView    `json:"teams"`
	Entries          []AccessEntry `json:"entries"`
}

// OperatorAccessListReply layers root-only evidence on the browser list
// without extending or populating the browser's contract.
type OperatorAccessListReply struct {
	AccessListReply
	Entries []OperatorAccessEntry `json:"entries"`
}

type OperatorAccessEntry struct {
	AccessEntry
	EmailMigration emailMigrationView `json:"email_migration"`
}

// entryOf is a broker row as the page lists it, before the gateway's own
// facts are joined.
func entryOf(r AccessRow, teams []TeamSource) AccessEntry {
	e := AccessEntry{ID: r.ID, Source: r.Source, State: r.State, Username: r.Username, LoginHint: r.LoginHint, Actor: r.Actor, At: r.At, TeamState: r.TeamState, Teams: teamNames(teams, r.Teams)}
	if subject.Local(r.ID) {
		e.LoginHint = ""
	}
	return e
}

// teamSources reads the team source for the page; an installation whose
// broker has none lists none.
func (a *Auth) teamSources(ctx context.Context) ([]TeamSource, error) {
	broker, ok := a.teamBroker()
	if !ok {
		return nil, nil
	}
	teams, err := broker.Teams(ctx)
	if err != nil {
		return nil, errBrokerRead
	}
	return teams, nil
}

func (a *Auth) accessList(ctx context.Context) (AccessListReply, error) {
	broker, ok := a.accessBroker()
	if !ok {
		return AccessListReply{}, errBrokerRead
	}
	page, err := broker.AccessList(ctx)
	if err != nil {
		return AccessListReply{}, errBrokerRead
	}
	teams, err := a.teamSources(ctx)
	if err != nil {
		return AccessListReply{}, err
	}
	// A removal the broker has finished, or one cancelled behind the
	// gateway's back, is settled before the gateway's own facts are read.
	byID := map[string]*AccessRow{}
	for i := range page.Rows {
		byID[page.Rows[i].ID] = &page.Rows[i]
	}
	a.mu.Lock()
	pending := make([]string, 0, len(a.settings.Removals))
	for subject := range a.settings.Removals {
		pending = append(pending, subject)
	}
	a.mu.Unlock()
	for _, subject := range pending {
		a.settleRemoval(byID[subject], subject)
	}
	v := a.settingsView()
	seen := a.lastSeen()
	view := AccessListReply{SchemaVersion: 1, Mode: page.Mode, RuntimeAdmission: page.RuntimeAdmission, Teams: teamViews(teams), Entries: []AccessEntry{}}
	listed := map[string]bool{}
	for _, r := range page.Rows {
		listed[r.ID] = true
		e := entryOf(r, teams)
		e.Removal = removalViewOf(r.Removal, recordOf(v, r.ID))
		e.LastSeen, e.Administrator, e.Denied, e.Onboarding = seen[r.ID], slices.Contains(v.Administrators, r.ID), slices.Contains(v.Denied, r.ID), receiptView(v.OnboardingReceipts, r.ID)
		view.Entries = append(view.Entries, e)
	}
	// Keep denies with no broker row visible too.
	for _, id := range v.Denied {
		if !listed[id] {
			listed[id] = true
			view.Entries = append(view.Entries, AccessEntry{ID: id, Source: "none", State: "denied", Denied: true, Onboarding: receiptView(v.OnboardingReceipts, id)})
		}
	}
	// A designation whose admission root has since removed is still a role
	// someone could be granted, so it stays visible and revocable here.
	for _, d := range v.Designated {
		if !listed[d.ID] {
			view.Entries = append(view.Entries, AccessEntry{ID: d.ID, Source: "none", State: "unlisted", Administrator: slices.Contains(v.Administrators, d.ID), Onboarding: receiptView(v.OnboardingReceipts, d.ID)})
		}
	}
	for i := range view.Entries {
		view.Entries[i].SiteKeyCopy = a.keys.CopyView(view.Entries[i].ID)
		view.Entries[i].AdministratorRole = roleFor(v, view.Entries[i].ID)
	}
	a.nameAccessEntries(ctx, view.Entries)
	return view, nil
}

// resolveLogins names the rows the broker keeps no login for (operator
// entries, a bare deny) through the same app-authenticated users API the
// admission check uses, so the administrator sees a login rather than a
// number. Nothing is stored: a login can be renamed on GitHub, and the list
// is read only when the tab opens. A row whose lookup fails stays nameless.
func (a *Auth) resolveLogins(ctx context.Context, entries []AccessEntry) {
	directory, ok := a.directory()
	if !ok {
		return
	}
	// One deadline for the whole list, so a slow GitHub delays the tab by
	// seconds however many rows lack a login.
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	var wg sync.WaitGroup
	slots := make(chan struct{}, 4)
	for i := range entries {
		if entries[i].LoginHint != "" || !githubSubject(entries[i].ID) {
			continue
		}
		wg.Add(1)
		go func(e *AccessEntry) {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			if u, err := directory.LookupID(ctx, e.ID); err == nil && u.ID == e.ID {
				e.LoginHint = u.Login
			}
		}(&entries[i])
	}
	wg.Wait()
}

func entryFor(ctx context.Context, row AccessRow, a *Auth) AccessEntry {
	v := a.settingsView()
	// A row naming teams needs their names; a failed read only loses them.
	var teams []TeamSource
	if len(row.Teams) > 0 {
		teams, _ = a.teamSources(ctx)
	}
	e := []AccessEntry{entryOf(row, teams)}
	e[0].LastSeen, e[0].Administrator, e[0].Denied, e[0].Onboarding, e[0].SiteKeyCopy, e[0].AdministratorRole = a.lastSeen()[row.ID], slices.Contains(v.Administrators, row.ID), slices.Contains(v.Denied, row.ID), receiptView(v.OnboardingReceipts, row.ID), a.keys.CopyView(row.ID), roleFor(v, row.ID)
	e[0].Removal = removalViewOf(row.Removal, recordOf(v, row.ID))
	a.nameAccessEntries(ctx, e)
	return e[0]
}

func (a *Auth) nameAccessEntries(ctx context.Context, entries []AccessEntry) {
	a.mu.Lock()
	for i := range entries {
		if subject.Local(entries[i].ID) {
			entries[i].DisplayName = a.people[entries[i].ID].Name
		}
	}
	a.mu.Unlock()
	a.resolveLogins(ctx, entries)
}

// lastSeen is each subject's newest use of a live session, as far as the
// throttled idle deadline records it. Once renewal cannot move a deadline
// any closer to the absolute cap, it says nothing about later use. Leave
// that session out rather than report a stale time. The gateway keeps no
// history beside live sessions.
func (a *Auth) lastSeen() map[string]string {
	a.mu.Lock()
	defer a.mu.Unlock()
	seen := map[string]time.Time{}
	if !a.sessionStoreHealthy() {
		return map[string]string{}
	}
	now := a.now()
	for _, s := range a.sessions {
		if !now.Before(s.idle) || !now.Before(s.absolute) || s.absolute.Sub(s.idle) < idleRenewalStep(s.idleDays) {
			continue
		}
		used := s.idle.Add(-idleTTL(s.idleDays))
		if used.Before(s.created) {
			used = s.created
		}
		if used.After(seen[s.identity.Subject]) {
			seen[s.identity.Subject] = used
		}
	}
	out := make(map[string]string, len(seen))
	for subject, t := range seen {
		out[subject] = t.UTC().Format(time.RFC3339)
	}
	return out
}

// accessReason maps an access failure to the fixed wire vocabulary shared by
// the browser and root's control socket.
func accessReason(err error) (int, string) {
	switch {
	case errors.Is(err, errAdminDenied):
		return 403, "admin_required"
	case errors.Is(err, ErrAccessUncertain):
		return 503, "outcome_uncertain"
	case errors.Is(err, ErrAccessDisabled):
		return 409, "runtime_admission_disabled"
	case errors.Is(err, ErrAccessFull):
		return 409, "runtime_admission_full"
	case errors.Is(err, ErrAccessOpen):
		return 409, "admission_open"
	case errors.Is(err, ErrOperatorOwned):
		return 409, "operator_owned"
	case errors.Is(err, ErrAccessDrift):
		return 409, "binding_drift"
	case errors.Is(err, ErrGitHubUserNotFound):
		return 404, "github_user_not_found"
	case errors.Is(err, ErrGitHubNotUser):
		return 409, "github_not_user"
	case errors.Is(err, ErrGitHubSignInAbsent):
		return 409, "github_sign_in_absent"
	case errors.Is(err, ErrGitHubLookup):
		return 503, "github_lookup_unavailable"
	case errors.Is(err, ErrGitHubOrgNotFound):
		return 404, "github_org_not_found"
	case errors.Is(err, errInvalidTeam):
		return 400, "invalid_team"
	case errors.Is(err, errBrokerRead):
		return 503, "broker_unavailable"
	case errors.Is(err, ErrAdministrationState):
		return 503, "administration_unavailable"
	case errors.Is(err, ErrAccessRefused):
		return 409, "access_refused"
	case errors.Is(err, errNotAdmitted):
		return 409, "not_admitted"
	case errors.Is(err, ErrRemovalPending):
		return 409, "removal_pending"
	case errors.Is(err, ErrRemovalStarted):
		return 409, "removal_started"
	case errors.Is(err, errSelfRemoval):
		return 409, "self_removal"
	case errors.Is(err, errLoginMismatch):
		return 409, "login_mismatch"
	}
	return 503, "access_unavailable"
}

// accessHTTP serves the administrator's access list, its lookup, admission
// changes and administrator designations.
// Every write checks the session, CSRF and the administrator role as current.
func (a *Auth) accessHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	path := r.URL.Path
	if !a.exact(r, path) || !slices.Contains(a.accessPaths(), path) {
		safe(w, 400, "invalid_request")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	if path == accessPath {
		if r.Method != http.MethodGet {
			safe(w, 405, "method_not_allowed")
			return
		}
		view, err := a.accessList(r.Context())
		if err != nil {
			status, code := accessReason(err)
			safe(w, status, code)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(view)
		return
	}
	if r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	if reason := a.authorizeWrite(r, s); reason != "" {
		safe(w, 403, reason)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		safe(w, 400, "invalid_request")
		return
	}
	var body struct {
		Login         string `json:"login"`
		ID            string `json:"id"`
		Administrator *bool  `json:"administrator"`
		Team          string `json:"team"`
		OrgID         string `json:"org_id"`
		Slug          string `json:"slug"`
		When          string `json:"when"`
		KeepAccount   bool   `json:"keep_account"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 257))
	dec.DisallowUnknownFields()
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF {
		safe(w, 400, "invalid_request")
		return
	}
	// Each path takes exactly its own fields.
	var shaped bool
	switch path {
	case accessPath + "/lookup":
		shaped = githubLoginName(body.Login) && body.ID == "" && body.Administrator == nil && body.Team == "" && body.OrgID == "" && body.Slug == ""
	case accessPath + "/role":
		shaped = canonicalSubject(body.ID) && body.Administrator != nil && body.Login == "" && body.Team == "" && body.OrgID == "" && body.Slug == ""
	case accessPath + "/teams/add":
		shaped = body.Team != "" && body.ID == "" && body.Administrator == nil && body.Login == "" && body.OrgID == "" && body.Slug == ""
	case accessPath + "/teams/remove":
		shaped = githubNumber(body.OrgID) && teamSlugName(body.Slug) && body.ID == "" && body.Administrator == nil && body.Login == "" && body.Team == "" && body.When == ""
	case accessPath + "/remove-person":
		shaped = removalLogin(body.ID, body.Login) && (body.When == removalNow || body.When == removalGrace) && body.Administrator == nil && body.Team == "" && body.OrgID == "" && body.Slug == ""
	default:
		shaped = canonicalSubject(body.ID) && body.Administrator == nil && body.Login == "" && body.Team == "" && body.OrgID == "" && body.Slug == "" && body.When == ""
	}
	if path == accessPath+"/restore" && !a.accessSubject(body.ID) {
		shaped = false
	}
	if path != accessPath+"/remove-person" && body.When != "" {
		shaped = false
	}
	if path != accessPath+"/remove" && body.KeepAccount {
		shaped = false
	}
	if !shaped {
		safe(w, 400, "invalid_request")
		return
	}
	if canonicalSubject(body.ID) {
		auditTarget(r, qualifiedSubject(body.ID))
	}
	if path == accessPath+"/role" {
		if ar := requestAudit(r.Context()); ar != nil {
			if *body.Administrator {
				ar.action = "access/role/grant"
			} else {
				ar.action = "access/role/revoke"
			}
		}
	}
	w.Header().Set("Content-Type", "application/json")
	switch path {
	case accessPath + "/lookup":
		user, err := a.lookupLogin(r.Context(), body.Login)
		if err != nil {
			status, code := accessReason(err)
			safe(w, status, code)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "id": user.ID, "login": user.Login, "name": user.Name})
	case accessPath + "/teams/add", accessPath + "/teams/remove":
		var teams []TeamSource
		var err error
		if path == accessPath+"/teams/add" {
			teams, err = a.addTeam(r.Context(), s.identity.Subject, body.Team)
		} else {
			teams, err = a.removeTeam(r.Context(), s.identity.Subject, body.OrgID, body.Slug)
		}
		if err != nil {
			status, code := accessReason(err)
			safe(w, status, code)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "teams": teamViews(teams)})
	default:
		var row AccessRow
		var err error
		switch {
		case path == accessPath+"/add" || path == accessPath+"/restore":
			row, err = a.admitAccess(r.Context(), s.identity.Subject, body.ID)
		case path == accessPath+"/remove":
			row, err = a.withdrawAccess(r.Context(), s.identity.Subject, body.ID, body.KeepAccount)
		case path == accessPath+"/forget":
			row, err = a.forgetMember(r.Context(), s.identity.Subject, body.ID)
		case path == accessPath+"/remove-person":
			row, err = a.removePerson(r.Context(), s.identity.Subject, body.ID, body.Login, body.When)
		case path == accessPath+"/cancel-removal":
			row, err = a.cancelPersonRemoval(r.Context(), s.identity.Subject, body.ID)
		case *body.Administrator:
			row, err = a.designateAdministrator(r.Context(), s.identity.Subject, body.ID)
		default:
			row, err = a.revokeDesignation(r.Context(), s.identity.Subject, body.ID)
		}
		if err != nil {
			status, code := accessReason(err)
			safe(w, status, code)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "entry": entryFor(r.Context(), row, a)})
	}
}

const accessPath = "/api/v1/server/access"

// accessPaths are the access routes this installation has. Finding a person
// by GitHub login, admitting them and the team source exist only where
// people sign in through GitHub; a local installation has no provider to
// ask and nobody such an admission could let in.
func (a *Auth) accessPaths() []string {
	paths := []string{accessPath, accessPath + "/remove", accessPath + "/role", accessPath + "/forget", accessPath + "/remove-person", accessPath + "/cancel-removal"}
	if a.githubSignIn() {
		paths = append(paths, accessPath+"/lookup", accessPath+"/add", accessPath+"/teams/add", accessPath+"/teams/remove")
	} else {
		paths = append(paths, accessPath+"/restore")
	}
	return paths
}

func (a *Auth) lookupLogin(ctx context.Context, login string) (GitHubUser, error) {
	directory, ok := a.directory()
	if !ok {
		return GitHubUser{}, ErrGitHubLookup
	}
	return directory.LookupLogin(ctx, login)
}

// githubLoginName is GitHub's login grammar: 1–39 ASCII letters, digits and
// single inner hyphens.
func githubLoginName(s string) bool {
	if len(s) < 1 || len(s) > 39 || strings.HasPrefix(s, "-") || strings.HasSuffix(s, "-") || strings.Contains(s, "--") {
		return false
	}
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-') {
			return false
		}
	}
	return true
}

// accessControl serves root's admin access operations over the control
// socket, with the same checks the browser gets except the session.
func (a *Auth) accessControl(ctx context.Context, payload []byte) ([]byte, error) {
	var r struct {
		Operation string `json:"operation"`
		Subject   string `json:"subject"`
		Login     string `json:"login"`
		When      string `json:"when"`
		// KeepAccount is access_remove's: leave the Unix account usable.
		KeepAccount bool `json:"keep_account,omitempty"`
	}
	dec := json.NewDecoder(strings.NewReader(string(payload)))
	dec.DisallowUnknownFields()
	if dec.Decode(&r) != nil || dec.Decode(new(any)) != io.EOF {
		return nil, errors.New("invalid control request")
	}
	if !a.administrationAvailable() {
		return nil, ErrAdministrationState
	}
	if r.When != "" && r.Operation != "access_remove_person" || r.KeepAccount && r.Operation != "access_remove" {
		return nil, errors.New("invalid control request")
	}
	// Root's socket offers no GitHub admission where the browser's routes
	// for it are absent. What acts on people who are already there (list,
	// withdrawal, removal and its cancelling) stays.
	if !a.githubSignIn() && (r.Operation == "access_lookup" || r.Operation == "access_add") {
		return nil, ErrGitHubSignInAbsent
	}
	switch r.Operation {
	case "access_remove_person":
		if !githubSubject(r.Subject) || !githubLoginName(r.Login) || r.When != removalNow && r.When != removalGrace {
			break
		}
		row, err := a.removePerson(ctx, "", r.Subject, r.Login, r.When)
		if err != nil {
			return nil, err
		}
		return json.Marshal(entryFor(ctx, row, a))
	case "access_cancel_removal":
		if !githubSubject(r.Subject) || r.Login != "" {
			break
		}
		row, err := a.cancelPersonRemoval(ctx, "", r.Subject)
		if err != nil {
			return nil, err
		}
		return json.Marshal(entryFor(ctx, row, a))
	case "access_list":
		if r.Subject != "" || r.Login != "" {
			break
		}
		view, err := a.accessList(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(a.operatorAccessList(view))
	case "access_lookup":
		if r.Subject != "" || !githubLoginName(r.Login) {
			break
		}
		user, err := a.lookupLogin(ctx, r.Login)
		if err != nil {
			return nil, err
		}
		return json.Marshal(map[string]any{"id": user.ID, "login": user.Login, "name": user.Name, "type": "user"})
	case "access_add", "access_remove":
		if r.Login != "" || !githubSubject(r.Subject) {
			break
		}
		var row AccessRow
		var err error
		if r.Operation == "access_add" {
			row, err = a.admitAccess(ctx, "", r.Subject)
		} else {
			row, err = a.withdrawAccess(ctx, "", r.Subject, r.KeepAccount)
		}
		if err != nil {
			return nil, err
		}
		return json.Marshal(entryFor(ctx, row, a))
	case "access_deny_local_owner":
		if a.githubSignIn() || !subject.Local(r.Subject) || r.Login != "" {
			break
		}
		// Root's local publication follows this durable deny. No broker call
		// here: retries must still end sessions after admission is gone. This
		// operation only refuses access and is never exposed over HTTP.
		a.mu.Lock()
		defer a.mu.Unlock()
		if err := a.setDenyLocked(r.Subject, true); err != nil {
			return nil, err
		}
		if _, err := a.revokeSessionsLocked(ctx, r.Subject); err != nil {
			return nil, err
		}
		return []byte(`{"ok":true}`), nil
	case "access_stop_revoked":
		if r.Subject != "" || r.Login != "" {
			break
		}
		broker, ok := a.broker.(RevocationStopper)
		if !ok {
			return nil, errBrokerRead
		}
		// A failed stop leaves the revocation as it is: the broker
		// already denies the person and host apply removed their
		// sessions. Asking again repeats only the stop.
		if err := broker.StopRevoked(ctx); err != nil {
			a.log.Warn("revocation_stop", "outcome", "rejected", "reason", "units_running", "actor", "root_peer")
			return nil, ErrAccessUncertain
		}
		a.log.Info("revocation_stop", "outcome", "stopped", "actor", "root_peer")
		// Whoever the broker no longer admits at all loses iron as well.
		if err := a.suspendRevokedIron(ctx); err != nil {
			a.log.Warn("revocation_stop", "outcome", "uncertain", "reason", "iron_sweep_incomplete", "actor", "root_peer")
			return nil, ErrAccessUncertain
		}
		return []byte(`{"ok":true}`), nil
	}
	return nil, errors.New("invalid control request")
}

// accessControlError is the control-socket word for an access failure.
func accessControlError(err error) (string, bool) {
	status, code := accessReason(err)
	if code == "access_unavailable" && status == 503 {
		return "", false
	}
	return code, true
}

// recordOf is subject's removal record, if any.
func recordOf(v serverSettings, subject string) *removalRecord {
	if r, ok := v.Removals[subject]; ok {
		return &r
	}
	return nil
}
