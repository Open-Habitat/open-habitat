package gateway

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

// microsoftCompanionPrefix is the Settings control of Microsoft connections
// held in the person's secrets companion (ADR 0042,
// contracts/v1/microsoft-companion.schema.json). As with messaging, only the
// gateway reaches the companion's control listener, from the person's own
// admitted session with app Origin and CSRF, to the companion derived from
// that session's binding; the daemon, the agent and the use socket cannot.
const microsoftCompanionPrefix = "/api/v1/account/microsoft/companion/"

// microsoftCompanionSession binds a sign-in's code and cancellation to one
// Settings session without giving the companion the cookie or anything that
// authenticates. It differs from the messaging binding of the same session.
func microsoftCompanionSession(s session) string {
	sum := sha256.Sum256([]byte("open-habitat microsoft companion session\x00" + s.id))
	return hex.EncodeToString(sum[:])
}

type microsoftCompanionSignIn struct {
	State      string `json:"state"`
	Connection string `json:"connection,omitempty"`
	Level      string `json:"level,omitempty"`
	Reason     string `json:"reason,omitempty"`
	UserCode   string `json:"user_code,omitempty"`
	URI        string `json:"verification_uri,omitempty"`
	// ExpiresIn is the code's remaining lifetime, so the browser's countdown
	// does not depend on its own clock.
	ExpiresIn int `json:"expires_in,omitempty"`
}

type microsoftCompanionReply struct {
	SchemaVersion int                               `json:"schema_version"`
	Connections   []secrets.MicrosoftConnectionView `json:"connections"`
	SignIn        *microsoftCompanionSignIn         `json:"sign_in,omitempty"`
}

type microsoftCompanionBody struct {
	Connection string `json:"connection"`
	Level      string `json:"level,omitempty"`
}

type microsoftCompanionCaller func(context.Context, string, int, secrets.MicrosoftCall) (secrets.MicrosoftControlReply, error)

func (a *Auth) microsoftCompanion(call microsoftCompanionCaller) http.HandlerFunc {
	// Leave the broker's shared authorization slots for sign-in and
	// withdrawal, as the other companion routes do.
	slots := make(chan struct{}, 2)
	return func(w http.ResponseWriter, r *http.Request) {
		op := strings.TrimPrefix(r.URL.Path, microsoftCompanionPrefix)
		if !strings.HasPrefix(r.URL.Path, microsoftCompanionPrefix) || r.URL.RawPath != "" {
			safe(w, http.StatusNotFound, "not_found")
			return
		}
		if r.URL.ForceQuery || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		switch op {
		case "status", "cancel", "activate":
			if r.ContentLength != 0 {
				safe(w, http.StatusBadRequest, "invalid_request")
				return
			}
		case "signin", "disconnect":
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
		c := secrets.MicrosoftCall{Operation: op, Session: microsoftCompanionSession(s)}
		if op == "signin" || op == "disconnect" {
			if r.Header.Get("Content-Type") != "application/json" {
				safe(w, http.StatusUnsupportedMediaType, "unsupported_media_type")
				return
			}
			var body microsoftCompanionBody
			d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2<<10))
			d.DisallowUnknownFields()
			if d.Decode(&body) != nil || d.Decode(new(json.RawMessage)) != io.EOF || body.Connection == "" || (op == "signin") != (body.Level != "") {
				safe(w, http.StatusBadRequest, "invalid_request")
				return
			}
			c.Connection, c.Level = body.Connection, body.Level
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		budget := 30 * time.Second
		if op == "activate" {
			// The broker may start the control socket, stop the companion
			// and start the use socket, each behind the ledger lock.
			budget = 100 * time.Second
		}
		ctx, cancel := context.WithTimeout(r.Context(), budget)
		defer cancel()
		before, ok := a.companionAuthorize(ctx, w, r, s)
		if !ok {
			return
		}
		if op == "activate" {
			// The cutover's root step: the broker starts the person's use
			// socket for a companion that holds a connection. The request
			// names only the session's own subject; the reply that follows
			// is the companion's status, read with both sockets.
			started, err := a.broker.Exchange(ctx, BrokerRequest{Operation: "companion_use", ID: s.identity.Subject})
			if m, valid := brokerIdentity(s.identity.Subject, started); err != nil || !valid || m != s.identity {
				a.log.Warn("microsoft_companion", "outcome", "failed", "reason", "use_unavailable", "operation", op, "user", s.identity.Username)
				safe(w, http.StatusServiceUnavailable, "companion_unavailable")
				return
			}
			c.Operation = "status"
		}
		reply, err := call(ctx, s.identity.Username, s.identity.UID, c)
		if errors.Is(err, secrets.ErrMicrosoftRefused) {
			safe(w, http.StatusConflict, "microsoft_refused")
			return
		}
		if err != nil {
			a.log.Warn("microsoft_companion", "outcome", "failed", "reason", "companion_unavailable", "operation", op, "user", s.identity.Username)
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
		if op != "status" {
			a.log.Info("microsoft_companion", "outcome", "done", "operation", op, "user", s.identity.Username)
		}
		out := microsoftCompanionReply{SchemaVersion: 1, Connections: reply.Connections}
		if v := reply.SignIn; v != nil {
			out.SignIn = &microsoftCompanionSignIn{State: v.State, Connection: v.Connection, Level: v.Level, Reason: v.Reason}
			if v.State == secrets.SignInWaiting && v.ExpiresAt != nil {
				// The companion stamped the deadline with this host's clock.
				if left := int(math.Ceil(time.Until(*v.ExpiresAt).Seconds())); left > 0 {
					out.SignIn.UserCode, out.SignIn.URI, out.SignIn.ExpiresIn = v.UserCode, v.URI, left
				} else {
					out.SignIn.State, out.SignIn.Reason = secrets.SignInFailed, secrets.ReasonExpired
				}
			}
		}
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, out)
	}
}
