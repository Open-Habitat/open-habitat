package gateway

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"io"
	"math"
	"net/http"
	"net/url"
	"slices"
	"time"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"

	"github.com/open-habitat/open-habitat/internal/invitation"
	"github.com/open-habitat/open-habitat/internal/subject"
)

// Passkeys (ADR 0041). On an installation whose sign-in source is local a
// person signs in with a passkey and no outside provider. The gateway is
// the WebAuthn relying party: it makes the challenges, has the library
// verify what the browser returns, and keeps public keys only. Whether the
// person has an account and is admitted stays the broker's answer, asked at
// every sign-in exactly as for a GitHub person.
//
// The relying party is the site's own host and the gateway accepts exactly
// the site origin. A subdomain of the site, where the editor or a view may
// live, could otherwise name the site as its relying party and use a
// person's passkey.

const (
	// passkeyRecent is how long after a passkey assertion made in a session
	// that session may add or revoke passkeys (the maintainer's decision in
	// ADR 0041: long enough to save a passkey on this device right after a
	// cross-device sign-in, short for a stolen cookie).
	passkeyRecent = 10 * time.Minute
	// A ceremony is one challenge: single use, five minutes, bound to its
	// purpose and to the browser that began it.
	ceremonyLifetime = 5 * time.Minute
	maxCeremonies    = 4096
	// A registration carries an attestation object, which may hold a
	// certificate chain although none is asked for.
	maxCeremonyBody   = 64 << 10
	passkeyFlowCookie = "__Host-agent-host-passkey"

	purposeSignIn              = "sign_in"
	purposeVerify              = "verify"
	purposeGitHubDisconnect    = "github_disconnect"
	githubDisconnectBeginPath  = "/auth/passkey/github-disconnect/begin"
	githubDisconnectFinishPath = "/auth/passkey/github-disconnect/finish"
	purposeAdd                 = "add"
	purposeSetup               = "setup"
	purposeRecovery            = "recovery"
)

// ceremony is one pending WebAuthn exchange, kept in gateway memory beside
// pending OAuth flows, so a restart drops it.
type ceremony struct {
	purpose     string
	data        webauthn.SessionData
	browser     string
	accessEmail string
	attempt     string
	until       time.Time
	serial      uint64
	// subject is the person the ceremony is for; a sign-in has none, since
	// the passkey says who signs in.
	subject string
	// sessionKey and sessionID bind a verification or an added passkey to
	// the session that began it.
	sessionKey, sessionID string
	githubGeneration      string
	// secret, account and name are a setup or recovery ceremony's: the
	// grant's secret as the link carried it, never logged or stored, the
	// account name its holder chose and the display name.
	secret, account, name string
	inviteActor           string
	inviteAdministrator   bool
	// confirmPurpose is the administrator write a confirmation was begun
	// for (confirm.go).
	confirmPurpose string
}

func newRelyingParty(origin *url.URL, siteOrigin string) (*webauthn.WebAuthn, error) {
	return webauthn.New(&webauthn.Config{
		RPID:          origin.Hostname(),
		RPDisplayName: "Open Habitat",
		RPOrigins:     []string{siteOrigin},
		// Attestation is not asked for: nothing here decides by the make
		// of an authenticator.
		AttestationPreference: protocol.PreferNoAttestation,
		// Discoverable, so sign-in needs no user name, and user
		// verification always.
		AuthenticatorSelection: protocol.AuthenticatorSelection{ResidentKey: protocol.ResidentKeyRequirementRequired, RequireResidentKey: protocol.ResidentKeyRequired(), UserVerification: protocol.VerificationRequired},
		// Password managers answer with extension outputs nobody asked
		// for. They are ignored, never acted on.
		ExtensionsUnsolicitedOutputPolicy: protocol.UnsolicitedOutputPolicyIgnore,
	})
}

func (a *Auth) passkeyRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /auth/passkey/sign-in/begin", a.auditedHTTP("sign_in", "begin", "local", a.passkeySignInBegin))
	mux.HandleFunc("POST /auth/passkey/sign-in/finish", a.auditedHTTP("sign_in", "passkey", "local", a.passkeySignInFinish))
	mux.HandleFunc("POST /auth/passkey/verify/begin", a.passkeyVerifyBegin)
	mux.HandleFunc("POST /auth/passkey/verify/finish", a.passkeyVerifyFinish)
	mux.HandleFunc("POST "+githubDisconnectBeginPath, a.githubDisconnectBegin)
	mux.HandleFunc("POST "+githubDisconnectFinishPath, a.githubDisconnectFinish)
	mux.HandleFunc("POST "+confirmBeginPath, a.confirmBegin)
	mux.HandleFunc("POST "+confirmFinishPath, a.auditedHTTP("confirmation", "passkey", "local", a.confirmFinish))
	mux.HandleFunc("GET /auth/passkeys", a.passkeyList)
	mux.HandleFunc("POST /auth/passkeys/add/begin", a.passkeyAddBegin)
	mux.HandleFunc("POST /auth/passkeys/add/finish", a.passkeyAddFinish)
	mux.HandleFunc("POST /auth/passkeys/rename", a.passkeyRename)
	mux.HandleFunc("POST /auth/passkeys/revoke", a.passkeyRevoke)
	mux.HandleFunc("POST /auth/setup/describe", a.setupDescribe)
	mux.HandleFunc("POST /auth/setup/name", a.setupName)
	mux.HandleFunc("POST /auth/setup/begin", a.setupBegin)
	mux.HandleFunc("POST /auth/setup/finish", a.auditedHTTP("sign_in", "setup", "local", a.setupFinish))
}

// passkeyEvent writes only fixed reasons, the attempt id, the account name
// the broker gave and a credential's fingerprint: never a subject, a
// challenge, a credential id, a name a person typed or a grant's secret.
func (a *Auth) passkeyEvent(event, attempt, outcome, reason, user, fingerprint string) {
	fields := []any{"outcome", outcome, "reason", reason}
	if attempt != "" {
		fields = append(fields, "attempt_id", attempt)
	}
	if user != "" {
		fields = append(fields, "user", user)
	}
	if fingerprint != "" {
		fields = append(fields, "credential", fingerprint)
	}
	a.log.Info(event, fields...)
}

