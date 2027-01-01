//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func withdrawRequest(c *ConversationController, receiver, id string, from *agentFrom) *httptest.ResponseRecorder {
	b, _ := json.Marshal(struct {
		MessageID string     `json:"message_id"`
		From      *agentFrom `json:"from,omitempty"`
	}{id, from})
	r := httptest.NewRequest("POST", "http://unix"+AgentConversationsPath+"/"+receiver+"/withdraw_message", strings.NewReader(string(b)))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.agentConversations(w, r)
	return w
}

func withdrawalOutcome(w *httptest.ResponseRecorder) string {
	var result struct {
		Outcome string `json:"outcome"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &result)
	return result.Outcome
}

func TestAgentMessageWithdrawalRacesHandoff(t *testing.T) {
	// Both contenders enter the real held-delivery claim and HTTP handler,
	// under the same controller, with a second simultaneous withdrawal.
	for i := 0; i < 32; i++ {
		home := t.TempDir()
		c := &ConversationController{home: home, cfg: transport.Config{UID: os.Geteuid()}, sessions: map[string]*conversation{}}
		text := agentblock.Build(agentblock.Sender{Agent: "pi:" + aamSender, Workspace: aamWorkspace, Title: "Sender"}, heldA, nil, "A message")
		s := &conversation{id: aamTarget, workspace: aamWorkspace, state: "idle", rpc: &piRPC{exited: make(chan struct{})}, held: []heldMessage{{id: heldA, text: text}}, commands: map[string]bool{heldA: true}}
		c.sessions[aamTarget] = s
		if err := c.keepUnsentLocked(s, unsentMessage{ID: heldA, Kind: "send", Text: text, Delivery: "send"}, nil); err != nil {
			t.Fatal(err)
		}
		start := make(chan struct{})
		take := make(chan bool, 1)
		withdraw := make(chan *httptest.ResponseRecorder, 2)
		go func() {
			<-start
			c.mu.Lock()
			_, ok := c.takeHeldLocked(s)
			c.mu.Unlock()
			take <- ok
		}()
		for range 2 {
			go func() { <-start; withdraw <- withdrawRequest(c, aamTarget, heldA, nil) }()
		}
		close(start)
		want := messageWithdrawn
		if <-take {
			want = messageHandedOff
		}
		for range 2 {
			if w := <-withdraw; w.Code != 200 || withdrawalOutcome(w) != want {
				t.Fatalf("want %s, got %d %s", want, w.Code, w.Body)
			}
		}
		if want == messageHandedOff {
			s.queueFollowUp = []string{text}
			if w := withdrawRequest(c, aamTarget, heldA, nil); !strings.Contains(w.Body.String(), `"receiver_state":"queued"`) {
				t.Fatalf("queue detail: %d %s", w.Code, w.Body)
			}
		}
		restarted := &ConversationController{home: home, cfg: c.cfg}
		if w := withdrawRequest(restarted, aamTarget, heldA, nil); w.Code != 200 || withdrawalOutcome(w) != want {
			t.Fatalf("after restart want %s, got %d %s", want, w.Code, w.Body)
		}
	}
}

func TestAgentMessageWithdrawalKeepsEventOnlyHandoff(t *testing.T) {
	home := t.TempDir()
	c := &ConversationController{home: home, cfg: transport.Config{UID: os.Geteuid()}}
	text := agentblock.Build(agentblock.Sender{Agent: "pi:" + aamSender, Workspace: aamWorkspace, Title: "Sender"}, heldA, nil, "May be rewritten by Pi")
	s := &conversation{id: aamTarget, workspace: aamWorkspace}
	if err := c.keepUnsentLocked(s, unsentMessage{ID: heldA, Kind: "send", Text: text, Delivery: "send"}, &text); err != nil {
		t.Fatal(err)
	}
	batch := s.unsent.find(heldA).Sent.Batch
	if !c.applyDeliveriesLocked(s, map[string]bool{batch: true}) || !s.unsent.empty() {
		t.Fatal("events should be able to settle the unsent write")
	}
	// No native row has the ID, so a restarted daemon still needs the claim.
	restarted := &ConversationController{home: home, cfg: c.cfg}
	if w := withdrawRequest(restarted, aamTarget, heldA, nil); w.Code != 200 || withdrawalOutcome(w) != messageHandedOff {
		t.Fatalf("event-only handoff was forgotten: %d %s", w.Code, w.Body)
	}
}

func TestAgentMessageWithdrawalOwnerWithAnotherSignIn(t *testing.T) {
	home := t.TempDir()
	records := emptyWorkspaceSubscriptionRecords()
	records.SignIns[sampleAdditionalSubscriptionID] = workspaceSignIn{"Lunar Workshop", "fixture-moons", sampleAdditionalSubscriptionID}
	if err := records.save(home); err != nil {
		t.Fatal(err)
	}
	receipt := agentMessageReceipt{Sender: "pi:" + aamSender, Workspace: aamWorkspace, Outcome: messageWithdrawn}
	if err := saveAgentMessageReceipt(home, aamTarget, heldA, receipt); err != nil {
		t.Fatal(err)
	}
	c := &ConversationController{home: home, cfg: transport.Config{UID: os.Geteuid()}}
	if w := withdrawRequest(c, aamTarget, heldA, nil); w.Code != 200 || withdrawalOutcome(w) != messageWithdrawn {
		t.Fatalf("an unrelated sign-in prevented owner withdrawal: %d %s", w.Code, w.Body)
	}
}

func TestAgentMessageWithdrawHeldAndRestart(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	sender, other := h.create(c), h.create(c)
	from := func(id string) *agentFrom {
		t.Helper()
		var launch string
		h.eventually("sender is live", func() bool {
			c.mu.Lock()
			defer c.mu.Unlock()
			s := c.sessions[id]
			if s == nil || !liveChild(s) || s.state != "idle" {
				return false
			}
			launch = s.rpc.processGeneration
			return launch != ""
		})
		return &agentFrom{AgentID: "pi:" + id, WorkspaceID: h.workspace, Generation: launch}
	}
	origin, stranger := from(sender), from(other)
	receiver := h.create(c)
	if w := h.send(c, receiver, "An earlier reply", heldE); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	h.eventually("receiver has history", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return c.sessions[receiver].settlement["state"] == "settled"
	})
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.stop(w, r, receiver) }, ""); w.Code != 200 {
		t.Fatalf("stop: %d %s", w.Code, w.Body)
	}
	h.eventually("receiver is stopped", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return c.sessions[receiver].state == "stopped" && !liveChild(c.sessions[receiver])
	})
	h.setFile("start-fail", "yes")
	send := func(c *ConversationController, receiver, messageID string, from *agentFrom) *httptest.ResponseRecorder {
		b, _ := json.Marshal(map[string]any{"command_id": messageID, "message": "Never deliver the withdrawn text", "from": from})
		return h.post(func(w http.ResponseWriter, r *http.Request) { c.sendAgentMessage(w, r, receiver, "send") }, string(b))
	}
	if w := send(c, receiver, heldA, origin); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"held"`) {
		t.Fatalf("not held: %d %s", w.Code, w.Body)
	}
	// Keep the pre-withdrawal queue image to simulate a crash between the
	// durable withdrawal and cleanup of the older queue record.
	before, err := readUnsent(h.root, receiver)
	if err != nil {
		t.Fatal(err)
	}
	if w := withdrawRequest(c, receiver, heldA, stranger); w.Code != 404 {
		t.Fatalf("foreign conversation: %d %s", w.Code, w.Body)
	}
	if w := withdrawRequest(c, receiver, heldA, origin); w.Code != 200 || withdrawalOutcome(w) != messageWithdrawn {
		t.Fatalf("withdraw: %d %s", w.Code, w.Body)
	}
	if items := withdrawnAgentMessages(h.root)["pi:"+sender]; len(items) != 1 || items[0] != (withdrawnAgentMessage{To: "pi:" + receiver, MessageID: heldA}) {
		t.Fatalf("wrong sending card %#v", items)
	}
	c.mu.Lock()
	s := c.sessions[receiver]
	waiting := len(heldOthersView(s.held)) + len(s.undeliveredView(h.root))
	c.mu.Unlock()
	if waiting != 0 {
		t.Fatalf("withdrawn message still waiting: %d", waiting)
	}
	c.FixtureCrash()
	if err := c.saveUnsentLocked(&conversation{id: receiver, unsent: before}); err != nil {
		t.Fatal(err)
	}
	second, stopSecond := h.daemon()
	defer stopSecond()
	h.setFile("start-fail", "")
	if w := withdrawRequest(second, receiver, heldA, nil); w.Code != 200 || withdrawalOutcome(w) != messageWithdrawn {
		t.Fatalf("owner repeat: %d %s", w.Code, w.Body)
	}
	if w := send(second, receiver, heldA, origin); w.Code != 200 || !strings.Contains(w.Body.String(), `"outcome":"cancelled"`) {
		t.Fatalf("old send key: %d %s", w.Code, w.Body)
	}
	if w := h.send(second, receiver, "The person's own message", heldB); w.Code != 200 {
		t.Fatalf("start after restart: %d %s", w.Code, w.Body)
	}
	h.eventually("the person's message starts Pi", func() bool { return len(h.prompts()) == 2 })
	if got := h.prompts(); got[1] != "The person's own message" {
		t.Fatalf("withdrawn message was sent: %v", got)
	}
	h.eventually("the receiver is idle", func() bool {
		second.mu.Lock()
		defer second.mu.Unlock()
		s := second.sessions[receiver]
		return s != nil && s.state == "idle"
	})
	if w := send(second, receiver, heldC, nil); w.Code != 200 {
		t.Fatalf("send: %d %s", w.Code, w.Body)
	}
	h.eventually("agent message starts in native history", func() bool { _, _, ok := second.agentMessageInHistory(receiver, heldC); return ok })
	h.eventually("native ID replaces the handoff receipt", func() bool {
		receipt, err := readAgentMessageReceipt(h.root, receiver, heldC)
		return err == nil && receipt.Outcome == ""
	})
	cold := &ConversationController{home: h.root, cfg: h.cfg}
	if w := withdrawRequest(cold, receiver, heldC, nil); w.Code != 200 || withdrawalOutcome(w) != messageHandedOff || !strings.Contains(w.Body.String(), `"receiver_state":"started"`) {
		t.Fatalf("started: %d %s", w.Code, w.Body)
	}
	if items := withdrawnAgentMessages(h.root)["pi:"+sender]; len(items) != 1 {
		t.Fatalf("changed sender cards: %#v", items)
	}
}
