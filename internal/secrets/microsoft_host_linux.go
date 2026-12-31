//go:build linux

package secrets

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

// MicrosoftHost holds the person's protected Microsoft connections (ADR
// 0049). The gateway's control route signs in, sets the personal policy and
// disconnects; the person's use route asks for typed operations. Every
// dispatch passes one gate per connection, and a policy change or disconnect
// closes that gate, cancels what is in flight and waits for it before it
// answers, so a call acknowledged as off cannot still go out.
type MicrosoftHost struct {
	ctx   context.Context
	store *microsoftStore
	apps  microsoftApps
	msal  microsoftMSAL
	graph microsoftGraph
	// paused reads the site's rule at each use; nil where there is none.
	paused  func() bool
	ceiling func() siterules.MicrosoftLevel

	// change serializes sign-in installs, policy changes and disconnects.
	change sync.Mutex
	// wg counts token exchanges, which outlive the call that needed them.
	wg sync.WaitGroup

	mu      sync.Mutex
	stopped bool
	conns   map[string]*microsoftConnection
	flows   map[string]microsoftFlow
	handles map[string]microsoftHandle
	// steps orders sign-in starts against disconnects, and gone holds the
	// step at which each connection was last disconnected: a sign-in begun
	// before that must not bring the login back.
	steps uint64
	gone  map[string]uint64
}

// microsoftApps is the gateway's private endpoint: the application the
// operator has approved for a tenant now, for a person who is still
// admitted, and a short-lived client assertion for it.
type microsoftApps interface {
	App(ctx context.Context, tenant string) (client string, err error)
	Assertion(ctx context.Context, tenant, client string) (assertion string, err error)
}

type microsoftConnection struct {
	id   string // rec.ID, readable without mu
	mu   sync.Mutex
	idle *sync.Cond // signalled when an in-flight dispatch ends
	rec  microsoftRecord
	// blocked closes the gate: a change is in progress, or one could not be
	// stored and nobody knows which policy a restart would read.
	blocked  bool
	closed   bool
	inflight map[*microsoftLease]struct{}
	token    microsoftToken
	// refresh holds one token while a refresh runs. A channel, so a caller
	// can give up waiting without giving up the refresh.
	refresh chan struct{}
	// editing is held from looking at a draft to changing it.
	editing chan struct{}
	// unsettled are the draft versions a change went out from without an
	// answer, until when. Microsoft may still apply it. Held under editing.
	unsettled     map[microsoftTarget]time.Time
	cancelRefresh context.CancelFunc
}

// microsoftLease is one admitted call, from the gate until its answer has
// been written to the agent. A change waits for all of it, so nothing a call
// read under the old choice is handed over after the change is acknowledged.
type microsoftLease struct {
	c      *microsoftConnection
	op     *microsoftOperation
	rule   func(string) error
	cancel context.CancelFunc
}

// refusal is what a call says that a change overtook. A write has happened
// by then, and saying otherwise would hide a draft that exists.
func (l *microsoftLease) refusal() error {
	if l.op.writes() {
		return errMicrosoftOutcome
	}
	if err := l.rule(l.op.need); err != nil {
		return err
	}
	return errMicrosoftNotAllowed
}

// valid is the last look before the answer is written. The lease is still
// held, so a change that comes after it waits for the writing.
func (l *microsoftLease) valid() bool {
	l.c.mu.Lock()
	defer l.c.mu.Unlock()
	return !l.c.blocked && !l.c.closed && l.rule(l.op.need) == nil
}

func (l *microsoftLease) release() {
	l.cancel()
	l.c.mu.Lock()
	defer l.c.mu.Unlock()
	delete(l.c.inflight, l)
	l.c.idle.Broadcast()
}

type microsoftFlow struct {
	session, tenant, client, redirect string
	verifier, nonce                   string
	expires                           time.Time
	step                              uint64
}

// microsoftHandle is what the agent holds instead of a provider identifier.
type microsoftHandle struct {
	connection, generation string
	target                 microsoftTarget
	expires                time.Time
}

const (
	microsoftFlowTTL    = 10 * time.Minute
	microsoftHandleTTL  = time.Hour
	maxMicrosoftFlows   = 8
	maxMicrosoftHandles = 4096
	// A token this close to its end is refreshed before use.
	microsoftTokenMargin = 2 * time.Minute
)

