//go:build linux

package daemon

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// agentFrom is the sending conversation's launch context, as the CLI read it
// from its environment. It names the sender only if it matches the live
// launch, the same proof `--current` uses.
type agentFrom struct {
	AgentID     string `json:"agent_id"`
	WorkspaceID string `json:"workspace_id"`
	Generation  string `json:"generation"`
}

func (f *agentFrom) valid() bool {
	return f == nil || strings.HasPrefix(f.AgentID, "pi:") && sessionIDPattern.MatchString(strings.TrimPrefix(f.AgentID, "pi:")) && idPattern.MatchString(f.WorkspaceID) && sessionIDPattern.MatchString(f.Generation)
}

// agentMessage is what the agent route adds to one message. admitMessage
// fills it when it writes the block; sendKind reads it for the typed reply.
type agentMessage struct {
	delivery string
	from     agentblock.Sender
	quote    *agentblock.Quote
	text     string // the agent's own text, without the block
	marked   bool
	replay   *agentReplay // set instead of marked when the key was spent
	// refusal names why admission refused, when the reason is one the sender
	// can act on; the route answers with it in place of message_not_admitted.
	refusal   string
	workspace string // retained receipt can outlive an empty receiver
	// startRetried says this request has already tried the receiver's failed
	// start again (admitMessage), so that it does so at most once.
	startRetried bool

	// The receiver's history read before admission (agentMessageInHistory).
	history     agentblock.Block
	historyText string
	inHistory   bool
}

// agentSentRecord is what a spent agent message key carried, so a repeat of
// the key can be told from another message under it, and how its native
// write went for a steer or follow-up (a send's outcome is its receipt).
// It lives as long as the command ID it belongs to.
type agentSentRecord struct {
	digest  [32]byte
	quote   *agentblock.Quote
	outcome string
}

// agentReplay is a repeated key's answer: the message as it was admitted
// and its outcome now.
type agentReplay struct {
	commandID, state, outcome string
	quote                     *agentblock.Quote
}

// agentDelivery is how an agent asked for its message to go, "" for the
// person's own.
func agentDelivery(agent *agentMessage) string {
	if agent == nil {
		return ""
	}
	return agent.delivery
}

// agentDigest names an agent message's content: what the agent chose. The
// sender is left out; it is the launch, which may have ended since.
func agentDigest(delivery, text, quote string) [32]byte {
	return sha256.Sum256([]byte(delivery + "\x00" + quote + "\x00" + text))
}

// rememberAgentMessageLocked records what key id carries before the message
// is admitted under it. A refused message leaves a record for an unspent
// key, which the next attempt replaces; such records are pruned when there
// are as many as spent keys could be. Caller holds c.mu.
func (c *ConversationController) rememberAgentMessageLocked(s *conversation, id string, digest [32]byte, quote *agentblock.Quote) {
	if s.agentSent == nil {
		s.agentSent = make(map[string]*agentSentRecord)
	}
	if len(s.agentSent) >= maxConversationCommands {
		for key := range s.agentSent {
			if !s.commands[key] {
				delete(s.agentSent, key)
			}
		}
	}
	s.agentSent[id] = &agentSentRecord{digest: digest, quote: quote, outcome: "pending"}
}

// agentReplayLocked reads a spent key's message and outcome. A message that
// went through as a send (or was held for one) has its receipt; a steer or
// follow-up its record. Caller holds c.mu.
func (c *ConversationController) agentReplayLocked(s *conversation, id string, rec *agentSentRecord) *agentReplay {
	outcome := rec.outcome
	if receipt := s.receipts[id]; receipt != "" {
		outcome = receipt
	}
	if outcome == "kept" {
		outcome = "undelivered" // the owner has it, with a press to send it
	}
	state := "pending"
	if outcome == "held" {
		state = "held"
	}
	return &agentReplay{commandID: id, state: state, outcome: outcome, quote: rec.quote}
}

