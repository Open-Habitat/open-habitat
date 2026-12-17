//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

// The person's own web search key behind iron (ADR 0044). The key goes from
// the browser to the gateway, which has the person's own daemon try it, files
// it where only iron reads it and gives the person's daemon the person's
// proxy token to write where the search extension reads its key. The person's
// home never holds the key and nothing reads it back; Settings shows its last
// four characters, which the daemon keeps with the token.
//
// An installation where no iron has ever run saves the key the way it always
// did: the person's daemon tries it and writes it into the person's own file.
// Where iron has run but does not answer, a key is not saved at all.

// ironReady reports whether an iron-proxy is running for this installation.
func (a *Auth) ironReady() bool { return a.webSearch.iron != nil && a.webSearch.iron.Ready() }

// ironMode says how a key is to be saved now. behind: an iron answers, so keys
// go behind it. down: iron has run on this installation (its state directory
// exists) but does not answer, so nothing is saved: giving the key itself to a
// person because iron happens to be restarting would undo what iron is for.
// Neither: there is no iron here, and keys are saved as they always were.
func (a *Auth) ironMode() (behind, down bool) {
	if a.webSearch.iron == nil || !a.webSearch.iron.Present() {
		return false, false
	}
	if a.webSearch.iron.Ready() {
		return true, false
	}
	return false, true
}

// applyIron makes iron read the stored site key again, if one runs. A failure
// is logged: the state on disk is what a restarted iron starts from.
func (a *Auth) applyIron(ctx context.Context, reason string) {
	if !a.ironReady() {
		// Iron reads its own copies of the site key records, so a change made
		// while it is down still has to reach them for its next start.
		if a.webSearch.iron != nil && a.webSearch.iron.Present() && a.webSearch.iron.Sync() != nil {
			a.log.Warn("iron_apply", "outcome", "degraded", "reason", reason)
		}
		return
	}
	if err := a.webSearch.iron.Apply(context.WithoutCancel(ctx)); err != nil {
		a.log.Warn("iron_apply", "outcome", "degraded", "reason", reason)
	}
}

// revokeIron removes subject's own keys and token from iron's state, as the
// person leaves.
func (a *Auth) revokeIron(subject string) {
	if a.webSearch.iron == nil {
		return
	}
	if err := a.webSearch.iron.Revoke(context.Background(), subject); err != nil {
		a.log.Warn("iron_keys", "outcome", "degraded", "reason", "iron_revoke_failed", "subject", subject)
	}
}

// suspendIron makes iron stop honouring subject's token while they are
// withdrawn; resumeIron undoes it. Where no iron has run there is nothing to
// do. Only an iron that cannot be reached is forgiven, as the record on disk
// is what its restart reads; any other failure, a record that could not be
// written included, leaves the token possibly honoured, which is why a
// withdrawal then reports itself uncertain.
func (a *Auth) suspendIron(ctx context.Context, subject string) error {
	if a.webSearch.iron == nil {
		return nil
	}
	return a.ironChange(a.webSearch.iron.Suspend(context.WithoutCancel(ctx), subject), "iron_suspend_failed", subject)
}

// wasSuspended reports whether subject's iron hold was already suspended,
// before a withdrawal or removal suspends it: a later rollback resumes only
// what that attempt suspended, never a suspension someone else's revocation
// made. An unreadable record counts as suspended.
func (a *Auth) wasSuspended(subject string) bool {
	if a.webSearch.iron == nil {
		return false
	}
	held, err := a.webSearch.iron.Suspended(subject)
	return held || err != nil
}

func (a *Auth) resumeIron(ctx context.Context, subject string) error {
	if a.webSearch.iron == nil {
		return nil
	}
	return a.ironChange(a.webSearch.iron.Resume(context.WithoutCancel(ctx), subject), "iron_resume_failed", subject)
}

func (a *Auth) ironChange(err error, reason, subject string) error {
	if err == nil || errors.Is(err, ironproxy.ErrReload) && !a.webSearch.iron.Ready() {
		return nil
	}
	a.log.Warn("iron_keys", "outcome", "degraded", "reason", reason, "subject", subject)
	return err
}

// resumeIronAtSignIn gives an admitted person who signs in the token a
// withdrawal suspended, as a root-side re-admission is only noticed here. It
// takes the administration lock only when there is something to resume, and
// looks at the deny again under it, so that a withdrawal that won the race
// is never undone by a sign-in that began earlier.
func (a *Auth) resumeIronAtSignIn(ctx context.Context, subject string) {
	if a.webSearch.iron == nil {
		return
	}
	if held, err := a.webSearch.iron.Suspended(subject); err != nil || !held {
		return
	}
	a.accessMu.Lock()
	defer a.accessMu.Unlock()
	a.mu.Lock()
	denied := a.deniedLocked(subject)
	a.mu.Unlock()
	if !denied {
		_ = a.resumeIron(ctx, subject)
	}
}

