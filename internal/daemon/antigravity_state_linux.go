//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

const acpTurnLimit = 15 * time.Minute
const acpIdleLimit = 5 * time.Minute
const acpProjectionBlocks = 256
const acpBlockBytes = 8192
const acpMessageBytes = 65536
const acpProjectionBytes = 256 << 10

type acpBlock struct {
	Key          uint64 `json:"key"`
	Kind         string `json:"kind"`
	Text         string `json:"text,omitempty"`
	Title        string `json:"title,omitempty"`
	Status       string `json:"status,omitempty"`
	Detail       string `json:"detail,omitempty"`
	toolID, turn string
	target       acpTarget
}
type acpOption struct {
	Value string `json:"value"`
	Name  string `json:"name"`
}
type acpChoice struct {
	ID       string          `json:"id"`
	Category string          `json:"category"`
	Type     string          `json:"type"`
	Current  string          `json:"currentValue"`
	Options  json.RawMessage `json:"options"`
}
type acpSetting struct {
	ID       string      `json:"id"`
	Category string      `json:"category"`
	Current  string      `json:"current"`
	Options  []acpOption `json:"options"`
}
type acpPermission struct {
	Token           string `json:"token"`
	Title           string `json:"title"`
	Detail          string `json:"detail"`
	Allow           bool   `json:"allow"`
	nativeID        json.RawMessage
	toolID          string
	allowID, denyID string
}
type acpView struct {
	Version    int            `json:"schema_version"`
	Instance   string         `json:"instance"`
	State      string         `json:"state"`
	Problem    string         `json:"problem,omitempty"`
	Turn       string         `json:"turn,omitempty"`
	Blocks     []acpBlock     `json:"blocks"`
	Settings   []acpSetting   `json:"settings"`
	Permission *acpPermission `json:"permission,omitempty"`
	Truncated  bool           `json:"truncated"`
	Images     bool           `json:"images"`
	TextFiles  bool           `json:"text_files"`
}

type acpSession struct {
	mu            sync.Mutex
	peer          *acpPeer
	workspace     string // assigned before publication, not changed by ACP
	native        string
	view          acpView
	changed       chan struct{}
	released      chan struct{}
	streams       int
	key           uint64
	replay        bool
	turn, idle    *time.Timer
	turnIDs       map[string]bool // never retry an accepted browser command in this incarnation
	questions     []acpPermission
	toolFactsLost bool // current-turn targets were evicted from the projection
}

func newACPSession(native, instance string) *acpSession {
	return &acpSession{native: native, view: acpView{Version: 1, Instance: instance, State: "loading", Blocks: []acpBlock{}, Settings: []acpSetting{}}, changed: make(chan struct{}), released: make(chan struct{}), turnIDs: map[string]bool{}}
}

func (s *acpSession) changedLocked() {
	close(s.changed)
	s.changed = make(chan struct{})
}

func (s *acpSession) idleLocked() {
	if s.idle != nil {
		s.idle.Stop()
	}
	var timer *time.Timer
	timer = time.AfterFunc(acpIdleLimit, func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		if s.idle == timer && s.view.State == "idle" {
			s.terminalLocked("closed", s.view.Problem)
			s.peer.finish()
		}
	})
	s.idle = timer
}

// inTurn: the session is doing something its person asked for.
func (s *acpSession) inTurn() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch s.view.State {
	case "idle", "closed", "interrupted":
		return false
	}
	return true
}

func (s *acpSession) finish() {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch s.view.State {
	case "idle":
		s.terminalLocked("closed", s.view.Problem)
	case "closed", "interrupted":
	default:
		s.terminalLocked("interrupted", "acp_interrupted")
	}
	s.peer.finish()
}

func (s *acpSession) terminalLocked(state, problem string) {
	if s.turn != nil {
		s.turn.Stop()
		s.turn = nil
	}
	s.questions = nil
	s.view.Permission = nil
	s.view.Turn = ""
	s.view.State, s.view.Problem = state, problem
	s.changedLocked()
}

func (s *acpSession) pushLocked(b acpBlock) {
	if len(s.view.Blocks) == acpProjectionBlocks {
		s.dropLocked(1)
	}
	s.key++
	b.Key = s.key
	s.view.Blocks = append(s.view.Blocks, b)
}

