//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/open-habitat/open-habitat/internal/replyblock"
)

// A source can still be open while its handoff proves the successor's
// opening. An answer typed in either conversation just before or after the
// switch must reach the successor once: hold answers to the source's open
// question on the attempt, and forward answers to a question already moved.
type handoffPendingAnswer struct {
	CommandID string `json:"command_id"`
	Message   string `json:"message"`
	EntryKey  string `json:"entry_key"`
	Excerpt   string `json:"excerpt,omitempty"`
	Path      string `json:"path,omitempty"`
	Clarify   bool   `json:"clarify,omitempty"`
}

func (c *ConversationController) handoffAnswerRoute(w http.ResponseWriter, id *string, kind *string, commandID, message, key, path string, clarify bool) bool {
	if path != "" || clarify {
		return false
	}
	source := *id
	c.mu.Lock()
	s := c.sessions[source]
	if s != nil && !s.dead && s.handoff != nil && (s.handoff.starting || s.handoff.claimed) {
		if _, exists := pendingReplies(c.home, s)[key]; exists {
			c.mu.Unlock()
			snapshotError(w, 409, "reply_target_gone")
			return true
		}
		for _, pending := range s.handoff.pendingAnswers {
			if pending.CommandID == commandID {
				c.mu.Unlock()
				historyJSON(w, map[string]any{"schema_version": 1, "command_id": commandID, "state": "pending"})
				return true
			}
			if pending.EntryKey == key {
				c.mu.Unlock()
				snapshotError(w, 409, "reply_target_gone")
				return true
			}
		}
		path := s.historyPath
		c.mu.Unlock()
		if path == "" {
			path = c.nativePathForQuestion(source)
		}
		excerpt := ""
		if path != "" {
			excerpt = openQuestionExcerpt(path, c.cfg.UID, key)
		}
		if path != "" && excerpt != "" {
			c.mu.Lock()
			s = c.sessions[source]
			if s != nil && !s.dead && s.handoff != nil && (s.handoff.starting || s.handoff.claimed) {
				o := s.handoff
				found := false
				for _, pending := range o.pendingAnswers {
					if pending.CommandID == commandID {
						found = true
						break
					}
					if pending.EntryKey == key {
						c.mu.Unlock()
						snapshotError(w, 409, "reply_target_gone")
						return true
					}
				}
				if !found {
					o.pendingAnswers = append(o.pendingAnswers, handoffPendingAnswer{CommandID: commandID, Message: message, EntryKey: key, Excerpt: excerpt})
				}
				c.mu.Unlock()
				historyJSON(w, map[string]any{"schema_version": 1, "command_id": commandID, "state": "pending"})
				return true
			}
			c.mu.Unlock()
		}
	} else {
		c.mu.Unlock()
	}
	state, err := loadVisibility(c.home)
	if err != nil {
		return false
	}
	link := handoffAnnotation(state, source)
	if link.To == "" || link.To == source {
		return false
	}
	if problem := c.subscriptionTransfer(source, link.To); problem != "" {
		subscriptionProblem(w, problem)
		return true
	}
	c.mu.Lock()
	if entry := c.lateHandoffs[link.To]; entry != nil {
		for _, pending := range entry.pendingAnswers {
			if pending.CommandID == commandID {
				c.mu.Unlock()
				historyJSON(w, map[string]any{"schema_version": 1, "command_id": commandID, "state": "pending"})
				return true
			}
			if pending.EntryKey == key {
				c.mu.Unlock()
				snapshotError(w, 409, "reply_target_gone")
				return true
			}
		}
	}
	targetSession := c.sessions[link.To]
	spent := targetSession != nil && targetSession.commands[commandID]
	c.mu.Unlock()
	if spent {
		*id = link.To
		if c.handoffAnswerKind(link.To) == "follow_up" {
			*kind = "follow_up"
		} else {
			*kind = "send"
		}
		return false
	}
	sourcePath := c.nativePathForQuestion(source)
	destPath := c.nativePathForQuestion(link.To)
	if sourcePath == "" || destPath == "" {
		return false
	}
	if openQuestionExcerpt(sourcePath, c.cfg.UID, key) != "" {
		return false
	}
	if openQuestionExcerpt(destPath, c.cfg.UID, key) == "" {
		return false
	}
	*id = link.To
	c.mu.Lock()
	target := c.sessions[link.To]
	running := target != nil && liveChild(target) && (target.runActive || target.state == "accepted" || target.state == "pending")
	c.mu.Unlock()
	if running {
		*kind = "follow_up"
	} else {
		*kind = "send"
	}
	return false
}

