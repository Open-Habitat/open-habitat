package gateway

import (
	"context"
	"errors"
	"io"
	"net/http"
	"slices"
	"time"

	"github.com/open-habitat/open-habitat/internal/securityaudit"
	"github.com/open-habitat/open-habitat/internal/subject"
)

// Root's sign-in link in the browser (ADR 0041). `host sign-in-link` wrote a
// grant into the broker's state and printed its secret in a link's
// fragment. The page that opens the link posts the secret here, and the
// gateway relays it: it learns what the grant does, and uses it, only by
// presenting that secret to the broker. The broker creates the account
// for a setup or an invitation; a recovery names a committed account and
// creates nothing. The gateway writes the pending passkey and any role
// the grant conveys before asking the broker to spend it, because the
// broker's commit cannot be undone and its reply can be lost.

// SignInGrant is what the broker says about a grant. A setup grant
// carries the account name the link suggests until it is redeemed; a
// recovery grant, and a redeemed one, names the subject and its account.
type SignInGrant struct {
	Kind      string // GrantSetup, GrantRecovery or GrantInvite
	Expires   time.Time
	Subject   string
	Account   string
	Suggested string
	// Redeemed is true only in the answer of the call that used the grant.
	Redeemed      bool
	Actor         string
	Administrator bool
}

const (
	GrantSetup    = "setup"
	GrantRecovery = "recovery"
	GrantInvite   = "invite"
)

// AccountNameCheck is the broker's answer about one account name: free,
// taken or invalid, and for a taken one up to two free names made from it.
type AccountNameCheck struct {
	State        string
	Alternatives []string
}

// GrantFailure is the broker's definite refusal of a grant operation.
// Nothing changed, and the grant is as it was.
type GrantFailure string

const (
	// GrantInvalid: the secret is no grant's, or its account can no longer
	// be recovered. GrantExpired and GrantUsed answer only the grant's own
	// secret. GrantRequest: the broker refused the request itself.
	GrantInvalid  GrantFailure = "grant_invalid"
	GrantExpired  GrantFailure = "grant_expired"
	GrantUsed     GrantFailure = "grant_used"
	GrantRequest  GrantFailure = "grant_request"
	GrantRevoked  GrantFailure = "grant_revoked"
	GrantDisabled GrantFailure = "runtime_admission_disabled"
	GrantCapacity GrantFailure = "runtime_admission_full"
)

func (f GrantFailure) Error() string { return "sign-in grant refused" }

// GrantBroker is the broker's three grant operations. Each needs the secret
// of a live grant before it answers anything. An error that is neither a
// GrantFailure nor a broker refusal leaves a redemption's outcome unknown.
type GrantBroker interface {
	GrantDescribe(ctx context.Context, secret string) (SignInGrant, error)
	GrantNameCheck(ctx context.Context, secret, candidate string) (AccountNameCheck, error)
	// GrantRedeem uses the grant up for subject. A setup carries the chosen
	// account name and the site's default limit; a recovery carries neither.
	GrantRedeem(ctx context.Context, secret, subject, account string, defaultLimitBytes uint64) (SignInGrant, error)
}

// rootActor is the actor of the owner's role: root's link gave it.
const rootActor = "root"

// redeemBudget covers the broker's account creation, which has an ensure's
// budget, and the lookup that settles a lost reply.
const redeemBudget = 100 * time.Second

// SetupGrace is how long an owner setup with no account is kept before it
// is dropped. A redemption the gateway sent can commit for as long as its
// grant is live: the broker's socket is systemd's, so a request sent while
// the broker is not accepting waits in the listen queue and is served, with
// a full budget of its own, whenever the broker next accepts, also after
// the gateway that sent it has restarted. Dropping the pending passkey and
// role before the grant has run out could leave an owner the broker then
// creates with neither. It is the broker's grant lifetime and a
// redemption's budget; a test where both packages meet holds it to them.
const SetupGrace = 32 * time.Minute

func (a *Auth) grantBroker() (GrantBroker, bool) {
	b, ok := a.broker.(GrantBroker)
	return b, ok
}