func fingerprintOf(credential []byte) string {
	h := sha256.Sum256(credential)
	return hex.EncodeToString(h[:6])
}

// anonymousLogBudget bounds what requests nobody has authenticated can
// write to the journal; it shares the budget of unmatched OAuth callbacks.
// It changes only the record, never the answer.
func (a *Auth) anonymousLogBudget() bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	now := a.now()
	if a.unmatchedLog.at.IsZero() {
		a.unmatchedLog.tokens = 32
	} else {
		a.unmatchedLog.tokens = math.Min(32, a.unmatchedLog.tokens+now.Sub(a.unmatchedLog.at).Seconds())
	}
	a.unmatchedLog.at = now
	if a.unmatchedLog.tokens < 1 {
		return false
	}
	a.unmatchedLog.tokens--
	return true
}

// passkeyBody admits one JSON request of the passkey routes: the exact
// route with no query, the site's own Origin (no other page may begin or
// finish a ceremony in this browser), and one object of exactly the
// expected fields.
func (a *Auth) passkeyBody(w http.ResponseWriter, r *http.Request, path string, v any) bool {
	if !a.exact(r, path) || r.URL.RawQuery != "" {
		safe(w, 400, "invalid_request")
		return false
	}
	if r.Header.Get("Origin") != a.cfg.Origin || len(r.Header.Values("Origin")) != 1 {
		safe(w, 403, "origin_denied")
		return false
	}
	if v == nil {
		if r.ContentLength > 0 {
			safe(w, 400, "invalid_request")
			return false
		}
		return true
	}
	if r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 || r.ContentLength < 2 || r.ContentLength > maxCeremonyBody {
		safe(w, 400, "invalid_request")
		return false
	}
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxCeremonyBody))
	d.DisallowUnknownFields()
	if d.Decode(v) != nil || d.Decode(new(any)) != io.EOF {
		safe(w, 400, "invalid_request")
		return false
	}
	return true
}

// beginCeremony records c under a new id and binds it to this browser with
// a flow cookie. It spends one token of the per-client bucket sign-in starts
// share, and answers the refusal status when the ceremony was not made.
func (a *Auth) beginCeremony(w http.ResponseWriter, r *http.Request, c ceremony) (string, int) {
	id, e1 := a.secret()
	browser, e2 := a.secret()
	if e1 != nil || e2 != nil {
		return "", 503
	}
	client := a.admissionKey(r)
	a.mu.Lock()
	now := a.now()
	if status := a.admit(client, now); status != 0 {
		a.mu.Unlock()
		return "", status
	}
	for k, v := range a.ceremonies {
		if !now.Before(v.until) {
			delete(a.ceremonies, k)
		}
	}
	if len(a.ceremonies) >= maxCeremonies {
		a.mu.Unlock()
		return "", 503
	}
	a.serial++
	c.browser, c.accessEmail, c.until, c.serial = browser, accessEmail(r), now.Add(ceremonyLifetime), a.serial
	if c.attempt == "" {
		c.attempt = attemptID()
	}
	a.ceremonies[id] = c
	a.mu.Unlock()
	http.SetCookie(w, &http.Cookie{Name: passkeyFlowCookie, Value: browser, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: int(ceremonyLifetime / time.Second)})
	return id, 0
}

// takeCeremony uses a ceremony up before anything about the answer is
// looked at, so a challenge is never good for a second attempt, and then
// checks that it is live, was begun for this purpose and by this browser.
// reason is empty when it is.
func (a *Auth) takeCeremony(w http.ResponseWriter, r *http.Request, id string, purposes ...string) (ceremony, string) {
	a.mu.Lock()
	c, ok := a.ceremonies[id]
	delete(a.ceremonies, id)
	now := a.now()
	a.mu.Unlock()
	http.SetCookie(w, &http.Cookie{Name: passkeyFlowCookie, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: -1})
	flow, e := r.Cookie(passkeyFlowCookie)
	switch {
	case !ok:
		return ceremony{}, "challenge_missing"
	case !now.Before(c.until):
		return c, "challenge_expired"
	case !slices.Contains(purposes, c.purpose):
		return c, "challenge_purpose"
	case e != nil || subtle.ConstantTimeCompare([]byte(flow.Value), []byte(c.browser)) != 1 || c.accessEmail != accessEmail(r):
		return c, "browser_mismatch"
	}
	return c, ""
}

// passkeyUser is a person as the WebAuthn library sees one.
type passkeyUser struct {
	handle      []byte
	name        string
	credentials []webauthn.Credential
}

func (u passkeyUser) WebAuthnID() []byte                         { return u.handle }
func (u passkeyUser) WebAuthnName() string                       { return u.name }
func (u passkeyUser) WebAuthnDisplayName() string                { return u.name }
func (u passkeyUser) WebAuthnCredentials() []webauthn.Credential { return u.credentials }

// libraryCredential is a stored passkey as the library verifies against it.
func libraryCredential(k passkeyRecord) (webauthn.Credential, bool) {
	id, ok1 := rawBase64(k.Credential, maxCredentialID)
	key, ok2 := rawBase64(k.PublicKey, maxPublicKey)
	if !ok1 || !ok2 {
		return webauthn.Credential{}, false
	}
	transports := make([]protocol.AuthenticatorTransport, 0, len(k.Transports))
	for _, t := range k.Transports {
		transports = append(transports, protocol.AuthenticatorTransport(t))
	}
	return webauthn.Credential{ID: id, PublicKey: key, Transport: transports, Flags: webauthn.NewCredentialFlags(protocol.AuthenticatorFlags(k.Flags)), Authenticator: webauthn.Authenticator{SignCount: k.SignCount}}, true
}

// userOfLocked is the person as the library needs them, with the passkeys
// keep admits. Call under mu.
func (a *Auth) userOfLocked(id string, keep func(passkeyRecord) bool) (passkeyUser, bool) {
	handle, ok := subject.LocalHandle(id)
	p, known := a.people[id]
	if !ok || !known {
		return passkeyUser{}, false
	}
	u := passkeyUser{handle: handle, name: p.Name}
	for _, k := range p.Passkeys {
		if !keep(k) {
			continue
		}
		c, ok := libraryCredential(k)
		if !ok {
			return passkeyUser{}, false
		}
		u.credentials = append(u.credentials, c)
	}
	return u, true
}

