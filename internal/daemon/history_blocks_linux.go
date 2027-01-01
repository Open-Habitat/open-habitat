//go:build linux

package daemon

import (
	"encoding/json"
	"regexp"
	"strings"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/anthropickey"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

var historyModelProvider = regexp.MustCompile(`^[a-z][a-z0-9-]{0,63}$`)
var aiRuleProviderName = regexp.MustCompile(`^[A-Za-z0-9@~][A-Za-z0-9._~@:-]{0,99}$`)
var aiRuleModelName = regexp.MustCompile(`^[A-Za-z0-9@~][A-Za-z0-9._~:@/-]{0,159}$`)
var aiRuleAlternative = regexp.MustCompile(`^[A-Za-z0-9@~][A-Za-z0-9._~@:-]{0,99}/[A-Za-z0-9@~][A-Za-z0-9._~:@/-]{0,159}$`)

// aiRuleFactOf keeps only a complete typed refusal from the extension's own
// details. A recognised cause survives an unusual provider or model spelling,
// dropping just those display names; malformed or foreign details give no
// fact, so the entry falls back to its stored sentence instead of guessing.
func aiRuleFactOf(details json.RawMessage) *aiRuleFact {
	if len(details) == 0 {
		return nil
	}
	var d struct {
		Provider    string `json:"provider"`
		Model       string `json:"model"`
		Reason      string `json:"reason"`
		Alternative string `json:"alternative"`
		Shared      bool   `json:"shared"`
	}
	if json.Unmarshal(details, &d) != nil {
		return nil
	}
	switch d.Reason {
	case siterules.RouteOff, siterules.OwnKeyOff, siterules.RulesUnknown:
	default:
		return nil
	}
	if d.Alternative != "" && !aiRuleAlternative.MatchString(d.Alternative) {
		return nil
	}
	if !aiRuleProviderName.MatchString(d.Provider) {
		d.Provider = ""
	}
	if !aiRuleModelName.MatchString(d.Model) {
		d.Model = ""
	}
	return &aiRuleFact{Provider: d.Provider, Model: d.Model, Reason: d.Reason, Alternative: d.Alternative, Shared: d.Shared}
}

// A bounded, explicitly selected projection of native message structure. Raw
// provider metadata and extension details never enter the browser contract.
// Image data and tool arguments are fetched only by explicit bounded block read.
func nativeBlocks(e nativeEntry) historyEntry {
	out := nativeBlocksBase(e)
	sharedProjection(e, &out)
	return out
}

// noReplyContent says an assistant entry has no visible text, thinking
// stream or tool call: Pi's synthetic abort after a rule refusal has this
// shape, unlike a partial reply a person stopped.
func noReplyContent(raw json.RawMessage) bool {
	var plain string
	if json.Unmarshal(raw, &plain) == nil {
		return strings.TrimSpace(plain) == ""
	}
	var blocks []struct {
		Type     string `json:"type"`
		Text     string `json:"text"`
		Thinking string `json:"thinking"`
	}
	if json.Unmarshal(raw, &blocks) != nil {
		return false
	}
	for _, b := range blocks {
		switch b.Type {
		case "text":
			if strings.TrimSpace(b.Text) != "" {
				return false
			}
		case "thinking":
			if strings.TrimSpace(b.Thinking) != "" {
				return false
			}
		case "":
			continue
		default:
			return false
		}
	}
	return true
}

func nativeBlocksBase(e nativeEntry) (out historyEntry) {
	// Pi's usage ledger is part of the native tree, not the conversation.
	if e.Type == "usage" {
		return
	}
	if notification, ok := nativeProcessNotification(e); ok {
		return notification
	}
	if restart, ok := nativeRestart(e); ok {
		return restart
	}
	if reminder, ok := nativeWaitReminder(e); ok {
		return reminder
	}
	if line, ok := nativeWakeLine(e); ok {
		return line
	}
	if line, ok := nativeRunsMoved(e); ok {
		return line
	}
	if line, ok := nativeUpgradeNotice(e); ok {
		return line
	}
	if change, ok := nativeScheduleChange(e); ok {
		out.Key, out.Timestamp, out.Kind = e.ID, nativeTimestamp(e.Timestamp), "unknown"
		out.Content = historyContent{MediaType: "text/plain", Text: "", Complete: true}
		out.ScheduleChange = &change.Fact
		return
	}
	if n, ok := nativeNotice(e); ok {
		out.Key, out.Timestamp, out.Kind = e.ID, nativeTimestamp(e.Timestamp), "unknown"
		out.Content = historyContent{MediaType: "text/plain", Text: n.Text, Complete: true}
		out.Notice = &n
		return
	}
	out.Key = e.ID
	out.Timestamp = nativeTimestamp(e.Timestamp)
	if e.Type == "custom" {
		if q, ok := readQuestionChange(e); ok {
			if q.Action == "open" {
				out.Kind, out.EntryType, out.full = "unknown", "open_question", q.Text
				return
			}
			if q.Action == "close" && q.MovedTo != "" {
				out.Kind, out.EntryType = "unknown", "question_moved"
				out.QuestionMoved = &questionMovedFact{To: q.MovedTo}
				return
			}
			if q.reply != nil {
				out.Kind, out.full = "assistant", q.reply.Reply
				if q.reply.Withdrawal != "" {
					out.full += "\n\n" + q.reply.Withdrawal
				}
				out.Blocks = []historyBlock{{Type: "text", Text: out.full}}
				return
			}
		}
		if _, limit := nativeUsageWarning(e.Raw); limit != nil {
			out.Kind = "unknown"
			out.Content = historyContent{MediaType: "text/plain", Text: "", Complete: true}
			out.ProviderLimit = limit
			return
		}
		var custom struct {
			CustomType string `json:"customType"`
			Data       struct {
				Recap       string `json:"recap"`
				Next        string `json:"next"`
				Through     string `json:"through"`
				GeneratedAt int64  `json:"generatedAt"`
				Trigger     string `json:"trigger"`
			} `json:"data"`
		}
		if json.Unmarshal(e.Raw, &custom) == nil && custom.CustomType == "conversation-recap" &&
			custom.Data.Recap != "" && len(custom.Data.Recap) <= 1280 && len(custom.Data.Next) <= 640 &&
			custom.Data.GeneratedAt > 0 && custom.Data.GeneratedAt <= 8640000000000000 {
			if custom.Data.Through == "" && e.ParentID != nil {
				custom.Data.Through = *e.ParentID
			}
			if !entryIDPattern.MatchString(custom.Data.Through) {
				return
			}
			out.Kind = "recap"
			out.Content = historyContent{MediaType: "text/plain", Text: "", Complete: true}
			trigger := custom.Data.Trigger
			if trigger != "automatic" {
				trigger = "manual"
			}
			out.Recap = &recapData{Recap: custom.Data.Recap, Next: custom.Data.Next, Through: custom.Data.Through, GeneratedAt: custom.Data.GeneratedAt, Trigger: trigger}
			return
		}
		// Palaa tähän's own record: the row at the branch point.
		if marker, ok := nativeRewindMarker(e.Raw); ok {
			out.Kind = "rewind"
			out.Content = historyContent{MediaType: "text/plain", Text: "", Complete: true}
			out.Rewind = marker
		}
		return
	}
	switch e.Type {
	case "model_change", "thinking_level_change", "session_info", "label", "compaction", "branch_summary", "context_edit":
		out.EntryType = e.Type
	}
	out.Kind, out.full = nativeText(e)
	// Keep instruction block indices stable for bounded reads.
	if e.Type == "message" {
		if skill, ok := projectUserSkill(e.Message); ok {
			out.Skill = &recordedSkill{Name: skill.name}
			out.skillLocation = skill.location
			out.full = skill.arguments
		} else if reply, ok := projectUserReply(e.Message); ok {
			out.ReplyTo = reply
			out.full = userText(out.full)
		} else if block, _, ok := receivedAgentMessage(e.Message); ok {
			out.AgentMessage = agentMessageFactOf(block)
			out.full = agentblock.Strip(out.full)
		} else if run, ok := receivedScheduledRun(e.Message); ok {
			out.ScheduledRun = run
			out.full = scheduleblock.Strip(out.full)
		} else if results := sentAgentMessageResults(e.Message); len(results) == 1 {
			out.SentAgentMessage = sentAgentMessageFact(results[0])
		} else if len(results) > 1 {
			out.SentAgentMessages = make([]*sentAgentMessage, len(results))
			for i, sent := range results {
				out.SentAgentMessages[i] = sentAgentMessageFact(sent)
			}
		}
	}

	if e.Type == "thinking_level_change" || e.Type == "session_info" || e.Type == "label" {
		var marker struct {
			ThinkingLevel string `json:"thinkingLevel"`
			Name          string `json:"name"`
			Label         string `json:"label"`
			TargetID      string `json:"targetId"`
		}
		if json.Unmarshal(e.Raw, &marker) != nil {
			return
		}
		var text string
		switch e.Type {
		case "thinking_level_change":
			text = marker.ThinkingLevel
		case "session_info":
			text = marker.Name
		case "label":
			text = marker.TargetID + " · " + marker.Label
		}
		out.Kind = "unknown"
		out.full = prefixBytes(text, 16384)
		out.Blocks = []historyBlock{{Type: "text", Text: out.full}}
		return
	}
	if recognized, prompt := handoffOpeningText(e); recognized {
		if prompt == "" {
			// Never fall through to a generic extension box with model context.
			out.Kind, out.full = "", ""
			return
		}
		out.Kind, out.EntryType, out.full = "unknown", "handoff_opening", prompt
		// The complete, bounded prompt is the row's content, not an expandable
		// block backed by the model-facing native message.
		return
	}
	if e.Type == "custom_message" || e.Type == "compaction" || e.Type == "branch_summary" {
		var top struct {
			CustomType string          `json:"customType"`
			Display    bool            `json:"display"`
			Content    json.RawMessage `json:"content"`
			Details    json.RawMessage `json:"details"`
			Summary    string          `json:"summary"`
		}
		if json.Unmarshal(e.Raw, &top) != nil || e.Type == "custom_message" && !top.Display {
			out.Kind, out.full = "", ""
			return
		}
		if e.Type == "compaction" {
			out.scheduleMemory = parseScheduleMemoryNote(top.Details)
		}
		if e.Type == "custom_message" && top.CustomType == "oh-ai-rule" {
			out.aiRule = true
			out.AIRule = aiRuleFactOf(top.Details)
		}
		content := top.Content
		if e.Type != "custom_message" {
			content, _ = json.Marshal(top.Summary)
		}
		projection, _ := json.Marshal(struct {
			Role    string          `json:"role"`
			Content json.RawMessage `json:"content"`
		}{"user", content})
		projected := nativeBlocks(nativeEntry{ID: e.ID, Type: "message", Message: projection, slim: e.slim})
		out.Blocks, out.TruncatedBlocks = projected.Blocks, projected.TruncatedBlocks
		out.Kind = "unknown" // labelled native entry, not an assistant utterance
		out.full = prefixBytes(top.Summary, 16384)
		if e.Type == "custom_message" {
			// display grants permission to show content, not a reason to draw
			// an empty card. details belong to the extension, never this view.
			visible := false
			for _, block := range out.Blocks {
				if block.Type != "text" || strings.TrimSpace(block.Text) != "" || block.Readable {
					visible = true
				}
			}
			if !visible {
				out.Kind, out.full = "", ""
				return
			}
			out.full = "Extension message"
		}
		if len(out.Blocks) == 0 {
			out.Blocks = []historyBlock{{Type: "unknown"}}
		}
		return
	}
	if e.Type != "message" {
		return
	}
	var m struct {
		Role         string          `json:"role"`
		CustomType   string          `json:"customType"`
		Content      json.RawMessage `json:"content"`
		Details      json.RawMessage `json:"details"`
		ToolCallID   string          `json:"toolCallId"`
		ToolName     string          `json:"toolName"`
		IsError      bool            `json:"isError"`
		StopReason   string          `json:"stopReason"`
		ErrorMessage string          `json:"errorMessage"`
		Model        string          `json:"model"`
		Provider     string          `json:"provider"`
		API          string          `json:"api"`
		Usage        json.RawMessage `json:"usage"`
	}
	if json.Unmarshal(e.Message, &m) != nil {
		return
	}
	if m.Role == "custom" && m.CustomType == "oh-ai-rule" {
		out.aiRule = true
		out.AIRule = aiRuleFactOf(m.Details)
	}
	if m.Role == "system" {
		// Pi 1.3.0 persists structured prompt sections as internal system
		// messages. Like Pi's interactive renderer, omit them entirely;
		// they are neither an utterance nor a custom extension message.
		out.Kind, out.full = "", ""
		return
	}
	if m.Role == "toolResult" && m.ToolName == "process" {
		text := processToolResult(e.Message)
		out.Kind = "tool"
		out.ToolCallID = m.ToolCallID
		out.IsError = &m.IsError
		out.full = text
		out.Content = historyContent{MediaType: "text/plain", Text: text, Complete: true}
		out.Blocks = []historyBlock{{Type: "text", Text: text}}
		return
	}
	if m.Role == "bashExecution" {
		var bash struct {
			Command            string `json:"command"`
			Output             string `json:"output"`
			ExitCode           *int   `json:"exitCode"`
			Cancelled          bool   `json:"cancelled"`
			Truncated          bool   `json:"truncated"`
			ExcludeFromContext bool   `json:"excludeFromContext"`
		}
		if json.Unmarshal(e.Message, &bash) != nil {
			out.Kind = "unknown"
			return
		}
		out.Kind = "bash"
		out.ExitCode = bash.ExitCode
		out.Cancelled = bash.Cancelled
		out.OutputTruncated = bash.Truncated
		out.ExcludeFromContext = bash.ExcludeFromContext
		out.Blocks = []historyBlock{
			{Type: "text", Text: prefixBytes(bash.Command, 8192), Readable: len(bash.Command) > 8192},
			{Type: "text", Text: prefixBytes(bash.Output, 8192), Readable: len(bash.Output) > 8192},
		}
		out.TruncatedBlocks = len(bash.Command) > 8192 || len(bash.Output) > 8192
		return
	}
	if m.Role == "custom" {
		var visibility struct {
			Display bool `json:"display"`
		}
		if json.Unmarshal(e.Message, &visibility) != nil || !visibility.Display {
			out.Kind, out.full = "", ""
			return
		}
	}
	if m.Role == "toolResult" && len(m.ToolCallID) <= 200 {
		out.ToolCallID = m.ToolCallID
		out.IsError = &m.IsError
		out.FailureCause = nativeBashFailure(m.ToolName, m.IsError, m.Content)
		out.ToolOutcomes = projectedToolOutcomes(e.Message, m.ToolName, m.IsError)
	}
	if m.Role == "assistant" {
		if len(m.StopReason) <= 40 {
			out.StopReason = piStopReason(m.StopReason, m.ErrorMessage)
		}
		out.aiRuleAbort = out.StopReason == "aborted" && noReplyContent(m.Content)
		if out.StopReason == "error" && piConversationProvider(m.Provider) && modelAuthFailure(m.ErrorMessage) {
			out.RefusedBy = m.Provider
		}
		if out.StopReason == "error" && m.Provider == "claude-bridge" && bridgeTranscriptFailure(m.ErrorMessage) {
			out.TurnFailure = "provider_transcript_damaged"
		}
		if out.StopReason == "error" && strings.Contains(m.ErrorMessage, "key_proxy_down:") {
			out.TurnFailure = "key_proxy_down"
		}
		if out.StopReason == "error" && m.Provider == "anthropic" && strings.Contains(m.ErrorMessage, anthropickey.TurnFailure+":") {
			out.TurnFailure = anthropickey.TurnFailure
		}
		if out.StopReason == "error" && out.RefusedBy == "" && out.TurnFailure == "" {
			out.ProviderLimit = parseProviderLimit(m.Provider, m.ErrorMessage, e.Timestamp, true)
		}
		if len(m.Model) <= 200 {
			out.Model = m.Model
			// Virtual replies do not identify a physical model route.
			if m.Model != "" && m.API != "pi-virtual" && historyModelProvider.MatchString(m.Provider) {
				out.ModelProvider = m.Provider
			}
		}
		if out.StopReason != "aborted" && out.StopReason != "error" {
			out.ContextTokens = piContextTokens(m.Usage)
		}
	}
	var plain string
	if json.Unmarshal(m.Content, &plain) == nil {
		if m.Role == "user" {
			plain = userText(plain)
		}
		out.Blocks = []historyBlock{{Type: "text", Text: prefixBytes(plain, 16384), Readable: len(plain) > 16384}}
		out.TruncatedBlocks = len(plain) > 16384
		return
	}
	var blocks []json.RawMessage
	if json.Unmarshal(m.Content, &blocks) != nil {
		return
	}
	budget := 16384
	for index, raw := range blocks {
		if len(out.Blocks) == 128 {
			out.TruncatedBlocks = true
			break
		}
		var b struct {
			Type      string          `json:"type"`
			Text      string          `json:"text"`
			Thinking  string          `json:"thinking"`
			Redacted  bool            `json:"redacted"`
			MimeType  string          `json:"mimeType"`
			ID        string          `json:"id"`
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
			Data      json.RawMessage `json:"data"`
		}
		if json.Unmarshal(raw, &b) != nil {
			out.Blocks = append(out.Blocks, historyBlock{Type: "unknown"})
			continue
		}
		block := historyBlock{Type: "unknown"}
		switch b.Type {
		case "text", "thinking":
			block.Type = b.Type
			text := b.Text
			if out.Skill != nil && index == 0 && b.Type == "text" {
				text = skillInstruction(text)
			}
			if out.ReplyTo != nil && index == 0 && b.Type == "text" {
				text = userText(text)
			}
			if out.AgentMessage != nil && index == 0 && b.Type == "text" {
				text = agentblock.Strip(text)
			}
			if out.ScheduledRun != nil && index == 0 && b.Type == "text" {
				text = scheduleblock.Strip(text)
			}
			if b.Type == "thinking" {
				text = b.Thinking
				block.Redacted = b.Redacted
				if b.Redacted {
					text = ""
				}
			}
			// Check the complete native block, before applying the preview budget.
			// An older bridge or provider can leave a standalone notice as
			// thinking, or as a synthetic text block on a failed reply.
			if m.Role == "assistant" && out.StopReason != "aborted" && out.RefusedBy == "" && out.TurnFailure == "" &&
				(out.ProviderLimit == nil || out.ProviderLimit.ResetsAt == "") && !block.Redacted && (b.Type == "thinking" || out.StopReason == "error") {
				if notice := parseProviderLimit(m.Provider, text, e.Timestamp, false); notice != nil &&
					(out.ProviderLimit == nil || notice.ResetsAt != "" || !out.ProviderLimit.hasReset() && notice.hasReset()) {
					out.ProviderLimit = notice
				}
			}
			block.Text = prefixBytes(text, budget)
			block.Readable = !block.Redacted && len(block.Text) < len(text)
			budget -= len(block.Text)
			if len(block.Text) < len(text) {
				out.TruncatedBlocks = true
			}
		case "image":
			block.Type = "image"
			block.Readable = b.MimeType == "image/png" || b.MimeType == "image/jpeg" || b.MimeType == "image/gif" || b.MimeType == "image/webp"
			if len(b.MimeType) <= 100 {
				block.MimeType = b.MimeType
			}
			block.Bytes = imageBytes(b.Data, e.slim)
		case "toolCall":
			block.Type = "toolCall"
			block.Readable = len(b.Arguments) > 0 && json.Valid(b.Arguments)
			if len(b.ID) <= 200 {
				block.ToolCallID = b.ID
			}
			if len(b.Name) <= 200 {
				block.ToolName = b.Name
			}
		}
		out.Blocks = append(out.Blocks, block)
	}
	if out.Kind == "tool" && len(out.Blocks) == 0 {
		out.Blocks = []historyBlock{{Type: "text", Text: prefixBytes(out.full, 16384), Readable: len(out.full) > 16384}}
	}
	return
}

// base64Size is the decoded size of a base64 string, read from its length
// without copying or decoding it: an image record carries megabytes of it,
// and the browser needs only how much there is (a message of twenty
// pictures shows collapsed). Anything that is not a plain base64 string
// counts as nothing.
type base64Size int64

func (n *base64Size) UnmarshalJSON(b []byte) error {
	*n = 0
	if len(b) < 2 || b[0] != '"' || b[len(b)-1] != '"' {
		return nil
	}
	s := b[1 : len(b)-1]
	if len(s)%4 != 0 {
		return nil
	}
	pad := 0
	for pad < 2 && len(s) > pad && s[len(s)-1-pad] == '=' {
		pad++
	}
	for _, c := range s[:len(s)-pad] {
		if !(c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '+' || c == '/') {
			return nil
		}
	}
	*n = base64Size(len(s)/4*3 - pad)
	return nil
}

// piContextTokens counts an assistant reply's context as Pi's
// calculateContextTokens does (totalTokens, else the sum of the counters), so
// the browser reads the number Pi's own context usage starts from. The caller
// skips aborted and failed replies as Pi does; zero, malformed or implausible
// usage counts as none. Usage never decides whether the entry itself is read.
func piContextTokens(raw json.RawMessage) int64 {
	var u struct {
		Input       float64 `json:"input"`
		Output      float64 `json:"output"`
		CacheRead   float64 `json:"cacheRead"`
		CacheWrite  float64 `json:"cacheWrite"`
		TotalTokens float64 `json:"totalTokens"`
	}
	if len(raw) == 0 || json.Unmarshal(raw, &u) != nil {
		return 0
	}
	total := u.TotalTokens
	if total == 0 {
		total = u.Input + u.Output + u.CacheRead + u.CacheWrite
	}
	if !(total >= 1 && total <= 100_000_000) {
		return 0
	}
	return int64(total)
}

func prefixBytes(text string, max int) string {
	if len(text) <= max {
		return text
	}
	for max > 0 && (text[max]&0xc0) == 0x80 {
		max--
	}
	return text[:max]
}

// piAbortErrors are the fixed texts of an AbortError, which is what a model
// request cancelled by Pi's own abort throws.
var piAbortErrors = map[string]bool{
	"This operation was aborted": true,
	"The operation was aborted":  true,
	"Request was aborted":        true,
}

// piStopReason reports an abort that Pi saved as an error as the abort it
// was. When the person stops a turn while a tool runs, the pinned Pi kills
// the tool and then saves the model request that follows as stopReason
// "error" with the AbortError text, while an abort during a streaming reply
// is saved as "aborted". The text only classifies; it never crosses the
// contract.
func piStopReason(reason, message string) string {
	if reason == "error" && piAbortErrors[message] {
		return "aborted"
	}
	return reason
}

// bridgeTranscriptFailure: the Claude bridge could not read its own Claude
// Code transcript of the conversation. pi-claude-bridge passes the reader's
// exception text through as Pi's errorMessage, here V8's JSON.parse wording
// for a line that does not parse (a write cut short by a full disk, with the
// next record glued on). The companion sets such a transcript aside before
// the next run (process-extension.mjs guardBridgeTranscript), so sending again
// rebuilds it. The bridge's own errors for a well-formed transcript that lost
// records are not named: nothing repairs those, so the advice would be false.
func bridgeTranscriptFailure(text string) bool {
	for _, s := range []string{"in JSON at position", "is not valid JSON", "Unexpected end of JSON input"} {
		if strings.Contains(text, s) {
			return true
		}
	}
	return false
}