// agentMessageInHistory finds the message keyed key among the messages
// conversation id received, in its native history. The daemon's record of a
// spent key lasts as long as the conversation's handle, which a stopped
// conversation loses; what Pi took into its history outlives both, so a
// repeat of the key after that is still answered and not sent again. A
// message Pi had only queued when it stopped never ran and is not found.
func (c *ConversationController) agentMessageInHistory(id, key string) (agentblock.Block, string, bool) {
	path, ok := c.rewindSessionPath(id)
	if !ok {
		return agentblock.Block{}, "", false
	}
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() {
		return agentblock.Block{}, "", false
	}
	if c.cfg.UID >= 0 {
		if owner, ok := fileOwner(info); !ok || owner != c.cfg.UID {
			return agentblock.Block{}, "", false
		}
	}
	f, err := os.Open(path)
	if err != nil {
		return agentblock.Block{}, "", false
	}
	defer f.Close()
	if opened, err := f.Stat(); err != nil || !os.SameFile(info, opened) {
		return agentblock.Block{}, "", false
	}
	var found agentblock.Block
	var text string
	needle := []byte(key)
	_, _ = eachNativeLine(io.LimitReader(f, info.Size()), func(line []byte) bool {
		if !bytes.Contains(line, needle) {
			return true
		}
		var e struct {
			Message json.RawMessage `json:"message"`
		}
		if json.Unmarshal(line, &e) != nil {
			return true
		}
		if block, rest, ok := receivedAgentMessage(e.Message); ok && block.Message == key {
			found, text = block, rest
			return false
		}
		return true
	})
	return found, text, found.Message == key
}

// historyCarries reports whether stored, a message as the receiver's history
// keeps it, is text as the agent sent it: alone, or followed by the path
// lines promptAttachments adds for the attachments it names.
func historyCarries(stored, text string) bool {
	rest, ok := strings.CutPrefix(stored, text)
	for ok && rest != "" {
		if rest, ok = strings.CutPrefix(rest, "\nAttachment path: "); ok {
			if i := strings.IndexByte(rest, '\n'); i >= 0 {
				rest = rest[i:]
			} else {
				rest = ""
			}
		}
	}
	return ok
}

// agentOutcomeLocked keeps Pi's answer to a steer or follow-up for the
// agent's key. Caller holds c.mu.
func (c *ConversationController) agentOutcomeLocked(s *conversation, ids []string, accepted bool, err error, undelivered bool) {
	for _, id := range ids {
		rec := s.agentSent[id]
		if rec == nil || !s.commands[id] {
			continue
		}
		switch {
		case undelivered:
			rec.outcome = "undelivered"
		case err != nil:
			rec.outcome = "uncertain"
		case !accepted:
			rec.outcome = "rejected"
		default:
			rec.outcome = "accepted"
		}
	}
}

// sentAgentMessage is the typed result of `agent message create`
// (agent-message-sent.schema.json): the agent route's reply and, read back
// from the sender's tool result, the history facts sent_agent_message (one)
// and sent_agent_messages (several).
type sentAgentMessage struct {
	Kind            string          `json:"kind,omitempty"`
	MessageID       string          `json:"message_id"`
	To              string          `json:"to,omitempty"`
	Title           string          `json:"title,omitempty"`
	WorkspaceID     string          `json:"workspace_id,omitempty"`
	ConversationURL string          `json:"conversation_url,omitempty"`
	MessageURL      string          `json:"message_url,omitempty"`
	Delivery        string          `json:"delivery"`
	State           string          `json:"state"`
	Text            string          `json:"text"`
	TextTruncated   bool            `json:"text_truncated,omitempty"`
	Quote           *agentQuoteFact `json:"quote,omitempty"`
	Outcome         string          `json:"outcome,omitempty"`
	CommandID       string          `json:"command_id,omitempty"`
	SchemaVersion   int             `json:"schema_version,omitempty"`
	// StartProblem is the receiver's failed start while the message is still
	// held for it: the message waits, undelivered, for a start that succeeds.
	StartProblem string `json:"start_problem,omitempty"`
}

// agentQuoteFact is a quote as history and the typed result carry it.
// FromAgentID is null for a message sent from outside a conversation.
type agentQuoteFact struct {
	MessageID   string  `json:"message_id"`
	FromAgentID *string `json:"from_agent_id"`
	Excerpt     string  `json:"excerpt"`
}

