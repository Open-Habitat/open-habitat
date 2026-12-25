//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
)

// A source can still be open while its handoff proves the successor's
// opening. An answer typed in either conversation just before or after the
// switch must reach the successor once: hold answers to the source's open
// question on the attempt, and forward answers to a question already moved.
type handoffPendingAnswer struct {
	CommandID string `json:"command_id"`
	Message   string `json:"message"`
	EntryKey  string `json:"entry_key"`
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
	if s != nil && !s.dead && s.handoff != nil && s.handoff.claimed {
		if _, exists := pendingReplies(c.home, s)[key]; exists {
			c.mu.Unlock()
			snapshotError(w, 409, "reply_target_gone")
			return true
		}
		path := s.historyPath
		c.mu.Unlock()
		if path == "" {
			path = c.nativePathForQuestion(source)
		}
		if path != "" && openQuestionExcerpt(path, c.cfg.UID, key) != "" {
			c.mu.Lock()
			s = c.sessions[source]
			if s != nil && !s.dead && s.handoff != nil && s.handoff.claimed {
				o := s.handoff
				found := false
				for _, pending := range o.pendingAnswers {
					if pending.CommandID == commandID {
						found = true
						break
					}
				}
				if !found {
					o.pendingAnswers = append(o.pendingAnswers, handoffPendingAnswer{CommandID: commandID, Message: message, EntryKey: key})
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

func (c *ConversationController) flushHandoffAnswers(o *handoffAttempt, target, fallback string) {
	if o == nil || target == "" {
		return
	}
	deliver := func(answer handoffPendingAnswer, to string) bool {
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
		if encoder.Encode(map[string]any{"message": answer.Message, "command_id": answer.CommandID, "reply_to": reply}) != nil {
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
	for {
		c.mu.Lock()
		if len(o.pendingAnswers) == 0 {
			c.mu.Unlock()
			return
		}
		answer := o.pendingAnswers[0]
		o.pendingAnswers = o.pendingAnswers[1:]
		c.mu.Unlock()
		if deliver(answer, target) {
			continue
		}
		if fallback != "" && fallback != target && deliver(answer, fallback) {
			continue
		}
		c.mu.Lock()
		o.pendingAnswers = append([]handoffPendingAnswer{answer}, o.pendingAnswers...)
		c.mu.Unlock()
		return
	}
}