func (c *ConversationController) handoffAnswerKind(target string) string {
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[target]
	if s != nil && liveChild(s) && (s.runActive || s.state == "accepted" || s.state == "pending") {
		return "follow_up"
	}
	return "send"
}

func undeliveredHandoffUnsent(answer handoffPendingAnswer) unsentMessage {
	text := answer.Message
	if answer.Excerpt != "" {
		text = replyblock.Build(answer.EntryKey, answer.Excerpt, answer.Message)
	}
	return unsentMessage{ID: answer.CommandID, Kind: "send", Text: text, At: stamp(time.Now()), QuestionReply: answer.Excerpt != "", Problem: unsentUndelivered}
}

// keepHandoffAnswersLocked writes held answers to the target conversation's
// unsent store. Caller holds c.mu and c.home is set for a durable target.
func (c *ConversationController) keepHandoffAnswersLocked(target *conversation, answers []handoffPendingAnswer) {
	if target == nil {
		return
	}
	for _, answer := range answers {
		m := undeliveredHandoffUnsent(answer)
		if c.keepUnsentLocked(target, m, nil) == nil {
			if target.commands == nil {
				target.commands = map[string]bool{}
			}
			target.commands[m.ID] = true
			target.setReceipt(m.ID, "kept")
		}
	}
}

func (c *ConversationController) recordUndeliveredHandoffAnswer(answer handoffPendingAnswer, targets ...string) bool {
	for _, id := range targets {
		if id == "" {
			continue
		}
		c.mu.Lock()
		s := c.sessions[id]
		if c.home != "" && s != nil {
			m := undeliveredHandoffUnsent(answer)
			if c.keepUnsentLocked(s, m, nil) == nil {
				if s.commands == nil {
					s.commands = map[string]bool{}
				}
				s.commands[m.ID] = true
				s.setReceipt(m.ID, "kept")
				c.invalidateLocked(s)
				c.mu.Unlock()
				return true
			}
		}
		c.mu.Unlock()
	}
	return false
}

func (c *ConversationController) flushHandoffAnswers(o *handoffAttempt, target, fallback string, final bool) {
	if o == nil || target == "" {
		return
	}
	deliver := func(answer handoffPendingAnswer, to string) bool {
		from := fallback
		if from == "" {
			from = target
		}
		if c.subscriptionTransfer(from, to) != "" {
			return false
		}
		route, problem := c.subscriptionConversation(to)
		if problem != "" {
			return false
		}
		reply := map[string]any{"entry_key": answer.EntryKey}
		if answer.Path != "" {
			reply["path"] = answer.Path
		}
		if answer.Clarify {
			reply["clarify"] = true
		}
		var encoded bytes.Buffer
		encoder := json.NewEncoder(&encoded)
		encoder.SetEscapeHTML(false)
		payload := map[string]any{"message": answer.Message, "command_id": answer.CommandID, "reply_to": reply}
		if route.assigned() {
			payload["expected_assignment_revision"] = route.choice.Revision
		}
		if encoder.Encode(payload) != nil {
			return false
		}
		body := bytes.TrimSuffix(encoded.Bytes(), []byte("\n"))
		req, err := http.NewRequestWithContext(context.Background(), "POST", "/", bytes.NewReader(body))
		if err != nil {
			return false
		}
		req.Header.Set("Content-Type", "application/json")
		req.ContentLength = int64(len(body))
		res := new(handoffResponse)
		c.admitMessage(res, req, to, c.handoffAnswerKind(to), true, nil)
		return res.code == http.StatusOK
	}
	waitReady := func(to string) {
		deadline := time.Now().Add(5 * time.Second)
		for {
			c.mu.Lock()
			s := c.sessions[to]
			pending := s != nil && s.state == "pending"
			c.mu.Unlock()
			if !pending || time.Now().After(deadline) {
				return
			}
			time.Sleep(20 * time.Millisecond)
		}
	}
	var failed []handoffPendingAnswer
	for {
		c.mu.Lock()
		if len(o.pendingAnswers) == 0 {
			c.mu.Unlock()
			break
		}
		answer := o.pendingAnswers[0]
		o.pendingAnswers = o.pendingAnswers[1:]
		c.mu.Unlock()
		waitReady(target)
		if deliver(answer, target) {
			continue
		}
		if fallback != "" && fallback != target {
			waitReady(fallback)
			if deliver(answer, fallback) {
				continue
			}
		}
		if final && c.recordUndeliveredHandoffAnswer(answer, target, fallback) {
			continue
		}
		failed = append(failed, answer)
	}
	if len(failed) > 0 {
		c.mu.Lock()
		o.pendingAnswers = append(failed, o.pendingAnswers...)
		c.mu.Unlock()
	}
}
