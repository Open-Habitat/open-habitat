//go:build linux

package msmcp

import (
	"context"
	"encoding/json"
	"slices"
	"strings"
	"testing"
	"time"
)

// approvalHarness serves the slot as a holder outside the person's UID
// would: every Guarded call waits in the ledger, and a relay's asking
// parent counts for nothing.
func approvalHarness(t *testing.T, ttl time.Duration) (*harness, *Ledger) {
	t.Helper()
	l := NewLedger(ttl, 8)
	h := startHarness(t, Options{
		Asks:    func(int) bool { return true },
		Approve: func(ctx context.Context, a Approval) error { return l.Await(ctx, "conv-1", a) },
	})
	return h, l
}

func sends(h *harness, tag string) int {
	n := 0
	for _, line := range h.lines("calls") {
		if strings.Contains(line, " send-") && strings.HasSuffix(line, " "+tag) {
			n++
		}
	}
	return n
}

// The approved call is the one that runs, once; its pending entry shows
// the exact parameters the native server receives.
func TestApprovedGuardedCallRunsOnce(t *testing.T) {
	h, l := approvalHarness(t, time.Minute)
	mail := h.dial("a@example.test", "mail")
	mail.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "approved"}, "_meta": map[string]any{"progressToken": 7}})
	p := waitPending(t, l)
	if p.Account != "a@example.test" || p.Area != "mail" || p.Tool != "send-mail" || p.Conversation != "conv-1" {
		t.Fatalf("pending: %+v", p)
	}
	var shown struct {
		Name      string         `json:"name"`
		Arguments map[string]any `json:"arguments"`
	}
	if json.Unmarshal(p.Params, &shown) != nil || shown.Name != "send-mail" || shown.Arguments["tag"] != "approved" {
		t.Fatalf("shown params: %s", p.Params)
	}
	if _, ok := shown2(p.Params)["_meta"]; ok {
		t.Fatalf("approved params keep a progress token the slot would rewrite: %s", p.Params)
	}
	if sends(h, "approved") != 0 {
		t.Fatal("call ran before approval")
	}
	if err := l.Decide(approveOf(p)); err != nil {
		t.Fatal(err)
	}
	if got := text(t, mail.next(10*time.Second)); got != "a@example.test:send-mail:approved" {
		t.Fatalf("approved call: %q", got)
	}
	if got := h.lines("params"); len(got) != 1 || got[0] != string(p.Params) {
		t.Fatalf("native server got %q, approved %s", got, p.Params)
	}
	if err := l.Decide(approveOf(p)); err == nil {
		t.Fatal("replayed approval accepted")
	}
	time.Sleep(100 * time.Millisecond)
	if n := sends(h, "approved"); n != 1 {
		t.Fatalf("approved call ran %d times", n)
	}
	// Reads are not asked.
	if got := text(t, mail.call(2, "list-mail-folders", map[string]any{"tag": "read"})); got != "a@example.test:list-mail-folders:read" || len(l.Pending()) != 0 {
		t.Fatalf("read: %q", got)
	}
}

// Denial, expiry and a mismatched approval all leave the call unmade, even
// for a relay whose parent the Asks judge would accept.
func TestUnapprovedGuardedCallsAreNotMade(t *testing.T) {
	h, l := approvalHarness(t, time.Minute)
	mail := h.dial("a@example.test", "mail")

	mail.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "denied"}})
	l.Decide(Decision{ID: waitPending(t, l).ID})
	if m := mail.next(10 * time.Second); errMessage(m) != errNotApproved.Message {
		t.Fatalf("denied: %s", m)
	}

	mail.request(2, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "mismatch"}})
	d := approveOf(waitPending(t, l))
	d.Digest = strings.Repeat("0", len(d.Digest))
	l.Decide(d)
	if m := mail.next(10 * time.Second); errMessage(m) != errNotApproved.Message {
		t.Fatalf("mismatched approval: %s", m)
	}

	short, sl := approvalHarness(t, 100*time.Millisecond)
	teams := short.dial("a@example.test", "teams")
	if m := teams.call(1, "send-chat-message", map[string]any{"tag": "expired"}); errMessage(m) != errNotApproved.Message {
		t.Fatalf("expired: %s", m)
	}
	if len(sl.Pending()) != 0 {
		t.Fatal("expired call still pending")
	}
	if sends(h, "denied")+sends(h, "mismatch")+sends(short, "expired") != 0 {
		t.Fatalf("native server saw an unapproved call: %v %v", h.lines("calls"), short.lines("calls"))
	}
}

