//go:build linux

package secrets

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// The companion's Microsoft holder (ADR 0042): the person's one Microsoft MCP
// slot run under the companion's UID, so the native cache and its key are out
// of the agents' reach. The person's relays reach it on the use socket; a
// guarded call (send, delete, share) waits in the holder's ledger until the
// person's decision arrives over the gateway-only control socket, which is
// the only way to Decide: nothing under the person's UID can reach it.
//
// Connections are held here only after a fresh sign-in into the companion
// (microsoft_signin_linux.go). The broker starts the use socket for a
// companion that holds one, and the person's daemon then points that
// connection's entries at it (`mcp-relay microsoft ... --held`). The use
// socket stays optional: a connection not moved keeps running in the
// person's daemon, not isolated.

const (
	// UseBase is the broker's root-owned parent of the per-person use
	// directories, each owned by the companion in the person's group (2750).
	UseBase = "/run/oh-egress"
	// MicrosoftFDName is the use socket's FileDescriptorName.
	MicrosoftFDName = "microsoft"
)

// MicrosoftSocketPath is the person's Microsoft use socket.
func MicrosoftSocketPath(person string) string {
	return filepath.Join(UseBase, person, "microsoft.sock")
}

// microsoftResolver builds the holder's bindings from companion state; the
// distinct-UID qualification may replace it with a synthetic connection.
var microsoftResolver = func(c Config, store *microsoftStore) msmcp.Resolver {
	if store == nil {
		return func(string) (msmcp.Binding, error) { return msmcp.Binding{}, ErrRefused }
	}
	return store.resolver()
}

// Pending calls wait at most this long, and at most this many at once.
const (
	approvalTTL = 5 * time.Minute
	maxPending  = 8
)

// Microsoft is the companion's slot and the ledger that decides its guarded
// calls.
type Microsoft struct {
	ledger *msmcp.Ledger
	slot   *msmcp.Server
	// store is nil when the companion's Microsoft state is unusable: then
	// nothing is held, signed in or resolved.
	store *microsoftStore
	microsoftSignInState
}

func newMicrosoft(ctx context.Context, c Config) *Microsoft {
	l := msmcp.NewLedger(approvalTTL, maxPending)
	store, err := newMicrosoftStore(c.State)
	if err != nil {
		store = nil
	}
	m := &Microsoft{ledger: l, store: store}
	m.ctx = ctx
	opt := msmcp.Options{Approve: l.Approve}
	if store != nil {
		opt.Starting, opt.Reaped = store.starting, store.reaped
	}
	m.slot = msmcp.NewServer(microsoftResolver(c, store), opt)
	return m
}

// serve runs the slot on the validated use listener for the pinned person.
func (m *Microsoft) serve(ctx context.Context, ln *net.UnixListener, c Config) error {
	if ValidateUseListener(c, ln) != nil {
		return ErrRefused
	}
	return m.slot.ServeHolder(ctx, ln, c.PersonUID)
}

