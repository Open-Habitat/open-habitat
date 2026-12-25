//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image"
	"net/http"
	"os"
	"slices"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/guestmessage"
	"github.com/open-habitat/open-habitat/internal/siterules"
	_ "golang.org/x/image/webp"
)

// Participant messages and the owner's release of a waiting request (ADR
// 0038 sections 3–5). A participant's message never reaches Pi as a user
// message: the daemon holds it until Pi is idle and hands it to the
// companion (process-extension.mjs op participant_message), which writes it
// as an oh-participant-message custom message from the record's fields and
// starts its run text-only, or with tools for a full-rights participant.
// The companion enforces the mode in tool_call; the daemon decides only who
// is speaking (the record, rechecked when the message is delivered, not when
// it was sent) and when Pi is free to hear it.
//
// The queue is kept on disk like the owner's held messages
// (unsent_linux.go). The companion knows a delivered item by its ID, so one
// that a restart left in doubt is handed over again and never written twice.

const (
	maxParticipantText       = guestmessage.MaxText
	maxDaemonGuestImageBytes = 8 * guestmessage.MaxEncodedImage
)

// guestHeld is one item waiting for an idle Pi in the conversation's shared
// order: a participant's message, or the owner's release of a waiting
// request (a Habitat line the companion writes).
type guestHeld struct {
	seq         uint64
	kind        string // "participant" or "release"
	id          string // message ID, or the release line's ID
	subject     string // the participant (the request's author for a release)
	displayName string
	text        string
	image       *guestmessage.Image
	at          string
	// A release: the request it names and the mode it continues in.
	request, action string
	// delivering: handed to the companion and not yet known undelivered;
	// it can no longer be cancelled.
	delivering bool
	// waited: a site rule held it back (parkGuestsLocked). It may be days old
	// when the rule is lifted, so it starts no tools by itself.
	waited bool
}

// nextHeldSeq orders owner and participant held items as they arrived.
// Caller holds c.mu.
func (s *conversation) nextHeldSeq() uint64 {
	s.heldSeq++
	return s.heldSeq
}

// participantFirst reports whether the oldest held item is a participant's
// or a release, so the owner's held text waits behind it. Caller holds c.mu.
func participantFirst(s *conversation) bool {
	if len(s.guestHeld) == 0 {
		return false
	}
	return len(s.held) == 0 || s.guestHeld[0].seq < s.held[0].seq
}

func validGuestImage(img *guestmessage.Image) bool {
	data, ok := img.Decode()
	if !ok || attachmentType(data) != img.MediaType {
		return false
	}
	// Read image dimensions without expanding untrusted compressed pixels.
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	return err == nil && img.MediaType == "image/"+format && cfg.Width > 0 && cfg.Height > 0 &&
		cfg.Width <= 8192 && cfg.Height <= 8192 && cfg.Width*cfg.Height <= 32<<20
}

// guestQueueView copies only participant messages, never owner input or
// release operations. Queued bytes are scoped to this conversation's state;
// no attachment-store reference is created. Caller holds c.mu.
func guestQueueView(s *conversation) []map[string]any {
	if s == nil {
		return []map[string]any{}
	}
	return guestRows(s.guestHeld)
}

func guestRows(items []guestHeld) []map[string]any {
	held := []map[string]any{}
	for _, h := range items {
		if h.kind != "participant" {
			continue
		}
		state := "held"
		if h.delivering {
			state = "delivering"
		}
		row := map[string]any{"message_id": h.id, "subject": h.subject, "display_name": h.displayName, "text": h.text, "at": h.at, "state": state}
		if h.image != nil {
			row["image"] = h.image
		}
		held = append(held, row)
	}
	return held
}