func notPending(k passkeyRecord) bool { return k.Pending == "" }

// signsIn admits the passkeys a sign-in may be checked against: every
// active one, and an owner's first passkey whose setup the broker may have
// committed (settleSetup decides before any session is made).
func signsIn(k passkeyRecord) bool { return k.Pending == "" || pendingCreation(k) }

// asserted is what a verified assertion established.
type asserted struct {
	subject    string
	credential string // the credential id, as stored
	pending    string // the stored passkey's pending mark
	signCount  uint32
	flags      uint8
}

// record writes a verified assertion onto the stored passkey. The counter
// only moves forward: of two sign-ins checked at once, the later write must
// not take it back.
func (g asserted) record(k *passkeyRecord) {
	if g.signCount > k.SignCount {
		k.SignCount = g.signCount
	}
	k.Flags = g.flags
}

// verifyAssertion checks the browser's answer to a sign-in or verification
// ceremony. reason is empty when the passkey is the person's and its
// signature, origin, relying party, presence and user verification hold;
// otherwise it is one fixed word for the journal.
func (a *Auth) verifyAssertion(c ceremony, raw []byte) (asserted, string) {
	parsed, err := protocol.ParseCredentialRequestResponseBytes(raw)
	if err != nil {
		return asserted{}, "malformed"
	}
	// The library compares origins as URLs; the site origin is one exact
	// string here, as everywhere else in the gateway.
	if parsed.Response.CollectedClientData.Origin != a.cfg.Origin {
		return asserted{}, "origin_mismatch"
	}
	credential := base64.RawURLEncoding.EncodeToString(parsed.RawID)
	who := c.subject
	if c.purpose == purposeSignIn {
		// A discoverable passkey names its person by the user handle.
		if who = subject.NewLocal(parsed.Response.UserHandle); who == "" {
			return asserted{}, "user_handle_invalid"
		}
	}
	keep := notPending
	if c.purpose == purposeSignIn {
		keep = signsIn
	}
	a.mu.Lock()
	user, known := a.userOfLocked(who, keep)
	stored, found := a.passkeyOfLocked(who, credential)
	elsewhere := !found && a.credentialKnownLocked(credential)
	a.mu.Unlock()
	switch {
	case elsewhere:
		return asserted{subject: who}, "user_handle_mismatch"
	case !known || !found || !keep(stored):
		return asserted{subject: who}, "unknown_credential"
	}
	var verified *webauthn.Credential
	if c.purpose == purposeSignIn {
		_, verified, err = a.passkeys.ValidatePasskeyLogin(func(_, _ []byte) (webauthn.User, error) { return user, nil }, c.data, parsed)
	} else {
		verified, err = a.passkeys.ValidateLogin(user, c.data, parsed)
	}
	if err != nil || verified == nil {
		return asserted{subject: who}, "verification_failed"
	}
	// A device-bound key counts its signatures. One that did not move
	// forward was copied or replayed; a synced passkey reports no counter
	// and passes.
	if verified.Authenticator.CloneWarning {
		return asserted{subject: who}, "counter_regression"
	}
	return asserted{subject: who, credential: credential, pending: stored.Pending, signCount: verified.Authenticator.SignCount, flags: uint8(verified.Flags.ProtocolValue())}, ""
}

// verifyRegistration checks the browser's answer to a ceremony that makes
// a passkey for subject and returns the record to store.
func (a *Auth) verifyRegistration(c ceremony, raw []byte, name string) (passkeyRecord, string) {
	parsed, err := protocol.ParseCredentialCreationResponseBytes(raw)
	if err != nil {
		return passkeyRecord{}, "malformed"
	}
	if parsed.Response.CollectedClientData.Origin != a.cfg.Origin {
		return passkeyRecord{}, "origin_mismatch"
	}
	handle, ok := subject.LocalHandle(c.subject)
	if !ok {
		return passkeyRecord{}, "user_handle_invalid"
	}
	made, err := a.passkeys.CreateCredential(passkeyUser{handle: handle}, c.data, parsed)
	if err != nil || made == nil {
		return passkeyRecord{}, "verification_failed"
	}
	if len(made.ID) == 0 || len(made.ID) > maxCredentialID || len(made.PublicKey) == 0 || len(made.PublicKey) > maxPublicKey {
		return passkeyRecord{}, "verification_failed"
	}
	id, err := a.sessionID()
	if err != nil {
		return passkeyRecord{}, "unavailable"
	}
	k := passkeyRecord{ID: id, Credential: base64.RawURLEncoding.EncodeToString(made.ID), PublicKey: base64.RawURLEncoding.EncodeToString(made.PublicKey), Flags: uint8(made.Flags.ProtocolValue()), SignCount: made.Authenticator.SignCount, Name: name, Created: a.now().UTC().Format(time.RFC3339)}
	if g := made.Authenticator.AAGUID; len(g) == 16 && !slices.Equal(g, make([]byte, 16)) {
		k.AAGUID = hex.EncodeToString(g)
	}
	for _, t := range made.Transport {
		if knownTransport(string(t)) && !slices.Contains(k.Transports, string(t)) && len(k.Transports) < 8 {
			k.Transports = append(k.Transports, string(t))
		}
	}
	return k, ""
}

// registrationOptions begins a ceremony that makes a passkey for the
// person whose handle user carries.
func (a *Auth) registrationOptions(user passkeyUser, exclude []webauthn.Credential) (*protocol.CredentialCreation, *webauthn.SessionData, error) {
	opts := []webauthn.RegistrationOption{webauthn.WithCredentialParameters(webauthn.CredentialParametersRecommendedL3())}
	if name := a.settingsView().Name; name != "" {
		opts = append(opts, webauthn.WithRegistrationRelyingPartyName(name))
	}
	if len(exclude) > 0 {
		opts = append(opts, webauthn.WithExclusions(webauthn.Credentials(exclude).CredentialDescriptors()))
	}
	return a.passkeys.BeginRegistration(user, opts...)
}

