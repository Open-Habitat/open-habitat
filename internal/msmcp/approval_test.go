package msmcp

import (
	"context"
	"encoding/json"
	"errors"
	"sync"
	"testing"
	"time"
)

func sampleApproval() Approval {
	return Approval{Account: "a@example.test", Key: "a@example.test\x00full", Area: "mail", Tool: "send-mail", Params: json.RawMessage(`{"arguments":{"body":"hi"},"name":"send-mail"}`)}
}

// waitPending returns the ledger's one pending call once it is there.
func waitPending(t *testing.T, l *Ledger) Pending {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for {
		if p := l.Pending(); len(p) == 1 {
			return p[0]
		}
		if time.Now().After(deadline) {
			t.Fatal("no pending call")
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func awaitAsync(l *Ledger, ctx context.Context, conversation string, a Approval) <-chan error {
	out := make(chan error, 1)
	go func() { out <- l.Await(ctx, conversation, a) }()
	return out
}

func approveOf(p Pending) Decision {
	return Decision{ID: p.ID, Digest: p.Digest, Generation: p.Generation, Conversation: p.Conversation, Approve: true}
}

func TestLedgerApprovesExactlyOnce(t *testing.T) {
	l := NewLedger(time.Minute, 4)
	done := awaitAsync(l, context.Background(), "conv-1", sampleApproval())
	p := waitPending(t, l)
	if p.Digest != Digest("conv-1", sampleApproval()) || p.Generation != Generation(sampleApproval().Key) || string(p.Params) != string(sampleApproval().Params) {
		t.Fatalf("pending does not show the exact call: %+v", p)
	}
	// What a reader is shown is a copy.
	p.Params[2] = 'X'
	if err := l.Decide(approveOf(waitPendingCopy(t, l))); err != nil {
		t.Fatal(err)
	}
	if err := <-done; err != nil {
		t.Fatalf("approved call refused: %v", err)
	}
	// A replayed approval names nothing.
	if err := l.Decide(approveOf(p)); !errors.Is(err, ErrApprovalRefused) {
		t.Fatalf("replay: %v", err)
	}
	if len(l.Pending()) != 0 {
		t.Fatal("decided call still pending")
	}
}

func waitPendingCopy(t *testing.T, l *Ledger) Pending {
	p := waitPending(t, l)
	if string(p.Params) != string(sampleApproval().Params) {
		t.Fatalf("a reader changed the pending call: %s", p.Params)
	}
	return p
}

// Every approval names one call: a second identical call is its own
// question, and the first call's approval cannot answer it.
func TestLedgerIdenticalCallsAreAskedSeparately(t *testing.T) {
	l := NewLedger(time.Minute, 4)
	first := awaitAsync(l, context.Background(), "conv-1", sampleApproval())
	p1 := waitPending(t, l)
	if err := l.Decide(approveOf(p1)); err != nil {
		t.Fatal(err)
	}
	if err := <-first; err != nil {
		t.Fatal(err)
	}
	second := awaitAsync(l, context.Background(), "conv-1", sampleApproval())
	p2 := waitPending(t, l)
	if p2.ID == p1.ID {
		t.Fatal("second call reused the first call's ID")
	}
	if err := l.Decide(approveOf(p1)); !errors.Is(err, ErrApprovalRefused) {
		t.Fatalf("first approval answered the second call: %v", err)
	}
	l.Decide(Decision{ID: p2.ID})
	if err := <-second; !errors.Is(err, ErrApprovalDenied) {
		t.Fatalf("second: %v", err)
	}
}

func TestLedgerDenialExpiryAndCancellation(t *testing.T) {
	l := NewLedger(time.Minute, 4)
	done := awaitAsync(l, context.Background(), "conv-1", sampleApproval())
	p := waitPending(t, l)
	if err := l.Decide(Decision{ID: p.ID, Approve: false}); err != nil {
		t.Fatal(err)
	}
	if err := <-done; !errors.Is(err, ErrApprovalDenied) {
		t.Fatalf("denied: %v", err)
	}
	if err := l.Decide(approveOf(p)); !errors.Is(err, ErrApprovalRefused) {
		t.Fatalf("approval after denial: %v", err)
	}

	short := NewLedger(50*time.Millisecond, 4)
	done = awaitAsync(short, context.Background(), "conv-1", sampleApproval())
	p = waitPending(t, short)
	if err := <-done; !errors.Is(err, ErrApprovalExpired) {
		t.Fatalf("expiry: %v", err)
	}
	if err := short.Decide(approveOf(p)); !errors.Is(err, ErrApprovalRefused) {
		t.Fatalf("late approval: %v", err)
	}

	// An approval arriving after the expiry but before the waiter's timer
	// noticed still finds the call expired.
	clock := time.Now()
	var mu sync.Mutex
	stale := NewLedger(time.Minute, 4)
	stale.now = func() time.Time { mu.Lock(); defer mu.Unlock(); return clock }
	done = awaitAsync(stale, context.Background(), "conv-1", sampleApproval())
	p = waitPending(t, stale)
	mu.Lock()
	clock = clock.Add(2 * time.Minute)
	mu.Unlock()
	if len(stale.Pending()) != 0 {
		t.Fatal("expired call listed")
	}
	if err := stale.Decide(approveOf(p)); !errors.Is(err, ErrApprovalExpired) {
		t.Fatalf("approval past expiry: %v", err)
	}
	if err := <-done; !errors.Is(err, ErrApprovalExpired) {
		t.Fatalf("waiter past expiry: %v", err)
	}

	ctx, cancel := context.WithCancel(context.Background())
	done = awaitAsync(l, ctx, "conv-1", sampleApproval())
	p = waitPending(t, l)
	cancel()
	if err := <-done; !errors.Is(err, ErrApprovalCancelled) {
		t.Fatalf("withdrawn: %v", err)
	}
	if err := l.Decide(approveOf(p)); !errors.Is(err, ErrApprovalRefused) {
		t.Fatalf("approval after withdrawal: %v", err)
	}
}

// An approval that does not repeat what was shown ends the call unmade.
func TestLedgerMismatchRefusesTheCall(t *testing.T) {
	for name, change := range map[string]func(*Decision){
		"digest": func(d *Decision) {
			d.Digest = Digest("conv-1", Approval{Account: "a@example.test", Key: "a@example.test\x00full", Area: "mail", Tool: "send-mail", Params: json.RawMessage(`{"arguments":{"body":"other"},"name":"send-mail"}`)})
		},
		"generation":   func(d *Decision) { d.Generation = Generation("a@example.test\x00read") },
		"conversation": func(d *Decision) { d.Conversation = "conv-2" },
		"empty":        func(d *Decision) { d.Digest = "" },
	} {
		t.Run(name, func(t *testing.T) {
			l := NewLedger(time.Minute, 4)
			done := awaitAsync(l, context.Background(), "conv-1", sampleApproval())
			d := approveOf(waitPending(t, l))
			change(&d)
			if err := l.Decide(d); !errors.Is(err, ErrApprovalRefused) {
				t.Fatalf("mismatched approval: %v", err)
			}
			if err := <-done; !errors.Is(err, ErrApprovalRefused) {
				t.Fatalf("call after mismatched approval: %v", err)
			}
		})
	}
}

func TestLedgerDigestBindsEveryField(t *testing.T) {
	base := sampleApproval()
	seen := map[string]string{Digest("conv-1", base): "base"}
	variants := map[string]func(*Approval, *string){
		"account": func(a *Approval, _ *string) { a.Account = "b@example.test" },
		"key":     func(a *Approval, _ *string) { a.Key += "x" },
		"area":    func(a *Approval, _ *string) { a.Area = "teams" },
		"tool":    func(a *Approval, _ *string) { a.Tool = "send-draft-message" },
		"params": func(a *Approval, _ *string) {
			a.Params = json.RawMessage(`{"arguments":{"body":"hi "},"name":"send-mail"}`)
		},
		"conversation": func(_ *Approval, c *string) { *c = "conv-2" },
		// Moving bytes between fields cannot keep the digest.
		"boundary": func(a *Approval, c *string) { *c = "conv-1m"; a.Area = "ail" },
	}
	for name, change := range variants {
		a, c := base, "conv-1"
		change(&a, &c)
		d := Digest(c, a)
		if other, ok := seen[d]; ok {
			t.Fatalf("%s shares a digest with %s", name, other)
		}
		seen[d] = name
	}
}

func TestLedgerFenceAndBounds(t *testing.T) {
	l := NewLedger(time.Minute, 2)
	a := awaitAsync(l, context.Background(), "conv-1", sampleApproval())
	other := sampleApproval()
	other.Account = "b@example.test"
	b := awaitAsync(l, context.Background(), "conv-1", other)
	deadline := time.Now().Add(5 * time.Second)
	for len(l.Pending()) != 2 {
		if time.Now().After(deadline) {
			t.Fatal("calls not pending")
		}
		time.Sleep(5 * time.Millisecond)
	}
	if err := l.Await(context.Background(), "conv-1", sampleApproval()); !errors.Is(err, ErrApprovalBusy) {
		t.Fatalf("past the bound: %v", err)
	}
	l.Fence("a@example.test")
	if err := <-a; !errors.Is(err, ErrApprovalCancelled) {
		t.Fatalf("fenced: %v", err)
	}
	if p := l.Pending(); len(p) != 1 || p[0].Account != "b@example.test" {
		t.Fatalf("fence reached another account: %+v", p)
	}
	l.Fence("b@example.test")
	<-b

	for _, conv := range []string{"", "has space", "ä", string(make([]byte, 129))} {
		if err := l.Await(context.Background(), conv, sampleApproval()); !errors.Is(err, ErrApprovalRefused) {
			t.Fatalf("conversation %q: %v", conv, err)
		}
	}
	bad := sampleApproval()
	bad.Params = json.RawMessage(`{`)
	if err := l.Await(context.Background(), "conv-1", bad); !errors.Is(err, ErrApprovalRefused) {
		t.Fatalf("invalid params: %v", err)
	}
}
