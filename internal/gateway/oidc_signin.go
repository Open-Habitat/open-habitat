package gateway

import (
	"crypto/subtle"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"

	"golang.org/x/oauth2"
)

const oidcStartPath = "/auth/oidc/start"

func (a *Auth) oidcStart(w http.ResponseWriter, r *http.Request) {
	p := pending{returnTo: "/workspaces", attempt: attemptID(), accessEmail: accessEmail(r)}
	switch {
	case a.exact(r, oidcStartPath):
	case a.exact(r, oidcStartPath, "return_to") && uiReturn(r.URL.Query().Get("return_to")):
		p.returnTo = r.URL.Query().Get("return_to")
	case a.exact(r, oidcStartPath, "return_to", confirmQuery) && r.URL.Query().Get(confirmQuery) == "1" && uiReturn(r.URL.Query().Get("return_to")):
		p.returnTo = r.URL.Query().Get("return_to")
		s, ok := a.authenticated(r)
		if !ok || s.oidcSource != a.oidcSource || r.Header.Get("Sec-Fetch-Site") != "same-origin" || len(r.Header.Values("Sec-Fetch-Site")) != 1 {
			a.callbackFailure(w, r, 403, "authentication_required")
			return
		}
		c, _ := r.Cookie(cookieName)
		p.confirm, p.confirmKey, p.confirmID = s.identity.Subject, a.cookieKey(c.Value), s.id
	default:
		safe(w, 400, "invalid_request")
		return
	}
	a.mu.Lock()
	now := a.now()
	status := a.admit(a.admissionKey(r), now)
	fault := a.oidcFault
	a.mu.Unlock()
	if status != 0 {
		safe(w, status, "authentication_required")
		return
	}
	if fault {
		a.callbackFailure(w, r, 503, "temporarily_unavailable")
		return
	}
	endpoints, err := a.oidc.discovery(r.Context())
	if err != nil {
		a.authEvent(p.attempt, "rejected", "oidc_discovery_failed")
		a.callbackFailure(w, r, 503, "temporarily_unavailable")
		return
	}
	state, e1 := a.secret()
	verifier, e2 := a.secret()
	nonce, e3 := a.secret()
	browser, e4 := a.secret()
	if e1 != nil || e2 != nil || e3 != nil || e4 != nil {
		safe(w, 503, "temporarily_unavailable")
		return
	}
	p.verifier, p.nonce, p.browser = verifier, nonce, browser
	a.mu.Lock()
	now = a.now()
	for k, v := range a.pending {
		if !now.Before(v.until) {
			delete(a.pending, k)
		}
	}
	if len(a.pending) >= 4096 {
		a.mu.Unlock()
		safe(w, 503, "temporarily_unavailable")
		return
	}
	a.serial++
	p.serial, p.until = a.serial, now.Add(5*time.Minute)
	a.pending[state] = p
	a.mu.Unlock()
	options := []oauth2.AuthCodeOption{oauth2.S256ChallengeOption(verifier), oauth2.SetAuthURLParam("nonce", nonce), oauth2.SetAuthURLParam("response_mode", "query")}
	if p.confirm != "" {
		// As with GitHub confirmation, let the person pick their account.
		// A new code and nonce prove the login, not a second password entry.
		options = append(options, oauth2.SetAuthURLParam("prompt", "select_account"))
	}
	a.authEvent(p.attempt, "started", "oidc")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Cache-Control", "no-store")
	http.SetCookie(w, &http.Cookie{Name: flowCookie, Value: browser, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: 300})
	http.Redirect(w, r, endpoints.oauth.AuthCodeURL(state, options...), http.StatusFound)
}

func (a *Auth) oidcCallbackQuery(r *http.Request) (url.Values, bool) {
	if r.URL.Path != OIDCCallbackPath || r.URL.Fragment != "" || r.TLS == nil || r.Host != strings.TrimPrefix(a.cfg.Origin, "https://") || len(r.URL.RawQuery) > 8192 {
		return nil, false
	}
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil || q.Get("state") == "" || (q.Get("code") == "") == (q.Get("error") == "") {
		return nil, false
	}
	for k, v := range q {
		if len(v) != 1 || v[0] == "" {
			return nil, false
		}
		switch k {
		case "state", "code", "error", "session_state":
		case "iss":
			if v[0] != a.cfg.OIDC.Issuer {
				return nil, false
			}
		case "error_description", "error_uri":
			if !q.Has("error") {
				return nil, false
			}
		default:
			// Provider-specific response parameters (for example Google's
			// scope, authuser and hd) select no local route or identity.
		}
	}
	return q, true
}