// Bound the whole replay/stream projection, not just individual frames.
func (s *acpSession) trimLocked() {
	bytes := 0
	for i := len(s.view.Blocks) - 1; i >= 0; i-- {
		b := s.view.Blocks[i]
		bytes += len(b.Text) + len(b.Detail) + len(b.Title) + len(b.toolID) + len(b.target.Input) + len(b.target.Locations) + len(b.target.Content)
		if bytes > acpProjectionBytes {
			s.dropLocked(i + 1)
			return
		}
	}
}

func (s *acpSession) dropLocked(n int) {
	for _, b := range s.view.Blocks[:n] {
		if b.toolID != "" && b.turn != "" && b.turn == s.view.Turn {
			s.toolFactsLost = true
			s.invalidateTargetLocked("")
			break
		}
	}
	clear(s.view.Blocks[:n])
	s.view.Blocks = s.view.Blocks[n:]
	s.view.Truncated = true
}

func (s *acpSession) invalidateTargetLocked(toolID string) {
	for i := range s.questions {
		q := &s.questions[i]
		if toolID == "" || toolID == q.toolID {
			q.Allow = false
			q.allowID = ""
		}
	}
}

func acpClip(s string, n int) string {
	if len(s) <= n {
		return s
	}
	for !utf8.RuneStart(s[n]) {
		n--
	}
	return strings.Clone(s[:n])
}

func acpOpaque(s string) bool {
	return len(s) > 0 && len(s) <= 512 && utf8.ValidString(s) && strings.IndexFunc(s, unicode.IsControl) < 0
}

func acpSettings(choices []acpChoice) []acpSetting {
	out := make([]acpSetting, 0, 2)
	seen := map[string]bool{}
	for _, c := range choices {
		if c.Type != "select" || (c.Category != "model" && c.Category != "thought_level") || seen[c.Category] || !acpOpaque(c.ID) {
			continue
		}
		var raw []struct {
			Value, Name string
			Options     []acpOption
		}
		if json.Unmarshal(c.Options, &raw) != nil {
			continue
		}
		result := acpSetting{ID: c.ID, Category: c.Category, Current: c.Current}
		values := map[string]bool{}
		add := func(o acpOption) {
			if len(result.Options) < 64 && acpOpaque(o.Value) && !values[o.Value] {
				values[o.Value] = true
				o.Name = acpClip(o.Name, 200)
				if o.Name == "" {
					o.Name = o.Value
				}
				result.Options = append(result.Options, o)
			}
		}
		for _, o := range raw {
			if len(o.Options) > 0 {
				for _, member := range o.Options {
					add(member)
				}
			} else {
				add(acpOption{o.Value, o.Name})
			}
		}
		if values[c.Current] {
			out = append(out, result)
			seen[c.Category] = true
		}
	}
	return out
}

type acpTool struct {
	ID        string          `json:"toolCallId"`
	Title     string          `json:"title"`
	Status    string          `json:"status"`
	Input     json.RawMessage `json:"rawInput"`
	Output    json.RawMessage `json:"rawOutput"`
	Locations []struct {
		Path string
		Line *int
	}
	Content []struct {
		Type, Path, OldText, NewText, TerminalID string
		Content                                  struct{ Type, Text string }
	}
}

// ACP permission requests can contain only a tool ID. Keep the latest
// bounded facts for that ID, and refuse Allow if any part is not shown.
type acpTarget struct {
	Input, Locations, Content, Title             string
	inputCut, locationsCut, contentCut, titleCut bool
}

func (p acpTarget) merge(t acpTool) acpTarget {
	if t.Title != "" {
		p.Title, p.titleCut = acpClip(t.Title, 512), len(t.Title) > 512
	}
	if len(t.Input) > 0 {
		p.Input, p.inputCut = "", false
		if string(t.Input) != "null" {
			p.Input, p.inputCut = acpClip(string(t.Input), acpBlockBytes), len(t.Input) > acpBlockBytes
		}
	}
	if t.Locations != nil {
		var detail strings.Builder
		for _, loc := range t.Locations {
			detail.WriteString(loc.Path)
			if loc.Line != nil {
				fmt.Fprintf(&detail, ":%d", *loc.Line)
			}
			detail.WriteByte('\n')
			if detail.Len() > acpBlockBytes {
				break
			}
		}
		p.Locations, p.locationsCut = acpClip(detail.String(), acpBlockBytes), detail.Len() > acpBlockBytes
	}
	if t.Content != nil {
		text, complete := t.contentText()
		p.Content, p.contentCut = acpClip(text, acpBlockBytes), !complete || len(text) > acpBlockBytes
	}
	return p
}

