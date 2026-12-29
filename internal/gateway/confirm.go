package gateway

import (
	"encoding/json"
	"net/http"
	"net/url"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/subject"
)

// An administrator write changes who may use the server and with what, so
// a session alone is not enough for one: the person must have proved their
// sign-in source in this very session within adminConfirmWindow. A cookie
// carried off a device, or a browser left signed in, cannot remove people,
// designate administrators, admit anyone or change the site's keys without
// the person's passkey or GitHub account answering again. (A GitHub
// confirmation proves the account the browser can sign in to at GitHub
// now; it asks GitHub's account picker, not for the password.)
//
// The rule lives here and nowhere else. Every administrator route goes
// through confirmedAdminWrite when it is registered, and a refusal names
// the sign-in that clears it, so the browser needs no list of which writes
// ask for a confirmation: it confirms when it is told to and tries once
// more.
const (
	adminConfirmWindow = 10 * time.Minute

	purposeConfirm           = "confirm"
	confirmBeginPath         = "/auth/passkey/confirm/begin"
	confirmFinishPath        = "/auth/passkey/confirm/finish"
	confirmQuery             = "confirm"
	confirmOutcomeQuery      = "confirmation"
	confirmOutcomeConfirmed  = "confirmed"
	confirmOutcomeCancelled  = "cancelled"
	confirmOutcomeWrongUser  = "wrong_account"
	confirmOutcomeExpired    = "expired"
	confirmOutcomeFailed     = "failed"
	confirmOtherAccountQuery = "account"
)

// adminRoute is one administrator route and its handler.
type adminRoute struct {
	path    string
	handler http.HandlerFunc
}

// administratorRoutes is every route only an administrator may use. The
// server registers exactly these behind the audit and the recency rule, so
// a route added here is confirmed without code of its own, and a route
// that is not here is not an administrator route.
func (a *Auth) administratorRoutes() []adminRoute {
	routes := []adminRoute{
		{"/api/v1/server/administration", a.adminHTTP},
		{serverAIPath, a.serverAIHTTP},
		{"/api/v1/server/onboarding", a.serverOnboardingHTTP},
		{adminSiteTextPath, a.adminSiteTextHTTP},
		{adminSiteRulesPath, a.adminSiteRulesHTTP},
		{adminSiteRulesPreview, a.adminSiteRulesHTTP},
		{siteKeyPath + "/set", a.siteKeyHTTP},
		{siteKeyPath + "/delete", a.siteKeyHTTP},
		{siteKeyPath + "/copies", a.siteKeyCopiesHTTP},
		{siteKeyPath + "/check", a.siteKeyCopiesHTTP},
		{siteKeyPath + "/seed", a.siteKeyCopiesHTTP},
		{siteSpeechKeyPath, a.siteSpeechKeyHTTP},
		{siteSpeechKeyPath + "/set", a.siteSpeechKeyHTTP},
		{siteSpeechKeyPath + "/delete", a.siteSpeechKeyHTTP},
		{siteSearchKeyPath, a.siteSearchKeyHTTP},
		{siteSearchKeyPath + "/set", a.siteSearchKeyHTTP},
		{siteSearchKeyPath + "/delete", a.siteSearchKeyHTTP},
		{siteAPIKeysPath, a.siteAPIKeysHTTP},
		{siteAPIKeysPath + "/test", a.siteAPIKeysHTTP},
		{siteAPIKeysPath + "/save", a.siteAPIKeysHTTP},
		{siteAPIKeysPath + "/delete", a.siteAPIKeysHTTP},
		{siteAPILimitsPath, a.siteAPILimitsHTTP},
		{siteAPILimitsPath + "/set", a.siteAPILimitsHTTP},
		{siteAPIReportPath, a.siteAPIReportHTTP},
		{siteAPIHealthPath, a.siteAPIHealthHTTP},
		{integrationAppsPath, a.integrationAppsHTTP},
		{integrationAppsPath + "/set", a.integrationAppsHTTP},
		{integrationAppsPath + "/clear", a.integrationAppsHTTP},
		{integrationTenantsPath + "/set", a.integrationAppsHTTP},
		{integrationTenantsPath + "/remove", a.integrationAppsHTTP},
		{"/api/v1/server/storage", a.quotaHTTP},
		{liveLimitsPath, a.liveLimitsHTTP},
		{serverResourcesPath, a.serverResourcesHTTP},
		{accountResourcesPath, a.accountResourcesHTTP},
		{accountResourceStopPath, a.accountResourceStopHTTP},
		{serverResourcesHistoryPath, a.serverResourcesHistoryHTTP},
		{serverProcessesPath, a.serverProcessesHTTP},
		{adminPublicationsDelete, a.adminViewLinksHTTP},
	}
	for _, path := range a.accessPaths() {
		routes = append(routes, adminRoute{path, a.accessHTTP})
	}
	if a.signInSource() == SignInLocal {
		for _, path := range []string{invitesPath, invitesPath + "/mint", invitesPath + "/revoke"} {
			routes = append(routes, adminRoute{path, a.invitesHTTP})
		}
	}
	return routes
}

