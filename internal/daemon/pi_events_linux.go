//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

// Only validated, bounded native fields cross into the public journal.
func (c *ConversationController) publishDelta(agent string, raw json.RawMessage) {
	var e struct {
		Type                  string          `json:"type"`
		Entry                 json.RawMessage `json:"entry"`
		AssistantMessageEvent struct {
			Type         string `json:"type"`
			Delta        string `json:"delta"`
			ContentIndex int    `json:"contentIndex"`

			ToolCall struct {
				ID        string          `json:"id"`
				Name      string          `json:"name"`
				Arguments json.RawMessage `json:"arguments"`
			} `json:"toolCall"`
		} `json:"assistantMessageEvent"`
		Message struct {
			Role         string `json:"role"`
			StopReason   string `json:"stopReason"`
			ErrorMessage string `json:"errorMessage"`
		} `json:"message"`
		WillRetry     bool            `json:"willRetry"`
		Aborted       bool            `json:"aborted"`
		ErrorMessage  string          `json:"errorMessage"`
		Reason        string          `json:"reason"`
		Attempt       int             `json:"attempt"`
		MaxAttempts   int             `json:"maxAttempts"`
		DelayMs       int             `json:"delayMs"`
		Success       bool            `json:"success"`
		Name          string          `json:"name"`
		Level         string          `json:"level"`
		ID            string          `json:"id"`
		Delta         string          `json:"delta"`
		Args          json.RawMessage `json:"args"`
		PartialResult json.RawMessage `json:"partialResult"`
		Result        json.RawMessage `json:"result"`
		ToolCallID    string          `json:"toolCallId"`
		ToolName      string          `json:"toolName"`
		IsError       bool            `json:"isError"`
	}
	if json.Unmarshal(raw, &e) != nil {
		return
	}
	switch e.Type {
	case "agent_start":
		c.journal.reset(agent, "running")
		c.journal.progress(agent, "pi.lifecycle", map[string]any{"signal": e.Type})
	case "turn_start":
		c.journal.turnStart(agent)
		c.journal.progress(agent, "pi.lifecycle", map[string]any{"signal": e.Type})
	case "turn_end", "agent_end", "agent_settled":
		c.journal.progress(agent, "pi.lifecycle", map[string]any{"signal": e.Type, "will_retry": e.WillRetry})
	case "message_end":
		if reason := piStopReason(e.Message.StopReason, e.Message.ErrorMessage); e.Message.Role == "assistant" && (reason == "error" || reason == "aborted") {
			c.journal.progress(agent, "pi.lifecycle", map[string]any{"signal": "message_" + reason})
		}
	case "bash_execution_update":
		// The local command output is a delta, not a fresh history entry.
		// Coalescing prevents a chatty command from exhausting the tail.
		c.journal.delta(agent, "bash.output", e.Delta, 0)
	case "session_info_changed", "thinking_level_changed", "entry_appended", "compaction_start", "compaction_end":
		if e.Type == "entry_appended" {
			if key, limit := nativeUsageWarning(e.Entry); limit != nil {
				c.journal.progress(agent, "extension.visible", map[string]any{"method": "notify", "key": key, "clear": false, "provider_limit": limit})
				return
			}
		}
		payload := map[string]string{"marker": e.Type}
		if e.Type == "session_info_changed" {
			payload["text"] = liveText(e.Name)
		}
		if e.Type == "thinking_level_changed" {
			payload["text"] = liveText(e.Level)
		}
		if e.Type == "compaction_start" || e.Type == "compaction_end" {
			payload["text"] = liveText(e.Reason)
		}
		if e.Type == "compaction_end" {
			payload["outcome"] = compactionEndOutcome(e.Result, e.Aborted, e.ErrorMessage)
		}
		c.journal.progress(agent, "pi.marker", payload)
	case "auto_retry_start", "auto_retry_end", "summarization_retry_scheduled", "summarization_retry_attempt_start", "summarization_retry_finished":
		c.journal.progress(agent, "pi.retry", map[string]any{"signal": e.Type, "attempt": max(0, e.Attempt), "max_attempts": max(0, e.MaxAttempts), "delay_ms": max(0, e.DelayMs), "success": e.Success})
	case "message_update":
		if e.AssistantMessageEvent.ContentIndex < 0 {
			return
		}
		switch e.AssistantMessageEvent.Type {
		case "thinking_delta":
			// Pi 1.3 wire events are delta-only. Providers keep opaque
			// signatures/redacted payloads outside delta; only visible text
			// (or the literal redaction placeholder) reaches this field.
			c.journal.delta(agent, "assistant.thinking.delta", e.AssistantMessageEvent.Delta, e.AssistantMessageEvent.ContentIndex)
		case "text_delta":
			c.journal.delta(agent, "assistant.delta", e.AssistantMessageEvent.Delta, e.AssistantMessageEvent.ContentIndex)
		case "toolcall_delta":
			if text := liveText(e.AssistantMessageEvent.Delta); text != "" {
				c.journal.delta(agent, "assistant.toolcall.delta", text, e.AssistantMessageEvent.ContentIndex)
			}
		case "toolcall_end":
			call := e.AssistantMessageEvent.ToolCall
			if validLiveID(call.ID) && validLiveID(call.Name) {
				payload := map[string]any{"content_index": e.AssistantMessageEvent.ContentIndex, "tool_call_id": call.ID, "tool_name": call.Name}
				if text := liveJSON(call.Arguments); text != "" && call.Name != "process" {
					payload["text"] = text
				} else if call.Name == "process" {
					payload["text"] = processToolArguments(call.Arguments)
				}
				c.journal.progress(agent, "assistant.toolcall.end", payload)
			}
		}
	case "tool_execution_start", "tool_execution_update", "tool_execution_end":
		if len(e.ToolCallID) < 1 || len(e.ToolCallID) > 200 || len(e.ToolName) < 1 || len(e.ToolName) > 200 {
			return
		}
		kind, state := "tool.updated", "running"
		if e.Type == "tool_execution_start" {
			kind = "tool.started"
		}
		if e.Type == "tool_execution_end" {
			kind = "tool.finished"
			state = "succeeded"
			if e.IsError {
				state = "failed"
			}
		}
		payload := map[string]any{"tool_call_id": e.ToolCallID, "tool_name": e.ToolName, "state": state}
		if text := liveJSON(e.Args); text != "" && e.ToolName != "process" {
			payload["arguments"] = text
		} else if e.ToolName == "process" {
			if text := processToolArguments(e.Args); text != "" {
				payload["arguments"] = text
			}
		}
		result := e.PartialResult
		if e.Type == "tool_execution_end" {
			result = e.Result
		}
		if e.ToolName != "process" {
			if text := liveResult(result, kind == "tool.updated"); text != "" {
				payload["text"] = text
			}
		} else if e.Type == "tool_execution_end" {
			payload["text"] = processToolResult(result)
		}
		if e.Type == "tool_execution_end" {
			if cause := liveBashFailure(e.ToolName, e.IsError, result); cause != nil {
				payload["failure_cause"] = cause
			}
			if outcomes := projectedToolOutcomes(result, e.ToolName, e.IsError); len(outcomes) > 0 {
				payload["tool_outcomes"] = outcomes
			}
		}
		if e.Type == "tool_execution_update" {
			c.journal.toolUpdate(agent, e.ToolCallID, payload)
		} else {
			c.journal.progress(agent, kind, payload)
		}
	default:
		// Unknown Pi event payloads are unchecked. Only its bounded type name
		// crosses the journal; RPC acknowledgements are not conversation data.
		if safeNativeType(e.Type) && e.Type != "response" && e.Type != "extension_ui_request" && e.Type != "message_start" && e.Type != "queue_update" {
			c.journal.progress(agent, "unknown.native", map[string]any{"native_type": e.Type, "content": map[string]any{"media_type": "text/plain", "text": "Pi event not supported", "complete": true}})
		}
	}
}