func (p acpTarget) detail() string { return strings.TrimSpace(p.Input + "\n" + p.Locations) }

func (t acpTool) contentText() (string, bool) {
	var b strings.Builder
	complete := true
	for _, c := range t.Content {
		if b.Len() > acpBlockBytes {
			complete = false
			break
		}
		switch c.Type {
		case "content":
			if c.Content.Type == "text" {
				b.WriteString(c.Content.Text + "\n")
			} else {
				complete = false
			}
		case "diff":
			fmt.Fprintf(&b, "%s\n− %s\n+ %s\n", c.Path, c.OldText, c.NewText)
		default:
			complete = false // no terminal or opaque-resource callback
		}
	}
	return strings.TrimSpace(b.String()), complete && b.Len() <= acpBlockBytes
}

func (s *acpSession) toolBlockLocked(id string) *acpBlock {
	for i := len(s.view.Blocks) - 1; i >= 0; i-- {
		if s.view.Blocks[i].toolID == id {
			return &s.view.Blocks[i]
		}
	}
	return nil
}

func (s *acpSession) updateLocked(raw json.RawMessage, stream bool) {
	var u struct {
		Kind    string `json:"sessionUpdate"`
		Content json.RawMessage
		Config  []acpChoice `json:"configOptions"`
	}
	if json.Unmarshal(raw, &u) != nil {
		return
	}
	if !stream && u.Kind != "config_option_update" {
		return
	}
	var kind string
	switch u.Kind {
	case "agent_message_chunk":
		kind = "assistant"
	case "agent_thought_chunk":
		kind = "thinking"
	case "user_message_chunk":
		if s.replay {
			kind = "user"
		} else {
			return
		}
	case "config_option_update":
		s.view.Settings = acpSettings(u.Config)
		s.changedLocked()
		return
	case "tool_call", "tool_call_update":
		var tool acpTool
		if json.Unmarshal(raw, &tool) != nil || !acpOpaque(tool.ID) {
			return
		}
		b := s.toolBlockLocked(tool.ID)
		if b == nil {
			s.pushLocked(acpBlock{Kind: "tool", toolID: tool.ID, turn: s.view.Turn, Status: "pending"})
			b = &s.view.Blocks[len(s.view.Blocks)-1]
		}
		before := b.target
		b.target = b.target.merge(tool)
		if before != b.target {
			s.invalidateTargetLocked(tool.ID)
		}
		b.Title = b.target.Title
		switch tool.Status {
		case "pending", "in_progress", "completed", "failed":
			b.Status = tool.Status
		}
		detail := b.target.detail()
		b.Detail = acpClip(detail, acpBlockBytes)
		if tool.Content != nil {
			b.Text = b.target.Content
		}
		if tool.Content == nil && len(tool.Output) > 0 && string(tool.Output) != "null" {
			b.Text = acpClip(string(tool.Output), acpBlockBytes)
			if len(tool.Output) > acpBlockBytes {
				s.view.Truncated = true
			}
		}
		if len(detail) > acpBlockBytes || b.target.inputCut || b.target.locationsCut || b.target.contentCut || b.target.titleCut {
			s.view.Truncated = true
		}
		s.trimLocked()
		s.changedLocked()
		return
	default:
		return
	}
	var chunk struct{ Type, Text string }
	if json.Unmarshal(u.Content, &chunk) != nil || chunk.Type != "text" || chunk.Text == "" {
		return
	}
	if count := len(s.view.Blocks); count > 0 && s.view.Blocks[count-1].Kind == kind {
		b := &s.view.Blocks[count-1]
		if len(b.Text)+len(chunk.Text) > acpMessageBytes {
			s.view.Truncated = true
		}
		if len(b.Text) < acpMessageBytes {
			b.Text += acpClip(chunk.Text, acpMessageBytes-len(b.Text))
		}
	} else {
		if len(chunk.Text) > acpMessageBytes {
			s.view.Truncated = true
		}
		s.pushLocked(acpBlock{Kind: kind, Text: acpClip(chunk.Text, acpMessageBytes)})
	}
	s.trimLocked()
	s.changedLocked()
}