// agentMessageFact is the history fact of a received message
// (agent_message). FromAgentID is null for a message sent from outside a
// conversation; title and workspace are then absent.
type agentMessageFact struct {
	MessageID   string          `json:"message_id"`
	FromAgentID *string         `json:"from_agent_id"`
	Title       string          `json:"title,omitempty"`
	WorkspaceID string          `json:"workspace_id,omitempty"`
	Quote       *agentQuoteFact `json:"quote,omitempty"`
}

// maxFactText bounds a sent message's echoed text in a history fact, as a
// participant message's text is bounded.
const maxFactText = 16000

func agentIDOrNull(agent string) *string {
	if agent == agentblock.Outside || agent == "" {
		return nil
	}
	return &agent
}

func quoteFact(q *agentblock.Quote) *agentQuoteFact {
	if q == nil {
		return nil
	}
	return &agentQuoteFact{MessageID: q.Message, FromAgentID: agentIDOrNull(q.From), Excerpt: q.Excerpt}
}

// conversationURL is the browser route that opens a conversation.
func conversationURL(workspace, agentID string) string {
	return "/workspaces/" + workspace + "?conversation=" + agentID
}

// agentSender resolves who sends: the launch context when the CLI sent one
// and it is still the live launch, otherwise outside. A context that no
// longer matches is refused rather than downgraded, so a message never
// claims less than its sender is.
func (c *ConversationController) agentSender(from *agentFrom) (agentblock.Sender, int, string) {
	if from == nil {
		return agentblock.Sender{Agent: agentblock.Outside}, 0, ""
	}
	q := agentConversationQuery{id: from.AgentID, workspace: from.WorkspaceID, generation: from.Generation, current: true}
	if c.staleLaunch(q) {
		return agentblock.Sender{}, 409, "current_context_stale"
	}
	title := agentblock.CleanTitle(c.conversationTitle(strings.TrimPrefix(from.AgentID, "pi:")))
	if title == "" {
		title, _ = sessionTitle("", "")
	}
	return agentblock.Sender{Agent: from.AgentID, Title: title, Workspace: from.WorkspaceID}, 0, ""
}

