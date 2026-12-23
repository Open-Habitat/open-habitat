package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
	"github.com/open-habitat/open-habitat/internal/udssecure"
	"io"
	"net"
	"net/http"
	"strings"
	"sync/atomic"
	"time"
)

const siteKeyDaemonDeadline = sitekeys.DaemonDeadline
const siteKeyDaemonPath = sitekeys.ModelCopyPath

var errSubjectUnavailable = &OnboardingError{"subject_unavailable"}
var errNotSent = sitekeys.ErrNotSent

func (a *Auth) keyPerson(target Identity) sitekeys.Person {
	return sitekeys.Person{Subject: target.Subject, Username: target.Username, Post: func(ctx context.Context, path string, body []byte, limit int64) ([]byte, error) {
		return a.postDaemonLimit(ctx, target, path, body, limit)
	}}
}

func (a *Auth) keyRoute(ctx context.Context, subject string) (sitekeys.Person, bool, error) {
	target, definite, err := a.personRoute(ctx, subject)
	return a.keyPerson(target), definite, err
}

func (a *Auth) modelKeyGuard(caller string) sitekeys.Guard {
	return func() error {
		if !a.siteKeyReadyLocked() {
			return ErrAdministrationState
		}
		if caller != "" && !a.isAdministratorLocked(caller) {
			return errAdminDenied
		}
		return nil
	}
}

// modelGiveGuard also needs the key's route to be allowed: a copy given while a
// rule excludes it could not be used. Checking and removing stay possible.
func (a *Auth) modelGiveGuard(caller string) sitekeys.Guard {
	guard, limits := a.modelKeyGuard(caller), a.aiLimits()
	return func() error {
		if err := guard(); err != nil {
			return err
		}
		if key := a.keys.ModelViewLocked(); key != nil {
			return checkAIChoice(limits, key.Provider, false)
		}
		return nil
	}
}

func (a *Auth) checkSiteKeyFor(ctx context.Context, caller, subject string) (string, error) {
	return a.keys.CheckModelFor(ctx, caller, subject, a.modelKeyGuard(caller), a.keyRoute)
}

func (a *Auth) giveSiteKeyTo(ctx context.Context, caller, subject string, expect *siteKeyView) (string, error) {
	return a.keys.GiveModelTo(ctx, caller, subject, a.modelGiveGuard(caller), a.keyRoute, expect)
}

func (a *Auth) setSiteKeyAndReplace(ctx context.Context, caller, provider, key string) (onboardingConfig, *siteKeyView, []sitekeys.Rotation, error) {
	if _, _, err := a.checkSiteKey(ctx, caller, provider, key); err != nil {
		return onboardingConfig{}, nil, nil, err
	}
	var next onboardingConfig
	var k *siteKeyView
	rotation, err := a.keys.RotateModel(ctx, caller, a.modelGiveGuard(caller), a.keyRoute, func() (err error) {
		next, k, err = a.setSiteKey(caller, provider, key, false)
		return err
	})
	return next, k, rotation, err
}

