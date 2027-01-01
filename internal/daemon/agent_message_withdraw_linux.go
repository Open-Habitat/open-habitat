//go:build linux

package daemon

import (
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"slices"
	"strings"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"golang.org/x/sys/unix"
)

const (
	messageWithdrawalsDir  = "agent-message-withdrawals"
	messageHandoffsDir     = "agent-message-handoffs"
	messageWithdrawnHeader = "X-Open-Habitat-Withdrawn-Messages"
	messageWithdrawn       = "withdrawn"
	messageHandedOff       = "handed_off"
)

// A receipt is only a decision: either the message is withdrawn, or Habitat
// has committed to handing it to Pi. It never keeps the text or claims Pi
// started a turn. Native history is still the evidence for that.
// Writes are serialized by the conversation controller's mu, as is admission.
type agentMessageReceipt struct {
	Sender    string   `json:"sender"`
	Workspace string   `json:"workspace"` // receiver's workspace, even if its empty conversation was closed
	Digest    [32]byte `json:"digest"`
	Outcome   string   `json:"outcome"`
}

// Receipts are independent files: permanent withdrawals in one conversation
// must not use up a shared budget for delivering to any other conversation.
// The snapshot only enumerates withdrawals, never the transient handoffs.
func messageReceiptFile(receiver, id string) string { return receiver + "_" + id }

func readMessageReceiptFile(d *os.File, name, outcome string) (agentMessageReceipt, error) {
	var receipt agentMessageReceipt
	b, err := readOwnedFile(d, name, 1024)
	if err != nil {
		return receipt, err
	}
	if json.Unmarshal(b, &receipt) != nil || receipt.Outcome != outcome {
		return agentMessageReceipt{}, errors.New("agent message receipt unreadable")
	}
	return receipt, nil
}

func readAgentMessageReceipt(home, receiver, id string) (agentMessageReceipt, error) {
	if home == "" {
		return agentMessageReceipt{}, nil
	}
	name := messageReceiptFile(receiver, id)
	for _, lookup := range []struct{ dir, outcome string }{
		{messageWithdrawalsDir, messageWithdrawn},
		{messageHandoffsDir, messageHandedOff},
	} {
		dir, err := personalDir(home, false, lookup.dir)
		if err == nil {
			receipt, err := readMessageReceiptFile(dir, name, lookup.outcome)
			_ = dir.Close()
			if !errors.Is(err, os.ErrNotExist) {
				return receipt, err
			}
		} else if !errors.Is(err, os.ErrNotExist) {
			return agentMessageReceipt{}, err
		}
	}
	return agentMessageReceipt{}, nil
}

func saveAgentMessageReceipt(home, receiver, id string, receipt agentMessageReceipt) error {
	folder := messageHandoffsDir
	if receipt.Outcome == messageWithdrawn {
		folder = messageWithdrawalsDir
	}
	dir, err := personalDir(home, true, folder)
	if err != nil {
		return err
	}
	defer dir.Close()
	name := messageReceiptFile(receiver, id)
	b, err := json.Marshal(receipt)
	if err != nil {
		return err
	}
	if err := writePersonalFile(dir, name, b); err != nil {
		// A failed directory sync does not undo a rename. Do not leave an
		// accepted withdrawal in memory as deliverable if the write landed.
		if observed, readErr := readMessageReceiptFile(dir, name, receipt.Outcome); readErr != nil || observed != receipt {
			return err
		}
	}
	return nil
}

func receiptForUnsent(m *unsentMessage, workspace, outcome string) (agentMessageReceipt, bool) {
	if m == nil || m.Delivery == "" {
		return agentMessageReceipt{}, false
	}
	block, text, ok := agentblock.Parse(m.Text)
	if !ok || block.Message != m.ID {
		return agentMessageReceipt{}, false
	}
	quote := ""
	if block.Quote != nil {
		quote = block.Quote.Message
	}
	return agentMessageReceipt{Sender: block.From.Agent, Workspace: workspace, Digest: agentDigest(m.Delivery, text, quote), Outcome: outcome}, true
}

// Reserve handoff before releasing the held queue or dispatching a direct
// write. A crash in the gap must not turn a claimed delivery into a definite
// withdrawal. The unsent record and native history still decide recovery.
func (c *ConversationController) recordAgentHandoffsLocked(s *conversation, ids []string) error {
	if c.home == "" {
		return nil
	}
	for _, id := range ids {
		receipt, ok := receiptForUnsent(s.unsent.find(id), s.workspace, messageHandedOff)
		if !ok {
			continue
		}
		saved, err := readAgentMessageReceipt(c.home, s.id, id)
		if err != nil {
			return err
		}
		switch saved.Outcome {
		case messageHandedOff:
			continue
		case messageWithdrawn:
			return errors.New("agent message was withdrawn")
		}
		if err := saveAgentMessageReceipt(c.home, s.id, id, receipt); err != nil {
			return err
		}
	}
	return nil
}

// Retire a handoff only once native history has its exact message ID.
// Queue events and rewritten input can settle a write without preserving
// that ID, and then the receipt is still needed for a repeat.
func (c *ConversationController) forgetAgentHandoffsLocked(receiver string, ids []string) {
	if len(ids) == 0 || c.home == "" {
		return
	}
	dir, err := personalDir(c.home, false, messageHandoffsDir)
	if err != nil {
		return
	}
	defer dir.Close()
	for _, id := range ids {
		_ = unix.Unlinkat(int(dir.Fd()), messageReceiptFile(receiver, id), 0)
	}
}