// conversationTitle is the conversation's title as the rail shows it.
func (c *ConversationController) conversationTitle(id string) string {
	read := nativeSessions
	title := func(s nativeSession) (string, string) {
		return firstPrompt(s, c.cfg.UID), nativeNameDisplay(s, c.cfg.UID)
	}
	if c.facts != nil {
		read = c.facts.sessions.read
		title = func(s nativeSession) (string, string) { return c.facts.sessions.title(s, c.cfg.UID) }
	}
	if sessions, err := read(c.nativeCfg()); err == nil {
		for _, s := range sessions {
			if s.id == id {
				name, _ := sessionTitle(title(s))
				return name
			}
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	given := ""
	if s := c.sessions[id]; s != nil {
		given = s.givenName
	}
	name, _ := sessionTitle("", given)
	return name
}

// agentQuote finds message id in the sender's own conversation: a message it
// received (its block) or one it sent (its tool result), on the current
// branch. The excerpt is that message's text as the reply-to quote takes it.
// A message that never passed through the sender's conversation is not
// found, so an agent cannot attribute words to a message that does not
// exist there.
func (c *ConversationController) agentQuote(sender, id string) (*agentblock.Quote, bool) {
	s, ok := c.rewindSource(strings.TrimPrefix(sender, "pi:"))
	if !ok {
		return nil, false
	}
	path, ok := s.branch(s.leaf)
	if !ok {
		return nil, false
	}
	offsets := make([]int64, 0, len(path))
	for i := len(path) - 1; i >= 0; i-- {
		if path[i].kind == "user" || path[i].kind == "toolResult" {
			offsets = append(offsets, path[i].offset)
		}
	}
	var found *agentblock.Quote
	readNativeRecords(s.path, s.uid, offsets, []byte(id), func(record []byte) bool {
		var e struct {
			Message json.RawMessage `json:"message"`
		}
		if json.Unmarshal(record, &e) != nil {
			return true
		}
		if block, rest, ok := receivedAgentMessage(e.Message); ok && block.Message == id {
			found = &agentblock.Quote{Message: id, From: block.From.Agent, Excerpt: agentblock.Excerpt(rest)}
			return false
		}
		for _, sent := range sentAgentMessageResults(e.Message) {
			if sent.MessageID == id {
				found = &agentblock.Quote{Message: id, From: sender, Excerpt: agentblock.Excerpt(sent.Text)}
				return false
			}
		}
		return true
	})
	return found, found != nil && found.Excerpt != ""
}

// readNativeRecords visits the records at offsets in one open file, with
// the same owner check as the session read that found them. A record that
// does not contain needle is skipped unparsed.
func readNativeRecords(path string, uid int, offsets []int64, needle []byte, visit func([]byte) bool) {
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() {
		return
	}
	if uid >= 0 {
		if owner, ok := fileOwner(info); !ok || owner != uid {
			return
		}
	}
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()
	if opened, err := f.Stat(); err != nil || !os.SameFile(info, opened) {
		return
	}
	for _, offset := range offsets {
		if offset < 0 || offset >= info.Size() {
			continue
		}
		if _, err := f.Seek(offset, io.SeekStart); err != nil {
			return
		}
		var record []byte
		if _, err := eachNativeLine(io.LimitReader(bufio.NewReader(f), info.Size()-offset), func(line []byte) bool {
			record = append([]byte(nil), line...)
			return false
		}); err != nil || record == nil {
			continue
		}
		if !bytes.Contains(record, needle) {
			continue
		}
		if !visit(record) {
			return
		}
	}
}

// receivedAgentMessage reads the block from a user message: a plain string
// content or a first text block.
func receivedAgentMessage(message json.RawMessage) (agentblock.Block, string, bool) {
	var m struct {
		Role    string          `json:"role"`
		Content json.RawMessage `json:"content"`
	}
	if json.Unmarshal(message, &m) != nil || m.Role != "user" {
		return agentblock.Block{}, "", false
	}
	var text string
	if json.Unmarshal(m.Content, &text) != nil {
		var blocks []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		}
		if json.Unmarshal(m.Content, &blocks) != nil || len(blocks) == 0 || blocks[0].Type != "text" {
			return agentblock.Block{}, "", false
		}
		text = blocks[0].Text
	}
	return agentblock.Parse(text)
}

// sentAgentMessageResults recognises every complete typed result of
// `agent message create` in a bash tool result. History reads the result,
// never the command line: the text arrived on stdin, and a command can be
// written in many ways. Other text and JSON objects may surround a result, and
// one command may print several. Only a complete CLI envelope whose typed
// result validates counts; a filtered, cut or embedded fragment is not guessed
// at.
func sentAgentMessageResults(message json.RawMessage) []*sentAgentMessage {
	var m struct {
		Role     string          `json:"role"`
		ToolName string          `json:"toolName"`
		IsError  bool            `json:"isError"`
		Content  json.RawMessage `json:"content"`
	}
	if json.Unmarshal(message, &m) != nil || m.Role != "toolResult" || m.ToolName != "bash" || m.IsError {
		return nil
	}
	var text string
	if json.Unmarshal(m.Content, &text) != nil {
		var blocks []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		}
		if json.Unmarshal(m.Content, &blocks) != nil {
			return nil
		}
		for _, b := range blocks {
			if b.Type == "text" {
				text += b.Text
			}
		}
	}
	if !strings.Contains(text, `"agent_message_sent"`) {
		return nil
	}
	var results []*sentAgentMessage
	for pos := 0; pos < len(text); {
		next := strings.IndexByte(text[pos:], '{')
		if next < 0 {
			break
		}
		start := pos + next
		dec := json.NewDecoder(strings.NewReader(text[start:]))
		var out struct {
			SchemaVersion int `json:"schema_version"`
			Data          struct {
				Result sentAgentMessage `json:"result"`
			} `json:"data"`
		}
		if dec.Decode(&out) != nil {
			pos = start + 1
			continue
		}
		offset := int(dec.InputOffset())
		if offset < 1 {
			offset = 1
		}
		pos = start + offset
		if out.SchemaVersion != 1 {
			continue
		}
		sent := out.Data.Result
		if !validSentAgentMessage(&sent) {
			continue
		}
		results = append(results, &sent)
	}
	return results
}