// adminWritePath says whether path is an administrator write, the only
// purpose a confirmation may be begun for.
func (a *Auth) adminWritePath(path string) bool {
	if adminReadPath(path) {
		return false
	}
	for _, route := range a.administratorRoutes() {
		if route.path == path {
			return true
		}
	}
	return false
}

// confirmedRecently says whether s proved its sign-in within the window.
// A time ahead of the clock counts as none.
func confirmedRecently(s session, now time.Time) bool {
	return !s.confirmedAt.IsZero() && !s.confirmedAt.After(now) && now.Sub(s.confirmedAt) < adminConfirmWindow
}

// adminReadPath lists read-only routes and the owner's existing Stop flow:
// it confirms the managed job, not an administrative action on someone else.
func adminReadPath(path string) bool {
	switch path {
	case accessPath + "/lookup", siteKeyPath + "/check", adminSiteRulesPreview,
		serverResourcesPath, accountResourcesPath, serverResourcesHistoryPath, accountResourceStopPath, serverProcessesPath:
		return true
	default:
		return false
	}
}

// confirmedAdminWrite is every administrator route's recency rule. It
// refuses only a write the handler would otherwise go on to consider: the
// session is live, its person is an administrator, and the Origin and CSRF
// checks pass. Anything else reaches the handler, which refuses it as it
// always has, so this check never turns another refusal into a request to
// sign in.
func (a *Auth) confirmedAdminWrite(path string, handler http.HandlerFunc) http.HandlerFunc {
	if adminReadPath(path) {
		return handler
	}
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet || r.Method == http.MethodHead {
			handler(w, r)
			return
		}
		s, ok := a.authenticated(r)
		if ok && a.isAdministrator(s.identity.Subject) && a.authorizeWrite(r, s) == "" && !confirmedRecently(s, a.now()) {
			if ar := requestAudit(r.Context()); ar != nil {
				ar.reason = "confirmation_required"
			}
			confirmationRequired(w, s, path)
			return
		}
		handler(w, r)
	}
}

// confirmationRequired is the structured refusal: the sign-in that clears
// it and the write it was for, which a passkey confirmation is bound to.
func confirmationRequired(w http.ResponseWriter, s session, path string) {
	method := "github"
	if s.oidcSource != "" {
		method = "oidc"
	} else if s.identity.Provider == subject.ProviderLocal {
		method = "passkey"
	}
	diagnostic.Refusal(w, "reauthentication_required", nil)
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusForbidden)
	_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "error": map[string]any{"code": "reauthentication_required", "message": "Request could not be completed", "retryable": false, "correlation_id": "req_00000000", "details": map[string]any{"sign_in": method, "purpose": path}}})
}

type confirmTarget struct {
	Purpose string `json:"purpose"`
}