// Use-plane refusals, in the vocabulary the relay shows.
var (
	errMicrosoftNotAllowed  = errors.New("not_allowed")
	errMicrosoftSignIn      = errors.New("sign_in_required")
	errMicrosoftUnknown     = errors.New("unknown_reference")
	errMicrosoftUnavailable = errors.New("unavailable")
)

// Why a sign-in failed, for Settings. Microsoft's own text never crosses.
const (
	MicrosoftSignInSiteLimit   = "site_limit"
	MicrosoftSignInExpired     = "expired"
	MicrosoftSignInApplication = "application"
	MicrosoftSignInMismatch    = "account_mismatch"
	MicrosoftSignInUnavailable = "unavailable"
	MicrosoftSignInFailed      = "failed"
)

type microsoftSignInError string

func (e microsoftSignInError) Error() string { return string(e) }

func newMicrosoftHost(ctx context.Context, state string, apps microsoftApps) (*MicrosoftHost, error) {
	store, err := newMicrosoftStore(state)
	if err != nil {
		return nil, err
	}
	records, err := store.load()
	if err != nil {
		return nil, err
	}
	h := &MicrosoftHost{ctx: ctx, store: store, apps: apps, msal: runMicrosoftMSAL, graph: microsoftGraph{transport: newMicrosoftGraph().transport, storage: newMicrosoftStorage()},
		conns: map[string]*microsoftConnection{}, flows: map[string]microsoftFlow{}, handles: map[string]microsoftHandle{}, gone: map[string]uint64{}}
	for _, r := range records {
		c := newMicrosoftConnection(r)
		if r.Rotating {
			c.requireSignIn(store)
		}
		h.conns[r.ID] = c
	}
	return h, nil
}

func newMicrosoftConnection(r microsoftRecord) *microsoftConnection {
	c := &microsoftConnection{id: r.ID, rec: r, inflight: map[*microsoftLease]struct{}{}, refresh: make(chan struct{}, 1), editing: make(chan struct{}, 1), unsettled: map[microsoftTarget]time.Time{}}
	c.idle = sync.NewCond(&c.mu)
	return c
}

// readable is false for a record that could not be read back.
func (r microsoftRecord) readable() bool { return r.Version == 1 }

// requireSignIn drops the login. If the write fails the record on disk
// still says Rotating, which reads the same at the next start.
func (c *microsoftConnection) requireSignIn(store *microsoftStore) {
	c.token = microsoftToken{}
	c.rec.Cache, c.rec.Rotating, c.rec.SignInRequired = "", false, true
	_ = store.write(c.rec)
}

// wait ends when no token exchange is running. New ones are refused first.
func (h *MicrosoftHost) wait() {
	h.mu.Lock()
	h.stopped = true
	h.mu.Unlock()
	h.wg.Wait()
}

func (h *MicrosoftHost) starting() bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.stopped || h.ctx.Err() != nil {
		return false
	}
	h.wg.Add(1)
	return true
}

func (h *MicrosoftHost) connection(id string) *microsoftConnection {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.conns[id]
}

// begin opens a sign-in for the Settings session. The verifier stays here;
// the gateway learns only its challenge and the nonce it must send.
func (h *MicrosoftHost) begin(session, tenant, client, redirect string) (flow, challenge, nonce string, err error) {
	if !validSession(session) || !microsoftGUID.MatchString(tenant) || !microsoftGUID.MatchString(client) || !microsoftRedirect.MatchString(redirect) {
		return "", "", "", ErrRefused
	}
	if err := h.ruleFor(""); err != nil {
		return "", "", "", err
	}
	secret := func() string {
		b := make([]byte, 32)
		_, _ = rand.Read(b)
		return base64.RawURLEncoding.EncodeToString(b)
	}
	f := microsoftFlow{session: session, tenant: tenant, client: client, redirect: redirect, verifier: secret(), nonce: secret(), expires: time.Now().Add(microsoftFlowTTL)}
	flow = randomMicrosoftID()
	h.mu.Lock()
	defer h.mu.Unlock()
	for id, old := range h.flows {
		if old.session == session || !old.expires.After(time.Now()) {
			delete(h.flows, id)
		}
	}
	if len(h.flows) >= maxMicrosoftFlows {
		return "", "", "", ErrRefused
	}
	h.steps++
	f.step = h.steps
	h.flows[flow] = f
	sum := sha256.Sum256([]byte(f.verifier))
	return flow, base64.RawURLEncoding.EncodeToString(sum[:]), f.nonce, nil
}

