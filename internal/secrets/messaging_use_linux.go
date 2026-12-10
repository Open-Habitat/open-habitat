//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
)

const messagingUsePath = "/v1/messaging/use"

func messagingUseSocket(person string) string {
	return filepath.Join("/run/oh-egress", person, "messaging.sock")
}

// ServeMessagingUse is deliberately separate from Serve: it never mounts the
// control handler, and kernel peer UID, not body fields, supplies authority.
// The listener must be created by the companion in the broker's use directory.
func ServeMessagingUse(ctx context.Context, ln *net.UnixListener, c Config, m *Messaging) error {
	if m == nil || !accountName(c.Person) || c.UID <= 0 || os.Geteuid() != c.UID || c.PersonUID < 1000 || c.PersonUID > 60000 || c.PersonUID == c.GatewayUID || c.PersonUID == c.UID || ln == nil || ln.Addr().String() != messagingUseSocket(c.Person) {
		return ErrRefused
	}
	return servePeer(ctx, ln, c.PersonUID, m.useHandler())
}

type messagingUseRequest struct {
	App       MessagingApp `json:"app"`
	Operation string       `json:"operation"`
	Handle    string       `json:"handle,omitempty"`
	Text      string       `json:"text,omitempty"`
}

type messagingUseReply struct {
	Chats    *[]SelectedChat    `json:"chats,omitempty"`
	Messages *[]ExternalMessage `json:"messages,omitempty"`
	Outcome  MessageOutcome     `json:"outcome,omitempty"`
}

func (m *Messaging) useHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.URL.Path != messagingUsePath || r.URL.RawPath != "" {
			http.NotFound(w, r)
			return
		}
		if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.ForceQuery {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		var req messagingUseRequest
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32<<10))
		d.DisallowUnknownFields()
		if d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF || m.slot(req.App) == nil {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		var reply messagingUseReply
		switch {
		case req.Operation == "list_chats" && req.Handle == "" && req.Text == "":
			chats := m.List(req.App)
			reply.Chats = &chats
		case req.Operation == "read_chat" && req.Text == "":
			messages, err := m.Read(req.App, req.Handle)
			if err != nil {
				http.Error(w, "chat unavailable", http.StatusNotFound)
				return
			}
			reply.Messages = &messages
		case req.Operation == "send_message":
			reply.Outcome = m.Send(r.Context(), req.App, req.Handle, req.Text)
		default:
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(reply)
	})
}
