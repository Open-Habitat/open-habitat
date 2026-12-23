//go:build linux

package secrets

import (
	"encoding/json"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

// messagingControlRequest is the gateway's whole control vocabulary. Session
// is the gateway's opaque binding of one Settings session, never the cookie;
// it scopes pairing material and cancellation, not authority, which the
// gateway peer check already settled.
type messagingControlRequest struct {
	Session    string   `json:"session"`
	Generation string   `json:"generation,omitempty"`
	Chats      []string `json:"chats,omitempty"`
}

// MessagingControlReply is the companion's control answer. It carries no
// provider identity, native error or message text.
type MessagingControlReply struct {
	Version    int            `json:"version"`
	App        MessagingApp   `json:"app"`
	State      MessagingState `json:"state"`
	Generation string         `json:"generation,omitempty"`
	Chats      []SettingsChat `json:"chats,omitempty"`
	Pairing    string         `json:"pairing,omitempty"`
	ExpiresAt  *time.Time     `json:"expires_at,omitempty"`
}

const messagingControlPrefix = "/v1/messaging/"

func validSession(s string) bool {
	if len(s) != 64 {
		return false
	}
	for _, c := range s {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return false
		}
	}
	return true
}

func (h *MessagingHost) controlHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.ForceQuery {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		var req messagingControlRequest
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
		d.DisallowUnknownFields()
		if d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF || !validSession(req.Session) {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		rest := strings.TrimPrefix(r.URL.Path, messagingControlPrefix)
		if rest == "session-end" {
			if req.Generation != "" || req.Chats != nil {
				http.Error(w, "invalid request", http.StatusBadRequest)
				return
			}
			h.EndSession(req.Session)
			w.WriteHeader(http.StatusNoContent)
			return
		}
		app, op, ok := strings.Cut(rest, "/")
		if !ok || h.m.slot(MessagingApp(app)) == nil {
			http.NotFound(w, r)
			return
		}
		a := MessagingApp(app)
		if op != "select" && (req.Generation != "" || req.Chats != nil) {
			http.Error(w, "invalid request", http.StatusBadRequest)
			return
		}
		var err error
		switch op {
		case "status", "pairing":
		case "link":
			err = h.Begin(a, req.Session)
		case "cancel":
			h.Cancel(a, req.Session)
		case "select":
			err = h.Select(a, req.Generation, req.Chats)
		case "disconnect":
			err = h.Disconnect(a)
		default:
			http.NotFound(w, r)
			return
		}
		if err != nil {
			// A refused link or a stale selection changes nothing; the
			// caller re-reads status rather than assume a withdrawal.
			http.Error(w, "refused", http.StatusConflict)
			return
		}
		var session string
		if op == "link" || op == "pairing" {
			session = req.Session
		}
		view := h.Control(a, session)
		w.Header().Set("Cache-Control", "no-store")
		reply := MessagingControlReply{Version: 1, App: a, State: view.State, Generation: view.Generation, Chats: view.Chats, Pairing: view.Pairing}
		if view.Pairing != "" {
			reply.ExpiresAt = &view.Expires
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(reply)
	})
}

func listenMessagingUse(c Config) (*net.UnixListener, error) {
	return listenUse(c, messagingUseSocket(c.Person))
}

// listenUse creates one of the person's use sockets in the broker's use
// directory (companion-owned, the person's group, setgid 02750). Only a
// socket this companion left behind is replaced; anything else refuses.
func listenUse(c Config, path string) (*net.UnixListener, error) {
	var st unix.Stat_t
	if unix.Lstat(filepath.Dir(path), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != c.UID || int(st.Gid) != c.PersonUID || st.Mode&07777 != 02750 {
		return nil, ErrRefused
	}
	switch err := unix.Lstat(path, &st); {
	case err == unix.ENOENT:
	case err == nil && st.Mode&unix.S_IFMT == unix.S_IFSOCK && int(st.Uid) == c.UID:
		if unix.Unlink(path) != nil {
			return nil, ErrRefused
		}
	default:
		return nil, ErrRefused
	}
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	if err != nil {
		return nil, ErrRefused
	}
	ln.SetUnlinkOnClose(true)
	// The person's group may connect; the kernel peer check still admits
	// only the person's exact UID, and nobody else can traverse the directory.
	if os.Chmod(path, 0660) != nil || unix.Lstat(path, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFSOCK || int(st.Uid) != c.UID || int(st.Gid) != c.PersonUID || st.Mode&07777 != 0660 {
		ln.Close()
		return nil, ErrRefused
	}
	return ln, nil
}
