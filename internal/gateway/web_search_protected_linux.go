package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/egress"
	"github.com/open-habitat/open-habitat/internal/secrets"
)

// The person's Brave Search key in protected storage (ADR 0042,
// contracts/v1/web-search-protected.schema.json, experimental). Settings
// and the trusted CLI write the key to the person's secrets companion,
// which keeps it and serves it only through its proxy; nothing reads it
// back. Once the companion holds a key, the person's daemon replaces the
// home key file with the route's sentinel, so the search extension keeps
// its native configuration and never holds the key. Disconnect lets the
// companion drop the key first and only then removes the sentinel. As with
// the other companion routes, only the gateway reaches the control
// listener, from the person's own admitted session, to the companion
// derived from that session's binding.
const (
	webSearchProtectedPrefix  = "/api/v1/account/web-search/protected/"
	searchProtectedDaemonPath = "/internal/v1/web-search/protected"
	braveSearchRoute          = "brave-search"
)

// validProtectedKey is a search key that is not the route's sentinel.
func validProtectedKey(key string) bool {
	return validSearchKey(key) && key != egress.BraveSearchSentinel
}

type egressCaller func(ctx context.Context, person string, personUID int, route, op, key string) (secrets.EgressState, error)

func (a *Auth) egressCall() egressCaller {
	if a.egressFixture != nil {
		return a.egressFixture
	}
	return secrets.CallEgressControl
}

// protectedLock serializes one person's protected-search operations across
// Settings and the CLI, so a disconnect's sentinel removal can never land
// after a concurrent write has stored a new key. Callers take it before
// their authorization check, so a request that waited is checked afresh.
func (a *Auth) protectedLock(person string) func() {
	v, _ := a.protectedLocks.LoadOrStore(person, &sync.Mutex{})
	mu := v.(*sync.Mutex)
	mu.Lock()
	return mu.Unlock
}

// protectedSearch runs one operation and the home sentinel step it needs,
// in the order that keeps the home protected whenever the companion may
// hold a key: a write puts the sentinel in place before the companion
// receives the key, and a disconnect removes it only once the companion
// reports it holds none. A failed or uncertain write leaves the sentinel,
// which Settings offers to remove. It returns the companion's state or a
// contract error code. The key is used only for the companion call. The
// caller holds protectedLock.
func (a *Auth) protectedSearch(ctx context.Context, m Identity, op, key string) (secrets.EgressState, string) {
	if op == "key" && a.searchSentinel(ctx, m, true) != nil {
		return "", "native_unavailable"
	}
	state, err := a.egressCall()(ctx, m.Username, m.UID, braveSearchRoute, op, key)
	if err != nil {
		return "", "companion_unavailable"
	}
	switch {
	case op == "key" && state == secrets.EgressAbsent:
		// The companion said it holds nothing after a write.
		return "", "companion_unavailable"
	case op == "disconnect" && state == secrets.EgressAbsent:
		if a.searchSentinel(ctx, m, false) != nil {
			return "", "native_unavailable"
		}
	case op == "disconnect":
		return "", "companion_unavailable"
	}
	return state, ""
}

// searchSentinel asks the person's own daemon to write (on) or remove (off)
// the sentinel in the home key file. The request carries no key.
func (a *Auth) searchSentinel(ctx context.Context, m Identity, on bool) error {
	if a.sentinelSeam != nil {
		return a.sentinelSeam(ctx, m, on)
	}
	body, _ := json.Marshal(map[string]any{"schema_version": 1, "protected": on})
	status, reply, err := a.daemonSend(ctx, m, http.MethodPost, searchProtectedDaemonPath, body)
	if err != nil || status != http.StatusOK {
		return errors.New("daemon refused the sentinel")
	}
	var out struct {
		SchemaVersion int    `json:"schema_version"`
		Outcome       string `json:"outcome"`
	}
	if json.Unmarshal(reply, &out) != nil || out.SchemaVersion != 1 || (on && out.Outcome != "written") || (!on && out.Outcome != "removed" && out.Outcome != "absent") {
		return errors.New("daemon reply unreadable")
	}
	return nil
}

func (a *Auth) webSearchProtected() http.HandlerFunc {
	// Leave the broker's shared authorization slots for sign-in and
	// withdrawal, as the other companion routes do.
	slots := make(chan struct{}, 2)
	return func(w http.ResponseWriter, r *http.Request) {
		op := strings.TrimPrefix(r.URL.Path, webSearchProtectedPrefix)
		if !strings.HasPrefix(r.URL.Path, webSearchProtectedPrefix) || r.URL.RawPath != "" {
			safe(w, http.StatusNotFound, "not_found")
			return
		}
		if r.URL.ForceQuery || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		switch op {
		case "status", "disconnect":
			if r.ContentLength != 0 {
				safe(w, http.StatusBadRequest, "invalid_request")
				return
			}
		case "key":
		default:
			safe(w, http.StatusNotFound, "not_found")
			return
		}
		if !a.exact(r, r.URL.Path) {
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
		var body struct {
			Key string `json:"key"`
		}
		if op == "key" {
			if r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
				safe(w, http.StatusUnsupportedMediaType, "unsupported_media_type")
				return
			}
			d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10))
			d.DisallowUnknownFields()
			if d.Decode(&body) != nil || d.Decode(new(json.RawMessage)) != io.EOF || !validProtectedKey(body.Key) {
				safe(w, http.StatusBadRequest, "invalid_request")
				return
			}
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		// A key replacement stops and reaps the serving proxy before the
		// new one starts.
		defer a.protectedLock(s.identity.Username)()
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
		defer cancel()
		before, ok := a.companionAuthorize(ctx, w, r, s)
		if !ok {
			return
		}
		state, code := a.protectedSearch(ctx, s.identity, op, body.Key)
		if code != "" {
			a.log.Warn("web_search_protected", "outcome", "failed", "reason", code, "operation", op, "user", s.identity.Username)
			safe(w, http.StatusServiceUnavailable, code)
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
		if op != "status" {
			a.log.Info("web_search_protected", "outcome", "done", "operation", op, "user", s.identity.Username)
		}
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, map[string]any{"schema_version": 1, "state": state})
	}
}