var microsoftRedirect = regexp.MustCompile(`^https://[A-Za-z0-9.:\[\]-]{1,253}/auth/microsoft/callback$`)

// complete redeems the code of a flow once, verifies whose login it is, and
// installs the connection. A new connection starts with everything off; a
// fresh sign-in of the same verified account through the same application
// keeps the person's choices.
func (h *MicrosoftHost) complete(ctx context.Context, session, flow, code string) error {
	h.mu.Lock()
	f, ok := h.flows[flow]
	if ok && f.session == session {
		delete(h.flows, flow)
	}
	h.mu.Unlock()
	if !ok || f.session != session || !f.expires.After(time.Now()) {
		return microsoftSignInError(MicrosoftSignInExpired)
	}
	if err := h.ruleFor(""); err != nil {
		return microsoftSignInError(MicrosoftSignInSiteLimit)
	}
	if !h.starting() {
		return microsoftSignInError(MicrosoftSignInUnavailable)
	}
	defer h.wg.Done()
	assertion, err := h.assertion(ctx, f.tenant, f.client)
	if err != nil {
		return microsoftSignInError(MicrosoftSignInUnavailable)
	}
	result, reason := h.msal(ctx, microsoftMSALRequest{Op: "exchange", Client: f.client, Tenant: f.tenant, Assertion: assertion, Code: code, Verifier: f.verifier, Nonce: f.nonce, Redirect: f.redirect})
	switch reason {
	case "":
	case msalTemporary:
		return microsoftSignInError(MicrosoftSignInUnavailable)
	case msalApplication:
		return microsoftSignInError(MicrosoftSignInApplication)
	case msalMismatch:
		return microsoftSignInError(MicrosoftSignInMismatch)
	default:
		return microsoftSignInError(MicrosoftSignInFailed)
	}
	token, ok := result.token(f.client, f.tenant)
	if !ok {
		return microsoftSignInError(MicrosoftSignInFailed)
	}
	address, err := h.graph.me(ctx, microsoftAuthority{pin: token.identity, effectiveTenant: f.tenant, client: f.client, rule: h.ruleFor}, token)
	switch {
	case errors.Is(err, errMicrosoftSiteLimit), errors.Is(err, errMicrosoftPaused):
		return microsoftSignInError(MicrosoftSignInSiteLimit)
	case errors.Is(err, errMicrosoftReadRefused):
		return microsoftSignInError(MicrosoftSignInMismatch)
	case err != nil:
		return microsoftSignInError(MicrosoftSignInUnavailable)
	}
	rec := microsoftRecord{Version: 1, ID: microsoftConnectionID(f.tenant, result.Object), Tenant: f.tenant, Client: f.client, Home: result.Home, Object: result.Object,
		Address: address, Scopes: result.Scopes, Allowed: []string{}, Known: microsoftSwitchNames(), Generation: randomMicrosoftID(), SignedIn: time.Now().UTC(), Cache: result.Cache}

	h.change.Lock()
	defer h.change.Unlock()
	// A sign-out that ended the request while Microsoft answered must not
	// leave a login behind.
	if ctx.Err() != nil {
		return microsoftSignInError(MicrosoftSignInExpired)
	}
	if h.ruleFor("") != nil {
		return microsoftSignInError(MicrosoftSignInSiteLimit)
	}
	h.mu.Lock()
	disconnected, full := h.gone[rec.ID] > f.step, len(h.conns) >= maxMicrosoftConns
	h.mu.Unlock()
	if disconnected {
		return microsoftSignInError(MicrosoftSignInExpired)
	}
	old := h.connection(rec.ID)
	if old == nil {
		if full {
			return microsoftSignInError(MicrosoftSignInFailed)
		}
	} else {
		// A gate that was closed held a choice nobody could confirm was
		// stored, so there is none to carry over.
		before, open := old.shut()
		if open && before.readable() && before.identity() == rec.identity() {
			rec.Allowed, rec.Known = before.Allowed, before.Known
		}
	}
	h.dropHandles(rec.ID)
	if h.store.write(rec) != nil {
		return microsoftSignInError(MicrosoftSignInFailed)
	}
	c := newMicrosoftConnection(rec)
	c.token = token
	h.mu.Lock()
	h.conns[rec.ID] = c
	h.mu.Unlock()
	return nil
}

// assertion asks for the approved application first: a changed or removed
// one never gets as far as a signature.
func (h *MicrosoftHost) assertion(ctx context.Context, tenant, client string) (string, error) {
	current, err := h.apps.App(ctx, tenant)
	if err != nil || current != client {
		return "", errMicrosoftUnavailable
	}
	return h.apps.Assertion(ctx, tenant, client)
}