func validSentAgentMessage(sent *sentAgentMessage) bool {
	if sent.Kind != "agent_message_sent" || !agentblock.ValidMessage(sent.MessageID) || !strings.HasPrefix(sent.To, "pi:") || !sessionIDPattern.MatchString(strings.TrimPrefix(sent.To, "pi:")) || !idPattern.MatchString(sent.WorkspaceID) || sent.Text == "" {
		return false
	}
	switch sent.Delivery {
	case "send", "steer", "follow-up":
	default:
		return false
	}
	switch sent.State {
	case "pending", "held":
	default:
		return false
	}
	sent.Title = agentblock.CleanTitle(sent.Title)
	if sent.Title == "" {
		return false
	}
	if q := sent.Quote; q != nil && (!agentblock.ValidMessage(q.MessageID) || q.Excerpt == "" || utf8.RuneCountInString(q.Excerpt) > 2048 || (q.FromAgentID != nil && (!strings.HasPrefix(*q.FromAgentID, "pi:") || !sessionIDPattern.MatchString(strings.TrimPrefix(*q.FromAgentID, "pi:"))))) {
		return false
	}
	return true
}

// sentAgentMessageFact is the history fact for a sender's tool result: the
// typed result without its routes and bookkeeping, its text bounded.
func sentAgentMessageFact(sent *sentAgentMessage) *sentAgentMessage {
	fact := &sentAgentMessage{MessageID: sent.MessageID, To: sent.To, Title: sent.Title, WorkspaceID: sent.WorkspaceID, Delivery: sent.Delivery, State: sent.State, Text: sent.Text, Quote: sent.Quote}
	if len(fact.Text) > maxFactText {
		fact.Text, fact.TextTruncated = prefixBytes(fact.Text, maxFactText), true
	}
	return fact
}

// agentMessageFactOf projects a received block into its history fact.
func agentMessageFactOf(block agentblock.Block) *agentMessageFact {
	return &agentMessageFact{MessageID: block.Message, FromAgentID: agentIDOrNull(block.From.Agent), Title: block.From.Title, WorkspaceID: block.From.Workspace, Quote: quoteFact(block.Quote)}
}

// heldHasAgentMessage reports a held message an agent sent. Held messages
// reach Pi joined as one prompt, and the block names the sender of the
// whole text after it: an agent's message never joins with another one, so
// the person's words are never drawn as the agent's or the other way round.
func heldHasAgentMessage(held []heldMessage) bool {
	for _, h := range held {
		if _, _, ok := agentblock.Parse(h.text); ok {
			return true
		}
		if _, _, ok := scheduleblock.Parse(h.text); ok {
			return true
		}
	}
	return false
}

// agentQueueText is how a waiting agent message reads in the composer's
// queue: the sending conversation's name, then the text ("{nimi}: {teksti}",
// the same in both languages). Text without a block is returned unchanged.
func agentQueueText(text string) (string, bool) {
	block, rest, ok := agentblock.Parse(text)
	if !ok {
		return text, false
	}
	name := block.From.Title
	if name == "" {
		name = "open-habitat agent"
	}
	return name + ": " + rest, true
}

// agentReply records an admitMessage reply so the agent route can add the
// typed result to a successful one.
type agentReply struct {
	header http.Header
	status int
	body   bytes.Buffer
}

func (r *agentReply) Header() http.Header         { return r.header }
func (r *agentReply) Write(b []byte) (int, error) { return r.body.Write(b) }
func (r *agentReply) WriteHeader(status int) {
	if r.status == 0 {
		r.status = status
	}
}

