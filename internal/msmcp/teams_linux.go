//go:build linux

package msmcp

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

const teamsPrepareMethod = "open-habitat/teams/prepare"

var errTeamsApproval = &rpcError{-32000, "This Teams message has no current approval. Nothing was sent; ask again before sending."}

func teamsSend(name string) bool {
	switch name {
	case "send-chat-message", "send-channel-message", "reply-to-channel-message":
		return true
	}
	return false
}

type preparedTeams struct {
	pid                int
	account, key, tool string
	arguments          json.RawMessage
	until              time.Time
	approved           bool
}

func (c *client) prepareTeams(id json.RawMessage, b Binding, m *meta, p json.RawMessage) {
	var input struct {
		Name      string          `json:"name"`
		Arguments json.RawMessage `json:"arguments"`
	}
	if c.hello.Area != "teams" || !c.asked || c.s.opt.TeamsSignature == nil || b.TeamsAccount == "" || json.Unmarshal(p, &input) != nil || !teamsSend(input.Name) || !m.offers(input.Name) {
		c.errorReply(id, errTeamsApproval)
		return
	}
	signature, err := c.s.opt.TeamsSignature(b.TeamsAccount)
	if err != nil {
		c.errorReply(id, &rpcError{-32000, "Habitat could not read the Teams signature. Nothing was sent; check the Teams setting."})
		return
	}
	args, err := prepareTeamsArguments(input.Name, input.Arguments, signature)
	if err != nil {
		c.errorReply(id, &rpcError{-32602, err.Error() + ". Nothing was sent."})
		return
	}
	var nonce [24]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		c.errorReply(id, errTeamsApproval)
		return
	}
	ticket := hex.EncodeToString(nonce[:])
	now := time.Now()
	s := c.s
	s.teamsMu.Lock()
	for k, pending := range s.teams {
		if now.After(pending.until) {
			delete(s.teams, k)
		}
	}
	if len(s.teams) >= 128 {
		s.teamsMu.Unlock()
		c.errorReply(id, &rpcError{-32000, "Too many Teams messages are awaiting approval. Nothing was sent."})
		return
	}
	if s.teams == nil {
		s.teams = make(map[string]preparedTeams)
	}
	s.teams[ticket] = preparedTeams{pid: c.parent, account: b.Account, key: b.Key, tool: input.Name, arguments: args, until: now.Add(12 * time.Hour)}
	s.teamsMu.Unlock()
	c.reply(id, map[string]any{"ticket": ticket, "arguments": args})
}

// AnswerTeams is called only for the daemon's current browser question. The
// identifier isn't on the browser wire and the relay has no approval method.
func (s *Server) AnswerTeams(pid int, ticket string, allow bool) bool {
	s.teamsMu.Lock()
	defer s.teamsMu.Unlock()
	p, ok := s.teams[ticket]
	if !ok || p.pid != pid || p.approved || time.Now().After(p.until) {
		return false
	}
	if !allow {
		delete(s.teams, ticket)
		return true
	}
	p.approved = true
	p.until = time.Now().Add(5 * time.Minute)
	s.teams[ticket] = p
	return true
}

func (c *client) takeTeams(b Binding, tool string, raw json.RawMessage) json.RawMessage {
	var args struct {
		Body string `json:"body"`
	}
	if json.Unmarshal(raw, &args) != nil {
		return nil
	}
	ticket, ok := strings.CutPrefix(args.Body, "oh-teams:")
	if !ok || len(ticket) != 48 {
		return nil
	}
	s := c.s
	s.teamsMu.Lock()
	defer s.teamsMu.Unlock()
	p, ok := s.teams[ticket]
	if !ok || !p.approved || p.pid != c.parent || p.key != b.Key || p.tool != tool || time.Now().After(p.until) {
		return nil
	}
	// Consume before queueing. Cancellation, a lost reply, or a child restart
	// can never replay a send; a new send always needs a new question.
	delete(s.teams, ticket)
	return p.arguments
}

var errTeamsBody = errors.New("Use a Teams message body with explicit body.content and body.contentType (text or html)")

func prepareTeamsArguments(tool string, raw json.RawMessage, signature string) (json.RawMessage, error) {
	var args map[string]json.RawMessage
	if json.Unmarshal(raw, &args) != nil || args == nil {
		return nil, errTeamsBody
	}
	ids := []string{"chatId"}
	if tool != "send-chat-message" {
		ids = []string{"teamId", "channelId"}
		if tool == "reply-to-channel-message" {
			ids = append(ids, "chatMessageId")
		}
	}
	checked := make(map[string]any, len(ids)+1)
	for _, key := range ids {
		var value string
		rawID := args[key]
		if rawID == nil {
			rawID = args[strings.TrimSuffix(key, "Id")+"-id"]
		}
		if json.Unmarshal(rawID, &value) != nil || strings.TrimSpace(value) == "" {
			return nil, fmt.Errorf("Name the Teams destination with %s", key)
		}
		checked[key] = value
	}
	if len(args) != len(ids)+1 {
		return nil, errors.New("Put the Teams message and any mentions or attachments inside the body argument")
	}
	var message map[string]json.RawMessage
	if json.Unmarshal(args["body"], &message) != nil {
		var encoded string
		if json.Unmarshal(args["body"], &encoded) != nil || json.Unmarshal([]byte(encoded), &message) != nil {
			return nil, errTeamsBody
		}
	}
	var body map[string]json.RawMessage
	var text, format string
	if json.Unmarshal(message["body"], &body) != nil || json.Unmarshal(body["content"], &text) != nil || strings.TrimSpace(text) == "" {
		return nil, errTeamsBody
	}
	if rawType, ok := body["contentType"]; ok && json.Unmarshal(rawType, &format) != nil {
		return nil, errTeamsBody
	}
	format = strings.ToLower(format)
	text = strings.ReplaceAll(text, "\r\n", "\n")
	switch format {
	case "", "text":
		format = "text"
		if signature != "" && !endsWithSignature(text, signature) {
			text += "\n\n" + signature
		}
	case "html":
		var err error
		text, err = prepareTeamsHTML(text, signature, message)
		if err != nil {
			return nil, err
		}
	default:
		return nil, errTeamsBody
	}
	if utf8.RuneCountInString(text) > 4000 {
		return nil, errors.New("The final Teams message does not fit in the approval preview. Shorten it before sending")
	}
	body["content"], _ = json.Marshal(text)
	body["contentType"], _ = json.Marshal(format)
	message["body"], _ = json.Marshal(body)
	checked["body"] = message
	encoded, err := json.Marshal(checked)
	if len(encoded) > 32<<10 {
		return nil, errors.New("The final Teams message and its details are too large. Shorten it before sending")
	}
	return encoded, err
}

func endsWithSignature(text, signature string) bool {
	for _, v := range []string{text, strings.TrimRight(text, "\n")} {
		if v == signature || strings.HasSuffix(v, "\n"+signature) {
			return true
		}
	}
	return false
}
