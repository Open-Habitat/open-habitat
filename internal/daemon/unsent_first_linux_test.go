//go:build linux

package daemon

import (
	"context"
	"os"
	"path/filepath"
	"syscall"
	"testing"
	"time"
)

func TestOpeningMessageAcrossDaemonRestart(t *testing.T) {
	for _, tc := range []struct {
		name        string
		beforeWrite bool
		flushOnStop bool
		unreaped    bool
		kill        bool
	}{
		{name: "before-write", beforeWrite: true},
		{name: "first-turn-no-history"},
		{name: "planned-stop-flushes-history", flushOnStop: true},
		{name: "planned-stop-cannot-prove-exit", flushOnStop: true, unreaped: true},
		{name: "kill-during-first-turn", kill: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := newHeldHarness(t)
			h.setFile("start-delay", "2")
			h.setFile("prompt-hold", "1")
			if tc.flushOnStop {
				h.setFile("first-flush-on-term", "1")
			}
			first, stop := h.daemon()
			defer stop()
			id := h.create(first)
			const opening = "Check the sample ledger."
			if w := h.send(first, id, opening, heldA); w.Code != 200 {
				t.Fatalf("send: %d %s", w.Code, w.Body.String())
			}
			if tc.beforeWrite {
				if got := h.receipt(first, id, heldA); got != "held" || len(h.prompts()) != 0 {
					t.Fatalf("expected a held message before its first write: receipt %q, prompts %q", got, h.prompts())
				}
			} else {
				h.eventually("Pi has received the opening prompt", func() bool { return len(h.prompts()) == 1 })
				if tc.flushOnStop {
					h.eventually("Pi will flush on SIGTERM", func() bool {
						_, err := os.Stat(filepath.Join(h.root, "term-handler-ready"))
						return err == nil
					})
				}
				if got := h.userTexts(id); len(got) != 0 {
					t.Fatalf("Pi already materialized the first user row: %q", got)
				}
			}
			if tc.unreaped {
				// Simulate reaching the shutdown comparison after close timed out:
				// the writer has emitted history but is still inside shutdown.
				h.setFile("first-flush-hold-exit", "1")
				defer h.setFile("first-flush-hold-exit", "")
				first.mu.Lock()
				s := first.sessions[id]
				first.mu.Unlock()
				if err := s.rpc.cmd.Process.Signal(syscall.SIGTERM); err != nil {
					t.Fatal(err)
				}
				h.eventually("Pi wrote the history but has not exited", func() bool {
					_, err := os.Stat(filepath.Join(h.root, "first-flush-written"))
					return err == nil
				})
				first.stopUnsent(s, false)
				rec, err := readUnsent(h.root, id)
				if err != nil || rec == nil || rec.Stopped != "" || len(rec.Messages) != 1 || rec.Messages[0].Sent == nil || rec.Messages[0].Text != opening {
					t.Fatalf("an unreaped Pi's write should be unchanged for crash recovery: record %+v, error %v", rec, err)
				}
			}
			if tc.kill || tc.unreaped {
				h.daemonCrash(first)
			} else {
				stop()
			}
			h.setFile("start-delay", "")
			h.setFile("prompt-hold", "")
			h.setFile("first-flush-on-term", "")
			second, stopSecond := h.daemon()
			defer stopSecond()
			if code, _ := h.status(second, id); code != 200 {
				t.Fatalf("opening conversation missing after restart: %d", code)
			}
			second.wakeWaitingRests(context.Background(), time.Now())
			switch {
			case tc.beforeWrite, tc.flushOnStop:
				h.eventually("the opening message is in native history", func() bool {
					got := h.userTexts(id)
					return len(got) == 1 && got[0] == opening
				})
				if got := h.undelivered(second, id); len(got) != 0 {
					t.Fatalf("the delivered message was kept: %+v", got)
				}
				if tc.flushOnStop && h.receipt(second, id, heldA) != "accepted" {
					t.Fatalf("the final flush did not settle the receipt: %q", h.receipt(second, id, heldA))
				}
			default:
				if got := h.undelivered(second, id); len(got) != 1 || got[0].Text != opening || got[0].Certain {
					t.Fatalf("a prompt Pi received but did not save must wait for the person, with delivery uncertain: %+v (receipt %q)", got, h.receipt(second, id, heldA))
				}
			}
			if got := h.prompts(); len(got) != 1 || got[0] != opening {
				t.Fatalf("expected one automatic submission to Pi, got %q", got)
			}
			if !tc.beforeWrite && !tc.flushOnStop {
				if w := h.resolve(second, id, heldA, "send"); w.Code != 200 {
					t.Fatalf("the person could not send the kept text: %d %s", w.Code, w.Body.String())
				}
				h.eventually("the person's resend reaches native history", func() bool {
					got := h.userTexts(id)
					return len(got) == 1 && got[0] == opening
				})
			}
		})
	}
}

func TestOpeningHistoryAppearsWhileRecoveryWaitsForPi(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-hold", "1")
	h.setFile("first-flush-on-term", "1")
	h.setFile("first-flush-hold-exit", "1")
	first, stop := h.daemon()
	defer stop()
	defer h.setFile("first-flush-hold-exit", "")
	id := h.create(first)
	const opening = "Check the sample ledger."
	if w := h.send(first, id, opening, heldA); w.Code != 200 {
		t.Fatalf("send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("Pi will flush on SIGTERM", func() bool {
		_, err := os.Stat(filepath.Join(h.root, "term-handler-ready"))
		return err == nil
	})
	rec, err := readUnsent(h.root, id)
	if err != nil || rec == nil || rec.Stopped != "" {
		t.Fatalf("opening prompt lacks a crash recovery record: %+v, %v", rec, err)
	}
	next := &ConversationController{home: h.root, cfg: h.cfg, sessions: map[string]*conversation{}}
	next.restoreConversationUnsent(id, rec, func(id string) *piOwnership {
		if owner, err := acquirePiOwnership(h.root, id); err == nil {
			_ = owner.release()
			t.Fatal("recovery should find Pi still holding its writer fence")
		}
		if got := h.userTexts(id); len(got) != 0 {
			t.Fatalf("history appeared before the wait: %q", got)
		}
		first.mu.Lock()
		pi := first.sessions[id].rpc
		first.mu.Unlock()
		if err := pi.cmd.Process.Signal(syscall.SIGTERM); err != nil {
			t.Fatal(err)
		}
		h.eventually("Pi flushes while recovery waits", func() bool {
			_, err := os.Stat(filepath.Join(h.root, "first-flush-written"))
			return err == nil
		})
		h.daemonCrash(first)
		return next.waitForUnsentOwner(id)
	})
	s := next.sessions[id]
	if s == nil || s.historyPath == "" || s.created || s.restored || len(s.held) != 0 || !s.unsent.empty() {
		t.Fatal("recovery did not restore the conversation from final native history")
	}
	if got := h.receipt(next, id, heldA); got != "accepted" {
		t.Fatalf("the late flush did not settle the receipt: %q", got)
	}
	if got := h.prompts(); len(got) != 1 || got[0] != opening {
		t.Fatalf("expected one submission to Pi, got %q", got)
	}
}