// passkeyFailure answers every refused ceremony the same way, whatever was
// wrong with it: the journal has the reason, and the person's step is the
// same either way.
func (a *Auth) passkeyFailure(w http.ResponseWriter, reason string) {
	switch reason {
	case "challenge_missing", "challenge_expired", "challenge_purpose", "browser_mismatch":
		safe(w, 403, "passkey_challenge_unavailable")
	case "unavailable":
		safe(w, 503, "temporarily_unavailable")
	default:
		safe(w, 403, "passkey_rejected")
	}
}

func (a *Auth) passkeySignInBegin(w http.ResponseWriter, r *http.Request) {
	if !a.passkeyBody(w, r, "/auth/passkey/sign-in/begin", nil) {
		return
	}
	options, data, err := a.passkeys.BeginDiscoverableLogin()
	if err != nil {
		safe(w, 503, "temporarily_unavailable")
		return
	}
	id, status := a.beginCeremony(w, r, ceremony{purpose: purposeSignIn, data: *data})
	if status != 0 {
		safe(w, status, "authentication_required")
		return
	}
	writeJSON(w, map[string]any{"schema_version": 1, "ceremony": id, "options": options.Response})
}

type ceremonyAnswer struct {
	Ceremony   string          `json:"ceremony"`
	Credential json.RawMessage `json:"credential"`
}

func validCeremonyID(id string) bool {
	_, ok := rawBase64(id, 32)
	return ok && len(id) == 43
}

func (a *Auth) passkeySignInFinish(w http.ResponseWriter, r *http.Request) {
	var body ceremonyAnswer
	if !a.passkeyBody(w, r, "/auth/passkey/sign-in/finish", &body) {
		return
	}
	if !validCeremonyID(body.Ceremony) || len(body.Credential) == 0 {
		safe(w, 400, "invalid_request")
		return
	}
	c, reason := a.takeCeremony(w, r, body.Ceremony, purposeSignIn)
	var got asserted
	if reason == "" {
		got, reason = a.verifyAssertion(c, body.Credential)
	}
	if ar := requestAudit(r.Context()); ar != nil {
		ar.attempt, ar.reason = c.attempt, reason
		if reason == "" {
			ar.subject = got.subject
		} else {
			ar.attemptedSubject = got.subject
		}
	}
	if reason != "" {
		if c.attempt != "" || a.anonymousLogBudget() {
			a.passkeyEvent("passkey_sign_in", c.attempt, "rejected", reason, "", "")
		}
		a.passkeyFailure(w, reason)
		return
	}
	fingerprint := credentialFingerprint(got.credential)
	if got.pending == pendingSetup || got.pending == pendingInvite {
		// The owner's setup stopped before the gateway learned what the
		// broker did with it. The broker's ledger says.
		bound, err := a.settleSetup(r.Context(), got.subject, false)
		if err != nil {
			a.passkeyEvent("passkey_sign_in", c.attempt, "rejected", "setup_unsettled", "", fingerprint)
			safe(w, 503, "temporarily_unavailable")
			return
		}
		if !bound {
			a.passkeyEvent("passkey_sign_in", c.attempt, "rejected", "setup_not_committed", "", fingerprint)
			a.passkeyFailure(w, "unknown_credential")
			return
		}
	}
	target, status, code := a.localSession(w, r, c.attempt, c.serial, got.subject, got.credential, got.record)
	if status != 0 {
		if ar := requestAudit(r.Context()); ar != nil {
			ar.reason = code
		}
		safe(w, status, code)
		return
	}
	a.passkeyEvent("passkey_sign_in", c.attempt, "accepted", "none", target.Username, fingerprint)
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusNoContent)
}

// localSession turns a verified passkey into a browser session, as the
// OAuth callback does with a verified GitHub sign-in: the broker's ensure,
// which also brings the person's sockets up, the first login an owner
// setup still owes, the broker's recheck, a pending administrator role, and
// only then the session. used records the assertion on the stored passkey
// in the same step. A zero status is success; anything else has made no
// session and the event is already written.
func (a *Auth) localSession(w http.ResponseWriter, r *http.Request, attempt string, serial uint64, id, credential string, used func(*passkeyRecord)) (Identity, int, string) {
	fingerprint := credentialFingerprint(credential)
	reject := func(reason string, status int, code string) (Identity, int, string) {
		a.passkeyEvent("passkey_sign_in", attempt, "rejected", reason, "", fingerprint)
		return Identity{}, status, code
	}
	a.mu.Lock()
	closed := a.subjectClosedLocked(id, serial)
	ready := a.administrationHealthy()
	person := a.people[id]
	a.mu.Unlock()
	if closed {
		return reject("subject_revoked", 403, "authentication_required")
	}
	if a.adminFile != "" && !ready {
		return reject("administration_unavailable", 503, "temporarily_unavailable")
	}
	// A local person's ensure creates nothing, so it carries no name and
	// no limit; it answers the committed binding of an admitted person and
	// activates their sockets.
	ensured, err := a.broker.Exchange(r.Context(), BrokerRequest{Operation: "ensure", ID: id})
	target, valid := brokerIdentity(id, ensured)
	if err != nil || !valid {
		status, code := brokerCallbackCode(a.passkeyBrokerEvent(attempt, "ensure", err, valid, fingerprint))
		return Identity{}, status, code
	}
	if a.oidc != nil && !ensured.LinkOwner {
		return reject("passkey_not_owner", 403, "passkey_rejected")
	}
	if person.FirstLoginOwed {
		// The account is new and this is its first sign-in, whether the
		// setup that made it got this far or not.
		if a.firstLoginWithoutToken(r.Context(), target) != nil {
			a.passkeyEvent("passkey_sign_in", attempt, "degraded", "onboarding_record_failed", "", fingerprint)
		}
	}
	sid, e1 := a.secret()
	csrf, e2 := a.secret()
	publicID, e3 := a.sessionID()
	if e1 != nil || e2 != nil || e3 != nil {
		return reject("session_failed", 503, "authentication_required")
	}
	checked, err := a.broker.Exchange(r.Context(), BrokerRequest{Operation: "authorize", ID: id})
	rebound, valid := brokerIdentity(id, checked)
	if err != nil || !valid || checked.Epoch != ensured.Epoch || checked.Generation < ensured.Generation || rebound != target || a.oidc != nil && !checked.LinkOwner {
		status, code := brokerCallbackCode(a.passkeyBrokerEvent(attempt, "authorize", err, valid, fingerprint))
		return Identity{}, status, code
	}
	a.resumeIronAtSignIn(r.Context(), id)
	a.mu.Lock()
	if a.subjectClosedLocked(id, serial) {
		a.mu.Unlock()
		return reject("subject_revoked", 403, "authentication_required")
	}
	// The passkey may have been revoked while the broker was asked.
	if k, ok := a.passkeyOfLocked(id, credential); !ok || k.Pending != "" {
		a.mu.Unlock()
		return reject("unknown_credential", 403, "passkey_rejected")
	}
	now := a.now()
	stamp := now.UTC().Format(time.RFC3339)
	if err = a.changedLocal(func(next map[string]localPerson) {
		p := next[id]
		p.FirstLoginOwed = false
		for i := range p.Passkeys {
			if p.Passkeys[i].Credential == credential {
				if used != nil {
					used(&p.Passkeys[i])
				}
				p.Passkeys[i].LastUsed = stamp
			}
		}
		next[id] = p
	}); err != nil {
		a.mu.Unlock()
		return reject("passkey_store_failed", 503, "temporarily_unavailable")
	}
	// The broker has just confirmed the binding, so the role root's link
	// gave the owner, or anyone designated before they joined, holds from
	// this session's first request.
	if a.grantPendingLocked(id) != nil {
		a.passkeyEvent("passkey_sign_in", attempt, "degraded", "administrator_grant_failed", "", fingerprint)
	}
	err = a.changeAuditedSessions(r, "sign_in", func(next map[string]session) {
		for k, v := range next {
			if !now.Before(v.idle) || !now.Before(v.absolute) {
				delete(next, k)
			}
		}
		if old, e := r.Cookie(cookieName); e == nil {
			delete(next, a.cookieKey(old.Value))
		}
		next[a.sessionKey(sid)] = session{identity: target, profile: AccountProfile{Name: a.people[id].Name}, accessEmail: accessEmail(r), csrf: csrf, idle: newIdleDeadline(now, a.idleDays, now.Add(a.absoluteTTL)), idleDays: a.idleDays, absolute: now.Add(a.absoluteTTL), id: publicID, method: "passkey", device: deviceLabel(r.UserAgent()), created: now, authAt: now, credential: credential, ownerFallback: checked.LinkOwner, passkeyAt: now, confirmedAt: now}
	})
	a.mu.Unlock()
	if err != nil {
		return reject("session_failed", 503, "authentication_required")
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: sid, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, Expires: now.Add(a.absoluteTTL)})
	return target, 0, ""
}