func validGrantSecret(s string) bool {
	_, ok := rawBase64(s, 32)
	return ok && len(s) == 43
}

// grantRefusal is what the page is told became of the link, in fixed
// words: a link that never was, one that ran out, one already used.
// Everything else is the server's to sort out.
func grantRefusal(err error) (int, string) {
	var refused GrantFailure
	errors.As(err, &refused)
	switch {
	case refused == GrantInvalid:
		return 403, "sign_in_link_invalid"
	case refused == GrantExpired:
		return 403, "sign_in_link_expired"
	case refused == GrantUsed:
		return 403, "sign_in_link_used"
	case refused == GrantRevoked:
		return 403, "sign_in_link_revoked"
	case refused == GrantDisabled:
		return 403, "runtime_admission_disabled"
	case refused == GrantCapacity:
		return 503, "account_unavailable"
	case refused == GrantRequest:
		return 400, "invalid_request"
	case errors.Is(err, BrokerNameCollision):
		return 409, "account_name_unavailable"
	case errors.Is(err, BrokerUIDsExhausted):
		return 503, "account_unavailable"
	}
	return 503, "temporarily_unavailable"
}

func grantFailure(w http.ResponseWriter, err error) {
	status, code := grantRefusal(err)
	safe(w, status, code)
}

// definiteRefusal reports that the broker answered a redemption and
// refused it: the grant was not used and nothing was created.
func definiteRefusal(err error) bool {
	var refused GrantFailure
	return errors.As(err, &refused) || errors.Is(err, BrokerNameCollision) || errors.Is(err, BrokerUIDsExhausted) || errors.Is(err, BrokerDenied)
}

// grantReason is the journal's word for a failed grant operation.
func grantReason(err error) string {
	var refused GrantFailure
	if errors.As(err, &refused) {
		switch refused {
		case GrantInvalid, GrantExpired, GrantUsed, GrantRequest, GrantRevoked, GrantDisabled, GrantCapacity:
			return string(refused)
		}
	}
	return "broker_" + string(brokerReason(err, false))
}

// admitGrant spends one token of the per-client bucket for a request that
// carries a grant's secret, so guessing secrets is as slow as starting
// sign-ins. refund gives it back once the broker has accepted the secret:
// the holder of a live link is never slowed by checking names.
func (a *Auth) admitGrant(w http.ResponseWriter, r *http.Request) (refund func(), ok bool) {
	client := a.admissionKey(r)
	a.mu.Lock()
	status := a.admit(client, a.now())
	bucket := a.admission[client]
	a.mu.Unlock()
	if status != 0 {
		safe(w, status, "authentication_required")
		return nil, false
	}
	return func() {
		a.mu.Lock()
		// An idle bucket can be replaced while the broker checks the grant.
		if a.admission[client] == bucket && bucket.tokens < admissionBurst {
			bucket.tokens++
		}
		a.mu.Unlock()
	}, true
}

// setupDescribe says what the link does, without using it: set up the
// owner, or recover an existing local account. A recovery names the account, as
// root's terminal did, and lists the passkeys the page offers to remove.
func (a *Auth) setupDescribe(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Secret string `json:"secret"`
	}
	if !a.passkeyBody(w, r, "/auth/setup/describe", &body) {
		return
	}
	broker, ok := a.grantBroker()
	if !ok || !validGrantSecret(body.Secret) {
		safe(w, 400, "invalid_request")
		return
	}
	refund, ok := a.admitGrant(w, r)
	if !ok {
		return
	}
	grant, err := broker.GrantDescribe(r.Context(), body.Secret)
	if err != nil {
		grantFailure(w, err)
		return
	}
	refund()
	a.settleLocal(r.Context())
	out := map[string]any{"schema_version": 1, "kind": grant.Kind, "expires_at": grant.Expires.UTC().Format(time.RFC3339)}
	switch grant.Kind {
	case GrantSetup:
		if grant.Suggested != "" {
			out["suggested_account"] = grant.Suggested
		}
	case GrantInvite:
		if a.oidc != nil {
			grantFailure(w, GrantRevoked)
			return
		}
		a.mu.Lock()
		inviter := a.people[grant.Actor].Name
		allowed := a.isAdministratorLocked(grant.Actor)
		a.mu.Unlock()
		if !allowed {
			grantFailure(w, GrantRevoked)
			return
		}
		if inviter != "" {
			out["invited_by"] = inviter
		}
	case GrantRecovery:
		a.mu.Lock()
		person := a.people[grant.Subject]
		denied := a.deniedLocked(grant.Subject)
		a.mu.Unlock()
		if denied {
			grantFailure(w, GrantInvalid)
			return
		}
		out["account"], out["display_name"], out["passkeys"] = grant.Account, person.Name, passkeyViews(person, "")
	default:
		safe(w, 503, "temporarily_unavailable")
		return
	}
	writeJSON(w, out)
}