func (a *Auth) oidcCallback(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Cache-Control", "no-store")
	q, ok := a.oidcCallbackQuery(r)
	if !ok {
		a.callbackFailure(w, r, 400, "invalid_request")
		return
	}
	c, err := r.Cookie(flowCookie)
	a.mu.Lock()
	p, exists := a.pending[q.Get("state")]
	match := exists && p.nonce != "" && err == nil && subtle.ConstantTimeCompare([]byte(c.Value), []byte(p.browser)) == 1 && p.accessEmail == accessEmail(r)
	if match {
		delete(a.pending, q.Get("state"))
	}
	a.mu.Unlock()
	if !match {
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	http.SetCookie(w, &http.Cookie{Name: flowCookie, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: -1})
	if ar := requestAudit(r.Context()); ar != nil {
		ar.attempt = p.attempt
	}
	reject := func(reason string, status int, code string) {
		a.authEvent(p.attempt, "rejected", reason)
		a.callbackFailure(w, r, status, code)
	}
	confirm := func(outcome string) {
		confirmAudit(r, p, outcome)
		http.Redirect(w, r, confirmReturn(p.returnTo, outcome, ""), http.StatusSeeOther)
	}
	if !a.now().Before(p.until) {
		if p.confirm != "" {
			confirm(confirmOutcomeExpired)
		} else {
			reject("flow_missing_or_expired", 403, "authentication_required")
		}
		return
	}
	if q.Has("error") {
		if p.confirm != "" {
			confirm(confirmOutcomeCancelled)
		} else {
			reject("provider_denied", 403, "authentication_required")
		}
		return
	}
	g, err := a.oidc.exchange(r.Context(), q.Get("code"), p.verifier, p.nonce)
	if err != nil {
		if p.confirm != "" {
			confirm(confirmOutcomeFailed)
		} else {
			reject("oidc_exchange_failed", 403, "authentication_required")
		}
		return
	}
	if p.confirm != "" {
		a.mu.Lock()
		id := a.oidcIDs.Credentials[g.id] // a confirmation never attaches a credential
		a.mu.Unlock()
		if id != p.confirm {
			confirm(confirmOutcomeWrongUser)
			return
		}
		confirm(a.confirmOIDC(r, p))
		return
	}
	if a.checkOIDCStore(r.Context()) != nil {
		reject("oidc_identity_store_failed", 503, "temporarily_unavailable")
		return
	}
	a.mu.Lock()
	id, err := a.oidcAccount(g, "")
	wasLinked := a.oidcIDs.Credentials[g.id] != ""
	a.mu.Unlock()
	if err != nil {
		if errors.Is(err, errOIDCEmail) {
			reject("oidc_verified_email_required", 403, "verified_email_required")
		} else {
			reject("oidc_identity_store_failed", 503, "temporarily_unavailable")
		}
		return
	}
	a.settleRemovalOf(r.Context(), id)
	a.mu.Lock()
	closed, healthy, limit := a.subjectClosedLocked(id, p.serial) || wasLinked && a.oidcIDs.Credentials[g.id] != id, a.administrationHealthy(), a.settings.DefaultLimitBytes
	a.mu.Unlock()
	if closed {
		reject("subject_revoked", 403, "authentication_required")
		return
	}
	if a.adminFile != "" && !healthy {
		reject("administration_unavailable", 503, "temporarily_unavailable")
		return
	}
	ensure := BrokerRequest{Operation: "ensure_existing", ID: id}
	if id == g.id {
		ensure.Operation, ensure.Candidate, ensure.DefaultLimitBytes = "ensure", "oidc", limit
	}
	ensured, err := a.broker.Exchange(r.Context(), ensure)
	target, valid := brokerIdentity(id, ensured)
	if err != nil || !valid {
		status, code := brokerCallbackCode(a.brokerEvent(p.attempt, "ensure", err, valid))
		a.callbackFailure(w, r, status, code)
		return
	}
	if ar := requestAudit(r.Context()); ar != nil {
		ar.subject = id
	}
	if ensured.Created {
		if a.firstLoginWithoutToken(r.Context(), target) != nil {
			a.authEvent(p.attempt, "degraded", "onboarding_record_failed")
		}
	}
	a.resumeIronAtSignIn(r.Context(), id)
	sid, e1 := a.secret()
	csrf, e2 := a.secret()
	public, e3 := a.sessionID()
	if e1 != nil || e2 != nil || e3 != nil {
		reject("session_failed", 503, "authentication_required")
		return
	}
	checked, err := a.broker.Exchange(r.Context(), BrokerRequest{Operation: "authorize", ID: id})
	rebound, valid := brokerIdentity(id, checked)
	if err != nil || !valid || checked.Epoch != ensured.Epoch || checked.Generation < ensured.Generation || rebound != target {
		status, code := brokerCallbackCode(a.brokerEvent(p.attempt, "authorize", err, valid))
		a.callbackFailure(w, r, status, code)
		return
	}
	a.mu.Lock()
	if a.subjectClosedLocked(id, p.serial) || wasLinked && a.oidcIDs.Credentials[g.id] != id {
		a.mu.Unlock()
		reject("subject_revoked", 403, "authentication_required")
		return
	}
	if _, err = a.oidcAccount(g, id); err != nil {
		a.mu.Unlock()
		if errors.Is(err, errOIDCEmail) {
			reject("oidc_account_changed", 403, "identity_mapping_denied")
		} else {
			reject("oidc_identity_store_failed", 503, "temporarily_unavailable")
		}
		return
	}
	if a.grantPendingLocked(id) != nil {
		a.authEvent(p.attempt, "degraded", "administrator_grant_failed")
	}
	now := a.now()
	err = a.changeAuditedSessions(r, "sign_in", func(next map[string]session) {
		for k, v := range next {
			if !now.Before(v.idle) || !now.Before(v.absolute) {
				delete(next, k)
			}
		}
		if old, e := r.Cookie(cookieName); e == nil {
			delete(next, a.cookieKey(old.Value))
		}
		absolute := now.Add(a.absoluteTTL)
		next[a.sessionKey(sid)] = session{identity: target, profile: g.profile, accessEmail: accessEmail(r), csrf: csrf, idle: newIdleDeadline(now, a.idleDays, absolute), idleDays: a.idleDays, absolute: absolute, id: public, method: "oidc", device: deviceLabel(r.UserAgent()), created: now, authAt: now, confirmedAt: now, oidcSource: a.oidcSource}
	})
	a.mu.Unlock()
	if err != nil {
		reject("session_failed", 503, "authentication_required")
		return
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: sid, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, Expires: now.Add(a.absoluteTTL)})
	a.log.Info("oauth_callback", "outcome", "accepted", "reason", "none", "attempt_id", p.attempt, "user", target.Username)
	http.Redirect(w, r, p.returnTo, http.StatusSeeOther)
}

func (a *Auth) confirmOIDC(r *http.Request, p pending) string {
	s, ok := a.authenticated(r)
	c, err := r.Cookie(cookieName)
	if !ok || err != nil || a.cookieKey(c.Value) != p.confirmKey || s.id != p.confirmID || s.identity.Subject != p.confirm || s.oidcSource != a.oidcSource {
		return confirmOutcomeFailed
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.subjectClosedLocked(s.identity.Subject, p.serial) {
		return confirmOutcomeFailed
	}
	fresh, ok := a.sessions[p.confirmKey]
	if !ok || fresh.id != s.id || fresh.identity != s.identity {
		return confirmOutcomeFailed
	}
	if a.changedSessions(func(next map[string]session) { fresh.confirmedAt = a.now(); next[p.confirmKey] = fresh }) != nil {
		return confirmOutcomeFailed
	}
	return confirmOutcomeConfirmed
}
