//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// scheduleRunPrompt builds the instruction a scheduled run starts with.
func scheduleRunPrompt(s schedule, run scheduleRun, previous *scheduleRun) (string, bool) {
	block := scheduleblock.Run{ScheduleID: s.ID, Name: s.Name, N: run.N, DueAt: parseStamp(run.DueAt), StartedAt: parseStamp(run.StartedAt), Trigger: run.Trigger, Quiet: s.Notify == "attention"}
	if previous != nil && previous.AgentID != "" {
		state := previous.State
		if state == "skipped" {
			state = "failed"
		}
		block.Previous = &scheduleblock.Previous{AgentID: previous.AgentID, State: state, DueAt: parseStamp(previous.DueAt)}
	}
	if !block.Valid() {
		return "", false
	}
	if run.Admission != nil {
		return scheduleblock.BuildAnchored(block, s.Prompt), true
	}
	return scheduleblock.Build(block, s.Prompt), true
}

// previousRunBefore is the newest earlier run with a conversation.
func (c *ConversationController) previousRunBefore(s schedule, n int) *scheduleRun {
	for i := len(s.Runs) - 1; i >= 0; i-- {
		if s.Runs[i].N != n {
			continue
		}
		for j := i - 1; j >= 0; j-- {
			if r := s.Runs[j]; r.AgentID != "" && r.State != "skipped" {
				copy := r
				return &copy
			}
		}
		return nil
	}
	return nil
}

// switchModelForRetry changes the model of an existing conversation through
// Pi's native setter, before the instruction is sent again. Pi validates the
// route's auth again here and records the model change in its session.
func switchModelForRetry(s *conversation, choice scheduleModelChoice) error {
	wire, _ := json.Marshal(&piStartupChoice{Provider: choice.Provider, Model: choice.Model, Thinking: choice.thinking, Source: "explicit"})
	accepted, err := s.rpc.request("set_model", string(wire), 10*time.Second)
	if err != nil || !accepted {
		return errors.New("model switch failed")
	}
	if choice.thinking != "" {
		accepted, err = s.rpc.request("set_thinking_level", choice.thinking, 10*time.Second)
		if err != nil || !accepted {
			return errors.New("thinking switch failed")
		}
	}
	return nil
}

// retryScheduleRunWithFallback switches an empty failed run's conversation to
// the schedule's fallback and sends the same instruction again. It persists
// the fallback choice before sending so a restart never tries a second time.
func (c *ConversationController) retryScheduleRunWithFallback(s schedule, r scheduleRun, o scheduleOutcome) (bool, string, string, scheduleOutcome) {
	primaryPair := ""
	if r.Model != nil {
		primaryPair = *r.Model
	}
	configured := s.FallbackModel
	if configured == "" || o.evidence == nil || !o.empty {
		return false, "", "", o
	}
	reason := o.evidence.Cause
	if ok, _, _ := c.scheduleGate(); !ok {
		return false, "", "", o
	}
	if primaryPair != "" {
		provider, model, _ := strings.Cut(primaryPair, "/")
		if c.aiRefusal(context.Background(), provider, model, true) != nil {
			return false, "", "", o
		}
	}
	choice, code, _ := c.checkScheduleFallback(context.Background(), s.WorkspaceID, primaryPair, configured, s.FallbackThinking)
	if code == "fallback_model_conflict" {
		return false, "", "", o
	}
	if code != "" {
		return false, configured, reason, o
	}
	message, ok := scheduleRunPrompt(s, r, c.previousRunBefore(s, r.N))
	if !ok {
		return false, configured, reason, o
	}
	// Reserve the live conversation before recording the fallback, so a
	// restart that left no live conversation never names a fallback it did
	// not try.
	conversation, err := c.reserveScheduleConversation(r.AgentID)
	if err != nil {
		return false, "", "", o
	}
	if r.Admission != nil {
		return c.retryScheduleAttempt(s, r, o, conversation, choice, message)
	}
	persisted := false
	err = changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i := range value.Schedules {
			if value.Schedules[i].ID != s.ID {
				continue
			}
			for j := range value.Schedules[i].Runs {
				run := &value.Schedules[i].Runs[j]
				if run.N != r.N || run.State != "running" {
					continue
				}
				run.FallbackModel = new(choice.pair())
				run.FallbackReason = reason
				persisted = true
				return true, nil
			}
		}
		return false, nil
	})
	if err != nil || !persisted {
		c.releaseScheduleConversation(conversation)
		return false, "", "", o
	}
	if err := c.finishScheduleFallback(conversation, choice, message); err != nil {
		return false, choice.pair(), reason, o
	}
	return true, "", "", o
}

func (c *ConversationController) reserveScheduleConversation(agentID string) (*conversation, error) {
	id := strings.TrimPrefix(agentID, "pi:")
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[id]
	if s == nil || s.dead || s.rpc == nil || s.rpc.closing.Load() || s.rpc.overflow.Load() || s.rpc.inputEndCause() != "" ||
		s.state != "idle" || s.runActive || s.runAborted || s.aborting || s.recapping || s.questionID != "" ||
		len(s.held) > 0 || len(s.guestHeld) > 0 || c.archivingLocked(id) || c.closed {
		return nil, errors.New("conversation not ready")
	}
	s.state = "pending"
	return s, nil
}

func (c *ConversationController) releaseScheduleConversation(s *conversation) {
	c.mu.Lock()
	if c.sessions[s.id] == s && s.state == "pending" {
		s.state = "idle"
	}
	c.mu.Unlock()
}

// finishScheduleFallback changes the reserved conversation's model and admits
// the instruction again.
func (c *ConversationController) finishScheduleFallback(s *conversation, choice scheduleModelChoice, message string) error {
	if err := switchModelForRetry(s, choice); err != nil {
		c.releaseScheduleConversation(s)
		return err
	}
	c.mu.Lock()
	if c.sessions[s.id] != s || s.dead || s.state != "pending" {
		c.mu.Unlock()
		return errors.New("conversation changed")
	}
	s.state = "idle"
	s.startupChoice = &piStartupChoice{Provider: choice.Provider, Model: choice.Model, Thinking: choice.thinking, Source: "explicit"}
	s.launchChoice = s.startupChoice
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
	command, ok := uuid()
	if !ok {
		return errors.New("command id unavailable")
	}
	status, _ := c.internalCall(context.Background(), func(w http.ResponseWriter, r *http.Request) {
		c.sendKind(w, r, s.id, "send")
	}, map[string]any{"message": message, "command_id": command})
	if status != 200 {
		return errors.New("prompt not admitted")
	}
	return nil
}