// sendAgentMessage is the agent route's send, steer or follow-up: the same
// admission as the browser's, with the daemon's block in front of the text
// and the typed result in the reply.
//
// A refusal wrote nothing and left the key unspent. While another message is
// still on its way to the same Pi, or Pi is starting, a steer or follow-up
// refused only came a moment early, so the route waits for that to settle and
// asks again before answering. A send would find the turn running then and
// be refused all the same.
//
// A receiver whose Pi is not running is started for the message, which is
// held meanwhile. The route waits for that start too, so a start that fails
// is in the first reply (outcome held, start_problem) and "held" is not read
// as "on its way".
func (c *ConversationController) sendAgentMessage(w http.ResponseWriter, r *http.Request, id, kind string) {
	delivery := map[string]string{"send": "send", "steer": "steer", "follow_up": "follow-up"}[kind]
	raw, err := io.ReadAll(io.LimitReader(r.Body, 66001))
	if err != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	var mark *agentMessage
	var rec *agentReply
	deadline := time.Now().Add(agentAdmissionWait)
	retried := false
	for {
		attempt := r.Clone(r.Context())
		attempt.Body = io.NopCloser(bytes.NewReader(raw))
		mark = &agentMessage{delivery: delivery, startRetried: retried}
		rec = &agentReply{header: http.Header{}}
		c.admitMessage(rec, attempt, id, kind, false, mark)
		// This attempt tried the receiver's start again: it is asked once
		// more after that start, also when the start had settled before the
		// first look at it.
		started := mark.startRetried && !retried
		retried = mark.startRetried
		if kind == "send" || rec.status != 409 || !bytes.Contains(rec.body.Bytes(), []byte(`"control_uncertain"`)) {
			break
		}
		if !c.agentWaitSettled(id, deadline) && !started {
			break
		}
	}
	status := rec.status
	if status == 0 {
		status = 200
	}
	body := rec.body.Bytes()
	if status == 409 && bytes.Contains(body, []byte(`"control_uncertain"`)) {
		// Admission refuses before it writes or spends the key: a definite
		// answer, named so the agent is not told its message may be on its way.
		// The reason is named when the sender can act on it: messages that
		// still wait for the receiver's Pi (undelivered_messages), or an
		// archived receiver (conversation_archived).
		code := "message_not_admitted"
		if mark.refusal != "" {
			code = mark.refusal
		}
		refused := &agentReply{header: http.Header{}}
		if code == "conversation_archived" && c.home != "" {
			if successor := c.archivedSuccessor(id); successor != nil {
				writeSnapshotProblem(refused, 409, code, "Request could not be completed", map[string]any{"successor": successor})
			} else {
				snapshotError(refused, 409, code)
			}
		} else {
			snapshotError(refused, 409, code)
		}
		rec.header, body = refused.header, refused.body.Bytes()
	}
	commandID, state, quote := "", "", (*agentblock.Quote)(nil)
	if status == 200 && mark.marked {
		var reply struct {
			CommandID string `json:"command_id"`
			State     string `json:"state"`
		}
		if json.Unmarshal(body, &reply) == nil && reply.CommandID != "" {
			commandID, state, quote = reply.CommandID, reply.State, mark.quote
		}
	}
	if status == 200 && mark.replay != nil {
		commandID, state, quote = mark.replay.commandID, mark.replay.state, mark.replay.quote
	}
	if commandID != "" {
		workspace, startProblem := mark.workspace, ""
		c.mu.Lock()
		if s := c.sessions[id]; s != nil {
			workspace = s.workspace
			if s.state == "start_failed" || s.state == "stopped" {
				startProblem = s.startProblem
			}
		}
		c.mu.Unlock()
		title := agentblock.CleanTitle(c.conversationTitle(id))
		if title == "" {
			title, _ = sessionTitle("", "")
		}
		sent := sentAgentMessage{SchemaVersion: 1, CommandID: commandID, Kind: "agent_message_sent", MessageID: commandID, To: "pi:" + id, Title: title, WorkspaceID: workspace, Delivery: delivery, State: state, Text: mark.text, Quote: quoteFact(quote)}
		if mark.replay != nil {
			sent.Outcome = mark.replay.outcome
			if sent.Outcome == "held" {
				sent.StartProblem = startProblem
			}
		} else if state == "held" {
			// Pi starts for this message. A start that fails at once would
			// otherwise be learnt only from a repeat of the key, and the
			// sender would take "held" for "on its way".
			if problem := c.agentHeldStartProblem(id, commandID, deadline); problem != "" {
				sent.Outcome, sent.StartProblem = "held", problem
			}
		}
		if idPattern.MatchString(workspace) {
			sent.ConversationURL = conversationURL(workspace, "pi:"+id)
			sent.MessageURL = sent.ConversationURL + "&message=" + commandID
		}
		if b, err := json.Marshal(sent); err == nil {
			body = b
		}
	}
	for k, v := range rec.header {
		w.Header()[k] = v
	}
	if status >= 400 {
		diagnostic.Refusal(w, rec.header.Get(diagnostic.ErrorCodeHeader), nil)
	}
	w.Header().Set("Content-Length", strconv.Itoa(len(body)))
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

// agentAdmissionWait bounds how long the agent route waits for a message
// already on its way to Pi, or for Pi's start, before it answers a refusal.
// A prompt's own write is bounded by promptRequestTimeout.
var agentAdmissionWait = 16 * time.Second

// agentWaitSettled waits until conversation id has no native write in
// flight and no Pi starting, and reports whether it got there before
// deadline; false at once when there was nothing to wait for.
func (c *ConversationController) agentWaitSettled(id string, deadline time.Time) bool {
	busy := func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		s := c.sessions[id]
		return s != nil && !c.closed && (s.state == "pending" || s.state == "starting" || s.waking)
	}
	if !busy() {
		return false
	}
	for time.Now().Before(deadline) {
		time.Sleep(25 * time.Millisecond)
		if !busy() {
			return true
		}
	}
	return false
}

