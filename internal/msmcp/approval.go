package msmcp

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"sync"
	"time"
	"unicode"
)

// Approval is one Guarded call exactly as the slot would send it to the
// native server. Params are the re-encoded tools/call parameters the area
// filter judged: the bytes that are approved are the bytes that run, so any
// attached content carried in them is approved with the call.
type Approval struct {
	Account string
	// Key is the account's binding key when the call was asked; it names
	// the connection generation the approval is for.
	Key    string
	Area   string
	Tool   string
	Params json.RawMessage
	// Conversation is the asking relay's routing claim (Hello), empty when
	// it named none. It says where to ask, not that anyone agreed.
	Conversation string
}

// MaxApprovalParams bounds the parameters of one call put to the person, as
// re-encoded: a holder lists every pending call with them.
const MaxApprovalParams = 4 << 20

// Errors of a guarded call's approval. Only Ledger.Await's nil lets a call
// run; every error leaves it unmade.
var (
	ErrApprovalDenied    = errors.New("approval denied")
	ErrApprovalExpired   = errors.New("approval expired")
	ErrApprovalCancelled = errors.New("approval cancelled")
	ErrApprovalBusy      = errors.New("too many approvals pending")
	// ErrApprovalRefused answers a decision that names no pending call, or
	// one that does not match it; it is also what a replay gets.
	ErrApprovalRefused = errors.New("approval refused")
)

// Pending is what a person is shown for one waiting call. It is a copy:
// nothing a reader does with it changes the call that runs.
type Pending struct {
	ID           string
	Account      string
	Generation   string
	Conversation string
	Area         string
	Tool         string
	Params       json.RawMessage
	Digest       string
	Expires      time.Time
}

// Decision is one answer to a pending call. An approval must repeat the
// call's digest, generation and conversation as they were shown; a denial
// needs only the ID, since refusing is always safe.
type Decision struct {
	ID           string
	Digest       string
	Generation   string
	Conversation string
	Approve      bool
}

type pendingCall struct {
	Pending
	done   chan error // buffered; receives the single outcome
	closed bool
}

// Ledger holds the guarded calls waiting for the person's approval, for a
// holder that runs the slot outside the person's UID (ADR 0042). A call is
// asked once, decided at most once and runs at most once: the first decision
// removes it, so a repeated or replayed approval names nothing. Decisions
// come only from the holder's gateway control route; nothing under the
// person's UID can reach Decide. Generation change, the asking client
// leaving, denial and expiry all end the wait with the call unmade.
type Ledger struct {
	ttl time.Duration
	max int
	now func() time.Time

	mu      sync.Mutex
	pending map[string]*pendingCall
}

// NewLedger keeps each call pending for at most ttl, and at most max calls
// at once; a further call is refused rather than queued.
func NewLedger(ttl time.Duration, max int) *Ledger {
	if ttl <= 0 {
		ttl = 5 * time.Minute
	}
	if max <= 0 {
		max = 8
	}
	return &Ledger{ttl: ttl, max: max, now: time.Now, pending: map[string]*pendingCall{}}
}

// Generation is the shown form of a binding key: it changes exactly when
// the key does and reveals nothing of the native configuration in it.
func Generation(key string) string {
	sum := sha256.Sum256([]byte("open-habitat microsoft generation\x00" + key))
	return hex.EncodeToString(sum[:16])
}

// Digest binds the account, generation, conversation, area, tool and exact
// parameter bytes. Each field is length-prefixed so no two calls share one.
func Digest(conversation string, a Approval) string {
	h := sha256.New()
	for _, f := range []string{"open-habitat microsoft approval v1", a.Account, Generation(a.Key), conversation, a.Area, a.Tool, string(a.Params)} {
		var n [8]byte
		binary.BigEndian.PutUint64(n[:], uint64(len(f)))
		h.Write(n[:])
		h.Write([]byte(f))
	}
	return hex.EncodeToString(h.Sum(nil))
}

// conversationID is a routing value, not proof of anything; it is bounded
// and printable so it can be shown and compared.
func conversationID(s string) bool {
	if s == "" || len(s) > 128 {
		return false
	}
	for _, r := range s {
		if r > unicode.MaxASCII || !unicode.IsPrint(r) || r == ' ' {
			return false
		}
	}
	return true
}