// quiesce closes the gate and returns once nothing is in flight. c.mu is held.
func (c *microsoftConnection) quiesce() {
	c.blocked = true
	for l := range c.inflight {
		l.cancel()
	}
	for len(c.inflight) > 0 {
		c.idle.Wait()
	}
}

// shut ends the connection object for good: nothing in flight, no refresh
// running, and none that can start or write again. open is whether its
// policy was in force until now.
func (c *microsoftConnection) shut() (rec microsoftRecord, open bool) {
	c.mu.Lock()
	open = !c.closed && !c.blocked
	c.closed = true
	c.quiesce()
	if c.cancelRefresh != nil {
		c.cancelRefresh()
	}
	c.mu.Unlock()
	c.refresh <- struct{}{} // the running refresh, if any, has ended
	defer func() { <-c.refresh }()
	c.mu.Lock()
	defer c.mu.Unlock()
	c.token = microsoftToken{}
	return c.rec, open
}

// allow replaces the personal policy. generation is the one the person was
// looking at; anything newer refuses the change.
func (h *MicrosoftHost) allow(id, generation string, allowed []string) error {
	if !validMicrosoftChoice(allowed) {
		return ErrRefused
	}
	h.change.Lock()
	defer h.change.Unlock()
	c := h.connection(id)
	if c == nil {
		return ErrRefused
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || !c.rec.readable() || c.rec.Generation != generation {
		return ErrRefused
	}
	granted := grantedMicrosoftSwitches(c.rec.Scopes)
	for _, name := range allowed {
		if !slices.Contains(granted, name) {
			return ErrRefused
		}
	}
	c.quiesce()
	h.dropHandles(id)
	next := c.rec // read after the wait: a refresh may have stored a new cache
	next.Allowed, next.Known, next.Generation = slices.Clone(allowed), microsoftSwitchNames(), randomMicrosoftID()
	if h.store.write(next) != nil {
		return errMicrosoftUnavailable // the gate stays closed
	}
	c.rec, c.blocked = next, false
	return nil
}

// disconnect destroys the local login. It cannot recall what Microsoft has
// already accepted.
func (h *MicrosoftHost) disconnect(id string) error {
	h.change.Lock()
	defer h.change.Unlock()
	c := h.connection(id)
	if c == nil {
		return ErrRefused
	}
	h.mu.Lock()
	h.steps++
	h.gone[id] = h.steps
	h.mu.Unlock()
	if !c.isClosed() {
		c.shut()
	}
	h.dropHandles(id)
	if h.store.remove(id) != nil {
		return errMicrosoftUnavailable // stays closed; the person can try again
	}
	h.mu.Lock()
	delete(h.conns, id)
	h.mu.Unlock()
	return nil
}

func (c *microsoftConnection) isClosed() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.closed
}

// microsoftAdmission is a call's first check: the connection and the policy
// generation it was allowed under. The gate accepts only that same pair, so
// turning something off and on again does not revive a call from before.
type microsoftAdmission struct {
	c          *microsoftConnection
	generation string
}