func (c *ConversationController) drain(s *conversation) {
	if s.rpc.eventsDrained != nil {
		defer close(s.rpc.eventsDrained)
	}
	// Pi RPC deltas omit cumulative partials. Identity comes from toolcall_start
	// and is scoped to one assistant message, not inferred from argument text.
	toolNames := map[int]string{}
	for e := range s.rpc.events {
		if reply := s.rpc.takeBashReply(e); reply != nil {
			reply <- e // preceding deltas have reached the journal
			continue
		}
		if isClearReply(e) {
			c.reconcileClear(s, e)
			continue
		}
		c.mu.Lock()
		if s.dead || (c.sessions[s.id] != nil && c.sessions[s.id] != s) {
			c.mu.Unlock()
			// Reap/replacement ends publication, not response delivery. A
			// completion may still be queued behind this obsolete delta.
			continue
		}
		var frame struct {
			Type    string `json:"type"`
			Aborted bool   `json:"aborted"`
			CallID  string `json:"toolCallId"`
			Entry   struct {
				Type string `json:"type"`
			} `json:"entry"`
		}
		_ = json.Unmarshal(e, &frame)
		if frame.Type == "entry_appended" && frame.Entry.Type == "usage" {
			// These bytes still change the native revision, but are not progress.
			if c.journal != nil {
				c.journal.invalidateNativeAgent("pi:" + s.id)
			}
			c.mu.Unlock()
			continue
		}
		s.cursor++
		if len(s.events) == 64 {
			s.events = s.events[1:]
			s.lost = true
		}
		switch frame.Type {
		case "message_start", "message_update", "message_end", "tool_execution_start", "tool_execution_update", "tool_execution_end", "bash_execution_update", "queue_update", "turn_start", "agent_start":
			c.noteRecapActivity(s)
		}
		raw := e
		var callFrame struct {
			Message struct {
				Role string `json:"role"`
			} `json:"message"`
			Assistant struct {
				Type  string `json:"type"`
				Name  string `json:"toolName"`
				Index int    `json:"contentIndex"`
			} `json:"assistantMessageEvent"`
		}
		_ = json.Unmarshal(raw, &callFrame)
		if len(c.lateHandoffs) != 0 && (frame.Type == "agent_settled" || frame.Type == "message_end" && callFrame.Message.Role == "assistant") {
			go c.recoverLateHandoff(s.id)
		}
		if frame.Type == "agent_start" || frame.Type == "message_start" && callFrame.Message.Role == "assistant" {
			toolNames = map[int]string{}
		}
		if frame.Type == "message_start" && callFrame.Message.Role == "assistant" {
			s.runInitial = false
		}
		if frame.Type == "turn_end" || frame.Type == "agent_start" {
			s.turnEnded = true
		}
		if frame.Type == "message_start" && callFrame.Message.Role == "assistant" ||
			frame.Type == "message_end" && callFrame.Message.Role == "assistant" ||
			frame.Type == "tool_execution_start" ||
			frame.Type == "message_update" && callFrame.Assistant.Type != "" {
			s.turnEnded = false
			s.releaseDeferredQuestionHandoffs()
		}
		questionHandoffsSettled := frame.Type == "agent_settled" && len(s.questionHandoffs) > 0
		noteQueueDelivery(s, frame.Type, raw)
		c.noteUnsentEvent(s, frame.Type, raw)
		if questionHandoffsSettled && c.journal != nil {
			// Clearing the queue can reopen a question without a JSONL change
			// of its own. Publish that the live answer projection changed.
			c.journal.appendInvalidation("pi:" + s.id)
		}
		if frame.Type == "message_update" && callFrame.Assistant.Type == "toolcall_start" && callFrame.Assistant.Index >= 0 && callFrame.Assistant.Index < 128 {
			toolNames[callFrame.Assistant.Index] = callFrame.Assistant.Name
		}
		hideArguments := frame.Type == "message_update" && callFrame.Assistant.Type == "toolcall_delta" && (toolNames[callFrame.Assistant.Index] == "" || toolNames[callFrame.Assistant.Index] == "process")
		if len(e) > 8192 {
			e, _ = json.Marshal(map[string]any{"type": frame.Type, "truncated": true})
			s.lost = true
		}
		// Model errors may contain provider text or secrets. Never retain
		// the raw native failure in a browser-visible status frame.
		if frame.Type == "message_end" {
			var result struct {
				Message struct {
					Role         string `json:"role"`
					StopReason   string `json:"stopReason"`
					ErrorMessage string `json:"errorMessage"`
				} `json:"message"`
			}
			if json.Unmarshal(raw, &result) == nil && result.Message.Role == "assistant" && result.Message.StopReason == "error" {
				errorText := result.Message.ErrorMessage
				if modelAuthFailure(errorText) || s.rpc.assigned && (strings.Contains(errorText, "OAuth refresh failed for openai-codex") || strings.Contains(errorText, `No API key found for "openai-codex"`)) {
					s.authError = "pi_auth_failed"
					// A provider may have emitted provisional text before the
					// failure. Do not preserve it in the private status tail.
					s.events = []json.RawMessage{}
					if c.journal != nil {
						c.journal.reset("pi:"+s.id, "unknown")
					}
				} else if modelUnsupported(errorText) {
					s.authError = "pi_model_unsupported"
				} else if s.rpc.assigned {
					if providerHTTPStatus(errorText) == "429" {
						s.authError = "subscription_quota_exhausted"
					} else {
						s.authError = "subscription_request_failed"
					}
				}
				e = []byte(`{"type":"message_end","message":{"role":"assistant","stopReason":"error"}}`)
			}
		}
		// Status tail never carries process XML or registry/log paths.
		var processFrame struct {
			Message  json.RawMessage `json:"message"`
			ToolName string          `json:"toolName"`
		}
		_ = json.Unmarshal(raw, &processFrame)
		// Diagnostic status is an allowlisted signal tail, never a second raw RPC
		// transport. Aggregate agent_end/turn_end messages can contain full tool
		// results, and nested message_start/end can contain raw registry details.
		e = diagnosticPiFrame(raw)
		s.events = append(s.events, e)
		if c.journal != nil {
			// The write is this conversation's: a notice for every history
			// made each open page read all its conversations again, up to
			// four times a second while one agent worked.
			if piEventChangesNative(frame.Type) {
				c.journal.invalidateNativeAgent("pi:" + s.id)
			}
		}
		hideSilentTool := (strings.HasPrefix(frame.Type, "tool_execution_") && processFrame.ToolName == silentTool) ||
			(frame.Type == "message_update" && strings.HasPrefix(callFrame.Assistant.Type, "toolcall_") &&
				(callFrame.Assistant.Name == silentTool || toolNames[callFrame.Assistant.Index] == silentTool))
		if c.journal != nil && !hideArguments && !hideSilentTool {
			c.publishDelta("pi:"+s.id, raw)
		}
		if frame.Type == "tool_execution_end" && c.github != nil {
			// A failed git or gh command against GitHub is a hint to look at
			// the connection now, not at the next scheduled check.
			var end struct {
				ToolName string          `json:"toolName"`
				IsError  bool            `json:"isError"`
				Result   json.RawMessage `json:"result"`
			}
			if json.Unmarshal(raw, &end) == nil {
				if text, ok := liveBashFailureText(end.ToolName, end.IsError, end.Result); ok && parseBashFailure(end.ToolName, end.IsError, text) != nil {
					go c.noteGitHubFailure(s.cwd, text)
				}
			}
		}
		if frame.Type == "queue_update" {
			var q struct {
				Steering []string `json:"steering"`
				FollowUp []string `json:"followUp"`
			}
			if json.Unmarshal(raw, &q) == nil && q.Steering != nil && q.FollowUp != nil && len(q.Steering)+len(q.FollowUp) <= 128 {
				valid := true
				for _, text := range append(append([]string{}, q.Steering...), q.FollowUp...) {
					if len(text) > 65536 {
						valid = false
					}
				}
				if valid {
					for _, texts := range [][]string{q.Steering, q.FollowUp} {
						for _, text := range texts {
							s.nativeQuestionWriteSeen(text)
						}
					}
					c.noteUnsentQueued(s, q.Steering, q.FollowUp)
					noteQueueTaken(s, q.Steering, q.FollowUp)
					s.queueSteering, s.queueFollowUp = q.Steering, q.FollowUp
					s.queueRevision++
					if c.journal != nil {
						c.journal.appendEvent("queue.changed", "pi:"+s.id, map[string]any{"revision": fmt.Sprintf("queue_%08d", s.queueRevision), "steering": writtenTexts(c.home, q.Steering), "follow_up": writtenTexts(c.home, q.FollowUp)})
					}
				} else {
					s.rpc.overflow.Store(true)
				}
			} else {
				s.rpc.overflow.Store(true)
			}
		}
		if frame.Type == "extension_ui_request" {
			var q struct {
				ID          string   `json:"id"`
				Method      string   `json:"method"`
				Title       string   `json:"title"`
				Message     string   `json:"message"`
				StatusText  string   `json:"statusText"`
				StatusKey   string   `json:"statusKey"`
				WidgetKey   string   `json:"widgetKey"`
				Text        string   `json:"text"`
				Prefill     string   `json:"prefill"`
				WidgetLines []string `json:"widgetLines"`
				Options     []string `json:"options"`
			}
			if json.Unmarshal(raw, &q) == nil && len(q.ID) > 0 && len(q.ID) <= 200 && utf8.ValidString(q.ID) {
				isPermission, permission := permissionRequest(q.Method, q.Title)
				isApproval, approval := approvalRequest(q.Method, q.Title, q.Options)
				if isApproval {
					// The tool's name is the one-line prompt; the call's
					// complete arguments travel in their own field.
					q.Title, q.Message = "", ""
					if approval != nil {
						q.Title = approval.Tool
					}
				}
				if isPermission {
					// The typed parts replace the encoded title; the prompt is
					// the action, for a view that shows only one line.
					q.Title, q.Message = "", ""
					if permission != nil {
						q.Title = permission.Action
					}
				}
				prompt := q.Title
				prefillFallback := q.Prefill
				if q.Method == "editor" {
					prefillFallback = "" // The draft is not the editor's title.
				}
				for _, candidate := range []string{q.Message, q.StatusText, q.Text, prefillFallback, strings.Join(q.WidgetLines, "\n")} {
					if prompt == "" && candidate != "" {
						prompt = candidate
					}
				}
				if len(prompt) > 1000 {
					prompt = string([]rune(prompt)[:min(len([]rune(prompt)), 250)])
				}
				if prompt == "" {
					prompt = "Pi UI request (no text available)"
				}
				if utf8.ValidString(prompt) && len(prompt) <= 1000 {
					kind := q.Method
					switch kind {
					case "input", "confirm", "select", "editor":
					default:
						kind = "unknown"
					}
					if isPermission {
						kind = "permission"
					}
					if isApproval {
						kind = "approval"
					}
					switch q.Method {
					case "notify", "setStatus", "setWidget", "setTitle", "set_editor_text":
						// These Pi RPC UI updates need no response. Preserve
						// their content as safe text, never replace a dialog.
						if c.journal != nil {
							if q.Method == "notify" || q.Method == "setStatus" || q.Method == "setWidget" {
								key := q.ID
								if q.Method == "setStatus" {
									key = q.StatusKey
								}
								if q.Method == "setWidget" {
									key = q.WidgetKey
								}
								if validLiveID(key) {
									text := q.Message
									if q.Method == "setStatus" {
										text = q.StatusText
									}
									if q.Method == "setWidget" {
										text = strings.Join(q.WidgetLines, "\n")
									}
									payload := map[string]any{"method": q.Method, "key": key, "clear": text == ""}
									if limit := bridgeProviderLimitNotification(text); q.Method == "notify" && limit != nil {
										payload["provider_limit"] = limit
									} else {
										payload["text"] = liveText(text)
									}
									c.journal.progress("pi:"+s.id, "extension.visible", payload)
								}
							}
						}
					default:
						if len(q.Options) > 100 {
							q.Options = q.Options[:100]
						}
						choices := make([]string, 0, len(q.Options))
						for _, option := range q.Options {
							if len(option) <= 500 && utf8.ValidString(option) {
								choices = append(choices, option)
							}
						}
						if s.spentQuestions == nil {
							s.spentQuestions = make(map[string]bool)
						}
						if isPermission && permission == nil || isApproval && approval == nil {
							// Never shown: cancelling it makes the asking hook
							// block its call with a reason.
							if !s.spentQuestions[q.ID] && len(s.spentQuestions) < maxConversationCommands {
								s.spentQuestions[q.ID] = true
								go func(rpc *piRPC, id string) { _ = rpc.respondUI(id, "select", nil, true) }(s.rpc, q.ID)
							}
						} else if !s.spentQuestions[q.ID] && len(s.spentQuestions) < maxConversationCommands {
							duplicate := s.questionID == q.ID
							for _, queued := range s.queuedQuestions {
								if queued.id == q.ID {
									duplicate = true
								}
							}
							if !duplicate {
								s.cancelTurnArchive()
								view := map[string]any{"request_id": q.ID, "question_kind": kind, "prompt": prompt, "choices": choices}
								if kind == "editor" {
									const prefillBytes = 8192
									prefill := q.Prefill
									truncated := len(prefill) > prefillBytes
									if truncated {
										end := prefillBytes
										for !utf8.RuneStart(prefill[end]) {
											end--
										}
										prefill = strings.Clone(prefill[:end])
									}
									view["editor"] = editorQuestionView{Prefill: prefill, Truncated: truncated}
								}
								if permission != nil {
									view["permission"] = permission.wire()
								}
								if approval != nil {
									view["approval"] = approval.wire()
								}
								next := pendingQuestion{id: q.ID, kind: kind, choices: choices, view: view}
								if permission != nil {
									next.teamsTicket = permission.teamsTicket
								}
								if s.questionID == "" {
									c.showQuestion(s, next)
								} else if len(s.queuedQuestions) < 16 {
									s.queuedQuestions = append(s.queuedQuestions, next)
								} else {
									s.rpc.overflow.Store(true)
									if c.journal != nil {
										c.journal.appendInvalidation("pi:" + s.id)
									}
								}
								s.signalAbortDialogs()
							}
						}
					}
				}
			}
		}

		if frame.Type == "tool_execution_start" && validLiveID(frame.CallID) {
			if s.running == nil {
				s.running = map[string]bool{}
			}
			s.running[frame.CallID] = true
		} else if frame.Type == "tool_execution_end" {
			delete(s.running, frame.CallID)
		}
		if frame.Type == "agent_start" || frame.Type == "agent_settled" {
			s.runAborted, s.running = frame.Aborted, nil
		}
		if frame.Type == "agent_start" {
			s.cancelTurnArchive()
			// A new turn's reply is judged afresh: the agent's section choice
			// belonged to the turn before it.
			c.supersedeAgentSection(s.id, time.Now())
			s.waking, s.wakeFirst = false, false // the wake's turn, or another, has begun
			s.runActive = true
			s.handoffStarting = false
			s.runInitial = s.state != "pending" && s.state != "accepted"
			s.settled = false
			s.settlement = nil // a native wake also supersedes the previous turn's proof
			// Native wake-ups have no browser receipt. They still own an active run
			// and sends must steer instead of prompting a streaming Pi.
			if s.state == "idle" || s.state == "rejected" {
				s.handoffTurnUnknown = c.retireHandoffLocked(s.id) != nil
				s.state = "accepted"
				s.turnGeneration++
			}
		}
		if frame.Type == "message_end" {
			delivery := "context"
			if s.runActive {
				delivery = "steer"
				if s.runInitial {
					delivery = "wake"
				}
			}
			if notification, recognised := projectProcessNotification(processFrame.Message, &delivery); recognised && notification != nil && c.journal != nil {
				c.journal.appendEvent("process.notification", "pi:"+s.id, notification)
			}
			var role struct {
				Role string `json:"role"`
			}
			_ = json.Unmarshal(processFrame.Message, &role)
			if role.Role == "assistant" || role.Role == "toolResult" {
				s.runInitial = false
			}
		}
		if frame.Type == "tool_execution_end" {
			s.runInitial = false
		}
		settled := frame.Type == "agent_settled"
		queueChanged := frame.Type == "queue_update"
		turn := s.turnGeneration
		var archive *turnArchive
		if settled && s.turnArchive != nil && !s.turnArchive.finishing {
			archive = s.turnArchive
			archive.finishing = true
		}
		if settled {
			s.scheduleTurn = nil
			// Settlement retires the Stop target even if a queue write is
			// still pending and a native extension starts the next turn.
			s.promptStopTurn = false
			s.runActive = false
			s.lastUsed = time.Now()
			s.question = nil // any unanswered UI request is no longer pending after Pi settled
			s.questionID = ""
			s.queuedQuestions = nil
			// A native extension can schedule another turn at settlement,
			// before the abort receipt. Its questions belong to the owner again.
			s.abortDialogs = nil
			s.settled = true
			if c.journal != nil {
				c.journal.activity("pi:"+s.id, "settling")
			}
			if s.state == "accepted" {
				s.state = "idle"
				if s.scheduleLease != nil {
					s.state = "pending"
				}
			}
		}
		if frame.Type == "agent_start" && s.state == "accepted" && len(s.held) > 0 && s.held[0].kind != "" {
			go c.feedQueue(s)
		}
		if frame.Type == "agent_settled" && s.runAborted {
			c.leaveQueuedLocked(s)
		}
		// Messages held while a native run was active go out once it settles.
		// A queue update can be the first place a late follow-up appears when
		// Pi settles before the write's acknowledgement reaches the daemon.
		drain := (settled || queueChanged) && !s.aborting && len(s.held)+len(s.guestHeld)+len(c.strandedLocked(s)) > 0 && s.state == "idle"
		lines := settled && !s.aborting && !drain && s.state == "idle"
		c.mu.Unlock()
		if drain {
			go c.deliverHeld(s) // never block the event reader on a native write
		}
		if lines {
			// Membership lines that waited for this run to end.
			go c.deliverMemberLines(s)
		}
		if settled {
			key, silent := c.publishNativeTurn(s, turn, "")
			c.mu.Lock()
			if c.sessions[s.id] == s && !c.closed && s.turnGeneration == turn {
				state := "unknown"
				if silent {
					state = "no_reply"
				} else if key != "" {
					state = "settled"
				}
				s.settlement = map[string]string{"state": state, "observed_at": time.Now().UTC().Format(time.RFC3339Nano), "native_key": key}
				if c.journal != nil {
					c.journal.settleTurn("pi:"+s.id, s.settlement)
				}
			}
			if c.sessions[s.id] == s && !c.closed && s.turnGeneration == turn {
				if c.journal != nil {
					c.journal.activity("pi:"+s.id, "idle")
				}
				if key != "" {
					s.recapLastActivity = time.Now()
					c.scheduleAutomaticRecap(s)
				}
			}
			continued := s.scheduleLease != nil
			c.mu.Unlock()
			if archive != nil {
				go c.finishTurnArchive(s, archive, key, silent || frame.Aborted)
			}
			if continued {
				// The settled span can now be checked without blocking Pi's
				// event reader; held prompts still wait for route restoration.
				c.detachWakeWork(c.settleRuns)
			}
		}
	}
	c.mu.Lock()
	if c.sessions[s.id] == s {
		// awaitReady owns startup failure, including closing/reaping the child
		// before exposing a retry. EOF alone does not prove the writer exited.
		switch {
		case s.state == "starting" || s.state == "start_failed" || s.state == "stopped":
		case s.dead:
			s.state = "stopped"
		default:
			s.state = "uncertain"
		}
		if s.ack == "pending" {
			s.ack = "uncertain"
		}
		c.uncertainPrompt(s)
		if c.journal != nil {
			c.journal.reset("pi:"+s.id, "unknown")
			c.journal.appendInvalidation("pi:" + s.id)
		}
	}
	piDrainSettled(s)
	c.mu.Unlock()
}

