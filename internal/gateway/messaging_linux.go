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

// messagingPrefix is the Settings control of linked messaging devices (ADR
// 0043). The gateway alone reaches the companion's control listener; the
// daemon, the agent and the use plane cannot.
const messagingPrefix = "/api/v1/account/messaging/"

// messagingSession binds a link attempt's pairing material and cancellation
// to one Settings session without giving the companion the cookie or any
// value that authenticates.
func messagingSession(s session) string {
	sum := sha256.Sum256([]byte("open-habitat messaging session\x00" + s.id))
	return hex.EncodeToString(sum[:])
}

// messagingPairing carries the code's remaining lifetime rather than an
// instant, so the browser's countdown does not depend on its own clock.
type messagingPairing struct {
	URI       string `json:"uri"`
	ExpiresIn int    `json:"expires_in"`
}

type messagingSettingsReply struct {
	SchemaVersion int                    `json:"schema_version"`
	App           secrets.MessagingApp   `json:"app"`
	State         secrets.MessagingState `json:"state"`
	Generation    string                 `json:"generation,omitempty"`
	Chats         []secrets.SettingsChat `json:"chats"`
	Pairing       *messagingPairing      `json:"pairing,omitempty"`
}

type messagingSelection struct {
	Generation string   `json:"generation"`
	Chats      []string `json:"chats"`
}

type messagingCaller func(context.Context, string, int, secrets.MessagingCall) (secrets.MessagingControlReply, error)

func (a *Auth) messagingSettings(call messagingCaller) http.HandlerFunc {
	// Bound calls before reaching the broker. Keep polling out of the
	// controls' slots so a slow Settings read cannot block disconnect.
	controls, status := make(chan struct{}, 2), make(chan struct{}, 2)
	return func(w http.ResponseWriter, r *http.Request) {
		app, op, ok := strings.Cut(strings.TrimPrefix(r.URL.Path, messagingPrefix), "/")
		if !strings.HasPrefix(r.URL.Path, messagingPrefix) || app != string(secrets.Signal) && app != string(secrets.WhatsApp) || r.URL.RawPath != "" || !ok {
			safe(w, http.StatusNotFound, "not_found")
			return
		}
		if r.URL.ForceQuery || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 {
			safe(w, http.StatusBadRequest, "invalid_request")
			return
		}
		switch op {
		case "status", "link", "pairing", "cancel", "disconnect":
			if r.ContentLength != 0 {
				safe(w, http.StatusBadRequest, "invalid_request")
				return
			}
		case "select":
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
		c := secrets.MessagingCall{App: secrets.MessagingApp(app), Operation: op, Session: messagingSession(s)}
		if op == "select" {
			var sel messagingSelection
			d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
			d.DisallowUnknownFields()
			if d.Decode(&sel) != nil || d.Decode(new(json.RawMessage)) != io.EOF || sel.Chats == nil {
				safe(w, http.StatusBadRequest, "invalid_request")
				return
			}
			c.Generation, c.Chats = sel.Generation, sel.Chats
		}
		slots := controls
		if op == "status" {
			slots = status
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			safe(w, http.StatusServiceUnavailable, "temporarily_unavailable")
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		before, ok := a.companionAuthorize(ctx, w, r, s)
		if !ok {
			return
		}
		reply, err := call(ctx, s.identity.Username, s.identity.UID, c)
		if errors.Is(err, secrets.ErrMessagingRefused) {
			// Nothing changed: a stale view or a replaced link. Settings
			// re-reads status instead of showing a withdrawal that did not
			// happen.
			safe(w, http.StatusConflict, "messaging_refused")
			return
		}
		if err != nil {
			a.log.Warn("messaging_settings", "outcome", "failed", "reason", "companion_unavailable", "operation", op, "user", s.identity.Username)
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
		out := messagingSettingsReply{SchemaVersion: 1, App: reply.App, State: reply.State, Generation: reply.Generation, Chats: reply.Chats}
		if (op == "link" || op == "pairing") && reply.Pairing != "" && reply.ExpiresAt != nil {
			// The companion stamped the deadline with this host's real clock.
			if left := int(math.Ceil(time.Until(*reply.ExpiresAt).Seconds())); left > 0 {
				out.Pairing = &messagingPairing{URI: reply.Pairing, ExpiresIn: left}
			}
		}
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, out)
	}
}
