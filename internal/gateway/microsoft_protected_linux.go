package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// The Settings control of protected Microsoft connections (ADR 0049). The
// person's owner session is the authority, as for every other Settings
// change; the server browser that agents use cannot open this host. The
// gateway never sees a user token: it sends the browser to Microsoft and
// hands the returned code to the person's companion, which holds the PKCE
// verifier and so is the only one that can redeem it.
const microsoftProtectedExperiment = "microsoft-protected"

const (
	microsoftPrefix       = "/api/v1/account/microsoft/"
	microsoftCallbackPath = "/auth/microsoft/callback"
	// microsoftReturn is the connections in Settings › Data for agents. The
	// callback always ends there; what happened is in the next status, never in a URL.
	microsoftReturn       = "/settings/agent-data#protected-microsoft"
	microsoftFlowTTL      = 10 * time.Minute
	maxMicrosoftFlows     = 256
	microsoftCallTimeout  = 80 * time.Second
	microsoftSignInScopes = "openid profile offline_access https://graph.microsoft.com/.default"
)

// Sign-in outcomes the browser is told, beside the companion's reasons.
const (
	microsoftConnected = "connected"
	microsoftDeclined  = "declined"
)

// The states a connection has here and not in the companion.
const microsoftApplicationChanged = "application_changed"

type microsoftCaller func(context.Context, string, int, secrets.MicrosoftCall) (secrets.MicrosoftReply, error)

// microsoftSignIns is the gateway's part of sign-ins in progress. A restart
// forgets them, and the person starts again.
type microsoftSignIns struct {
	call     microsoftCaller
	appsFile string

	mu       sync.Mutex
	flows    map[string]microsoftPending // keyed by the OAuth state
	outcomes map[string]microsoftOutcome // the last one, by session id
}

type microsoftPending struct {
	session  string
	identity Identity
	flow     string // the companion's
	until    time.Time
}

type microsoftOutcome struct {
	result string
	until  time.Time
}

type microsoftOrganisation struct {
	Tenant string `json:"tenant_id"`
	Label  string `json:"label"`
}

type microsoftConnection struct {
	ID         string   `json:"id"`
	Tenant     string   `json:"tenant_id,omitempty"`
	Address    string   `json:"address,omitempty"`
	State      string   `json:"state"`
	Granted    []string `json:"granted"`
	Allowed    []string `json:"allowed"`
	New        []string `json:"new"`
	Generation string   `json:"generation,omitempty"`
}

type microsoftView struct {
	SchemaVersion int                      `json:"schema_version"`
	Available     bool                     `json:"available"`
	Organisations []microsoftOrganisation  `json:"organisations"`
	Connections   []microsoftConnection    `json:"connections"`
	SignIn        string                   `json:"sign_in,omitempty"`
	MaxLevel      siterules.MicrosoftLevel `json:"microsoft_max_level,omitempty"`
}

type microsoftSettingsRequest struct {
	Tenant     *string   `json:"tenant_id"`
	Connection *string   `json:"connection"`
	Generation *string   `json:"generation"`
	Allowed    *[]string `json:"allowed"`
}

func (a *Auth) microsoftCeiling() siterules.MicrosoftLevel {
	if p, ok := a.broker.(siteRuleSnapshots); ok {
		return siterules.MicrosoftCeiling(p.ReadSiteRulesSnapshot())
	}
	return siterules.MicrosoftFull
}

func (a *Auth) microsoftRoutes(mux *http.ServeMux) {
	if a.microsoft.call == nil {
		a.microsoft.call = secrets.CallMicrosoftControl
	}
	mux.HandleFunc(microsoftPrefix, a.microsoftSettings())
	mux.HandleFunc("GET "+microsoftCallbackPath, a.microsoftCallback())
}