func (s *acpSession) incoming(f acpFrame) {
	s.mu.Lock()
	defer s.mu.Unlock()
	var envelope struct {
		Session string `json:"sessionId"`
		Update  json.RawMessage
	}
	valid := json.Unmarshal(f.Params, &envelope) == nil && s.native != "" && envelope.Session == s.native
	active := s.view.State == "working" || s.view.State == "waiting" || s.view.State == "cancelling"
	if f.Method == "session/update" && len(f.ID) == 0 {
		if valid && s.view.State != "closed" && s.view.State != "interrupted" {
			s.updateLocked(envelope.Update, s.replay || active)
		}
		return
	}
	if !acpRequestID(f.ID) {
		return
	}
	if f.Method != "session/request_permission" {
		if !s.peer.emit(map[string]any{"jsonrpc": "2.0", "id": f.ID, "error": map[string]any{"code": -32601, "message": "Method not supported"}}) {
			s.peer.stop()
		}
		return
	}
	if valid && (s.view.State == "working" || s.view.State == "waiting") && len(s.questions) < 8 {
		if s.permissionLocked(f) {
			return
		}
	}
	if !s.peer.cancelled(f.ID) {
		s.peer.stop()
	}
}

func acpRequestID(id json.RawMessage) bool {
	if len(id) == 0 || len(id) > 520 {
		return false
	}
	var value any
	if json.Unmarshal(id, &value) != nil {
		return false
	}
	switch value.(type) {
	case string, float64:
		return true
	}
	return false
}

func (s *acpSession) permissionLocked(f acpFrame) bool {
	var req struct {
		Tool    acpTool `json:"toolCall"`
		Options []struct {
			ID   string `json:"optionId"`
			Kind string
		}
	}
	if json.Unmarshal(f.Params, &req) != nil || !acpOpaque(req.Tool.ID) || len(req.Options) > 32 {
		return false
	}
	for _, q := range s.questions {
		if string(q.nativeID) == string(f.ID) {
			s.peer.stop()
			return true
		}
	}
	token, ok := uuid()
	if !ok {
		return false
	}
	var target acpTarget
	if b := s.toolBlockLocked(req.Tool.ID); b != nil {
		if b.turn != s.view.Turn {
			return false
		}
		target = b.target
	}
	target = target.merge(req.Tool)
	title, detail := target.Title, strings.TrimSpace(target.detail()+"\n"+target.Content)
	// Plain text, with no hidden controls and no approval based on a cropped
	// target. The agent's title is displayed verbatim, not parsed as a command.
	unsafe := func(r rune) bool { return unicode.In(r, unicode.Cf) || unicode.IsControl(r) && r != '\n' && r != '\t' }
	complete := !s.toolFactsLost && title != "" && detail != "" && !target.titleCut && !target.inputCut && !target.locationsCut && !target.contentCut && len(detail) <= acpBlockBytes && strings.IndexFunc(title, unsafe) < 0 && strings.IndexFunc(detail, unsafe) < 0
	q := acpPermission{Token: token, Title: acpClip(strings.Map(func(r rune) rune {
		if unsafe(r) {
			return '�'
		}
		return r
	}, title), 512), Detail: acpClip(strings.Map(func(r rune) rune {
		if unsafe(r) {
			return '�'
		}
		return r
	}, detail), acpBlockBytes), nativeID: f.ID, toolID: req.Tool.ID}
	seen := map[string]bool{}
	for _, o := range req.Options {
		if !acpOpaque(o.ID) || seen[o.ID] {
			return false
		}
		seen[o.ID] = true
		if o.Kind == "allow_once" && q.allowID == "" && complete {
			q.allowID = o.ID
		}
		if o.Kind == "reject_once" && q.denyID == "" {
			q.denyID = o.ID
		}
	}
	q.Allow = q.allowID != ""
	s.questions = append(s.questions, q)
	s.view.Permission = &s.questions[0]
	s.view.State = "waiting"
	s.changedLocked()
	return true
}