// Await puts a to the person in conversation and waits for the decision.
// It returns nil only for an approval of exactly this call; the caller then
// sends a's Params once and never again.
func (l *Ledger) Await(ctx context.Context, conversation string, a Approval) error {
	if !conversationID(conversation) || a.Account == "" || a.Key == "" || a.Tool == "" || len(a.Params) > MaxApprovalParams || !json.Valid(a.Params) {
		return ErrApprovalRefused
	}
	var raw [16]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return ErrApprovalRefused
	}
	p := &pendingCall{Pending: Pending{
		ID:           base64.RawURLEncoding.EncodeToString(raw[:]),
		Account:      a.Account,
		Generation:   Generation(a.Key),
		Conversation: conversation,
		Area:         a.Area,
		Tool:         a.Tool,
		Params:       append(json.RawMessage(nil), a.Params...),
		Digest:       Digest(conversation, a),
		Expires:      l.now().Add(l.ttl),
	}, done: make(chan error, 1)}
	l.mu.Lock()
	if len(l.pending) >= l.max {
		l.mu.Unlock()
		return ErrApprovalBusy
	}
	l.pending[p.ID] = p
	l.mu.Unlock()

	timer := time.NewTimer(l.ttl)
	defer timer.Stop()
	select {
	case err := <-p.done:
		return err
	case <-ctx.Done():
		l.end(p, ErrApprovalCancelled)
	case <-timer.C:
		l.end(p, ErrApprovalExpired)
	}
	// A decision may have won the race; whichever ended it first is the
	// outcome, and only that one.
	return <-p.done
}

// Approve is Options.Approve for a holder: it asks in the conversation the
// relay named, and refuses a call whose relay named none.
func (l *Ledger) Approve(ctx context.Context, a Approval) error {
	return l.Await(ctx, a.Conversation, a)
}

// end settles p once with err, if nothing settled it before.
func (l *Ledger) end(p *pendingCall, err error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.settleLocked(p, err)
}

func (l *Ledger) settleLocked(p *pendingCall, err error) {
	if p.closed {
		return
	}
	p.closed = true
	delete(l.pending, p.ID)
	p.done <- err
}

// Pending lists the waiting calls in no particular order. A call past its
// expiry is not listed even if its waiter has not yet noticed.
func (l *Ledger) Pending() []Pending {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	out := make([]Pending, 0, len(l.pending))
	for _, p := range l.pending {
		if !now.Before(p.Expires) {
			continue
		}
		c := p.Pending
		c.Params = append(json.RawMessage(nil), p.Params...)
		out = append(out, c)
	}
	return out
}

// Decide answers one pending call. An approval whose digest, generation or
// conversation differs from the pending call's ends that call unmade: what
// the person saw is not what would run, so they are asked again instead.
func (l *Ledger) Decide(d Decision) error {
	l.mu.Lock()
	defer l.mu.Unlock()
	p := l.pending[d.ID]
	if p == nil || d.ID == "" {
		return ErrApprovalRefused
	}
	if !l.now().Before(p.Expires) {
		l.settleLocked(p, ErrApprovalExpired)
		return ErrApprovalExpired
	}
	if !d.Approve {
		l.settleLocked(p, ErrApprovalDenied)
		return nil
	}
	if !equal(d.Digest, p.Digest) || !equal(d.Generation, p.Generation) || !equal(d.Conversation, p.Conversation) {
		l.settleLocked(p, ErrApprovalRefused)
		return ErrApprovalRefused
	}
	l.settleLocked(p, nil)
	return nil
}

// Fence ends every pending call of account unmade: its connection is being
// switched, replaced or disconnected, and an approval given for the old one
// must not run under the new. It reaches only calls still waiting; a call
// already approved is held back by the slot's Pause around the change
// (Options.Approve).
func (l *Ledger) Fence(account string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, p := range l.pending {
		if p.Account == account {
			l.settleLocked(p, ErrApprovalCancelled)
		}
	}
}

func equal(a, b string) bool {
	return len(a) == len(b) && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}