// ValidateUseListener checks that the descriptor is a Unix stream socket
// bound at exactly the person's Microsoft use socket, in the broker's use
// directory as it should be: the directory the companion's in the person's
// group (2750, so the person can traverse but not replace a socket), the
// socket bound by root and in the person's group from that directory (0660;
// the unit sets no owner, since systemd's chown there could follow a link).
// Only the person's kernel UID is then admitted on it, by the slot.
func ValidateUseListener(c Config, ln *net.UnixListener) error {
	path := MicrosoftSocketPath(c.Person)
	if ln == nil || c.PersonUID <= 0 || c.UID <= 0 || ln.Addr().String() != path {
		return ErrRefused
	}
	raw, err := ln.SyscallConn()
	if err != nil {
		return ErrRefused
	}
	var name string
	var serr error
	if raw.Control(func(fd uintptr) {
		var sa unix.Sockaddr
		sa, serr = unix.Getsockname(int(fd))
		if u, ok := sa.(*unix.SockaddrUnix); ok {
			name = u.Name
		}
	}) != nil || serr != nil || name != path {
		return ErrRefused
	}
	var st unix.Stat_t
	if unix.Lstat(UseBase, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Uid != 0 || st.Mode&0022 != 0 {
		return ErrRefused
	}
	if unix.Lstat(filepath.Dir(path), &st) != nil || st.Mode != unix.S_IFDIR|unix.S_ISGID|0750 || int(st.Uid) != c.UID || int(st.Gid) != c.PersonUID {
		return ErrRefused
	}
	if unix.Lstat(path, &st) != nil || st.Mode != unix.S_IFSOCK|0660 || st.Uid != 0 || int(st.Gid) != c.PersonUID {
		return ErrRefused
	}
	return nil
}

// MicrosoftPending is one waiting guarded call as the gateway is told it:
// the exact call the slot would send, and the values an approval must
// repeat. It names no native path, environment or credential; Generation is
// a hash of the binding.
type MicrosoftPending struct {
	ID           string          `json:"id"`
	Account      string          `json:"account"`
	Generation   string          `json:"generation"`
	Conversation string          `json:"conversation"`
	Area         string          `json:"area"`
	Tool         string          `json:"tool"`
	Params       json.RawMessage `json:"params"`
	Digest       string          `json:"digest"`
	Expires      time.Time       `json:"expires"`
}

// MicrosoftPendingList is the control reply listing the waiting calls.
type MicrosoftPendingList struct {
	Version int                `json:"version"`
	Pending []MicrosoftPending `json:"pending"`
}

// MicrosoftDecision is the gateway's answer to one waiting call. An approval
// repeats the digest, generation and conversation the person was shown.
type MicrosoftDecision struct {
	ID           string `json:"id"`
	Digest       string `json:"digest"`
	Generation   string `json:"generation"`
	Conversation string `json:"conversation"`
	Approve      bool   `json:"approve"`
}

// Decision outcomes on the control wire.
const (
	DecisionDone    = "decided"
	DecisionRefused = "refused"
	DecisionExpired = "expired"
)

// ErrDecisionExpired is a decision that arrived after its call expired;
// ErrDecisionRefused one naming no pending call, a mismatched approval or a
// replay. In every case the call was not made.
var (
	ErrDecisionRefused = errors.New("approval refused")
	ErrDecisionExpired = errors.New("approval expired")
)

const (
	maxDecision = 4 << 10
	// maxPendingReply bounds the listing: every pending call with its
	// parameters at the ledger's bound (already HTML-escaped JSON, embedded
	// unchanged) plus its other fields.
	maxPendingReply = maxPending*(msmcp.MaxApprovalParams+16<<10) + 4<<10
)

func (m *Microsoft) pending(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet || r.URL.RawQuery != "" || r.ContentLength > 0 {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	list := MicrosoftPendingList{Version: 1, Pending: []MicrosoftPending{}}
	for _, p := range m.ledger.Pending() {
		list.Pending = append(list.Pending, MicrosoftPending{ID: p.ID, Account: p.Account, Generation: p.Generation, Conversation: p.Conversation, Area: p.Area, Tool: p.Tool, Params: p.Params, Digest: p.Digest, Expires: p.Expires.UTC()})
	}
	slices.SortFunc(list.Pending, func(a, b MicrosoftPending) int {
		if c := a.Expires.Compare(b.Expires); c != 0 {
			return c
		}
		return strings.Compare(a.ID, b.ID)
	})
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(list)
}

func (m *Microsoft) decide(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost || r.URL.RawQuery != "" {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		http.Error(w, "unsupported media type", http.StatusUnsupportedMediaType)
		return
	}
	d, err := decodeDecision(http.MaxBytesReader(w, r.Body, maxDecision))
	if err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	outcome, status := DecisionDone, http.StatusOK
	switch err := m.ledger.Decide(msmcp.Decision{ID: d.ID, Digest: d.Digest, Generation: d.Generation, Conversation: d.Conversation, Approve: d.Approve}); {
	case err == nil:
	case errors.Is(err, msmcp.ErrApprovalExpired):
		outcome, status = DecisionExpired, http.StatusConflict
	default:
		outcome, status = DecisionRefused, http.StatusConflict
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{"version": 1, "outcome": outcome})
}

// decodeDecision reads exactly one decision object with no unknown field.
func decodeDecision(r io.Reader) (MicrosoftDecision, error) {
	var d MicrosoftDecision
	dec := json.NewDecoder(r)
	dec.DisallowUnknownFields()
	if dec.Decode(&d) != nil || dec.More() || d.ID == "" || len(d.ID) > 64 || len(d.Digest) > 128 || len(d.Generation) > 128 || len(d.Conversation) > 128 {
		return MicrosoftDecision{}, ErrRefused
	}
	if _, err := dec.Token(); err != io.EOF {
		return MicrosoftDecision{}, ErrRefused
	}
	return d, nil
}