// setupName asks the broker whether an account name is free for the owner.
// The broker answers only the holder of a live setup link, so the route
// tells nobody else which names this host has.
func (a *Auth) setupName(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Secret  string `json:"secret"`
		Account string `json:"account"`
	}
	if !a.passkeyBody(w, r, "/auth/setup/name", &body) {
		return
	}
	broker, ok := a.grantBroker()
	if !ok || !validGrantSecret(body.Secret) || body.Account == "" || len(body.Account) > 64 {
		safe(w, 400, "invalid_request")
		return
	}
	refund, ok := a.admitGrant(w, r)
	if !ok {
		return
	}
	check, err := broker.GrantNameCheck(r.Context(), body.Secret, body.Account)
	if err != nil {
		grantFailure(w, err)
		return
	}
	refund()
	writeJSON(w, map[string]any{"schema_version": 1, "state": check.State, "alternatives": append([]string{}, check.Alternatives...)})
}

// setupBegin starts the passkey ceremony of a setup or a recovery. Nothing
// is stored and the link is not used: the ceremony lives in memory with
// the secret, and the grant is used only by the request that brings back a
// verified passkey.
func (a *Auth) setupBegin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Secret      string `json:"secret"`
		Account     string `json:"account"`
		DisplayName string `json:"display_name"`
	}
	if !a.passkeyBody(w, r, "/auth/setup/begin", &body) {
		return
	}
	broker, ok := a.grantBroker()
	if !ok || !validGrantSecret(body.Secret) || len(body.Account) > 64 || body.DisplayName != "" && !validDisplayName(body.DisplayName) {
		safe(w, 400, "invalid_request")
		return
	}
	refund, ok := a.admitGrant(w, r)
	if !ok {
		return
	}
	grant, err := broker.GrantDescribe(r.Context(), body.Secret)
	if err != nil {
		grantFailure(w, err)
		return
	}
	refund()
	c := ceremony{secret: body.Secret}
	switch grant.Kind {
	case GrantSetup, GrantInvite:
		if grant.Kind == GrantInvite && (a.oidc != nil || !subject.Local(grant.Actor) || !a.isAdministrator(grant.Actor)) {
			grantFailure(w, GrantRevoked)
			return
		}
		if body.Account == "" || body.DisplayName == "" {
			safe(w, 400, "invalid_request")
			return
		}
		// The broker decides the name again when it creates the account;
		// asking now tells the person before they make a passkey.
		check, err := broker.GrantNameCheck(r.Context(), body.Secret, body.Account)
		if err != nil {
			grantFailure(w, err)
			return
		}
		switch check.State {
		case "free":
		case "taken":
			safe(w, 409, "account_name_unavailable")
			return
		default:
			safe(w, 400, "account_name_invalid")
			return
		}
		// The new person's id: random, carrying nothing personal, and
		// never changed. Its bytes are the passkey's user handle.
		handle := make([]byte, subject.LocalHandleLen)
		if _, err := io.ReadFull(a.random, handle); err != nil {
			safe(w, 503, "temporarily_unavailable")
			return
		}
		c.purpose, c.subject, c.account, c.name = grant.Kind, subject.NewLocal(handle), body.Account, body.DisplayName
		if grant.Kind == GrantInvite {
			c.inviteActor, c.inviteAdministrator = grant.Actor, grant.Administrator
		}
	case GrantRecovery:
		if body.Account != "" {
			safe(w, 400, "invalid_request")
			return
		}
		a.mu.Lock()
		person, known := a.people[grant.Subject]
		denied := a.deniedLocked(grant.Subject)
		a.mu.Unlock()
		if denied {
			grantFailure(w, GrantInvalid)
			return
		}
		// The gateway may have lost its record of the person or stopped
		// halfway through setup. Root's link names the account
		// and its subject, and the record starts again from them; only the
		// display name has to be asked.
		if known != (body.DisplayName == "") {
			safe(w, 400, "display_name_mismatch")
			return
		}
		c.purpose, c.subject, c.name = purposeRecovery, grant.Subject, person.Name
		if !known {
			c.name = body.DisplayName
		}
	default:
		safe(w, 503, "temporarily_unavailable")
		return
	}
	handle, ok := subject.LocalHandle(c.subject)
	if !ok {
		safe(w, 503, "temporarily_unavailable")
		return
	}
	// A recovery excludes nothing: the person may be replacing a passkey
	// on the very authenticator that holds the old one.
	options, data, err := a.registrationOptions(passkeyUser{handle: handle, name: c.name}, nil)
	if err != nil {
		safe(w, 503, "temporarily_unavailable")
		return
	}
	c.data = *data
	id, status := a.beginCeremony(w, r, c)
	if status != 0 {
		safe(w, status, "authentication_required")
		return
	}
	writeJSON(w, map[string]any{"schema_version": 1, "kind": grant.Kind, "ceremony": id, "options": options.Response})
}