// passkeyBrokerEvent records a broker refusal of a passkey sign-in in the
// callback's closed vocabulary.
func (a *Auth) passkeyBrokerEvent(attempt, operation string, err error, valid bool, fingerprint string) BrokerFailure {
	reason := brokerReason(err, valid)
	fields := []any{"outcome", "rejected", "reason", "broker_denied", "broker_operation", operation, "broker_reason", string(reason)}
	if attempt != "" {
		fields = append(fields, "attempt_id", attempt)
	}
	if fingerprint != "" {
		fields = append(fields, "credential", fingerprint)
	}
	a.log.Info("passkey_sign_in", fields...)
	return reason
}

// settleSetup decides an owner setup whose outcome the gateway never
// learned. The subject was made for that one redemption, so an account
// under it means the broker committed: the pending passkey becomes the
// owner's. No account means it did not, and the pending passkey and the
// role recorded for it are dropped. An unanswered question changes nothing.
//
// final says the broker itself refused the redemption, so nothing of it
// is on its way. Without that, a subject with no account is dropped only
// once its redemption can no longer be waiting in the broker (SetupGrace).
func (a *Auth) settleSetup(ctx context.Context, id string, final bool) (bool, error) {
	reader, ok := a.broker.(BrokerReader)
	a.mu.Lock()
	redeeming := a.redeeming[id] > 0
	a.mu.Unlock()
	// While the redemption is on its way the ledger's answer is not final.
	if !ok || redeeming {
		return false, errBrokerRead
	}
	bound, err := reader.LookupBound(ctx, id)
	if err != nil {
		return false, errBrokerRead
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if bound {
		return true, a.confirmSetupLocked(id)
	}
	if !final {
		now := a.now()
		for _, k := range a.people[id].Passkeys {
			grace := SetupGrace
			if k.Pending == pendingInvite {
				grace = invitation.Lifetime + 2*time.Minute
			}
			if made, err := time.Parse(time.RFC3339, k.Created); pendingCreation(k) && (err != nil || now.Sub(made) < grace) {
				return false, errBrokerRead
			}
		}
	}
	return false, a.dropSetupLocked(id)
}

// confirmSetupLocked makes an owner's pending first passkey theirs, once
// the broker has an account for the subject. Call under mu.
func (a *Auth) confirmSetupLocked(id string) error {
	if !slices.ContainsFunc(a.people[id].Passkeys, pendingCreation) {
		return nil
	}
	return a.changedLocal(func(next map[string]localPerson) {
		p := next[id]
		for i := range p.Passkeys {
			if pendingCreation(p.Passkeys[i]) {
				p.Passkeys[i].Pending = ""
			}
		}
		next[id] = p
	})
}

// dropSetupLocked forgets what an owner setup that never committed wrote:
// the pending passkey, the person's record once nothing is left in it,
// and the owner's role, which nobody has been granted. Nothing that
// already signs someone in is touched. Call under mu.
func (a *Auth) dropSetupLocked(id string) error {
	if p, ok := a.people[id]; ok {
		if slices.ContainsFunc(p.Passkeys, pendingCreation) {
			if slices.ContainsFunc(p.Passkeys, func(k passkeyRecord) bool { return k.Pending == pendingInvite }) {
				if err := a.dropDesignationLocked(id); err != nil {
					return err
				}
			}
			if err := a.changedLocal(func(next map[string]localPerson) {
				p := next[id]
				p.Passkeys = slices.DeleteFunc(p.Passkeys, pendingCreation)
				if len(p.Passkeys) == 0 {
					delete(next, id)
					return
				}
				next[id] = p
			}); err != nil {
				return err
			}
		}
		if _, left := a.people[id]; left {
			return nil
		}
	}
	return a.dropOwnerRoleLocked(id)
}

// dropOwnerRoleLocked forgets the role root's link recorded for a subject
// that never got an account. A role someone holds, and one anybody but
// root's link recorded, stays. Call under mu.
func (a *Auth) dropOwnerRoleLocked(id string) error {
	if !a.administrationHealthy() || slices.Contains(a.settings.Administrators, id) || !slices.ContainsFunc(a.settings.Designated, func(d designation) bool { return d.ID == id && d.Actor == rootActor }) {
		return nil
	}
	next := a.settings
	next.Designated = withoutDesignation(next.Designated, id)
	return a.commitAdministration(next)
}

// changeGuard says why a session may not add or revoke a passkey, or
// nothing when it may. A session a device link moved has proved no passkey
// of its own and is told to sign in with one; a session whose passkey
// assertion is older than passkeyRecent is told to make a new one.
func changeGuard(s session, now time.Time) string {
	switch {
	case s.method != "passkey":
		return "passkey_sign_in_required"
	case s.passkeyAt.IsZero() || s.passkeyAt.After(now) || now.Sub(s.passkeyAt) >= passkeyRecent:
		return "passkey_verification_required"
	}
	return ""
}

// localSessionOf is currentSession for the routes a local person's own
// passkeys have; the routes exist only where the source is local, where
// every honoured session is a local person's.
func (a *Auth) localSessionOf(w http.ResponseWriter, r *http.Request, write bool) (session, string, bool) {
	s, key, ok := a.currentSession(w, r, write)
	if !ok {
		return session{}, "", false
	}
	if s.identity.Provider != subject.ProviderLocal {
		safe(w, 403, "passkey_sign_in_required")
		return session{}, "", false
	}
	return s, key, true
}

func (a *Auth) passkeyVerifyBegin(w http.ResponseWriter, r *http.Request) {
	if !a.passkeyBody(w, r, "/auth/passkey/verify/begin", nil) {
		return
	}
	a.passkeyBeginAction(w, r, purposeVerify, "")
}

type githubDisconnectTarget struct {
	Generation string `json:"generation"`
}

func (a *Auth) githubDisconnectBegin(w http.ResponseWriter, r *http.Request) {
	var target githubDisconnectTarget
	if !a.passkeyBody(w, r, githubDisconnectBeginPath, &target) {
		return
	}
	decoded, err := hex.DecodeString(target.Generation)
	if err != nil || len(decoded) != 32 || hex.EncodeToString(decoded) != target.Generation {
		safe(w, 400, "invalid_request")
		return
	}
	a.passkeyBeginAction(w, r, purposeGitHubDisconnect, target.Generation)
}

func (a *Auth) passkeyBeginAction(w http.ResponseWriter, r *http.Request, purpose, generation string) {
	s, key, ok := a.localSessionOf(w, r, true)
	if !ok {
		return
	}
	if s.method != "passkey" {
		safe(w, 403, "passkey_sign_in_required")
		return
	}
	a.mu.Lock()
	user, known := a.userOfLocked(s.identity.Subject, notPending)
	a.mu.Unlock()
	if !known || len(user.credentials) == 0 {
		safe(w, 403, "passkey_rejected")
		return
	}
	options, data, err := a.passkeys.BeginLogin(user)
	if err != nil {
		safe(w, 503, "temporarily_unavailable")
		return
	}
	id, status := a.beginCeremony(w, r, ceremony{purpose: purpose, data: *data, subject: s.identity.Subject, sessionKey: key, sessionID: s.id, githubGeneration: generation})
	if status != 0 {
		safe(w, status, "authentication_required")
		return
	}
	writeJSON(w, map[string]any{"schema_version": 1, "ceremony": id, "options": options.Response})
}

// passkeyVerifyFinish records a new passkey assertion in the session that
// asked for it. The assertion may come from any of the person's passkeys;
// the session stays the one its own passkey made.
func (a *Auth) passkeyVerifyFinish(w http.ResponseWriter, r *http.Request) {
	a.passkeyFinishAction(w, r, "/auth/passkey/verify/finish", purposeVerify)
}

func (a *Auth) githubDisconnectFinish(w http.ResponseWriter, r *http.Request) {
	a.passkeyFinishAction(w, r, githubDisconnectFinishPath, purposeGitHubDisconnect)
}

func (a *Auth) passkeyFinishAction(w http.ResponseWriter, r *http.Request, path, purpose string) {
	var body ceremonyAnswer
	if !a.passkeyBody(w, r, path, &body) {
		return
	}
	s, key, ok := a.localSessionOf(w, r, true)
	if !ok {
		return
	}
	if !validCeremonyID(body.Ceremony) || len(body.Credential) == 0 {
		safe(w, 400, "invalid_request")
		return
	}
	c, reason := a.takeCeremony(w, r, body.Ceremony, purpose)
	if reason == "" && (c.sessionKey != key || c.sessionID != s.id || c.subject != s.identity.Subject || s.method != "passkey") {
		reason = "browser_mismatch"
	}
	var got asserted
	if reason == "" {
		got, reason = a.verifyAssertion(c, body.Credential)
	}
	if reason != "" {
		a.passkeyEvent("passkey_verify", c.attempt, "rejected", reason, s.identity.Username, "")
		a.passkeyFailure(w, reason)
		return
	}
	fingerprint := credentialFingerprint(got.credential)
	a.mu.Lock()
	now := a.now()
	_, alive := a.passkeyOfLocked(got.subject, got.credential)
	err := ErrLocalIdentityState
	if alive {
		err = a.changedLocal(func(next map[string]localPerson) {
			p := next[got.subject]
			for i := range p.Passkeys {
				if p.Passkeys[i].Credential == got.credential {
					got.record(&p.Passkeys[i])
					p.Passkeys[i].LastUsed = now.UTC().Format(time.RFC3339)
				}
			}
			next[got.subject] = p
		})
	}
	updated := false
	if err == nil && purpose == purposeGitHubDisconnect {
		fresh, ok := a.sessions[key]
		updated = ok && fresh.id == s.id && fresh.identity == s.identity && fresh.method == "passkey"
	} else if err == nil {
		err = a.changedSessions(func(next map[string]session) {
			fresh, ok := next[key]
			if !ok || fresh.id != s.id || fresh.identity != s.identity || fresh.method != "passkey" {
				return
			}
			fresh.passkeyAt = now
			// A passkey made in the session is also a fresh sign-in.
			fresh.confirmedAt = now
			next[key] = fresh
			updated = true
		})
	}
	a.mu.Unlock()
	if err != nil || !updated {
		a.passkeyEvent("passkey_verify", c.attempt, "rejected", "session_failed", s.identity.Username, fingerprint)
		safe(w, 503, "temporarily_unavailable")
		return
	}
	a.passkeyEvent("passkey_verify", c.attempt, "accepted", "none", s.identity.Username, fingerprint)
	if purpose == purposeGitHubDisconnect {
		data, _ := json.Marshal(githubDisconnectTarget{Generation: c.githubGeneration})
		// Construct the internal route and body ourselves; the browser can
		// neither proxy this DELETE nor change the target after beginning.
		upstream, err := http.NewRequestWithContext(r.Context(), http.MethodDelete, integrationGitHubPath, bytes.NewReader(data))
		if err != nil {
			safe(w, 503, "temporarily_unavailable")
			return
		}
		upstream.Header.Set("Content-Type", "application/json")
		a.proxy(w, upstream, s, false)
		return
	}
	writeJSON(w, map[string]any{"schema_version": 1, "verified_until": now.Add(passkeyRecent).UTC().Format(time.RFC3339)})
}

// passkeyView is a passkey as its own person's list shows it. Nobody else
// sees a person's passkeys, an administrator included.
func passkeyView(k passkeyRecord, current bool) map[string]any {
	flags := protocol.AuthenticatorFlags(k.Flags)
	v := map[string]any{"id": k.ID, "name": k.Name, "created_at": k.Created, "current": current, "synced": flags.HasBackupEligible(), "backed_up": flags.HasBackupState(), "transports": append([]string{}, k.Transports...)}
	if k.LastUsed != "" {
		v["last_used_at"] = k.LastUsed
	}
	if k.AAGUID != "" {
		v["aaguid"] = k.AAGUID
	}
	return v
}

func passkeyViews(p localPerson, current string) []map[string]any {
	// The record keeps passkeys in the order they were made.
	keys := activePasskeys(p)
	list := make([]map[string]any, 0, len(keys))
	for _, k := range keys {
		list = append(list, passkeyView(k, current != "" && k.Credential == current))
	}
	return list
}

// passkeyList shows the person their own passkeys and whether this session
// may change them now.
func (a *Auth) passkeyList(w http.ResponseWriter, r *http.Request) {
	if !a.exact(r, "/auth/passkeys") {
		safe(w, 400, "invalid_request")
		return
	}
	s, _, ok := a.localSessionOf(w, r, false)
	if !ok {
		return
	}
	a.mu.Lock()
	now := a.now()
	list := passkeyViews(a.people[s.identity.Subject], s.credential)
	a.mu.Unlock()
	out := map[string]any{"schema_version": 1, "passkeys": list, "session_method": s.method, "change": "allowed"}
	switch changeGuard(s, now) {
	case "passkey_sign_in_required":
		out["change"] = "sign_in_required"
	case "passkey_verification_required":
		out["change"] = "verification_required"
	default:
		out["verified_until"] = s.passkeyAt.Add(passkeyRecent).UTC().Format(time.RFC3339)
	}
	writeJSON(w, out)
}

func (a *Auth) passkeyAddBegin(w http.ResponseWriter, r *http.Request) {
	if !a.passkeyBody(w, r, "/auth/passkeys/add/begin", nil) {
		return
	}
	s, key, ok := a.localSessionOf(w, r, true)
	if !ok {
		return
	}
	a.mu.Lock()
	guard := changeGuard(s, a.now())
	user, known := a.userOfLocked(s.identity.Subject, func(passkeyRecord) bool { return true })
	a.mu.Unlock()
	switch {
	case guard != "":
		safe(w, 403, guard)
		return
	case !known:
		safe(w, 403, "passkey_rejected")
		return
	case len(user.credentials) >= maxPasskeys:
		safe(w, 409, "passkey_limit")
		return
	}
	// The person's passkeys are excluded, so an authenticator that already
	// holds one says so and makes no second.
	options, data, err := a.registrationOptions(user, user.credentials)
	if err != nil {
		safe(w, 503, "temporarily_unavailable")
		return
	}
	id, status := a.beginCeremony(w, r, ceremony{purpose: purposeAdd, data: *data, subject: s.identity.Subject, sessionKey: key, sessionID: s.id})
	if status != 0 {
		safe(w, status, "authentication_required")
		return
	}
	writeJSON(w, map[string]any{"schema_version": 1, "ceremony": id, "options": options.Response})
}

func (a *Auth) passkeyAddFinish(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ceremonyAnswer
		Name string `json:"name"`
	}
	if !a.passkeyBody(w, r, "/auth/passkeys/add/finish", &body) {
		return
	}
	s, key, ok := a.localSessionOf(w, r, true)
	if !ok {
		return
	}
	if !validCeremonyID(body.Ceremony) || len(body.Credential) == 0 || !validPasskeyName(body.Name) {
		safe(w, 400, "invalid_request")
		return
	}
	c, reason := a.takeCeremony(w, r, body.Ceremony, purposeAdd)
	if reason == "" && (c.sessionKey != key || c.sessionID != s.id || c.subject != s.identity.Subject) {
		reason = "browser_mismatch"
	}
	// The passkey time is read again here: it must hold when the passkey is
	// added, not only when the ceremony began.
	if reason == "" {
		if guard := changeGuard(s, a.now()); guard != "" {
			a.passkeyEvent("passkey_register", c.attempt, "rejected", "verification_stale", s.identity.Username, "")
			safe(w, 403, guard)
			return
		}
	}
	var made passkeyRecord
	if reason == "" {
		made, reason = a.verifyRegistration(c, body.Credential, passkeyName(body.Name, r))
	}
	if reason != "" {
		a.passkeyEvent("passkey_register", c.attempt, "rejected", reason, s.identity.Username, "")
		a.passkeyFailure(w, reason)
		return
	}
	a.mu.Lock()
	status, code := 0, ""
	current, alive := a.sessions[key]
	switch {
	case !alive || current.id != s.id || !a.sessionHonouredLocked(current) || changeGuard(current, a.now()) != "":
		status, code = 401, "authentication_required"
	case a.credentialKnownLocked(made.Credential):
		status, code = 403, "passkey_rejected"
	case len(a.people[c.subject].Passkeys) >= maxPasskeys:
		status, code = 409, "passkey_limit"
	default:
		_ = a.changedLocal(func(next map[string]localPerson) {
			p := next[c.subject]
			p.Passkeys = append(p.Passkeys, made)
			next[c.subject] = p
		})
		// The record in force decides, not the write's error.
		if _, stored := a.passkeyOfLocked(c.subject, made.Credential); !stored {
			status, code = 503, "temporarily_unavailable"
		}
	}
	a.mu.Unlock()
	fingerprint := credentialFingerprint(made.Credential)
	if status != 0 {
		a.passkeyEvent("passkey_register", c.attempt, "rejected", "not_stored", s.identity.Username, fingerprint)
		safe(w, status, code)
		return
	}
	a.passkeyEvent("passkey_register", c.attempt, "accepted", "added", s.identity.Username, fingerprint)
	writeJSON(w, map[string]any{"schema_version": 1, "passkey": passkeyView(made, false)})
}