// piDrainSettled runs while the exit reader still holds c.mu after recording
// the child's final state. Tests use it to force the reader's ordering.
var piDrainSettled = func(*conversation) {}

type editorQuestionView struct {
	Prefill   string `json:"prefill"`
	Truncated bool   `json:"truncated"`
}

// Streaming deltas do not change native JSONL. Invalidate when Pi may have
// appended or changed persisted entries, not on every local-command chunk.
func piEventChangesNative(kind string) bool {
	return kind != "message_update" && kind != "bash_execution_update" && !strings.HasPrefix(kind, "tool_execution_")
}

// Live display is deliberately restricted to bounded, valid text. Native details,
// error strings, provider payloads and arbitrary extension metadata never cross.
func validLiveID(s string) bool { return len(s) > 0 && len(s) <= 200 && utf8.ValidString(s) }
func safeNativeType(s string) bool {
	if len(s) == 0 || len(s) > 80 {
		return false
	}
	for _, ch := range s {
		if !(ch >= 'a' && ch <= 'z' || ch == '_') {
			return false
		}
	}
	return true
}

const liveTextBytes = 4096

func liveText(s string) string {
	if !utf8.ValidString(s) {
		return ""
	}
	if len(s) > liveTextBytes {
		prefix := s[:liveTextBytes-len("...")]
		for !utf8.ValidString(prefix) {
			prefix = prefix[:len(prefix)-1]
		}
		return prefix + "..."
	}
	return s
}
func liveJSON(raw json.RawMessage) string {
	if len(raw) == 0 || !json.Valid(raw) {
		return ""
	}
	return liveText(string(raw))
}