// holdParticipantMessage admits a participant's message. The guest send
// route (ADR section 6) calls it with the participant the gateway named; the
// record decides whether they may write. It answers like a guest refusal
// (resource_not_found) for anyone the record does not admit.
func (c *ConversationController) holdParticipantMessage(id string, p guestParticipant, in guestmessage.Send) (map[string]any, int, string) {
	member, ok := c.authorizeGuest(id, p, false)
	if !ok {
		return nil, 404, "resource_not_found"
	}
	if !in.ValidText() || in.Image != nil && !validGuestImage(in.Image) {
		return nil, 400, "invalid_request"
	}
	if shared, problem := c.multiplayerContinuation(context.Background(), id); problem != "" || shared.model == "" {
		if shared.rule != "" {
			return nil, 409, siterules.CapabilityOff
		}
		if problem == "" {
			problem = multiplayerUnavailable
		}
		return nil, 503, problem
	}
	messageID, ok := uuid()
	if !ok {
		return nil, 503, "control_uncertain"
	}
	item := guestHeld{kind: "participant", id: messageID, subject: member.Subject, displayName: member.DisplayName, text: in.Text, image: in.Image, at: time.Now().UTC().Format(time.RFC3339Nano)}
	if status, code := c.enqueueGuest(id, item); status != 0 {
		return nil, status, code
	}
	return map[string]any{"schema_version": 1, "message_id": messageID, "state": "held"}, 0, ""
}