// suspendRevokedIron suspends iron's hold on every person the broker no
// longer admits at all, which is how a person root revoked through site.json
// loses iron too: the broker's stop names nobody, so the gateway asks about
// each holder. A holder the broker still names (a listed team's leaver
// included, whose open sessions the team source leaves alone) is not
// touched. It reports ErrAccessUncertain when any holder could not be
// settled, so that root's apply asks again.
func (a *Auth) suspendRevokedIron(ctx context.Context) error {
	if a.webSearch.iron == nil || !a.webSearch.iron.Present() {
		return nil
	}
	broker, ok := a.accessBroker()
	if !ok {
		return errBrokerRead
	}
	holders, err := a.webSearch.iron.Holders()
	if err != nil {
		return ErrAccessUncertain
	}
	// A restore completing between the read and the suspension would be
	// undone, so admissions wait.
	a.accessMu.Lock()
	defer a.accessMu.Unlock()
	failed := false
	for _, who := range holders {
		page, err := broker.AccessRead(ctx, who)
		if err != nil || len(page.Rows) > 1 {
			failed = true
			continue
		}
		if page.Mode == "any" {
			continue
		}
		if len(page.Rows) == 0 || page.Rows[0].State == "withdrawn" {
			failed = a.suspendIron(ctx, who) != nil || failed
		}
	}
	if failed {
		return ErrAccessUncertain
	}
	return nil
}

// removeIronKey removes subject's own key of one service from iron's state.
func (a *Auth) removeIronKey(subject string, svc ironproxy.Service) {
	if err := a.webSearch.iron.RemoveOwn(context.Background(), subject, svc); err != nil {
		a.log.Warn("iron_keys", "outcome", "degraded", "reason", "iron_remove_failed", "service", svc.Name, "subject", subject)
	}
}

// webSearchRoute handles the person's search key route: reads go to their
// daemon unparsed, a save goes through iron when it runs, and a removal
// removes iron's side of the key after the daemon has removed its own.
func (a *Auth) webSearchRoute(w http.ResponseWriter, r *http.Request) {
	if !(r.Method == http.MethodGet || r.Method == http.MethodPost || r.Method == http.MethodDelete) || !a.exact(r, webSearchKeyPath) {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method != http.MethodGet {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	behind, down := a.ironMode()
	switch {
	case r.Method == http.MethodPost && down:
		safe(w, 503, "search_unavailable")
	case r.Method == http.MethodPost && behind:
		a.webSearchSave(w, r, s)
	case r.Method == http.MethodDelete && a.webSearch.iron != nil && a.webSearch.iron.Present():
		rec := &statusWriter{ResponseWriter: w}
		a.proxy(rec, r, s, false)
		if rec.status == http.StatusOK {
			a.removeIronKey(s.identity.Subject, ironproxy.Search)
		}
	default:
		a.proxy(w, r, s, false)
	}
}

// statusWriter remembers the status a proxied reply was written with.
type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	if w.status == 0 {
		w.status = code
	}
	w.ResponseWriter.WriteHeader(code)
}

func (w *statusWriter) Write(b []byte) (int, error) {
	if w.status == 0 {
		w.status = http.StatusOK
	}
	return w.ResponseWriter.Write(b)
}

func (w *statusWriter) Flush() {
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

// webSearchSave is POST {backend, key} while iron runs. The key is saved only
// after the person's daemon has tried it, as ever; what the person's daemon
// is given is the token, never the key.
func (a *Auth) webSearchSave(w http.ResponseWriter, r *http.Request, s session) {
	if r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 512 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	var body struct {
		Backend string `json:"backend"`
		Key     string `json:"key"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 513))
	dec.DisallowUnknownFields()
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || !settableSearchBackend(body.Backend) || !validSearchKey(body.Key) {
		safe(w, 400, "invalid_request")
		return
	}
	// A person's save outlives a browser that leaves, as the site key's does.
	ctx := context.WithoutCancel(r.Context())
	target := s.identity
	outcome := a.trialSearch(ctx, target, body.Backend, body.Key)
	if err := searchOutcomeError(outcome); err != nil {
		status, code := siteSearchKeyStatus(err)
		safe(w, status, code)
		return
	}
	token, err := a.webSearch.iron.Token(ctx, target.Subject)
	if err == nil {
		err = a.webSearch.iron.SetOwn(ctx, target.Subject, ironproxy.Search, body.Key)
	}
	if err != nil {
		a.log.Warn("web_search_key", "outcome", "failed", "reason", "iron_unavailable", "subject", target.Subject)
		safe(w, 503, "native_unavailable")
		return
	}
	gift, _ := json.Marshal(map[string]any{"schema_version": 1, "key": token, "backend": body.Backend, "suffix": body.Key[len(body.Key)-4:], "source": "own"})
	reply, err := a.postDaemon(ctx, target, searchDaemonPath, gift)
	var given struct {
		Outcome string `json:"outcome"`
	}
	if err != nil || json.Unmarshal(reply, &given) != nil || given.Outcome != "saved" {
		a.log.Warn("web_search_key", "outcome", "failed", "reason", "daemon_unavailable", "subject", target.Subject)
		safe(w, 503, "native_unavailable")
		return
	}
	a.log.Info("web_search_key", "outcome", "saved", "backend", body.Backend, "subject", target.Subject)
	// The reply is the person's key state, as their daemon gives it.
	state := r.Clone(ctx)
	state.Method, state.Body, state.ContentLength = http.MethodGet, http.NoBody, 0
	state.Header = state.Header.Clone()
	state.Header.Del("Content-Type")
	a.proxy(w, state, s, false)
}