// A switch of the account's connection while the person decides refuses the
// call even when the approval itself matched; a fence ends the question.
func TestApprovalDoesNotOutliveItsGeneration(t *testing.T) {
	h, l := approvalHarness(t, time.Minute)
	mail := h.dial("a@example.test", "mail")
	mail.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "switched"}})
	p := waitPending(t, l)
	h.mu.Lock()
	h.accounts["a@example.test"] = "+reconnected"
	h.mu.Unlock()
	if err := l.Decide(approveOf(p)); err != nil {
		t.Fatal(err)
	}
	if m := mail.next(10 * time.Second); errMessage(m) != errChanged.Message {
		t.Fatalf("approval ran under a new generation: %s", m)
	}

	mail.request(2, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "fenced"}})
	p = waitPending(t, l)
	if p.Generation != Generation("a@example.test\x00+reconnected") {
		t.Fatalf("pending generation: %s", p.Generation)
	}
	l.Fence("a@example.test")
	if m := mail.next(10 * time.Second); errMessage(m) != errNotApproved.Message {
		t.Fatalf("fenced: %s", m)
	}
	if sends(h, "switched")+sends(h, "fenced") != 0 {
		t.Fatalf("native server saw a stale call: %v", h.lines("calls"))
	}
}

// Withdrawing the request or closing the relay ends its question, so a
// later approval has nothing to run.
func TestWithdrawnGuardedCallLeavesTheLedger(t *testing.T) {
	h, l := approvalHarness(t, time.Minute)
	mail := h.dial("a@example.test", "mail")
	mail.request(1, "tools/call", map[string]any{"name": "send-mail", "arguments": map[string]any{"tag": "withdrawn"}})
	p := waitPending(t, l)
	mail.send(map[string]any{"jsonrpc": "2.0", "method": "notifications/cancelled", "params": map[string]any{"requestId": 1}})
	for deadline := time.Now().Add(5 * time.Second); len(l.Pending()) != 0; {
		if time.Now().After(deadline) {
			t.Fatal("withdrawn call still pending")
		}
		time.Sleep(10 * time.Millisecond)
	}
	if err := l.Decide(approveOf(p)); err == nil {
		t.Fatal("approval of a withdrawn call accepted")
	}
	mail.none(200 * time.Millisecond)

	gone := h.dial("a@example.test", "files")
	gone.request(1, "tools/call", map[string]any{"name": "delete-onedrive-file", "arguments": map[string]any{"tag": "closed"}})
	// The fake server does not offer delete-onedrive-file: an unknown tool
	// is refused before anything is asked.
	if m := gone.next(10 * time.Second); errMessage(m) != errUnknownTool.Message || len(l.Pending()) != 0 {
		t.Fatalf("unoffered tool: %s", m)
	}
	teams := h.dial("a@example.test", "teams")
	teams.request(1, "tools/call", map[string]any{"name": "send-chat-message", "arguments": map[string]any{"tag": "closed"}})
	p = waitPending(t, l)
	teams.conn.Close()
	for deadline := time.Now().Add(5 * time.Second); len(l.Pending()) != 0; {
		if time.Now().After(deadline) {
			t.Fatal("closed relay's call still pending")
		}
		time.Sleep(10 * time.Millisecond)
	}
	l.Decide(approveOf(p))
	time.Sleep(100 * time.Millisecond)
	if slices.ContainsFunc(h.lines("calls"), func(s string) bool { return strings.HasSuffix(s, "withdrawn") || strings.HasSuffix(s, "closed") }) {
		t.Fatalf("native server saw a withdrawn call: %v", h.lines("calls"))
	}
}

func shown2(params json.RawMessage) map[string]json.RawMessage {
	var m map[string]json.RawMessage
	json.Unmarshal(params, &m)
	return m
}