// passkeyName is the label a new passkey gets: what the person typed, or
// the coarse description of the browser that made it.
func passkeyName(given string, r *http.Request) string {
	if given != "" {
		return given
	}
	return deviceLabel(r.UserAgent())
}

// passkeyRename changes a passkey's label. It changes no way in, so it
// asks for no new assertion.
func (a *Auth) passkeyRename(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	}
	if !a.passkeyBody(w, r, "/auth/passkeys/rename", &body) {
		return
	}
	s, _, ok := a.localSessionOf(w, r, true)
	if !ok {
		return
	}
	if !validSessionID(body.ID) || body.Name == "" || !validPasskeyName(body.Name) {
		safe(w, 400, "invalid_request")
		return
	}
	a.mu.Lock()
	found := slices.ContainsFunc(activePasskeys(a.people[s.identity.Subject]), func(k passkeyRecord) bool { return k.ID == body.ID })
	var err error
	if found {
		err = a.changedLocal(func(next map[string]localPerson) {
			p := next[s.identity.Subject]
			for i := range p.Passkeys {
				if p.Passkeys[i].ID == body.ID {
					p.Passkeys[i].Name = body.Name
				}
			}
			next[s.identity.Subject] = p
		})
	}
	a.mu.Unlock()
	switch {
	case !found:
		safe(w, 404, "passkey_not_found")
	case err != nil:
		safe(w, 503, "temporarily_unavailable")
	default:
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(http.StatusNoContent)
	}
}