// personRoute is a joined person's daemon, from the broker's authorize
// reply as revocation and device links use it. definite is false when the
// broker did not answer, true when it refused.
func (a *Auth) personRoute(ctx context.Context, subject string) (Identity, bool, error) {
	if !canonicalSubject(subject) {
		return Identity{}, true, errSubjectUnavailable
	}
	a.mu.Lock()
	denied := a.deniedLocked(subject)
	a.mu.Unlock()
	if denied {
		return Identity{}, true, errSubjectUnavailable
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	reply, err := a.broker.Exchange(ctx, BrokerRequest{Operation: "authorize", ID: subject})
	if err != nil {
		// Only the broker's refusal is definite; anything else may be a
		// person the broker could not answer for.
		var f BrokerFailure
		return Identity{}, errors.As(err, &f) && f == BrokerDenied, errSubjectUnavailable
	}
	target, ok := brokerIdentity(subject, reply)
	if !ok {
		return Identity{}, true, errSubjectUnavailable
	}
	return target, true, nil
}

// postDaemon sends one of the gateway's own requests to target's daemon and
// returns the reply body of a 200. errNotSent means no request left the
// gateway; any other error may follow a request the daemon acted on.
func (a *Auth) postDaemon(ctx context.Context, target Identity, path string, body []byte) ([]byte, error) {
	return a.postDaemonLimit(ctx, target, path, body, 1024)
}

func (a *Auth) postDaemonLimit(ctx context.Context, target Identity, path string, body []byte, limit int64) ([]byte, error) {
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		return nil, errNotSent
	}
	ctx, cancel := context.WithTimeout(ctx, siteKeyDaemonDeadline)
	defer cancel()
	var dialed atomic.Bool
	transport := &http.Transport{
		MaxResponseHeaderBytes: 16 << 10,
		DisableKeepAlives:      true,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			conn, err := a.dialDaemon(ctx, target)
			dialed.Store(err == nil)
			return conn, err
		},
	}
	defer transport.CloseIdleConnections()
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://unix"+path, bytes.NewReader(body))
	if err != nil {
		return nil, errNotSent
	}
	r.Header.Set("Content-Type", "application/json")
	res, err := transport.RoundTrip(r)
	if err != nil {
		if !dialed.Load() {
			return nil, errNotSent
		}
		return nil, err
	}
	defer res.Body.Close()
	b, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil || int64(len(b)) > limit || res.StatusCode != http.StatusOK {
		return nil, errors.New("daemon reply unavailable")
	}
	return b, nil
}

// copiesEntry is one joined person on the AI-avain page's Jo liittyneet
// card: who they are and what the site has given them, never what their Pi
// holds now.
type copiesEntry struct {
	ID        string             `json:"id"`
	LoginHint string             `json:"login_hint,omitempty"`
	Username  string             `json:"username,omitempty"`
	Copy      *sitekeys.CopyView `json:"copy,omitempty"`
}
type copiesView struct {
	SchemaVersion int           `json:"schema_version"`
	SiteKey       *siteKeyView  `json:"site_key,omitempty"`
	People        []copiesEntry `json:"people"`
	// Waiting is how many allowed people have not signed in yet; they get
	// the key at their first sign-in.
	Waiting int `json:"waiting"`
}

func (a *Auth) siteKeyCopies(ctx context.Context) (copiesView, error) {
	list, err := a.accessList(ctx)
	if err != nil {
		return copiesView{}, err
	}
	v := copiesView{SchemaVersion: 1, SiteKey: a.siteKeyView(), People: []copiesEntry{}}
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, e := range list.Entries {
		switch {
		case e.Denied:
		case e.State == "joined":
			v.People = append(v.People, copiesEntry{ID: e.ID, LoginHint: e.LoginHint, Username: e.Username, Copy: a.keys.CopyViewLocked(e.ID)})
		case e.State == "allowed":
			v.Waiting++
		}
	}
	return v, nil
}

func siteKeyGiveStatus(e error) (int, string) {
	switch {
	case errors.Is(e, errBrokerRead):
		return 503, "broker_unavailable"
	case errors.Is(e, errSubjectUnavailable):
		return 404, errSubjectUnavailable.Reason
	case errors.Is(e, sitekeys.ErrIronDown):
		return 503, sitekeys.ErrIronDown.Reason
	case errors.Is(e, sitekeys.ErrChanged):
		return 409, sitekeys.ErrChanged.Reason
	case errors.Is(e, sitekeys.ErrBusy):
		return 409, sitekeys.ErrBusy.Reason
	}
	var keyErr *sitekeys.Error
	if errors.As(e, &keyErr) {
		return 400, keyErr.Reason
	}
	return onboardingStatus(e)
}