func (a *Auth) microsoftSettings() http.HandlerFunc {
	controls, status := make(chan struct{}, 4), make(chan struct{}, 4)
	return func(w http.ResponseWriter, r *http.Request) {
		op := strings.TrimPrefix(r.URL.Path, microsoftPrefix)
		switch op {
		case "status", "connect", "allow", "disconnect":
		default:
			safe(w, http.StatusNotFound, "not_found")
			return
		}
		if r.URL.RawPath != "" || r.URL.ForceQuery || r.URL.RawQuery != "" || !a.exact(r, r.URL.Path) || op == "status" && (r.ContentLength != 0 || len(r.TransferEncoding) != 0) {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			safe(w, http.StatusMethodNotAllowed, "method_not_allowed")
			return
		}
		s, ok := a.authenticated(r)
		if !ok {
			safe(w, http.StatusUnauthorized, "authentication_required")
			return
		}
		if code := a.authorizeWrite(r, s); code != "" {
			safe(w, http.StatusForbidden, code)
			return
		}
		var req microsoftSettingsRequest
		if op != "status" {
			d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10))
			d.DisallowUnknownFields()
			if d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF ||
				(req.Tenant != nil) != (op == "connect") || (req.Connection != nil) != (op != "connect") || (req.Generation != nil) != (op == "allow") || (req.Allowed != nil) != (op == "allow") {
				safe(w, http.StatusBadRequest, "invalid_request")
				return
			}
		}
		slots := controls
		if op == "status" {
			slots = status
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		apps, err := readMicrosoftApps(a.microsoft.appsFile)
		if err != nil {
			a.log.Warn("microsoft_settings", "outcome", "failed", "reason", "invalid_apps_file")
			apps = nil
		}
		ctx, cancel := context.WithTimeout(r.Context(), microsoftCallTimeout)
		defer cancel()
		before, ok := a.companionAuthorize(ctx, w, r, s)
		if !ok {
			return
		}
		c := secrets.MicrosoftCall{Operation: op}
		switch op {
		case "connect":
			if !a.experiments().Allows(microsoftProtectedExperiment) || !a.microsoftCeiling().Allows(siterules.MicrosoftRead) {
				safe(w, http.StatusConflict, siterules.CapabilityOff)
				return
			}
			app, ok := microsoftAppFor(apps, *req.Tenant)
			if !ok {
				safe(w, http.StatusConflict, "microsoft_refused")
				return
			}
			c = secrets.MicrosoftCall{Operation: "begin", Session: messagingSession(s), Tenant: app.Tenant, Client: app.Client, Redirect: a.cfg.Origin + microsoftCallbackPath}
		case "allow":
			c.Connection, c.Generation, c.Allowed = *req.Connection, *req.Generation, *req.Allowed
		case "disconnect":
			c.Connection = *req.Connection
		}
		reply, err := a.microsoft.call(ctx, s.identity.Username, s.identity.UID, c)
		if errors.Is(err, secrets.ErrMicrosoftRefused) {
			safe(w, http.StatusConflict, "microsoft_refused")
			return
		}
		if err != nil {
			a.log.Warn("microsoft_settings", "outcome", "failed", "reason", "companion_unavailable", "operation", op, "user", s.identity.Username)
			safe(w, http.StatusServiceUnavailable, "companion_unavailable")
			return
		}
		after, ok := a.companionAuthorize(ctx, w, r, s)
		if !ok {
			return
		}
		if before.Epoch != after.Epoch || before.Generation != after.Generation {
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if op == "connect" {
			state, err := a.secret()
			if err != nil || !a.microsoft.open(state, microsoftPending{session: s.id, identity: s.identity, flow: reply.Flow, until: a.now().Add(microsoftFlowTTL)}, a.now()) {
				safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
				return
			}
			writeJSON(w, map[string]any{"schema_version": 1, "location": microsoftAuthorizeURL(c, state, reply)})
			return
		}
		view := a.microsoft.view(apps, reply, s.id, a.now())
		if limit := a.microsoftCeiling(); limit != siterules.MicrosoftFull {
			view.MaxLevel = limit
			if !limit.Allows(siterules.MicrosoftRead) {
				view.Available, view.Organisations = false, []microsoftOrganisation{}
			}
		}
		writeJSON(w, view)
	}
}

func microsoftAuthorizeURL(c secrets.MicrosoftCall, state string, reply secrets.MicrosoftReply) string {
	q := url.Values{
		"client_id": {c.Client}, "response_type": {"code"}, "response_mode": {"query"}, "redirect_uri": {c.Redirect}, "scope": {microsoftSignInScopes},
		"state": {state}, "nonce": {reply.Nonce}, "code_challenge": {reply.Challenge}, "code_challenge_method": {"S256"}, "prompt": {"select_account"},
	}
	return "https://login.microsoftonline.com/" + c.Tenant + "/oauth2/v2.0/authorize?" + q.Encode()
}

func (m *microsoftSignIns) open(state string, p microsoftPending, now time.Time) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.flows == nil {
		m.flows = map[string]microsoftPending{}
	}
	for k, old := range m.flows {
		if old.session == p.session || !now.Before(old.until) {
			delete(m.flows, k)
		}
	}
	delete(m.outcomes, p.session)
	if len(m.flows) >= maxMicrosoftFlows {
		return false
	}
	m.flows[state] = p
	return true
}

