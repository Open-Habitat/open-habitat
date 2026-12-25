package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
	"io"
	"net/http"
)

func (a *Auth) resumeIronAtSignIn(ctx context.Context, who string) {
	a.keys.ResumeAtSignIn(ctx, who, &a.accessMu, func() bool {
		a.mu.Lock()
		defer a.mu.Unlock()
		return a.deniedLocked(who)
	})
}

// A root-side revocation names nobody to the gateway. Ask the broker about
// each token holder; a listed team's leaver is still named and stays alone.
func (a *Auth) suspendRevokedIron(ctx context.Context) error {
	if !a.keys.IronPresent() {
		return nil
	}
	broker, ok := a.accessBroker()
	if !ok {
		return errBrokerRead
	}
	err := a.keys.SuspendRevoked(ctx, &a.accessMu, func(ctx context.Context, who string) (bool, error) {
		page, err := broker.AccessRead(ctx, who)
		if err != nil || len(page.Rows) > 1 {
			return false, ErrAccessUncertain
		}
		return page.Mode != "any" && (len(page.Rows) == 0 || page.Rows[0].State == "withdrawn"), nil
	})
	if err != nil {
		return ErrAccessUncertain
	}
	return nil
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
	behind, down := a.keys.IronMode()
	switch {
	case r.Method == http.MethodPost && down:
		safe(w, 503, "search_unavailable")
	case r.Method == http.MethodPost && behind:
		a.webSearchSave(w, r, s)
	case r.Method == http.MethodDelete && a.keys.IronPresent():
		rec := &statusWriter{ResponseWriter: w}
		a.proxy(rec, r, s, false)
		if rec.status == http.StatusOK {
			a.keys.RemoveOwn(s.identity.Subject, ironproxy.Search)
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

func (w *statusWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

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
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || !sitekeys.SettableSearchBackend(body.Backend) || !sitekeys.ValidSearchKey(body.Key) {
		safe(w, 400, "invalid_request")
		return
	}
	// A person's save outlives a browser that leaves, as the site key's does.
	ctx := context.WithoutCancel(r.Context())
	target := s.identity
	if err := a.keys.SaveOwnSearch(ctx, a.keyPerson(target), body.Backend, body.Key); err != nil {
		var probeErr *sitekeys.Error
		if errors.As(err, &probeErr) && probeErr != sitekeys.ErrIronDown {
			status, code := siteSearchKeyStatus(err)
			safe(w, status, code)
			return
		}
		if errors.Is(err, sitekeys.ErrIronDown) {
			a.log.Warn("web_search_key", "outcome", "failed", "reason", "iron_unavailable", "subject", target.Subject)
			safe(w, 503, "native_unavailable")
			return
		}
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
