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

func (c *ConversationController) handoffAnswerRoute(w http.ResponseWriter, id *string, commandID, message, key, path string, clarify bool, kind string) bool {
	if path != "" || clarify || kind != "send" {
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
		path := s.historyPath
		c.mu.Unlock()
		if path == "" {
			path = c.nativePathForQuestion(source)
		}
		if path != "" && openQuestionExcerpt(path, c.cfg.UID, key) != "" {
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
	return false
}

func (c *ConversationController) flushHandoffAnswers(o *handoffAttempt, target string) {
	if o == nil || target == "" {
		return
	}
	c.mu.Lock()
	list := o.pendingAnswers
	o.pendingAnswers = nil
	c.mu.Unlock()
	for _, answer := range list {
		reply := map[string]any{"entry_key": answer.EntryKey}
		if answer.Path != "" {
			reply["path"] = answer.Path
		}
		if answer.Clarify {
			reply["clarify"] = true
		}
		body, err := json.Marshal(map[string]any{"message": answer.Message, "command_id": answer.CommandID, "reply_to": reply})
		if err != nil {
			continue
		}
		req, err := http.NewRequestWithContext(context.Background(), "POST", "/", bytes.NewReader(body))
		if err != nil {
			continue
		}
		req.Header.Set("Content-Type", "application/json")
		req.ContentLength = int64(len(body))
		c.admitMessage(new(handoffResponse), req, target, "follow_up", true, nil)
	}
}