// setupFinish takes the new passkey, uses the link and signs the person in.
func (a *Auth) setupFinish(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ceremonyAnswer
		Name   string    `json:"name"`
		Remove *[]string `json:"remove"`
	}
	if !a.passkeyBody(w, r, "/auth/setup/finish", &body) {
		return
	}
	broker, ok := a.grantBroker()
	if !ok || !validCeremonyID(body.Ceremony) || len(body.Credential) == 0 || !validPasskeyName(body.Name) {
		safe(w, 400, "invalid_request")
		return
	}
	var remove []string
	if body.Remove != nil {
		remove = *body.Remove
	}
	seen := map[string]bool{}
	for _, id := range remove {
		if !validSessionID(id) || seen[id] || len(remove) > maxPasskeys {
			safe(w, 400, "invalid_request")
			return
		}
		seen[id] = true
	}
	c, reason := a.takeCeremony(w, r, body.Ceremony, purposeSetup, purposeRecovery, GrantInvite)
	if reason == "" && c.purpose != purposeRecovery && body.Remove != nil {
		reason = "malformed"
	}
	var made passkeyRecord
	if reason == "" {
		made, reason = a.verifyRegistration(c, body.Credential, passkeyName(body.Name, r))
	}
	if ar := requestAudit(r.Context()); ar != nil {
		ar.attempt, ar.reason, ar.subject = c.attempt, reason, c.subject
		if c.purpose != "" {
			ar.action = c.purpose
		}
	}
	if reason != "" {
		if c.attempt != "" || a.anonymousLogBudget() {
			a.passkeyEvent("passkey_register", c.attempt, "rejected", reason, "", "")
		}
		a.passkeyFailure(w, reason)
		return
	}
	// The broker's work goes on if the browser leaves: a redemption that
	// was sent is settled either way.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), redeemBudget)
	defer cancel()
	var status int
	var code string
	if c.purpose != purposeRecovery {
		status, code = a.redeemSetup(ctx, broker, c, made)
	} else {
		status, code = a.redeemRecovery(ctx, broker, c, made, remove)
	}
	if status != 0 {
		safe(w, status, code)
		return
	}
	// Credential enrollment committed even if the following sign-in fails.
	a.auditEvent(r, securityaudit.Event{Event: "passkey_enrolled", Action: c.purpose, Provider: "local", Subject: c.subject, Outcome: "accepted", AttemptID: c.attempt})
	// The link is used and the passkey is the person's. A sign-in that
	// fails from here is an ordinary one to try again with that passkey.
	_, status, code = a.localSession(w, r, c.attempt, c.serial, c.subject, made.Credential, nil)
	if ar := requestAudit(r.Context()); ar != nil {
		ar.status, ar.reason = status, code
	}
	writeJSON(w, map[string]any{"schema_version": 1, "kind": c.purpose, "signed_in": status == 0})
}