func (c *ConversationController) withdrawAgentMessage(w http.ResponseWriter, r *http.Request, receiver string) {
	var in struct {
		MessageID string     `json:"message_id"`
		From      *agentFrom `json:"from,omitempty"`
	}
	if decodeControl(r, &in, 2048) != nil || !sessionIDPattern.MatchString(in.MessageID) || !in.From.valid() {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	id := in.MessageID
	from := ""
	if in.From != nil {
		from = in.From.AgentID
	}
	answer := func(outcome, receiverState string) {
		message := "Withdrawn before handoff; the message will not be sent."
		if outcome == messageHandedOff {
			message = "Habitat already committed to handing off this message; it can no longer be withdrawn."
			if receiverState != "" {
				message = "Already handed to the receiving conversation; the message can no longer be withdrawn."
			}
		}
		reply := map[string]any{"schema_version": 1, "message_id": id, "outcome": outcome, "message": message}
		if receiverState != "" {
			reply["receiver_state"] = receiverState
		}
		historyJSON(w, reply)
	}
	allowed := func(sender string) bool { return from == "" || sender == from }
	c.mu.Lock()
	if in.From != nil && c.staleLaunchLocked(agentConversationQuery{id: from, workspace: in.From.WorkspaceID, generation: in.From.Generation, current: true}) {
		c.mu.Unlock()
		snapshotError(w, 409, "current_context_stale")
		return
	}
	if from != "" {
		if problem := c.subscriptionTransfer(from, receiver); problem != "" {
			c.mu.Unlock()
			subscriptionProblem(w, problem)
			return
		}
	}
	receipt, err := readAgentMessageReceipt(c.home, receiver, id)
	if c.closed || err != nil {
		c.mu.Unlock()
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	s := c.sessions[receiver]
	queued := false
	if s != nil {
		for _, queue := range [][]string{s.queueSteering, s.queueFollowUp} {
			for _, text := range queue {
				if block, _, ok := agentblock.Parse(text); ok && block.Message == id {
					queued = true
				}
			}
		}
	}
	found := receipt.Outcome != ""
	changed := false
	if !found {
		var m *unsentMessage
		workspace := ""
		if s != nil {
			m, workspace = s.unsent.find(id), s.workspace
		} else if rec, err := readUnsent(c.home, receiver); err == nil {
			m = rec.find(id)
			if origin, err := peekBrowserOrigin(c.home, receiver); err == nil {
				workspace = origin.Workspace
			}
		} else if !errors.Is(err, os.ErrNotExist) {
			c.mu.Unlock()
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		receipt, found = receiptForUnsent(m, workspace, messageWithdrawn)
		if found && m.Sent != nil {
			receipt.Outcome = messageHandedOff
		} // pre-receipt stored messages
		if found && allowed(receipt.Sender) {
			if err := saveAgentMessageReceipt(c.home, receiver, id, receipt); err != nil {
				c.mu.Unlock()
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
			changed = true
		}
	}
	if found && allowed(receipt.Sender) && receipt.Outcome == messageWithdrawn {
		if s != nil {
			if m, ok := receiptForUnsent(s.unsent.find(id), s.workspace, messageWithdrawn); ok && m.Sender == receipt.Sender && m.Digest == receipt.Digest {
				changed = true
				s.held = slices.DeleteFunc(s.held, func(h heldMessage) bool { return h.id == id })
				if len(s.held) == 0 {
					s.heldChoice = nil
				}
				_ = c.dropUnsentLocked(s, id) // the receipt also fences crash recovery
				s.setReceipt(id, "cancelled")
			}
		}
		if changed && c.journal != nil {
			c.journal.appendInvalidation("pi:" + receiver)
			if strings.HasPrefix(receipt.Sender, "pi:") {
				c.journal.appendInvalidation(receipt.Sender)
			}
		}
	}
	c.mu.Unlock()
	if found && !allowed(receipt.Sender) {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if found && receipt.Outcome == messageWithdrawn {
		answer(messageWithdrawn, "")
		return
	}
	if block, _, ok := c.agentMessageInHistory(receiver, id); ok && allowed(block.From.Agent) {
		answer(messageHandedOff, "started")
		return
	}
	if found && receipt.Outcome == messageHandedOff {
		state := ""
		if queued {
			state = "queued"
		}
		answer(messageHandedOff, state)
		return
	}
	snapshotError(w, 404, "resource_not_found")
}

// Map from sending conversation to the exact sent cards to mark. There is
// deliberately no receiver-side message content in this snapshot addition.
type withdrawnAgentMessage struct {
	To        string `json:"to"`
	MessageID string `json:"message_id"`
}

func withdrawnAgentMessages(home string) map[string][]withdrawnAgentMessage {
	dir, err := personalDir(home, false, messageWithdrawalsDir)
	if err != nil {
		return nil
	}
	defer dir.Close()
	names, _ := dir.Readdirnames(-1)
	slices.Sort(names)
	out := map[string][]withdrawnAgentMessage{}
	for _, name := range names {
		to, id, ok := strings.Cut(name, "_")
		if !ok || !sessionIDPattern.MatchString(to) || !sessionIDPattern.MatchString(id) {
			continue
		}
		receipt, err := readMessageReceiptFile(dir, name, messageWithdrawn)
		if err == nil && strings.HasPrefix(receipt.Sender, "pi:") {
			out[receipt.Sender] = append(out[receipt.Sender], withdrawnAgentMessage{To: "pi:" + to, MessageID: id})
		}
	}
	return out
}
