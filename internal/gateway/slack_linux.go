//go:build linux

package gateway

import (
	"context"
	"encoding/json"
	jsonv2 "encoding/json/v2"
	"errors"
	"io"
	"net/http"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/slackgrant"
	"github.com/open-habitat/open-habitat/internal/slackread"
)

func (a *Auth) slackRoute(w http.ResponseWriter, r *http.Request) {
	a.slackRouteWith(w, r, nil)
}

// Only the app-origin session reaches this route. In contrast with the legacy
// search trial, auth.test runs here, not in the mapped user's daemon.
func (a *Auth) slackRouteWith(w http.ResponseWriter, r *http.Request, slack http.RoundTripper) {
	w.Header().Set("Cache-Control", "no-store")
	if !a.exact(r, slackread.SettingsPath) || (r.Method != http.MethodGet && r.Method != http.MethodPost && r.Method != http.MethodDelete) {
		safe(w, 400, "invalid_request")
		return
	}
	sess, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.Method == http.MethodGet {
		a.slackState(w, sess.identity.Subject)
		return
	}
	if denied := a.authorizeWrite(r, sess); denied != "" {
		safe(w, 403, denied)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 2048 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 2049))
	if err != nil || len(body) > 2048 {
		safe(w, 400, "invalid_request")
		return
	}
	var fields map[string]string
	if jsonv2.Unmarshal(body, &fields) != nil {
		safe(w, 400, "invalid_request")
		return
	}
	id := slackgrant.Identity{TeamID: fields["team_id"], UserID: fields["user_id"]}
	action, token := fields["action"], fields["token"]
	_, hasToken := fields["token"]
	switch {
	case r.Method == http.MethodDelete && len(fields) == 1 && integrationapps.ValidSlackWorkspaceID(id.TeamID):
	case r.Method == http.MethodPost && action == "verify" && len(fields) == 2 && hasToken:
	case r.Method == http.MethodPost && action == "save" && len(fields) == 4 && hasToken && id.Valid():
	default:
		safe(w, 400, "invalid_request")
		return
	}
	if !a.keys.IronPresent() || r.Method == http.MethodPost && !a.keys.IronReady() {
		safe(w, 503, "slack_unavailable")
		return
	}
	var scopes []string
	if r.Method == http.MethodPost {
		observed, refusal := slackgrant.VerifyPasted(r.Context(), token, slack)
		if refusal != nil {
			status := http.StatusUnprocessableEntity
			if refusal.Code == "slack_unavailable" {
				status = http.StatusServiceUnavailable
			}
			var details map[string]any
			if len(refusal.ExcessScopes) > 0 {
				details = map[string]any{"excess_scopes": refusal.ExcessScopes}
			}
			safeWithDetails(w, status, refusal.Code, details)
			return
		}
		if action == "verify" {
			slackJSON(w, map[string]any{"schema_version": 1, "verified": observed.Identity})
			return
		}
		if id != observed.Identity {
			safe(w, 409, "slack_identity_changed")
			return
		}
		scopes = observed.Scopes
	}

	// Recheck after the external probe and serialize against account removal.
	// A removal must not race a handoff into a recycled Unix account.
	a.accessMu.Lock()
	defer a.accessMu.Unlock()
	current, ok := a.authenticated(r)
	if !ok || current.identity != sess.identity {
		safe(w, 401, "authentication_required")
		return
	}
	ctx := context.WithoutCancel(r.Context())
	handoff := func(sentinel string) error {
		gift := slackread.Handoff{TeamID: id.TeamID}
		if sentinel != "" {
			gift.Binding = &slackread.Binding{Sentinel: sentinel, Scopes: scopes}
		}
		b, _ := json.Marshal(gift)
		reply, err := a.postDaemon(ctx, sess.identity, slackread.HandoffPath, b)
		var result struct {
			Outcome string `json:"outcome"`
		}
		if err != nil || json.Unmarshal(reply, &result) != nil || result.Outcome != "saved" {
			return errors.New("slack handoff unconfirmed")
		}
		return nil
	}
	if r.Method == http.MethodDelete {
		if a.keys.RemoveSlack(ctx, sess.identity.Subject, id.TeamID, func() error { return handoff("") }) != nil {
			safe(w, 503, "slack_cutoff_unconfirmed")
			return
		}
		a.slackState(w, sess.identity.Subject)
		return
	}
	err = a.keys.SetSlack(ctx, sess.identity.Subject, id, token, handoff)
	switch {
	case errors.Is(err, ironproxy.ErrSlackWorkspaceLimit), errors.Is(err, ironproxy.ErrSlackDifferentUser), errors.Is(err, ironproxy.ErrSlackDisconnectPending):
		safe(w, 409, err.Error())
	case err != nil:
		safe(w, 503, "slack_save_unconfirmed")
	default:
		a.slackState(w, sess.identity.Subject)
	}
}

func (a *Auth) slackState(w http.ResponseWriter, who string) {
	workspaces, err := a.keys.SlackWorkspaces(who)
	if err != nil {
		safe(w, 503, "slack_unavailable")
		return
	}
	slackJSON(w, map[string]any{"schema_version": 1, "available": a.keys.IronReady(), "workspaces": workspaces})
}

func slackJSON(w http.ResponseWriter, value any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(value)
}