// redeemSetup creates a new local person. Any role the grant conveys and
// the pending passkey are written before the broker is asked.
func (a *Auth) redeemSetup(ctx context.Context, broker GrantBroker, c ceremony, made passkeyRecord) (int, string) {
	fingerprint := credentialFingerprint(made.Credential)
	made.Pending = pendingSetup
	if c.purpose == GrantInvite {
		made.Pending = pendingInvite
	}
	a.mu.Lock()
	limit := a.settings.DefaultLimitBytes
	err := a.pendingPersonLocked(c, made)
	if err == nil {
		a.redeeming[c.subject]++
	}
	a.mu.Unlock()
	if err != nil {
		a.passkeyEvent("sign_in_link", c.attempt, "rejected", "not_stored", "", fingerprint)
		if errors.Is(err, errPasskeyKnown) {
			return 403, "passkey_rejected"
		}
		if errors.Is(err, GrantRevoked) {
			return grantRefusal(err)
		}
		return 503, "temporarily_unavailable"
	}
	grant, err := broker.GrantRedeem(ctx, c.secret, c.subject, c.account, limit)
	if err == nil && (grant.Kind != c.purpose || grant.Subject != c.subject || grant.Account != c.account || !grant.Redeemed || grant.Actor != c.inviteActor || grant.Administrator != c.inviteAdministrator) {
		err = BrokerInvalidReply
	}
	a.mu.Lock()
	if a.redeeming[c.subject]--; a.redeeming[c.subject] <= 0 {
		delete(a.redeeming, c.subject)
	}
	a.mu.Unlock()
	// The broker's own word that this request used the grant is enough.
	// Anything else, the ledger decides: an account under the new subject
	// means the redemption committed, whatever became of its reply.
	var bound bool
	var settleErr error
	if err == nil {
		a.mu.Lock()
		bound, settleErr = true, a.confirmSetupLocked(c.subject)
		a.mu.Unlock()
	} else {
		// A refusal is the broker's answer to this very request, so
		// nothing of it is still on its way. Any other failure may be a
		// redemption the broker has yet to get to.
		bound, settleErr = a.settleSetup(ctx, c.subject, definiteRefusal(err))
	}
	switch {
	case settleErr != nil:
		// The passkey and the role stay pending. The owner's next sign-in
		// with this passkey asks the broker again.
		a.passkeyEvent("sign_in_link", c.attempt, "uncertain", "setup_unsettled", "", fingerprint)
		return 503, "temporarily_unavailable"
	case !bound:
		a.passkeyEvent("sign_in_link", c.attempt, "rejected", grantReason(err), "", fingerprint)
		return grantRefusal(err)
	}
	// The account is named from the broker's reply. A setup settled from
	// the ledger has none to name; the sign-in that follows names it.
	a.passkeyEvent("sign_in_link", c.attempt, "accepted", c.purpose, grant.Account, fingerprint)
	a.passkeyEvent("passkey_register", c.attempt, "accepted", c.purpose, grant.Account, fingerprint)
	return 0, ""
}

var errPasskeyKnown = errors.New("passkey already registered")