// take removes the flow of state only for the session that opened it, so a
// link another person or page made can neither use nor cancel it.
func (m *microsoftSignIns) take(state string, s session, now time.Time) (microsoftPending, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	p, ok := m.flows[state]
	if !ok || p.session != s.id || p.identity != s.identity {
		return microsoftPending{}, false
	}
	delete(m.flows, state)
	return p, now.Before(p.until)
}

func (m *microsoftSignIns) settle(session, result string, now time.Time) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.outcomes == nil {
		m.outcomes = map[string]microsoftOutcome{}
	}
	for k, old := range m.outcomes {
		if !now.Before(old.until) {
			delete(m.outcomes, k)
		}
	}
	m.outcomes[session] = microsoftOutcome{result: result, until: now.Add(microsoftFlowTTL)}
}

func (m *microsoftSignIns) view(apps []microsoftApp, reply secrets.MicrosoftReply, session string, now time.Time) microsoftView {
	v := microsoftView{SchemaVersion: 1, Available: len(apps) > 0, Organisations: []microsoftOrganisation{}, Connections: []microsoftConnection{}}
	for _, app := range apps {
		v.Organisations = append(v.Organisations, microsoftOrganisation{Tenant: app.Tenant, Label: app.Label})
	}
	for _, c := range reply.Connections {
		out := microsoftConnection{ID: c.ID, Tenant: c.Tenant, Address: c.Address, State: c.State, Granted: c.Granted, Allowed: c.Allowed, New: append([]string{}, c.New...), Generation: c.Generation}
		if app, ok := microsoftAppFor(apps, c.Tenant); c.State != secrets.MicrosoftBlocked && (!ok || app.Client != c.Client) {
			out.State = microsoftApplicationChanged
		}
		v.Connections = append(v.Connections, out)
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if o := m.outcomes[session]; now.Before(o.until) {
		v.SignIn = o.result
	}
	return v
}

// microsoftCallback takes Microsoft's redirect. Nothing of its query is
// logged, shown or kept in the address the person ends on.
func (a *Auth) microsoftCallback() http.HandlerFunc {
	slots := make(chan struct{}, 8)
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		bare := *r
		bare.URL = &url.URL{Path: r.URL.Path}
		q, err := url.ParseQuery(r.URL.RawQuery)
		if err != nil || !a.exact(&bare, microsoftCallbackPath) || r.URL.RawPath != "" || len(q["state"]) != 1 || len(q["code"])+len(q["error"]) != 1 {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		s, ok := a.authenticated(r)
		if !ok {
			// The session ended meanwhile, and its sign-in with it.
			http.Redirect(w, r, microsoftReturn, http.StatusSeeOther)
			return
		}
		finish := func(result string) {
			a.microsoft.settle(s.id, result, a.now())
			a.log.Info("microsoft_sign_in", "outcome", result, "user", s.identity.Username)
			http.Redirect(w, r, microsoftReturn, http.StatusSeeOther)
		}
		p, ok := a.microsoft.take(q.Get("state"), s, a.now())
		if !ok {
			finish(secrets.MicrosoftSignInExpired)
			return
		}
		switch q.Get("error") {
		case "":
		case "access_denied":
			finish(microsoftDeclined)
			return
		case "consent_required", "interaction_required", "unauthorized_client", "invalid_client", "invalid_scope":
			finish(secrets.MicrosoftSignInApplication)
			return
		default:
			finish(secrets.MicrosoftSignInFailed)
			return
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			finish(secrets.MicrosoftSignInUnavailable)
			return
		}
		// The sign-in belongs to this session: signing out, or losing
		// admission, while Microsoft answers ends the exchange and the
		// companion installs nothing.
		live, release, ok := a.liveRequest(r, s)
		if !ok {
			finish(secrets.MicrosoftSignInExpired)
			return
		}
		defer release()
		ctx, cancel := context.WithTimeout(live, microsoftCallTimeout)
		defer cancel()
		if _, _, code := a.companionBinding(ctx, r, s); code != "" {
			finish(secrets.MicrosoftSignInUnavailable)
			return
		}
		if !a.experiments().Allows(microsoftProtectedExperiment) {
			finish(secrets.MicrosoftSignInUnavailable)
			return
		}
		if !a.microsoftCeiling().Allows(siterules.MicrosoftRead) {
			finish(secrets.MicrosoftSignInSiteLimit)
			return
		}
		reply, err := a.microsoft.call(ctx, s.identity.Username, s.identity.UID, secrets.MicrosoftCall{Operation: "complete", Session: messagingSession(s), Flow: p.flow, Code: q.Get("code")})
		switch {
		case err != nil:
			finish(secrets.MicrosoftSignInUnavailable)
		case reply.Reason != "":
			finish(reply.Reason)
		default:
			finish(microsoftConnected)
		}
	}
}