// siteKeyCopiesHTTP is the administrator's AI-avain page beyond the key
// itself: GET …/ai-key/copies, POST …/ai-key/check {subject} and POST
// …/ai-key/seed {subject, provider, suffix, set_at}.
func (a *Auth) siteKeyCopiesHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	path := r.URL.Path
	if !a.exact(r, path) || path != siteKeyPath+"/copies" && path != siteKeyPath+"/check" && path != siteKeyPath+"/seed" {
		safe(w, 400, "invalid_request")
		return
	}
	read := path == siteKeyPath+"/copies"
	if read && r.Method != http.MethodGet || !read && r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	reply := func(v any) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(v)
	}
	if read {
		v, err := a.siteKeyCopies(r.Context())
		if err != nil {
			safe(w, 503, "broker_unavailable")
			return
		}
		reply(v)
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
		Subject  *string `json:"subject"`
		Provider *string `json:"provider"`
		Suffix   *string `json:"suffix"`
		SetAt    *string `json:"set_at"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 1025))
	dec.DisallowUnknownFields()
	seed := path == siteKeyPath+"/seed"
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || body.Subject == nil {
		safe(w, 400, "invalid_request")
		return
	}
	expected := body.Provider != nil && body.Suffix != nil && body.SetAt != nil
	if seed != expected || !seed && (body.Provider != nil || body.Suffix != nil || body.SetAt != nil) {
		safe(w, 400, "invalid_request")
		return
	}
	if !seed {
		state, err := a.checkSiteKeyFor(r.Context(), s.identity.Subject, *body.Subject)
		if err != nil {
			status, code := siteKeyGiveStatus(err)
			safe(w, status, code)
			return
		}
		reply(map[string]any{"schema_version": 1, "subject": *body.Subject, "state": state})
		return
	}
	// The write outlives a browser that leaves: an answer it never reads is
	// still the person's state, recorded here.
	outcome, err := a.giveSiteKeyTo(context.WithoutCancel(r.Context()), s.identity.Subject, *body.Subject, &siteKeyView{Provider: *body.Provider, Suffix: *body.Suffix, SetAt: *body.SetAt})
	if err != nil {
		status, code := siteKeyGiveStatus(err)
		safe(w, status, code)
		return
	}
	reply(map[string]any{"schema_version": 1, "subject": *body.Subject, "outcome": outcome})
}

// siteKeyGiveControl serves root's admin ai-key seed and the copies list.
// ai_key_seed_check is the dry run: the person's daemon is asked, nothing
// is written.
func (a *Auth) siteKeyGiveControl(ctx context.Context, payload []byte) ([]byte, error) {
	var r struct {
		Operation string  `json:"operation"`
		Subject   *string `json:"subject"`
	}
	dec := json.NewDecoder(strings.NewReader(string(payload)))
	dec.DisallowUnknownFields()
	if dec.Decode(&r) != nil || dec.Decode(new(any)) != io.EOF {
		return nil, errors.New("invalid control request")
	}
	switch r.Operation {
	case "ai_key_move", "ai_key_move_check":
		if r.Subject == nil {
			break
		}
		return a.moveKeysControl(ctx, *r.Subject, r.Operation == "ai_key_move_check")
	case "ai_key_copies":
		if r.Subject != nil {
			break
		}
		v, err := a.siteKeyCopies(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(v)
	case "ai_key_seed_check":
		if r.Subject == nil {
			break
		}
		state, err := a.checkSiteKeyFor(ctx, "", *r.Subject)
		if err != nil {
			return nil, err
		}
		return json.Marshal(map[string]any{"subject": *r.Subject, "state": state, "site_key": a.siteKeyView(), "copy": a.keys.CopyView(*r.Subject)})
	case "ai_key_seed":
		if r.Subject == nil {
			break
		}
		outcome, err := a.giveSiteKeyTo(ctx, "", *r.Subject, nil)
		if err != nil {
			return nil, err
		}
		return json.Marshal(map[string]any{"subject": *r.Subject, "outcome": outcome, "site_key": a.siteKeyView()})
	}
	return nil, errors.New("invalid control request")
}