// pendingPersonLocked writes a new person's passkey and any role before
// provisioning; neither can sign them in or grant a role before the
// binding commits. The owner designation belongs to root; an invite
// designation belongs to the inviter and can be revoked. Call under mu.
func (a *Auth) pendingPersonLocked(c ceremony, made passkeyRecord) error {
	if a.credentialKnownLocked(made.Credential) {
		return errPasskeyKnown
	}
	if _, taken := a.people[c.subject]; taken || len(a.people) >= maxLocalPeople || !a.administrationHealthy() || !a.localHealthy() {
		return ErrLocalIdentityState
	}
	stamp := a.now().UTC().Format(time.RFC3339)
	if roleFor(a.settings, c.subject) != nil {
		return ErrLocalIdentityState
	}
	actor := rootActor
	if c.purpose == GrantInvite {
		actor = c.inviteActor
		if !a.isAdministratorLocked(actor) {
			return GrantRevoked
		}
	}
	if c.purpose != GrantInvite || c.inviteAdministrator {
		next := a.settings
		next.Designated = append(slices.Clone(next.Designated), designation{c.subject, actor, stamp})
		if err := a.commitAdministration(next); err != nil {
			return err
		}
	}
	return a.changedLocal(func(next map[string]localPerson) {
		next[c.subject] = localPerson{Name: c.name, Created: stamp, FirstLoginOwed: true, Passkeys: []passkeyRecord{made}}
	})
}

// redeemRecovery gives the named local account a new passkey. The passkey is
// stored pending first, so a record that cannot be written leaves the link
// usable. It becomes the person's only on the broker's own word that this
// request used the grant: a recovery whose reply is lost is given up, since
// nothing later could tell it from another holder's use of the same link,
// and root makes a new link.
func (a *Auth) redeemRecovery(ctx context.Context, broker GrantBroker, c ceremony, made passkeyRecord, remove []string) (int, string) {
	fingerprint := credentialFingerprint(made.Credential)
	made.Pending = pendingRecovery
	a.mu.Lock()
	person, known := a.people[c.subject]
	err := error(nil)
	status, code := 0, ""
	active := activePasskeys(person)
	for _, id := range remove {
		if !slices.ContainsFunc(active, func(k passkeyRecord) bool { return k.ID == id }) {
			status, code = 400, "invalid_request"
		}
	}
	switch {
	case a.deniedLocked(c.subject):
		// The gateway records the deny before asking the broker to suspend
		// access. Refuse even if that broker write has not happened yet.
		status, code = grantRefusal(GrantInvalid)
	case status != 0:
	case a.credentialKnownLocked(made.Credential):
		status, code = 403, "passkey_rejected"
	// The bound is on what the person is left with: the new passkey and
	// the old ones not named for removal. The pending one waits beside them.
	case len(active)-len(remove)+1 > maxPasskeys:
		status, code = 409, "passkey_limit"
	case len(person.Passkeys) >= 2*maxPasskeys:
		status, code = 503, "temporarily_unavailable"
	case !known && len(a.people) >= maxLocalPeople:
		status, code = 503, "temporarily_unavailable"
	default:
		err = a.changedLocal(func(next map[string]localPerson) {
			p, ok := next[c.subject]
			if !ok {
				p = localPerson{Name: c.name, Created: made.Created, Passkeys: []passkeyRecord{}}
			}
			p.Passkeys = append(p.Passkeys, made)
			next[c.subject] = p
		})
		if err != nil {
			status, code = 503, "temporarily_unavailable"
		} else {
			a.redeeming[c.subject]++
		}
	}
	a.mu.Unlock()
	if status != 0 {
		a.passkeyEvent("sign_in_link", c.attempt, "rejected", "not_stored", "", fingerprint)
		return status, code
	}
	grant, err := broker.GrantRedeem(ctx, c.secret, c.subject, "", 0)
	if err == nil && (grant.Kind != GrantRecovery || grant.Subject != c.subject || !grant.Redeemed) {
		err = BrokerInvalidReply
	}
	a.mu.Lock()
	if err == nil && a.deniedLocked(c.subject) {
		err = GrantInvalid
	}
	if a.redeeming[c.subject]--; a.redeeming[c.subject] <= 0 {
		delete(a.redeeming, c.subject)
	}
	var named []string
	_ = a.changedLocal(func(next map[string]localPerson) {
		p := next[c.subject]
		p.Passkeys = slices.DeleteFunc(p.Passkeys, func(k passkeyRecord) bool {
			switch {
			case k.Credential == made.Credential:
				return err != nil
			case err == nil && slices.Contains(remove, k.ID) && k.Pending == "":
				named = append(named, k.Credential)
				return true
			}
			return false
		})
		for i := range p.Passkeys {
			if p.Passkeys[i].Credential == made.Credential {
				p.Passkeys[i].Pending = ""
			}
		}
		if len(p.Passkeys) == 0 {
			delete(next, c.subject)
			return
		}
		next[c.subject] = p
	})
	// The record in force decides what happened, not the write's error.
	now, kept := a.passkeyOfLocked(c.subject, made.Credential)
	var stored error
	if err == nil && (!kept || now.Pending != "") {
		stored = ErrLocalIdentityState
	}
	var gone []string
	for _, credential := range named {
		if _, still := a.passkeyOfLocked(c.subject, credential); !still && !slices.Contains(gone, credential) {
			gone = append(gone, credential)
		}
	}
	if len(gone) > 0 {
		a.endPasskeySessionsLocked(sessionAuditRequest(ctx), c.subject, gone)
	}
	a.mu.Unlock()
	switch {
	case err != nil:
		a.passkeyEvent("sign_in_link", c.attempt, "rejected", grantReason(err), "", fingerprint)
		return grantRefusal(err)
	case stored != nil:
		// The link is used and the passkey is still pending, so it signs
		// nobody in. Root makes a new link.
		a.passkeyEvent("sign_in_link", c.attempt, "rejected", "not_stored", grant.Account, fingerprint)
		return 503, "temporarily_unavailable"
	}
	a.passkeyEvent("sign_in_link", c.attempt, "accepted", "recovery", grant.Account, fingerprint)
	a.passkeyEvent("passkey_register", c.attempt, "accepted", "recovery", grant.Account, fingerprint)
	for _, credential := range gone {
		a.passkeyEvent("passkey_revoke", c.attempt, "accepted", "recovery", grant.Account, credentialFingerprint(credential))
	}
	return 0, ""
}