// agentHeldStartProblem waits, until deadline at most, for the start that a
// just-held message asked for, and returns why it failed when it did and the
// message still waits. It returns "" when Pi runs, when the start is still
// under way at the deadline, or when the message is no longer held.
func (c *ConversationController) agentHeldStartProblem(id, commandID string, deadline time.Time) string {
	for {
		c.mu.Lock()
		s := c.sessions[id]
		starting := s != nil && !c.closed && s.state == "starting"
		problem := ""
		if s != nil && s.state == "start_failed" && s.receipts[commandID] == "held" {
			problem = s.startProblem
		}
		c.mu.Unlock()
		if !starting || !time.Now().Before(deadline) {
			return problem
		}
		time.Sleep(25 * time.Millisecond)
	}
}

// guestAgentMessage is an agent message as a participant of the owner's
// shared conversation reads it: from or to "the owner's other conversation",
// without its title, workspace or id, which are the owner's private rail and
// a link the participant could not open. A sent message's tool result
// carries the same names, so its blocks are left out too.
func guestAgentMessage(e *historyEntry) {
	// A schedule is the owner's own: a participant reads its run's prompt as
	// a message and nothing of the schedule or its changes.
	e.ScheduledRun = nil
	if e.ScheduleChange != nil {
		e.ScheduleChange = nil
		e.Blocks = nil
		e.TruncatedBlocks = false
		e.Content = historyContent{MediaType: "text/plain", Text: "", Complete: true}
	}
	if m := e.AgentMessage; m != nil {
		redacted := &agentMessageFact{MessageID: m.MessageID}
		if m.Quote != nil {
			redacted.Quote = &agentQuoteFact{MessageID: m.Quote.MessageID, Excerpt: m.Quote.Excerpt}
		}
		e.AgentMessage = redacted
	}
	redactSent := func(m *sentAgentMessage) *sentAgentMessage {
		redacted := &sentAgentMessage{MessageID: m.MessageID, Delivery: m.Delivery, State: m.State, Text: m.Text, TextTruncated: m.TextTruncated}
		if m.Quote != nil {
			redacted.Quote = &agentQuoteFact{MessageID: m.Quote.MessageID, Excerpt: m.Quote.Excerpt}
		}
		return redacted
	}
	if m := e.SentAgentMessage; m != nil {
		e.SentAgentMessage = redactSent(m)
	}
	if len(e.SentAgentMessages) > 0 {
		sent := make([]*sentAgentMessage, len(e.SentAgentMessages))
		for i, m := range e.SentAgentMessages {
			sent[i] = redactSent(m)
		}
		e.SentAgentMessages = sent
	}
	if e.SentAgentMessage != nil || len(e.SentAgentMessages) > 0 {
		e.Blocks = nil
		e.TruncatedBlocks = false
		e.Content = historyContent{MediaType: "text/plain", Text: "", Complete: true}
	}
}