func (s *acpSession) answerLocked(token, decision string) bool {
	if s.view.State != "waiting" || len(s.questions) == 0 || token != s.questions[0].Token {
		return false
	}
	q := s.questions[0]
	option := q.denyID
	if decision == "allow" {
		if !q.Allow {
			return false
		}
		option = q.allowID
	}
	if option == "" {
		// With no one-time denial, stop the turn instead of pretending an
		// always-deny choice is harmless or leaving the prompt suspended.
		return s.cancelLocked(s.view.Turn)
	}
	if !s.peer.emit(map[string]any{"jsonrpc": "2.0", "id": q.nativeID, "result": map[string]any{"outcome": map[string]string{"outcome": "selected", "optionId": option}}}) {
		s.peer.stop()
		return false
	}
	s.questions = s.questions[1:]
	s.view.Permission = nil
	s.view.State = "working"
	if len(s.questions) > 0 {
		s.view.Permission = &s.questions[0]
		s.view.State = "waiting"
	}
	s.changedLocked()
	return true
}

func (s *acpSession) cancelLocked(turn string) bool {
	if s.view.Turn != turn || (s.view.State != "working" && s.view.State != "waiting") {
		return false
	}
	s.view.State = "cancelling"
	for _, q := range s.questions {
		if !s.peer.cancelled(q.nativeID) {
			s.peer.stop()
			break
		}
	}
	s.questions = nil
	s.view.Permission = nil
	if !s.peer.emit(map[string]any{"jsonrpc": "2.0", "method": "session/cancel", "params": map[string]string{"sessionId": s.native}}) {
		s.peer.stop()
	}
	if s.turn != nil {
		s.turn.Stop()
	}
	s.turn = time.AfterFunc(5*time.Second, func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		if s.view.State == "cancelling" {
			s.terminalLocked("interrupted", "acp_interrupted")
			s.peer.stop()
		}
	})
	s.changedLocked()
	return true
}

func (s *acpSession) promptLocked(command, message string, blocks []map[string]any, limit time.Duration) bool {
	if s.turnIDs[command] {
		return true
	}
	if s.view.State != "idle" || len(s.turnIDs) >= maxConversationCommands {
		return false
	}
	if !s.peer.request("session/prompt", map[string]any{"sessionId": s.native, "prompt": blocks}, s.completePrompt) {
		s.peer.stop()
		return false
	}
	s.turnIDs[command] = true
	s.toolFactsLost = false
	if s.idle != nil {
		s.idle.Stop()
	}
	s.pushLocked(acpBlock{Kind: "user", Text: message})
	s.trimLocked()
	s.view.State, s.view.Problem, s.view.Turn = "working", "", command
	var timer *time.Timer
	timer = time.AfterFunc(limit, func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		if s.turn == timer {
			s.terminalLocked("interrupted", "acp_interrupted")
			s.peer.stop()
		}
	})
	s.turn = timer
	s.changedLocked()
	return true
}

func (s *acpSession) completePrompt(f acpFrame) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.turn == nil {
		return
	}
	var result struct{ StopReason string }
	decode := json.Unmarshal(f.Result, &result)
	if f.Error != nil || decode != nil || len(s.questions) > 0 {
		code := "acp_interrupted"
		if f.Error != nil && f.Error.Code == -32000 && f.Error.Message == "Authentication required" {
			code = "acp_signed_out"
		}
		s.terminalLocked("interrupted", code)
		s.peer.stop()
		return
	}
	switch result.StopReason {
	case "cancelled":
		s.terminalLocked("idle", "acp_cancelled")
	case "end_turn", "stop_sequence":
		s.terminalLocked("idle", "")
	case "max_tokens", "max_turn_requests", "refusal":
		s.terminalLocked("idle", "acp_turn_limited")
	default:
		s.terminalLocked("interrupted", "acp_interrupted")
		s.peer.stop()
		return
	}
	s.idleLocked()
}
