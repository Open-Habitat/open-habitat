package gateway

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// The person's approval of a guarded Microsoft call that their secrets
// companion holds (ADR 0042, contracts/v1/microsoft-approvals.schema.json).
// The companion admits decisions only from the gateway's kernel UID, so this
// is the one way a decision reaches it: from the person's own admitted
// session, with app Origin and CSRF, to the companion derived from that
// session's binding. Nothing in a request selects the person or companion.
//
// The companion lists every waiting call of the person; a relay, running as
// the person, names which conversation to ask in, which is presentation, not
// evidence. Every conversation of the person is theirs to answer in, so
// the session's own companion is the whole access check; the browser shows
// a call in the conversation it names.
const (
	microsoftApprovalsPath = "/api/v1/account/microsoft/approvals"
	microsoftDecidePath    = "/api/v1/account/microsoft/approvals/decide"
	maxMicrosoftDecideBody = 2 << 10
)

// microsoftApproval is one waiting call on the browser wire. Params carries
// the companion's bytes as a string, so the browser shows exactly what would
// be sent, a nested duplicate key included, rather than a re-parsed object.
type microsoftApproval struct {
	ID           string `json:"id"`
	Conversation string `json:"conversation"`
	Account      string `json:"account"`
	Area         string `json:"area"`
	Tool         string `json:"tool"`
	Params       string `json:"params"`
	Digest       string `json:"digest"`
	Generation   string `json:"generation"`
	Expires      string `json:"expires"`
}

type microsoftDecideRequest struct {
	ID           string `json:"id"`
	Digest       string `json:"digest"`
	Generation   string `json:"generation"`
	Conversation string `json:"conversation"`
	Decision     string `json:"decision"`
}

// companionRequest checks what every approval route shares: the exact path
// with no query, POST (so the browser sends Origin), an authenticated
// session with app Origin and CSRF, and a free slot. A refusal has already
// been written.
func (a *Auth) companionRequest(w http.ResponseWriter, r *http.Request, path string, slots chan struct{}) (session, func(), bool) {
	if !a.exact(r, path) || r.URL.RawPath != "" || r.URL.ForceQuery || r.URL.RawQuery != "" {
		safe(w, http.StatusBadRequest, "invalid_request")
		return session{}, nil, false
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		safe(w, http.StatusMethodNotAllowed, "method_not_allowed")
		return session{}, nil, false
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, http.StatusUnauthorized, "authentication_required")
		return session{}, nil, false
	}
	if code := a.authorizeWrite(r, s); code != "" {
		safe(w, http.StatusForbidden, code)
		return session{}, nil, false
	}
	// Leave the broker's shared authorization slots available for sign-in
	// and withdrawal. Reject excess traffic instead of queueing it.
	select {
	case slots <- struct{}{}:
		return s, func() { <-slots }, true
	default:
		safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
		return session{}, nil, false
	}
}

func (a *Auth) microsoftApprovals(read func(context.Context, string, int) ([]secrets.MicrosoftPending, error)) http.HandlerFunc {
	slots := make(chan struct{}, 2)
	return func(w http.ResponseWriter, r *http.Request) {
		if r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		s, release, ok := a.companionRequest(w, r, microsoftApprovalsPath, slots)
		if !ok {
			return
		}
		defer release()
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		before, ok := a.companionAuthorize(ctx, w, r, s)
		if !ok {
			return
		}
		pending, err := read(ctx, s.identity.Username, s.identity.UID)
		if err != nil {
			a.log.Warn("microsoft_approvals", "outcome", "failed", "reason", "companion_unavailable", "user", s.identity.Username)
			safe(w, http.StatusServiceUnavailable, "companion_unavailable")
			return
		}
		// A withdrawal or rebinding during the read must not show its calls.
		after, ok := a.companionAuthorize(ctx, w, r, s)
		if !ok {
			return
		}
		if before.Epoch != after.Epoch || before.Generation != after.Generation {
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		list := struct {
			Version   int                 `json:"schema_version"`
			Approvals []microsoftApproval `json:"approvals"`
		}{Version: 1, Approvals: make([]microsoftApproval, 0, len(pending))}
		for _, p := range pending {
			list.Approvals = append(list.Approvals, microsoftApproval{ID: p.ID, Conversation: p.Conversation, Account: p.Account, Area: p.Area, Tool: p.Tool, Params: string(p.Params), Digest: p.Digest, Generation: p.Generation, Expires: p.Expires.UTC().Format(time.RFC3339)})
		}
		writeJSON(w, list)
	}
}

func (a *Auth) microsoftDecide(decide func(context.Context, string, int, secrets.MicrosoftDecision) error) http.HandlerFunc {
	slots := make(chan struct{}, 2)
	return func(w http.ResponseWriter, r *http.Request) {
		s, release, ok := a.companionRequest(w, r, microsoftDecidePath, slots)
		if !ok {
			return
		}
		defer release()
		if r.Header.Get("Content-Type") != "application/json" {
			safe(w, http.StatusUnsupportedMediaType, "unsupported_media_type")
			return
		}
		req, err := decodeMicrosoftDecide(http.MaxBytesReader(w, r.Body, maxMicrosoftDecideBody))
		if err != nil {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		if _, ok := a.companionAuthorize(ctx, w, r, s); !ok {
			return
		}
		// Only the person's own session reaches this line; what the
		// companion approves is the call it holds under this id, and only if
		// the digest, generation and conversation are those it was shown with.
		err = decide(ctx, s.identity.Username, s.identity.UID, secrets.MicrosoftDecision{ID: req.ID, Digest: req.Digest, Generation: req.Generation, Conversation: req.Conversation, Approve: req.Decision == "allow"})
		outcome := "decided"
		switch {
		case err == nil:
		case errors.Is(err, secrets.ErrDecisionExpired):
			outcome = "expired"
		case errors.Is(err, secrets.ErrDecisionRefused):
			outcome = "refused"
		default:
			// Whether the companion took the decision is unknown: say so,
			// and let the next listing show whether the call still waits.
			a.log.Warn("microsoft_decision", "outcome", "failed", "reason", "companion_unavailable", "user", s.identity.Username)
			safe(w, http.StatusServiceUnavailable, "companion_unavailable")
			return
		}
		a.log.Info("microsoft_decision", "outcome", outcome, "decision", req.Decision, "user", s.identity.Username)
		writeJSON(w, map[string]any{"schema_version": 1, "outcome": outcome})
	}
}

// decodeMicrosoftDecide reads exactly one decideRequest with no unknown field.
func decodeMicrosoftDecide(r io.Reader) (microsoftDecideRequest, error) {
	b, err := io.ReadAll(r)
	if err != nil {
		return microsoftDecideRequest{}, err
	}
	var req microsoftDecideRequest
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&req) != nil {
		return microsoftDecideRequest{}, errInvalidDecide
	}
	if _, err := dec.Token(); err != io.EOF {
		return microsoftDecideRequest{}, errInvalidDecide
	}
	if !boundedField(req.ID, 64) || !boundedField(req.Digest, 128) || !boundedField(req.Generation, 128) || !boundedField(req.Conversation, 128) || req.Decision != "allow" && req.Decision != "deny" {
		return microsoftDecideRequest{}, errInvalidDecide
	}
	return req, nil
}

var errInvalidDecide = errors.New("invalid decision")

func boundedField(s string, max int) bool { return s != "" && len(s) <= max }