// guestAgentMessagePayload applies guestAgentMessage to a live history.entry
// payload; it reports whether it changed anything.
func guestAgentMessagePayload(payload map[string]any) bool {
	_, run := payload["scheduled_run"]
	_, change := payload["schedule_change"]
	delete(payload, "scheduled_run")
	if change {
		delete(payload, "schedule_change")
		delete(payload, "blocks")
		payload["content"] = historyContent{MediaType: "text/plain", Text: "", Complete: true}
	}
	_, received := payload["agent_message"]
	_, sent := payload["sent_agent_message"]
	_, sentMany := payload["sent_agent_messages"]
	if !received && !sent && !sentMany {
		return run || change
	}
	var e historyEntry
	if raw, err := json.Marshal(map[string]any{"agent_message": payload["agent_message"], "sent_agent_message": payload["sent_agent_message"], "sent_agent_messages": payload["sent_agent_messages"]}); err != nil || json.Unmarshal(raw, &e) != nil {
		delete(payload, "agent_message")
		delete(payload, "sent_agent_message")
		delete(payload, "sent_agent_messages")
		return true
	}
	guestAgentMessage(&e)
	if e.AgentMessage != nil {
		payload["agent_message"] = e.AgentMessage
	}
	if e.SentAgentMessage != nil {
		payload["sent_agent_message"] = e.SentAgentMessage
		delete(payload, "blocks")
		payload["content"] = e.Content
	}
	if len(e.SentAgentMessages) > 0 {
		payload["sent_agent_messages"] = e.SentAgentMessages
		delete(payload, "blocks")
		payload["content"] = e.Content
	}
	return true
}

// FixtureAgentMessage sends text to conversation target through the agent
// route, as `open-habitat agent message create` run by the Pi of from
// would: with from's live launch context, or from outside when from is
// empty. Only the synthetic browser host may call it.
func (c *ConversationController) FixtureAgentMessage(target, from, kind, text, quote string) (int, []byte) {
	if !c.fixture || !strings.HasPrefix(target, "pi:") {
		return 400, nil
	}
	var id [16]byte
	if _, err := rand.Read(id[:]); err != nil {
		return 503, nil
	}
	id[6], id[8] = id[6]&0x0f|0x40, id[8]&0x3f|0x80
	commandID := fmt.Sprintf("%x-%x-%x-%x-%x", id[0:4], id[4:6], id[6:8], id[8:10], id[10:])
	body := map[string]any{"message": text, "command_id": commandID}
	if from != "" {
		c.mu.Lock()
		s := c.sessions[strings.TrimPrefix(from, "pi:")]
		if s != nil && s.rpc != nil {
			body["from"] = agentFrom{AgentID: from, WorkspaceID: s.workspace, Generation: s.rpc.processGeneration}
		}
		c.mu.Unlock()
	}
	if quote != "" {
		body["quote"] = quote
	}
	raw, _ := json.Marshal(body)
	req, err := http.NewRequest("POST", "http://unix"+AgentConversationsPath+"/"+strings.TrimPrefix(target, "pi:")+"/"+kind, bytes.NewReader(raw))
	if err != nil {
		return 400, nil
	}
	req.Header.Set("Content-Type", "application/json")
	rec := &agentReply{header: http.Header{}}
	c.sendAgentMessage(rec, req, strings.TrimPrefix(target, "pi:"), kind)
	if rec.status == 0 {
		rec.status = 200
	}
	return rec.status, rec.body.Bytes()
}