// settleLocal tidies what an interrupted setup or recovery left: an
// owner's pending first passkey, which the broker's ledger decides; a
// recovery's pending passkey, which nothing can confirm any more; and an
// owner's role recorded for a subject that never got an account. It runs
// when a link is described, before the page offers anything. A redemption
// in progress is left alone, and so is everything the broker did not
// answer about.
func (a *Auth) settleLocal(ctx context.Context) {
	a.mu.Lock()
	var setups, roles []string
	stale := false
	for id, p := range a.people {
		if a.redeeming[id] > 0 {
			continue
		}
		for _, k := range p.Passkeys {
			switch k.Pending {
			case pendingSetup, pendingInvite:
				if !slices.Contains(setups, id) {
					setups = append(setups, id)
				}
			case pendingRecovery:
				stale = true
			}
		}
	}
	if stale {
		_ = a.changedLocal(func(next map[string]localPerson) {
			for id, p := range next {
				if a.redeeming[id] > 0 {
					continue
				}
				p.Passkeys = slices.DeleteFunc(p.Passkeys, func(k passkeyRecord) bool { return k.Pending == pendingRecovery })
				if len(p.Passkeys) == 0 {
					delete(next, id)
					continue
				}
				next[id] = p
			}
		})
	}
	if a.administrationHealthy() {
		for _, d := range a.settings.Designated {
			if _, known := a.people[d.ID]; d.Actor == rootActor && !known && a.redeeming[d.ID] == 0 && !slices.Contains(a.settings.Administrators, d.ID) {
				roles = append(roles, d.ID)
			}
		}
	}
	a.mu.Unlock()
	for _, id := range setups {
		_, _ = a.settleSetup(ctx, id, false)
	}
	reader, ok := a.broker.(BrokerReader)
	for _, id := range roles {
		if !ok {
			break
		}
		if bound, err := reader.LookupBound(ctx, id); err != nil || bound {
			continue
		}
		a.mu.Lock()
		if _, known := a.people[id]; !known && a.redeeming[id] == 0 {
			_ = a.dropOwnerRoleLocked(id)
		}
		a.mu.Unlock()
	}
}