// admit runs before a token, the gateway or a reference is touched.
func (h *MicrosoftHost) admit(id string, op *microsoftOperation) (microsoftAdmission, error) {
	if err := h.ruleFor(op.need); err != nil {
		return microsoftAdmission{}, err
	}
	c := h.connection(id)
	if c == nil {
		return microsoftAdmission{}, errMicrosoftUnknown
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.permittedLocked(op); err != nil {
		return microsoftAdmission{}, err
	}
	return microsoftAdmission{c, c.rec.Generation}, nil
}

// editDraft runs one change of a draft version, unless an earlier one from
// the same version may still be on its way. The caller holds editing.
func (c *microsoftConnection) editDraft(draft microsoftTarget, change func() (microsoftTarget, error)) (microsoftTarget, error) {
	now := time.Now()
	for t, until := range c.unsettled {
		if !until.After(now) {
			delete(c.unsettled, t)
		}
	}
	if _, waiting := c.unsettled[draft]; waiting {
		return microsoftTarget{}, errMicrosoftChanged
	}
	made, err := change()
	if errors.Is(err, errMicrosoftOutcome) {
		c.unsettled[draft] = time.Now().Add(microsoftDraftUnsettled)
	}
	return made, err
}

func (c *microsoftConnection) permittedLocked(op *microsoftOperation) error {
	switch {
	case c.closed || c.blocked || !c.rec.readable():
		return errMicrosoftNotAllowed
	case op.need == MicrosoftCalendarRead && !op.covered(c.rec.Scopes):
		// A refresh can lose the grant without clearing the person's choice.
		// Do not dial to renew a token for a known-ungranted calendar call.
		return errMicrosoftNotGranted
	case !slices.Contains(c.rec.Allowed, op.need):
		// The person cannot allow what the organisation did not grant, so
		// that is the answer then, and not their own setting.
		if !slices.Contains(grantedMicrosoftSwitches(c.rec.Scopes), op.need) {
			return errMicrosoftNotGranted
		}
		return errMicrosoftNotAllowed
	case c.rec.SignInRequired:
		return errMicrosoftSignIn
	}
	return nil
}

// dispatch runs one admitted operation: token, current application, then the
// policy again at the gate that a change closes. call makes the request. On
// success the caller holds the lease and releases it once it has answered.
func (h *MicrosoftHost) dispatch(ctx context.Context, a microsoftAdmission, op *microsoftOperation, call func(context.Context, microsoftAuthority, microsoftToken) error) (*microsoftLease, error) {
	c := a.c
	if err := h.ruleFor(op.need); err != nil {
		return nil, err
	}
	token, err := h.token(ctx, c)
	if err != nil {
		return nil, err
	}
	client, err := h.apps.App(ctx, token.identity.Tenant)
	if err != nil {
		return nil, errMicrosoftUnavailable
	}
	ctx, cancel := context.WithCancel(ctx)
	lease := &microsoftLease{c: c, op: op, rule: h.ruleFor, cancel: cancel}
	c.mu.Lock()
	err = c.permittedLocked(op)
	if err == nil && c.rec.Generation != a.generation {
		err = errMicrosoftNotAllowed
	}
	if err != nil {
		c.mu.Unlock()
		cancel()
		return nil, err
	}
	authority := microsoftAuthority{pin: c.rec.identity(), effectiveTenant: token.identity.Tenant, client: client, allowed: slices.Clone(c.rec.Allowed), rule: h.ruleFor}
	c.inflight[lease] = struct{}{}
	c.mu.Unlock()

	err = call(ctx, authority, token)
	switch {
	case err == nil && lease.valid():
		return lease, nil
	case err == nil:
		err = lease.refusal()
	case errors.Is(err, errMicrosoftOutcome):
		// Said even after the switch went off: the draft may exist.
	case errors.Is(err, errMicrosoftSiteLimit), errors.Is(err, errMicrosoftPaused):
		// No dispatch took place for the refused request.
	case !lease.valid(), errors.Is(err, errMicrosoftReadRefused):
		err = errMicrosoftNotAllowed
	case microsoftUseStatus(err) == 0:
		err = errMicrosoftUnavailable
	}
	lease.release()
	return nil, err
}

// token returns a usable access token, refreshing when the last one is
// spent. The refresh does not belong to the caller: once a refresh token is
// presented, its answer must be stored even if nobody waits for it any more.
func (h *MicrosoftHost) token(ctx context.Context, c *microsoftConnection) (microsoftToken, error) {
	select {
	case c.refresh <- struct{}{}:
	case <-ctx.Done():
		return microsoftToken{}, errMicrosoftUnavailable
	}
	c.mu.Lock()
	token := c.token
	c.mu.Unlock()
	if token.expires.After(time.Now().Add(microsoftTokenMargin)) {
		<-c.refresh
		return token, nil
	}
	if !h.starting() {
		<-c.refresh
		return microsoftToken{}, errMicrosoftUnavailable
	}
	type answer struct {
		token microsoftToken
		err   error
	}
	done := make(chan answer, 1)
	go func() {
		defer h.wg.Done()
		defer func() { <-c.refresh }()
		token, err := h.renew(c)
		done <- answer{token, err}
	}()
	select {
	case a := <-done:
		return a.token, a.err
	case <-ctx.Done():
		return microsoftToken{}, errMicrosoftUnavailable
	}
}

// renew presents the refresh token once. The record says so, on disk, first.
func (h *MicrosoftHost) renew(c *microsoftConnection) (microsoftToken, error) {
	// Detached from the companion's stop as well: wait lets it finish.
	ctx, cancel := context.WithTimeout(context.Background(), msalTimeout+10*time.Second)
	defer cancel()
	c.mu.Lock()
	if c.closed || c.rec.SignInRequired {
		c.mu.Unlock()
		return microsoftToken{}, errMicrosoftSignIn
	}
	c.cancelRefresh = cancel
	rec := c.rec
	c.mu.Unlock()
	assertion, err := h.assertion(ctx, rec.Tenant, rec.Client)
	if err != nil {
		return microsoftToken{}, errMicrosoftUnavailable
	}
	c.mu.Lock()
	if c.closed {
		c.mu.Unlock()
		return microsoftToken{}, errMicrosoftSignIn
	}
	marked := c.rec
	marked.Rotating = true
	if h.store.write(marked) != nil {
		c.mu.Unlock()
		return microsoftToken{}, errMicrosoftUnavailable
	}
	c.rec = marked
	c.mu.Unlock()

	result, reason := h.msal(ctx, microsoftMSALRequest{Op: "refresh", Client: rec.Client, Tenant: rec.Tenant, Assertion: assertion, Home: rec.Home, Object: rec.Object, Cache: rec.Cache})
	token, ok := microsoftToken{}, false
	if reason == "" {
		token, ok = result.token(rec.Client, rec.Tenant)
		ok = ok && token.identity == rec.identity()
	}

	c.mu.Lock()
	defer c.mu.Unlock()
	next := c.rec // the policy may have changed meanwhile
	next.Rotating = false
	switch {
	case ok:
		next.Cache, next.Scopes = result.Cache, result.Scopes
		if h.store.write(next) != nil {
			// The new token exists and could not be kept.
			c.requireSignIn(h.store)
			return microsoftToken{}, errMicrosoftSignIn
		}
		c.rec, c.token = next, token
		return token, nil
	case reason == msalTemporary || reason == msalApplication || reason == msalInvalid:
		// Microsoft redeemed nothing, so the stored cache is still current.
		if h.store.write(next) != nil {
			c.requireSignIn(h.store)
			return microsoftToken{}, errMicrosoftSignIn
		}
		c.rec, c.token = next, microsoftToken{}
		return microsoftToken{}, errMicrosoftUnavailable
	}
	c.requireSignIn(h.store)
	return microsoftToken{}, errMicrosoftSignIn
}

// give returns a handle for target, bound to the connection, its policy
// generation, the kind of thing it is, and an expiry. An empty target has none.
func (h *MicrosoftHost) give(a microsoftAdmission, target microsoftTarget) string {
	if target.kind == microsoftNoTarget {
		return ""
	}
	now := time.Now()
	h.mu.Lock()
	defer h.mu.Unlock()
	if target.kind == microsoftEvent {
		// Agents often look at overlapping windows. Reuse an unexpired
		// event reference without extending its lifetime or evicting others.
		for id, old := range h.handles {
			if old.target == target && old.connection == a.c.id && old.generation == a.generation && old.expires.After(now) {
				return id
			}
		}
	}
	if len(h.handles) >= maxMicrosoftHandles {
		for id, old := range h.handles {
			if !old.expires.After(now) {
				delete(h.handles, id)
			}
		}
		if len(h.handles) >= maxMicrosoftHandles {
			h.evictHandleLocked()
		}
	}
	id := randomMicrosoftID()
	h.handles[id] = microsoftHandle{connection: a.c.id, generation: a.generation, target: target, expires: now.Add(microsoftHandleTTL)}
	return id
}

func (h *MicrosoftHost) evictHandleLocked() {
	var oldest string
	var at time.Time
	for id, x := range h.handles {
		if oldest == "" || x.expires.Before(at) {
			oldest, at = id, x.expires
		}
	}
	delete(h.handles, oldest)
}

func (h *MicrosoftHost) dropHandles(connection string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for id, x := range h.handles {
		if x.connection == connection {
			delete(h.handles, id)
		}
	}
}

// resolve turns a reference into its target for an admitted call. The
// admission came first, so an agent whose access was turned off is told that
// and not that its reference is stale.
func (h *MicrosoftHost) resolve(a microsoftAdmission, reference string, kind microsoftKind) (microsoftTarget, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	x, ok := h.handles[reference]
	if !ok || x.connection != a.c.id || x.generation != a.generation || x.target.kind != kind || !x.expires.After(time.Now()) {
		return microsoftTarget{}, errMicrosoftUnknown
	}
	return x.target, nil
}

func validMicrosoftSearch(s string) bool {
	return len(s) <= 200 && microsoftText(s) && strings.TrimSpace(s) == s
}