// A tool update replaces the previous snapshot, so keep its newest lines.
func liveTextTail(s string) string {
	if !utf8.ValidString(s) {
		return ""
	}
	if len(s) <= liveTextBytes {
		return s
	}
	const marker = "…\n"
	cut := len(s) - (liveTextBytes - len(marker))
	if s[cut-1] != '\n' {
		// If no whole line fits, keep the end of the last line instead of
		// replacing it with just the marker (even if it ends in a newline).
		if newline := strings.IndexByte(strings.TrimRight(s[cut:], "\r\n"), '\n'); newline >= 0 {
			cut += newline + 1
		} else {
			for !utf8.RuneStart(s[cut]) {
				cut++
			}
		}
	}
	return marker + s[cut:]
}

func liveResult(raw json.RawMessage, updating bool) string {
	var r struct {
		Content []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		} `json:"content"`
	}
	if json.Unmarshal(raw, &r) != nil {
		return ""
	}
	var parts []string
	for _, b := range r.Content {
		if b.Type == "text" {
			parts = append(parts, b.Text)
		}
	}
	text := strings.Join(parts, "\n")
	if updating {
		return liveTextTail(text)
	}
	return liveText(text)
}

// Status consumers need lifecycle and a known tool label for progress. Native
// text uses the journal/history projections; unknown RPC fields never escape.
func diagnosticPiFrame(raw json.RawMessage) json.RawMessage {
	var frame struct {
		Type     string `json:"type"`
		ToolName string `json:"toolName"`
	}
	_ = json.Unmarshal(raw, &frame)
	if !safeNativeType(frame.Type) {
		frame.Type = "unknown_native"
	}
	projected := map[string]string{"type": frame.Type}
	switch frame.Type {
	case "tool_execution_start", "tool_execution_update", "tool_execution_end":
		switch frame.ToolName {
		case "process", "bash", "read", "write", "edit", "grep", "find", "ls":
			projected["toolName"] = frame.ToolName
		}
	}
	wire, _ := json.Marshal(projected)
	return wire
}
