package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"

	"github.com/open-habitat/open-habitat/internal/invitation"
)

const invitesPath = accessPath + "/invites"

// Only the gateway can attest to the browser session's current role. The
// broker enforces operator opt-in, admission and single-use redemption.
type InviteBroker interface {
	Invites(ctx context.Context, actor, operation string, request *invitation.Request) (invitation.Reply, error)
}

var ErrInviteFull = errors.New("the invite list is full")

func (a *Auth) invitesHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.exact(r, r.URL.Path) {
		safe(w, 400, "invalid_request")
		return
	}
	actor := s.identity.Subject
	if !a.isAdministrator(actor) {
		safe(w, 403, "admin_required")
		return
	}
	var op string
	var req *invitation.Request
	switch r.URL.Path {
	case invitesPath:
		if r.Method != http.MethodGet {
			safe(w, 405, "method_not_allowed")
			return
		}
		op = invitation.List
	case invitesPath + "/mint", invitesPath + "/revoke":
		if r.Method != http.MethodPost {
			safe(w, 405, "method_not_allowed")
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
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if r.URL.Path == invitesPath+"/mint" {
			var body struct {
				Note          string `json:"note"`
				Administrator *bool  `json:"administrator"`
			}
			if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || body.Administrator == nil {
				safe(w, 400, "invalid_request")
				return
			}
			note := strings.TrimSpace(body.Note)
			if !invitation.ValidNote(note) {
				safe(w, 400, "invalid_request")
				return
			}
			op, req = invitation.Mint, &invitation.Request{Note: note, Administrator: *body.Administrator}
		} else {
			var body struct {
				ID string `json:"id"`
			}
			if dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF || !invitation.ValidID(body.ID) {
				safe(w, 400, "invalid_request")
				return
			}
			op, req = invitation.Revoke, &invitation.Request{ID: body.ID}
		}
	default:
		safe(w, 404, "not_found")
		return
	}
	broker, ok := a.broker.(InviteBroker)
	if !ok {
		safe(w, 503, "broker_unavailable")
		return
	}
	a.accessMu.Lock()
	defer a.accessMu.Unlock()
	if !a.isAdministrator(actor) {
		safe(w, 403, "admin_required")
		return
	}
	out, err := broker.Invites(r.Context(), actor, op, req)
	if err != nil {
		var grant GrantFailure
		switch {
		case errors.Is(err, ErrInviteFull):
			safe(w, 409, "invite_full")
		case errors.As(err, &grant):
			grantFailure(w, err)
		default:
			status, code := accessReason(err)
			safe(w, status, code)
		}
		return
	}
	type row struct {
		ID            string `json:"id"`
		Note          string `json:"note,omitempty"`
		Administrator bool   `json:"administrator"`
		CreatedBy     string `json:"created_by,omitempty"`
		Expires       string `json:"expires_at"`
		State         string `json:"state"`
	}
	rows := make([]row, 0, len(out.Rows))
	a.mu.Lock()
	for _, x := range out.Rows {
		rows = append(rows, row{x.ID, x.Note, x.Administrator, a.people[x.Actor].Name, x.Expires, x.State})
	}
	a.mu.Unlock()
	if op != invitation.List {
		a.log.Info("sign_in_invite", "operation", op, "outcome", "accepted")
	}
	if op == invitation.Mint {
		writeJSON(w, map[string]any{"schema_version": 1, "invite": rows[0], "link": a.cfg.Origin + "/setup#" + out.Secret})
	} else {
		writeJSON(w, map[string]any{"schema_version": 1, "enabled": out.Enabled, "invites": rows})
	}
}