// cancelParticipantMessage takes a participant's own held message back
// before Pi has it. A message already delivered is not returned.
func (c *ConversationController) cancelParticipantMessage(id string, p guestParticipant, messageID string) (map[string]any, int, string) {
	if _, ok := c.authorizeGuest(id, p, false); !ok || !sessionIDPattern.MatchString(messageID) {
		return nil, 404, "resource_not_found"
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	// Between the rule's end and the next look it may still be parked.
	for i, h := range c.guestParked[id] {
		if h.id == messageID && h.subject == p.Subject {
			c.guestParked[id] = slices.Delete(c.guestParked[id], i, i+1)
			if s := c.sessions[id]; s != nil {
				c.dropUnsentLocked(s, messageID)
			}
			return map[string]any{"schema_version": 1, "message_id": messageID, "state": "cancelled", "text": h.text}, 0, ""
		}
	}
	s := c.sessions[id]
	if s == nil {
		return nil, 404, "resource_not_found"
	}
	for i, h := range s.guestHeld {
		if h.kind == "participant" && h.id == messageID && h.subject == p.Subject {
			if h.delivering {
				return nil, 409, "not_held"
			}
			s.guestHeld = slices.Delete(s.guestHeld, i, i+1)
			c.dropUnsentLocked(s, messageID)
			if c.journal != nil {
				c.journal.appendInvalidation("pi:" + id)
			}
			return map[string]any{"schema_version": 1, "message_id": messageID, "state": "cancelled", "text": h.text}, 0, ""
		}
	}
	return nil, 409, "not_held"
}

// Removal ends queued visibility and releases the pixels immediately. A
// bridge operation already in flight still owns its outcome. Caller holds c.mu.
func (c *ConversationController) dropGuestQueueLocked(id, subject string) {
	if parked := c.guestParked[id]; len(parked) > 0 {
		c.guestParked[id] = slices.DeleteFunc(parked, func(h guestHeld) bool { return h.subject == subject })
	}
	s := c.sessions[id]
	if s == nil {
		return
	}
	if !s.unsent.empty() {
		var gone []string
		for _, m := range s.unsent.Messages {
			if m.Kind == "participant" && m.Guest.Subject == subject && m.Sent == nil {
				gone = append(gone, m.ID)
			}
		}
		c.dropUnsentLocked(s, gone...)
	}
	before := len(s.guestHeld)
	s.guestHeld = slices.DeleteFunc(s.guestHeld, func(h guestHeld) bool {
		return h.kind == "participant" && h.subject == subject
	})
	if len(s.guestHeld) != before && c.journal != nil {
		c.journal.appendInvalidation("pi:" + id)
	}
}

// enqueueGuest puts an item in the conversation's held order and starts Pi
// or delivers it when Pi is free.
func (c *ConversationController) enqueueGuest(id string, item guestHeld) (int, string) {
	var origin *browserOrigin
	c.mu.Lock()
	missing := c.sessions[id] == nil
	c.mu.Unlock()
	if missing {
		if o, err := c.resumableOrigin(id); err == nil {
			origin = &o
		}
	}
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil && origin != nil && !c.closed {
		if !c.makeRecordRoom() {
			c.mu.Unlock()
			return 429, "session_records_exhausted"
		}
		s = &conversation{id: id, workspace: origin.Workspace, cwd: origin.Cwd, rpc: stoppedRPC(), state: "stopped", dead: true, events: make([]json.RawMessage, 0, 64), commands: make(map[string]bool)}
		c.sessions[id] = s
	}
	if s == nil {
		c.mu.Unlock()
		return 409, "read_only_history"
	}
	if c.closed || c.runtime == nil || s.state == "stopping" || len(s.held)+len(s.guestHeld) >= maxHeldMessages {
		c.mu.Unlock()
		return 409, "control_uncertain"
	}
	if item.image != nil {
		local, total := len(item.image.Data), len(item.image.Data)
		for _, session := range c.sessions {
			for _, h := range session.guestHeld {
				if h.image != nil {
					total += len(h.image.Data)
					if session == s {
						local += len(h.image.Data)
					}
				}
			}
		}
		if local > guestmessage.MaxQueueImages || total > maxDaemonGuestImageBytes {
			c.mu.Unlock()
			return 409, "control_uncertain"
		}
	}
	if item.kind == "participant" {
		// The model preflight and origin lookup can take time. Commit the
		// visible queue item under the same lock as membership removal.
		c.memberMu.Lock()
		_, member, ok := c.joinedGuestRecordLocked(id, s.cwd, item.subject)
		if !ok {
			c.memberMu.Unlock()
			c.mu.Unlock()
			return 404, "resource_not_found"
		}
		item.displayName = member.DisplayName
	}
	item.seq = s.nextHeldSeq()
	err := c.keepUnsentLocked(s, unsentMessage{ID: item.id, Kind: item.kind, Text: item.text, Seq: item.seq, At: item.at, Guest: &unsentGuest{Kind: item.kind, Subject: item.subject, DisplayName: item.displayName, Image: item.image, At: item.at, Request: item.request, Action: item.action, Waited: item.waited}}, nil)
	if err == nil {
		s.guestHeld = append(s.guestHeld, item)
	}
	if item.kind == "participant" {
		c.memberMu.Unlock()
	}
	if err != nil {
		c.mu.Unlock()
		return 503, "control_uncertain"
	}
	start := (s.state == "stopped" || s.state == "start_failed" || s.dead && s.state != "starting") && !s.waking && !s.compacting
	if start {
		s.state = "starting"
		s.startProblem = ""
		s.lazy = true
	}
	deliver := !start && !notRunning(s)
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
	if start {
		go c.startHeld(s)
	} else if deliver {
		go c.deliverGuest(s)
	}
	return 0, ""
}

// holdBehindGuestLocked holds the owner's send behind a participant's
// message or release that still waits for a live Pi, and lets the shared
// order deliver both. Caller holds c.mu; it is released here.
func (c *ConversationController) holdBehindGuestLocked(w http.ResponseWriter, s *conversation, message, commandID string, questionReply bool, delivery string, replaces []string) {
	size := len(message)
	for _, h := range s.held {
		size += len(h.text) + 2
	}
	if c.closed || s.state == "stopping" || len(s.commands) >= maxConversationCommands || len(s.held)+len(s.guestHeld) >= maxHeldMessages || size > maxHeldBytes {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	h := heldMessage{id: commandID, text: message, seq: s.nextHeldSeq(), questionReply: questionReply}
	if err := c.keepAdmittedUnsentLocked(s, unsentMessage{ID: h.id, Kind: "send", Text: h.text, Seq: h.seq, QuestionReply: questionReply, Delivery: delivery}, nil, replaces); err != nil {
		c.mu.Unlock()
		if errors.Is(err, errReplacesGone) {
			snapshotError(w, 409, "replaces_gone")
		} else {
			snapshotError(w, 503, "native_source_unavailable")
		}
		return
	}
	s.commands[commandID] = true
	s.held = append(s.held, h)
	c.receipt(s, commandID, "held")
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
	go c.deliverHeld(s)
	historyJSON(w, map[string]any{"schema_version": 1, "command_id": commandID, "state": "held"})
}

// releaseControl is the owner's answer on a waiting request's card.
type releaseControl struct {
	Request string `json:"request"`
	Subject string `json:"subject"`
	Action  string `json:"action"` // allow_all, approve_each, decline
}

// releaseRequest serves POST /api/v1/conversations/<id>/requests on the
// owner's daemon.sock: Salli kaikki, Hyväksy yksitellen or Älä salli. The
// companion writes the release as a Habitat line and checks against the
// branch that the request is still waiting.
func (c *ConversationController) releaseRequest(w http.ResponseWriter, r *http.Request, id string) {
	if !multiplayerEnabled(c.home) {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	model, err := readMultiplayerModel(c.home, id)
	if err != nil || model == "" {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if shared, problem := c.multiplayerContinuation(r.Context(), id); problem != "" {
		if refusal := shared.refusal(c.home); refusal != nil {
			writeAIRuleRefusal(w, refusal)
			return
		}
		snapshotError(w, 503, problem)
		return
	}
	var in releaseControl
	if decodeControl(r, &in, 1024) != nil || !sessionIDPattern.MatchString(in.Request) || !validMemberSubject(in.Subject) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	switch in.Action {
	case "allow_all", "approve_each", "decline":
	default:
		snapshotError(w, 400, "invalid_request")
		return
	}
	if _, archived, err := c.shareableConversation(id); err != nil || archived {
		if err != nil {
			memberSourceError(w, err)
		} else {
			snapshotError(w, 409, "conversation_archived")
		}
		return
	}
	// The line names the requester as the record names them; someone
	// removed since is named as their waiting request in native history
	// names them, and only failing that by their subject.
	name := ""
	c.memberMu.Lock()
	if record, err := loadMembership(c.home); err == nil {
		if conv := record.Conversations["pi:"+id]; conv != nil {
			if at := conv.member(in.Subject); at >= 0 {
				name = conv.Members[at].DisplayName
			}
		}
	}
	c.memberMu.Unlock()
	if name == "" {
		name = in.Subject
		// The whole branch is read, as the owner's facts are.
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(historyReadWait))
		if source, err := c.noticeSource(id); err == nil && source != nil {
			if facts, ok := readSharedFacts(source.path, c.cfg.UID); ok {
				for _, w := range facts.Waiting {
					if w.Request == in.Request && w.Subject == in.Subject {
						name = w.DisplayName
					}
				}
			}
		}
	}
	lineID, ok := uuid()
	if !ok {
		snapshotError(w, 503, "control_uncertain")
		return
	}
	item := guestHeld{kind: "release", id: lineID, subject: in.Subject, displayName: name, at: time.Now().UTC().Format(time.RFC3339Nano), request: in.Request, action: in.Action}
	if status, code := c.enqueueGuest(id, item); status != 0 {
		snapshotError(w, status, code)
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "line_id": lineID, "request": in.Request, "state": "held"})
}

// deliverGuest hands the oldest held participant message or release to an
// idle Pi. Like a scheduled wake it holds the owner's sends (s.waking) until
// the run it starts begins, so the two never race into Pi.
func (c *ConversationController) deliverGuest(s *conversation) {
	c.guestMu.Lock()
	defer c.guestMu.Unlock()
	c.mu.Lock()
	if c.closed || c.sessions[s.id] != s || s.dead || !liveChild(s) || notRunning(s) || s.state == "stopping" || s.waking || s.compacting || s.reloading || s.rewinding || s.aborting || s.runActive || s.questionID != "" || (s.state != "idle" && s.state != "rejected") || !participantFirst(s) {
		c.mu.Unlock()
		return
	}
	if s.guestHeld[0].kind == "participant" && c.guestsPaused() {
		c.parkGuestsLocked(s)
		c.mu.Unlock()
		go c.deliverHeld(s)
		return
	}
	head := s.guestHeld[0]
	batch := []string{head.id}
	waited := head.waited
	text := head.text
	if head.kind == "participant" && head.image == nil {
		// Keep an image with its own caption and message ID. Consecutive
		// text-only messages from one person are one run; never joined
		// with the owner's held text or another person's.
		for _, next := range s.guestHeld[1:] {
			if next.kind != "participant" || next.image != nil || next.subject != head.subject || (len(s.held) > 0 && s.held[0].seq < next.seq) || len(text)+2+len(next.text) > maxParticipantText {
				break
			}
			text += "\n\n" + next.text
			batch = append(batch, next.id)
			waited = waited || next.waited
		}
	}
	for i := range s.guestHeld {
		if containsString(batch, s.guestHeld[i].id) {
			s.guestHeld[i].delivering = true
		}
	}
	s.waking = true
	c.markSentLocked(s, batch, text)
	generation := s.rpc.processGeneration
	c.mu.Unlock()
	release := func(drop bool) {
		c.mu.Lock()
		if drop && !c.closed {
			c.dropUnsentLocked(s, batch...)
		}
		s.waking = false
		for i := range s.guestHeld {
			s.guestHeld[i].delivering = false
		}
		if drop {
			kept := s.guestHeld[:0]
			for _, h := range s.guestHeld {
				if !containsString(batch, h.id) {
					kept = append(kept, h)
				}
			}
			clear(s.guestHeld[len(kept):])
			s.guestHeld = kept
		}
		if c.journal != nil {
			c.journal.appendInvalidation("pi:" + s.id)
		}
		c.mu.Unlock()
	}
	var request map[string]any
	if head.kind == "participant" {
		// Checked against the record as it is now, not as it was sent.
		mode := c.sharedMode()
		if mode == siterules.SharedOff {
			// The rule closed since the look above: the messages wait.
			release(false)
			c.mu.Lock()
			c.parkGuestsLocked(s)
			c.mu.Unlock()
			go c.deliverHeld(s)
			return
		}
		member, ok := c.authorizeGuestUnder(mode, s.id, guestParticipant{Subject: head.subject, DisplayName: head.displayName}, false)
		if !ok {
			release(true)
			diagnostic.New(os.Stderr, "daemon").Info("participant_message", "outcome", "dropped", "reason", "not_member", "agent_id", "pi:"+s.id)
			go c.deliverHeld(s)
			return
		}
		if waited {
			member.Role = roleParticipant // the owner can still let it go on
		}
		message := map[string]any{"message_id": head.id, "subject": member.Subject, "display_name": member.DisplayName, "role": member.Role, "generation": member.Generation, "text": text, "at": head.at}
		if head.image != nil {
			message["image"] = head.image
		}
		request = map[string]any{"op": "participant_message", "session_id": s.id, "generation": generation, "message": message}
	} else {
		line := map[string]any{"line_id": head.id, "kind": "continue", "request": head.request, "subject": head.subject, "display_name": head.displayName, "at": head.at}
		switch head.action {
		case "allow_all":
			line["mode"] = "tools"
		case "approve_each":
			line["mode"] = "approve_each"
		default:
			line["kind"] = "declined"
		}
		request = map[string]any{"op": "release", "session_id": s.id, "generation": generation, "line": line}
	}
	var outcome struct {
		Delivered bool   `json:"delivered"`
		Reason    string `json:"reason"`
	}
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	err := s.rpc.processRequest(ctx, request, &outcome)
	cancel()
	if err != nil || !outcome.Delivered {
		// A request the branch no longer has waiting is answered already;
		// a busy Pi gets the item again at its next settle.
		drop := err == nil && (outcome.Reason == "not_waiting" || outcome.Reason == "conversation_mismatch")
		release(drop)
		if drop {
			diagnostic.New(os.Stderr, "daemon").Info("participant_message", "outcome", "dropped", "reason", outcome.Reason, "kind", head.kind, "agent_id", "pi:"+s.id)
			go c.deliverHeld(s)
		}
		return
	}
	c.mu.Lock()
	kept := s.guestHeld[:0]
	for _, h := range s.guestHeld {
		if !containsString(batch, h.id) {
			kept = append(kept, h)
		}
	}
	clear(s.guestHeld[len(kept):])
	s.guestHeld = kept
	s.lastUsed = time.Now()
	// A decline starts no run, and a retry that finds the item already in
	// the branch starts none either: the next item may go at once.
	noRun := head.kind == "release" && head.action == "decline" || outcome.Reason == "already_delivered"
	c.mu.Unlock()
	if noRun {
		release(false)
		go c.deliverHeld(s)
		return
	}
	// The run begins at Pi's agent_start, which ends the hold; should it
	// never come, the owner's messages must not wait for it.
	deadline := time.Now().Add(10 * time.Second)
	for {
		c.mu.Lock()
		waiting := c.sessions[s.id] == s && s.waking
		c.mu.Unlock()
		if !waiting || time.Now().After(deadline) {
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	release(false)
	// What waits behind it goes when Pi is free again: if the run already
	// settled, no later settle will dispatch it.
	go c.deliverHeld(s)
}

func containsString(list []string, v string) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}
