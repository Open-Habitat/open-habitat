package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
	"io"
	"net/http"
	"time"
)

const modelKeyDaemonPath = sitekeys.OwnModelPath

func validModelKey(provider, key string) bool {
	return providerregistry.ValidKey(provider, key)
}

// modelKeyRoute is the person's provider key routes while iron serves keys:
// a save is filed with iron and the daemon is given the token; a removal
// removes iron's side after the daemon removed Pi's. It reports whether it
// answered; everything else goes to the daemon as ever.
func (a *Auth) modelKeyRoute(w http.ResponseWriter, r *http.Request, s session) bool {
	if !a.keys.IronPresent() {
		return false
	}
	switch r.Method {
	case http.MethodPost:
		behind, _ := a.keys.IronMode()
		if !behind {
			a.log.Warn("pi_key", "outcome", "refused", "reason", "key_proxy_unavailable", "subject", s.identity.Subject)
			safe(w, 503, "native_unavailable")
			return true
		}
		a.modelKeySave(w, r, s)
		return true
	case http.MethodDelete:
		provider := r.URL.Path[len(piCredentialsPath)+1:]
		svc, ok := ironproxy.ModelService(provider)
		if !ok {
			return false
		}
		rec := &statusWriter{ResponseWriter: w}
		a.proxy(rec, r, s, false)
		if rec.status == http.StatusOK {
			a.keys.RemoveOwn(s.identity.Subject, svc)
		}
		return true
	}
	return false
}

// modelKeySave is POST {provider, key} while iron runs.
func (a *Auth) modelKeySave(w http.ResponseWriter, r *http.Request, s session) {
	if r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 512 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	var body struct {
		Provider string `json:"provider"`
		Key      string `json:"key"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 513))
	dec.DisallowUnknownFields()
	if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || !validModelKey(body.Provider, body.Key) {
		safe(w, 400, "invalid_request")
		return
	}
	if off := a.aiLimits().Off(body.Provider, true); off != "" {
		a.log.Info("pi_key", "outcome", "refused", "reason", siterules.CapabilityOff, "subject", s.identity.Subject)
		safe(w, 409, siterules.CapabilityOff)
		return
	}
	svc, _ := ironproxy.ModelService(body.Provider)
	// A person's save outlives a browser that leaves.
	ctx := context.WithoutCancel(r.Context())
	target := s.identity
	outcome, err := a.keys.SaveOwnModel(ctx, a.keyPerson(target), svc, body.Key, "")
	if errors.Is(err, ironproxy.ErrProviderConflict) {
		safe(w, 409, "provider_conflict")
		return
	}
	if err != nil || outcome != "saved" {
		a.log.Warn("pi_key", "outcome", "failed", "reason", "key_write_unavailable", "subject", target.Subject)
		safe(w, 503, "native_unavailable")
		return
	}
	a.log.Info("pi_key", "outcome", "saved", "provider", body.Provider, "subject", target.Subject)
	// The person's other keys that Pi still holds as they are move behind iron
	// with this one. A move that fails is reported as such and tried again at
	// the next save; it does not undo this one.
	moveCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if _, err := a.keys.MoveOwnModels(moveCtx, a.keyPerson(target), false, a.modelKeyGuard(""), a.keyRoute); err != nil {
		a.log.Warn("pi_key", "outcome", "degraded", "reason", "move_failed", "subject", target.Subject)
	}
	// The reply is the person's key state, as their daemon gives it.
	state := r.Clone(ctx)
	state.Method, state.Body, state.ContentLength = http.MethodGet, http.NoBody, 0
	state.Header = state.Header.Clone()
	state.Header.Del("Content-Type")
	a.proxy(w, state, s, false)
}

// moveKeysControl is root's admin ai-key move: one joined person's keys
// behind iron, the explicit form of what a save does. A dry run reads, as the
// person's daemon is asked for each key, and writes nothing.
func (a *Auth) moveKeysControl(ctx context.Context, subject string, dry bool) ([]byte, error) {
	if behind, down := a.keys.IronMode(); down {
		return nil, sitekeys.ErrIronDown
	} else if !behind {
		return nil, sitekeys.ErrIronAbsent
	}
	target, definite, err := a.personRoute(ctx, subject)
	if err != nil {
		if definite {
			return nil, err
		}
		return json.Marshal(map[string]any{"subject": subject, "outcome": "not_reached", "moved": []string{}})
	}
	moved, err := a.keys.MoveOwnModels(ctx, a.keyPerson(target), dry, a.modelKeyGuard(""), a.keyRoute)
	outcome := "moved"
	if err != nil {
		outcome = "incomplete"
	}
	if dry {
		if err != nil {
			outcome = "not_reached"
		} else {
			outcome = "checked"
		}
	} else {
		a.log.Info("pi_key_move", "outcome", outcome, "subject", subject, "moved", len(moved))
	}
	return json.Marshal(map[string]any{"subject": subject, "outcome": outcome, "moved": moved})
}