// confirmBegin starts a passkey confirmation for one pending administrator
// write. It asks for this person's own passkeys only, so another person's
// passkey on the same device is never offered. A session a device link
// made may confirm too: the passkey proves the person on this device.
func (a *Auth) confirmBegin(w http.ResponseWriter, r *http.Request) {
	var target confirmTarget
	if !a.passkeyBody(w, r, confirmBeginPath, &target) {
		return
	}
	if !a.adminWritePath(target.Purpose) {
		safe(w, 400, "invalid_request")
		return
	}
	s, key, ok := a.localSessionOf(w, r, true)
	if !ok {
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
	id, status := a.beginCeremony(w, r, ceremony{purpose: purposeConfirm, data: *data, subject: s.identity.Subject, sessionKey: key, sessionID: s.id, confirmPurpose: target.Purpose})
	if status != 0 {
		safe(w, status, "authentication_required")
		return
	}
	writeJSON(w, map[string]any{"schema_version": 1, "ceremony": id, "options": options.Response})
}

// confirmFinish records the confirmation in the session that began it,
// and only there.
func (a *Auth) confirmFinish(w http.ResponseWriter, r *http.Request) {
	var body ceremonyAnswer
	if !a.passkeyBody(w, r, confirmFinishPath, &body) {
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
	c, reason := a.takeCeremony(w, r, body.Ceremony, purposeConfirm)
	if reason == "" && (c.sessionKey != key || c.sessionID != s.id || c.subject != s.identity.Subject) {
		reason = "browser_mismatch"
	}
	var got asserted
	if reason == "" {
		got, reason = a.verifyAssertion(c, body.Credential)
	}
	if reason != "" {
		a.passkeyEvent("passkey_confirm", c.attempt, "rejected", reason, s.identity.Username, "")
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
	if err == nil {
		err = a.changedSessions(func(next map[string]session) {
			fresh, ok := next[key]
			if !ok || fresh.id != s.id || fresh.identity != s.identity {
				return
			}
			fresh.confirmedAt = now
			next[key] = fresh
			updated = true
		})
	}
	a.mu.Unlock()
	if err != nil || !updated {
		a.passkeyEvent("passkey_confirm", c.attempt, "rejected", "session_failed", s.identity.Username, fingerprint)
		safe(w, 503, "temporarily_unavailable")
		return
	}
	a.log.Info("passkey_confirm", "outcome", "accepted", "reason", "none", "attempt_id", c.attempt, "user", s.identity.Username, "credential", fingerprint, "purpose", c.confirmPurpose)
	writeJSON(w, map[string]any{"schema_version": 1, "verified_until": now.Add(adminConfirmWindow).UTC().Format(time.RFC3339)})
}

// confirmReturn is where a GitHub confirmation sends the browser back: the
// page it left, with the outcome for the page to show. The outcome is a
// fixed word; the other account's login is GitHub's own grammar or absent.
func confirmReturn(returnTo, outcome, other string) string {
	q := url.Values{confirmOutcomeQuery: {outcome}}
	if other != "" && githubLoginName(other) {
		q.Set(confirmOtherAccountQuery, other)
	}
	return returnTo + "?" + q.Encode()
}

// confirmAudit records a GitHub confirmation as what it was: the person
// whose session it was for, and a refusal as a refusal, although the
// browser is sent back to its page either way.
func confirmAudit(r *http.Request, p pending, outcome string) {
	ar := requestAudit(r.Context())
	if ar == nil {
		return
	}
	ar.action, ar.reason, ar.subject = "confirm", "confirmation_"+outcome, p.confirm
	if outcome != confirmOutcomeConfirmed {
		ar.status = http.StatusForbidden
	}
}

// confirmCallback finishes a GitHub confirmation. It never makes, replaces
// or ends a session: a different GitHub account is refused with the
// person's own session as it was, and the token GitHub issued is revoked
// either way, since the person's gh keeps the one it has.
func (a *Auth) confirmCallback(w http.ResponseWriter, r *http.Request, p pending) {
	back := func(outcome, other string) {
		confirmAudit(r, p, outcome)
		http.Redirect(w, r, confirmReturn(p.returnTo, outcome, other), http.StatusSeeOther)
	}
	if r.URL.Query().Has("error") {
		a.authEvent(p.attempt, "rejected", "confirmation_cancelled")
		back(confirmOutcomeCancelled, "")
		return
	}
	token, id, login, err := a.exchangeCode(r, p.verifier)
	if err != nil || token == "" {
		a.authEvent(p.attempt, "rejected", "exchange_failed")
		back(confirmOutcomeFailed, "")
		return
	}
	a.revokeToken(p.attempt, token, "confirmation_only")
	if id != p.confirm {
		if ar := requestAudit(r.Context()); ar != nil && githubSubject(id) {
			ar.attemptedSubject = id
		}
		a.authEvent(p.attempt, "rejected", "confirmation_wrong_account")
		back(confirmOutcomeWrongUser, login)
		return
	}
	c, e := r.Cookie(cookieName)
	updated := false
	a.mu.Lock()
	now := a.now()
	if e == nil && a.cookieKey(c.Value) == p.confirmKey && !a.subjectClosedLocked(id, p.serial) {
		err = a.changedSessions(func(next map[string]session) {
			s, ok := next[p.confirmKey]
			if !ok || s.id != p.confirmID || s.identity.Subject != id || !now.Before(s.idle) || !now.Before(s.absolute) {
				return
			}
			s.confirmedAt = now
			next[p.confirmKey] = s
			updated = true
		})
	}
	a.mu.Unlock()
	if err != nil || !updated {
		a.authEvent(p.attempt, "rejected", "confirmation_session_gone")
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	a.authEvent(p.attempt, "accepted", "confirmation")
	back(confirmOutcomeConfirmed, "")
}