// passkeyRevoke removes one of the person's passkeys and ends every
// session it made, the asking one included. The last passkey stays:
// recovery is the only way out of having none, and it is root's.
func (a *Auth) passkeyRevoke(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ID string `json:"id"`
	}
	if !a.passkeyBody(w, r, "/auth/passkeys/revoke", &body) {
		return
	}
	s, key, ok := a.localSessionOf(w, r, true)
	if !ok {
		return
	}
	if !validSessionID(body.ID) {
		safe(w, 400, "invalid_request")
		return
	}
	id := s.identity.Subject
	a.mu.Lock()
	now := a.now()
	var target passkeyRecord
	active := activePasskeys(a.people[id])
	for _, k := range active {
		if k.ID == body.ID {
			target = k
		}
	}
	current, alive := a.sessions[key]
	status, code := 0, ""
	switch {
	case !alive || current.id != s.id || !a.sessionHonouredLocked(current):
		status, code = 401, "authentication_required"
	case target.ID == "":
		status, code = 404, "passkey_not_found"
	// The last passkey is refused before anything is asked of the person:
	// a new assertion would not change the answer.
	case len(active) < 2:
		status, code = 409, "last_passkey"
	case changeGuard(current, now) != "":
		status, code = 403, changeGuard(current, now)
	}
	if status != 0 {
		a.mu.Unlock()
		safe(w, status, code)
		return
	}
	// The passkey goes first. From that write on no session it made is
	// honoured, whatever becomes of the session records below.
	_ = a.changedLocal(func(next map[string]localPerson) {
		p := next[id]
		p.Passkeys = slices.DeleteFunc(p.Passkeys, func(k passkeyRecord) bool { return k.ID == body.ID })
		next[id] = p
	})
	// The record in force decides, not the write's error: a replaced
	// record whose directory could not be synced is replaced all the same.
	if _, still := a.passkeyOfLocked(id, target.Credential); still {
		a.mu.Unlock()
		safe(w, 503, "temporarily_unavailable")
		return
	}
	a.endPasskeySessionsLocked(r, id, []string{target.Credential})
	a.mu.Unlock()
	a.passkeyEvent("passkey_revoke", "", "accepted", "person_request", s.identity.Username, credentialFingerprint(target.Credential))
	signedOut := current.credential == target.Credential
	if signedOut {
		http.SetCookie(w, &http.Cookie{Name: cookieName, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: -1})
	}
	writeJSON(w, map[string]any{"schema_version": 1, "signed_out": signedOut})
}

// endPasskeySessionsLocked removes the sessions the given passkeys of id
// made, which ends their relays, terminals and editor sessions. Those
// sessions are already refused once the passkeys are gone; if their records
// cannot be rewritten they still leave memory, so nothing they opened stays
// connected. Call under mu.
func (a *Auth) endPasskeySessionsLocked(r *http.Request, id string, credentials []string) int {
	gone := func(s session) bool {
		return s.identity.Subject == id && slices.Contains(credentials, s.credential)
	}
	ended := 0
	if a.changeAuditedSessions(r, "passkey_revoked", func(next map[string]session) {
		for k, s := range next {
			if gone(s) {
				delete(next, k)
				ended++
			}
		}
	}) == nil {
		return ended
	}
	ended = 0
	next := make(map[string]session, len(a.sessions))
	for k, s := range a.sessions {
		if gone(s) {
			ended++
			continue
		}
		next[k] = s
	}
	before := a.sessions
	a.publishSessions(next)
	a.auditSessionDiff(r, "passkey_revoked", before)
	return ended
}
