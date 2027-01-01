//go:build linux

package daemon

import (
	"bytes"
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/guestmessage"
	"github.com/open-habitat/open-habitat/internal/replyblock"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// What a person has sent is never lost silently. Between the moment the
// daemon admits a message and the moment Pi's own history shows it, the words
// used to live only in memory: held here for a Pi that starts, or in Pi's
// steering and follow-up queue. The daemon therefore keeps them beside the
// conversation's owner lock (pi-owners/<id>.unsent, 0600) until native
// history has them, and nothing longer: the file goes when its last message
// does.
//
// After Pi is gone, native history can confirm delivery. Its absence is not
// enough for an opening prompt: Pi can begin processing it before a session
// file exists. A planned stop hands on only what it can prove did not arrive.
// Where history cannot tell (including when an extension rewrote a text or a
// slash command left no trace), the message is kept for the person to decide.
const (
	unsentSuffix      = ".unsent"
	maxUnsentFileSize = 32 << 20
	maxUnsentSettled  = 64
	unsentLockWait    = 2 * time.Second
)

// How an unsent message stands once nothing delivers it by itself.
const (
	unsentUndelivered = "undelivered" // the agent never got it
	unsentUnknown     = "unknown"     // history cannot tell
)

type unsentRecord struct {
	SchemaVersion int `json:"schema_version"`
	// A conversation whose Pi has written no history yet has nothing else
	// that remembers how it was created.
	Launch    *piStartupChoice `json:"launch,omitempty"`
	Scheduled bool             `json:"scheduled,omitempty"`
	Name      string           `json:"name,omitempty"`
	// Stopped is when a planned daemon stop finished with this record. Only
	// messages proven safe to hand on go on by themselves. A crash leaves it
	// empty.
	Stopped  string          `json:"stopped,omitempty"`
	Messages []unsentMessage `json:"messages"`
	// Settled are messages history showed while others still waited: they
	// explain its user messages, and tell a page that lost an answer what
	// became of its command.
	Settled []unsentMessage `json:"settled,omitempty"`
}

type unsentMessage struct {
	ID            string           `json:"id"`
	Kind          string           `json:"kind"` // send, steer, follow_up, bash, answer, participant, release
	Text          string           `json:"text,omitempty"`
	At            string           `json:"at"`
	Seq           uint64           `json:"seq,omitempty"`
	QuestionReply bool             `json:"question_reply,omitempty"`
	Alone         bool             `json:"alone,omitempty"`    // never joined into one prompt with others
	Question      string           `json:"question,omitempty"` // what an answer answers
	Calls         []string         `json:"calls,omitempty"`    // the tool calls that may have asked it
	Delivery      string           `json:"delivery,omitempty"` // an agent message's own choice
	Choice        *piStartupChoice `json:"choice,omitempty"`
	Guest         *unsentGuest     `json:"guest,omitempty"`
	// Sent is set before the message is handed to Pi.
	Sent    *unsentWrite `json:"sent,omitempty"`
	Problem string       `json:"problem,omitempty"`
	// Taken: the person asked for it back; it never goes by itself again.
	Taken bool `json:"taken,omitempty"`

	acked    bool // Pi acknowledged the write
	begun    bool // Pi's events showed that it has it
	restored bool // written to Pi by Habitat from what waited: no page holds its text
}

// unsentWrite names one native write, so that history can show it. A held
// prompt carries several messages in one.
type unsentWrite struct {
	Batch  string `json:"batch"`
	Digest string `json:"digest"`
	Bytes  int    `json:"bytes"`
	// Pi names a joined participant write by its head, even if a later
	// queue edit or removal leaves only another member of the batch.
	GuestHead string `json:"guest_head,omitempty"`
	// Pi may append its own notes about pictures after the text.
	Images bool `json:"images,omitempty"`
	// Offset is the history's size before the write, -1 when unknown.
	Offset int64  `json:"offset"`
	At     string `json:"at"`
}

type unsentGuest struct {
	Kind        string              `json:"kind"`
	Subject     string              `json:"subject"`
	DisplayName string              `json:"display_name"`
	Image       *guestmessage.Image `json:"image,omitempty"`
	At          string              `json:"at"`
	Request     string              `json:"request,omitempty"`
	Action      string              `json:"action,omitempty"`
	Waited      bool                `json:"waited,omitempty"`
	Undelivered bool                `json:"undelivered,omitempty"`
	ResendGrant uint64              `json:"resend_grant,omitempty"` // membership generation at the writer's press
}

func (r *unsentRecord) empty() bool { return r == nil || len(r.Messages) == 0 }

// keepsUnsent reports whether the record holds something the conversation
// would lose if it closed: a message no Stop or cancel gave back to the
// person. A taken-back one is already in their field, so closing drops it.
func (s *conversation) keepsUnsent() bool {
	if s.unsent == nil {
		return false
	}
	for _, m := range s.unsent.Messages {
		if !m.Taken {
			return true
		}
	}
	return false
}

// forgetUnsentLocked removes the conversation's record with the conversation.
// Caller holds c.mu.
func (c *ConversationController) forgetUnsentLocked(s *conversation) {
	if s.unsent == nil {
		return
	}
	if c.home != "" {
		if dir, err := personalDir(c.home, false, "pi-owners"); err == nil {
			_ = unix.Unlinkat(int(dir.Fd()), s.id+unsentSuffix, 0)
			dir.Close()
		}
	}
	s.unsent = nil
}

func (r *unsentRecord) find(id string) *unsentMessage {
	if r == nil {
		return nil
	}
	for i := range r.Messages {
		if r.Messages[i].ID == id {
			return &r.Messages[i]
		}
	}
	return nil
}

func (r *unsentRecord) clone() unsentRecord {
	out := *r
	out.Messages = append([]unsentMessage(nil), r.Messages...)
	out.Settled = append([]unsentMessage(nil), r.Settled...)
	return out
}

func newUnsentWrite(text string, images bool, offset int64) *unsentWrite {
	batch, _ := uuid()
	sum := sha256.Sum256([]byte(text))
	return &unsentWrite{Batch: batch, Digest: hex.EncodeToString(sum[:]), Bytes: len(text), Images: images, Offset: offset, At: stamp(time.Now())}
}

func (w *unsentWrite) matches(text string) bool {
	if len(text) < w.Bytes || len(text) > w.Bytes && !(w.Images && strings.HasPrefix(text[w.Bytes:], "\n\n")) {
		return false
	}
	sum := sha256.Sum256([]byte(text[:w.Bytes]))
	return hex.EncodeToString(sum[:]) == w.Digest
}

// after says whether a history record came after the write began. Either
// proof is enough: taking an older record for this one is the smaller risk
// only because an earlier message with the same text has its own write.
func (w *unsentWrite) after(offset int64, at time.Time) bool {
	if w.Offset >= 0 && offset >= w.Offset {
		return true
	}
	began := parseStamp(w.At).Truncate(time.Millisecond)
	return !at.IsZero() && !began.IsZero() && !at.Before(began)
}

// ---- The file ----

func readUnsent(home, id string) (*unsentRecord, error) {
	dir, err := personalDir(home, false, "pi-owners")
	if err != nil {
		return nil, err
	}
	defer dir.Close()
	b, err := readOwnedFile(dir, id+unsentSuffix, maxUnsentFileSize)
	if err != nil {
		return nil, err
	}
	var rec unsentRecord
	if json.Unmarshal(b, &rec) != nil || rec.SchemaVersion != 1 {
		return nil, errors.New("invalid unsent record")
	}
	for _, m := range rec.Messages {
		if !sessionIDPattern.MatchString(m.ID) || (m.Kind == "participant" || m.Kind == "release") != (m.Guest != nil) {
			return nil, errors.New("invalid unsent record")
		}
	}
	return &rec, nil
}

// saveUnsentLocked writes the record, or removes its file with its last
// message. Caller holds c.mu: a write is one short bounded fsync, and a
// message may not reach Pi before its record is on disk.
func (c *ConversationController) saveUnsentLocked(s *conversation) (err error) {
	if c.home == "" || s.unsent == nil {
		return nil
	}
	defer func() { logStorageFailure("unsent_messages", err) }()
	dir, err := personalDir(c.home, true, "pi-owners")
	if err != nil {
		return err
	}
	defer dir.Close()
	name := s.id + unsentSuffix
	// A stop keeps what it settled, for the pages that lost an answer.
	if len(s.unsent.Messages) == 0 && (s.unsent.Stopped == "" || len(s.unsent.Settled) == 0) {
		s.unsent = nil
		if err := unix.Unlinkat(int(dir.Fd()), name, 0); err != nil && !errors.Is(err, unix.ENOENT) {
			return err
		}
		return nil
	}
	s.unsent.SchemaVersion = 1
	b, err := json.Marshal(s.unsent)
	if err != nil {
		return err
	}
	if len(b) > maxUnsentFileSize {
		return errors.New("unsent messages exceed their bound")
	}
	return writePersonalFile(dir, name, b)
}

// ---- Admission and hand-over (caller holds c.mu) ----

// keepUnsentLocked records one admitted message before its sender is told it
// was taken. An error refuses the message: its text stays where it was
// written. sent is the native text when it goes to Pi at once, together with
// the held messages named by with.
func (c *ConversationController) keepUnsentLocked(s *conversation, m unsentMessage, sent *string, with ...string) error {
	return c.keepAdmittedUnsentLocked(s, m, sent, nil, with...)
}

// errReplacesGone refuses a send that named an undelivered text another tab
// (or the person) has already sent or removed.
var errReplacesGone = errors.New("replaced message is gone")

// keepAdmittedUnsentLocked is keepUnsentLocked for a send that replaces
// undelivered texts: all of them must still be undelivered, and the new
// message takes their place in the same record write.
func (c *ConversationController) keepAdmittedUnsentLocked(s *conversation, m unsentMessage, sent *string, replaces []string, with ...string) error {
	if c.home == "" {
		if len(replaces) > 0 {
			for _, id := range replaces {
				if r := s.unsent.find(id); r == nil || r.Problem == "" {
					return errReplacesGone
				}
			}
		}
		return nil
	}
	if s.unsent == nil {
		s.unsent = &unsentRecord{}
	}
	if len(replaces) > 0 {
		for _, id := range replaces {
			if r := s.unsent.find(id); r == nil || r.Problem == "" {
				return errReplacesGone
			}
		}
	}
	if s.created {
		s.unsent.Launch, s.unsent.Scheduled = s.launchChoice, s.scheduledModel
		if s.unsent.Name = s.pendingName; s.unsent.Name == "" {
			s.unsent.Name = s.givenName
		}
	}
	if m.At == "" {
		m.At = stamp(time.Now())
	}
	before := s.unsent.clone()
	if old := s.unsent.find(m.ID); old != nil {
		*old = m
	} else {
		s.unsent.Messages = append(s.unsent.Messages, m)
	}
	if len(replaces) > 0 {
		gone := map[string]bool{}
		for _, id := range replaces {
			gone[id] = true
		}
		kept := s.unsent.Messages[:0:0]
		for _, x := range s.unsent.Messages {
			if !gone[x.ID] {
				kept = append(kept, x)
			}
		}
		s.unsent.Messages = kept
	}
	if sent != nil {
		ids := append(with, m.ID)
		if err := c.recordAgentHandoffsLocked(s, ids); err != nil {
			s.unsent = &before
			return err
		}
		c.stampSentLocked(s, ids, *sent)
	}
	if err := c.saveUnsentLocked(s); err != nil {
		s.unsent = &before
		return err
	}
	s.cancelTurnArchive()
	for _, id := range replaces {
		if s.receipts[id] == "kept" {
			s.receipts[id] = "cancelled"
		}
	}
	return nil
}

func (c *ConversationController) stampSentLocked(s *conversation, ids []string, text string) {
	expanded, _, err := promptAttachments(c.home, text, false)
	if err != nil {
		expanded = text // refused before the write (finishPrompt)
	}
	w := newUnsentWrite(expanded, expanded != text, nativeSize(s.historyPath))
	if len(ids) != 0 {
		if m := s.unsent.find(ids[0]); m != nil && m.Kind == "participant" {
			w.GuestHead = m.ID
		}
	}
	for _, id := range ids {
		if m := s.unsent.find(id); m != nil {
			m.Sent, m.Problem, m.acked, m.begun = w, "", false, false
		}
	}
}

// markSentLocked records that these messages now go to Pi as one text.
func (c *ConversationController) markSentLocked(s *conversation, ids []string, text string) error {
	if s.unsent.empty() {
		return nil
	}
	if err := c.recordAgentHandoffsLocked(s, ids); err != nil {
		return err
	}
	before := s.unsent.clone()
	c.stampSentLocked(s, ids, text)
	if err := c.saveUnsentLocked(s); err != nil {
		s.unsent = &before
		return err
	}
	return nil
}

func nativeSize(path string) int64 {
	if path == "" {
		return -1
	}
	info, err := os.Lstat(path)
	if err != nil {
		return -1
	}
	return info.Size()
}

// dropUnsentLocked forgets messages that were given back, refused to the
// person's face, or finished.
func (c *ConversationController) dropUnsentLocked(s *conversation, ids ...string) error {
	if s.unsent.empty() {
		return nil
	}
	kept := s.unsent.Messages[:0:0]
	for _, m := range s.unsent.Messages {
		if !containsString(ids, m.ID) {
			kept = append(kept, m)
		}
	}
	if len(kept) == len(s.unsent.Messages) {
		return nil
	}
	s.unsent.Messages = kept
	return c.saveUnsentLocked(s)
}

// failUnsentLocked leaves a message in the conversation as not delivered.
func (c *ConversationController) failUnsentLocked(s *conversation, m *unsentMessage, problem string) {
	m.Problem, m.Sent, m.acked, m.restored = problem, nil, false, false
	if m.Kind != "bash" && m.Kind != "answer" && s.commands[m.ID] {
		c.receipt(s, m.ID, "kept")
	}
}

// unsentOutcomeLocked follows Pi's answer to one write (finishPrompt).
func (c *ConversationController) unsentOutcomeLocked(s *conversation, ids []string, accepted, handled bool, err error) {
	if c.closed || s.unsent.empty() {
		return // the stop compares every write with history itself
	}
	if err != nil {
		return // unknown until this Pi has ended
	}
	if accepted && !handled {
		for _, id := range ids {
			if m := s.unsent.find(id); m != nil {
				m.acked = true
			}
		}
		if s.settled {
			go c.settleUnsent(s, c.consumedLocked(s))
		}
		return
	}
	failed := false
	for _, id := range ids {
		// A refusal goes back to the field of the page that sent it. No page
		// has the text of one Habitat delivered itself after a restart.
		if m := s.unsent.find(id); m != nil && !accepted && m.restored {
			c.failUnsentLocked(s, m, unsentUndelivered)
			failed = true
		}
	}
	var gone []string
	for _, id := range ids {
		if m := s.unsent.find(id); m != nil && m.Problem == "" {
			gone = append(gone, id)
		}
	}
	c.dropUnsentLocked(s, gone...)
	if failed {
		_ = c.saveUnsentLocked(s)
		c.invalidateLocked(s)
	}
}

// ---- Following Pi (caller holds c.mu) ----

// noteUnsentEvent watches Pi's events for the moment a message is in
// history. Pi publishes message_end just before it appends the message, so
// the next event is the first that can be read against the file.
func (c *ConversationController) noteUnsentEvent(s *conversation, typ string, raw json.RawMessage) {
	if s.unsent.empty() || c.closed {
		return
	}
	if s.unsentSeen {
		s.unsentSeen = false
		go c.settleUnsent(s, nil)
	}
	switch typ {
	case "agent_settled":
		go c.settleUnsent(s, c.consumedLocked(s))
	case "message_end":
		var e struct {
			Message struct {
				Role       string `json:"role"`
				CustomType string `json:"customType"`
			} `json:"message"`
		}
		_ = json.Unmarshal(raw, &e)
		switch e.Message.Role {
		case "user":
			s.unsentSeen = true
		case "toolResult":
			for _, m := range s.unsent.Messages {
				s.unsentSeen = s.unsentSeen || m.Kind == "answer" && m.Problem == ""
			}
		case "custom":
			s.unsentSeen = e.Message.CustomType == participantMessageType || e.Message.CustomType == conversationLineType
		}
	case "message_start":
		var e struct {
			Message struct {
				Role    string          `json:"role"`
				Content json.RawMessage `json:"content"`
			} `json:"message"`
		}
		if json.Unmarshal(raw, &e) == nil && e.Message.Role == "user" {
			if text, ok := piUserText(e.Message.Content); ok {
				c.beginUnsentLocked(s, text, "send")
			}
		}
	}
}

// beginUnsentLocked marks the write that Pi's event shows it has: text is a
// queue entry or a user message, and kinds are the writes it can be. Pi's
// events come in the order of the writes, unlike its acknowledgements, which
// reach the daemon beside them. A slash command arrives as the text Pi made
// of it (a skill, a prompt template), which is what history will show.
func (c *ConversationController) beginUnsentLocked(s *conversation, text string, kinds ...string) {
	var changed *unsentMessage
	for i := range s.unsent.Messages {
		m := &s.unsent.Messages[i]
		if m.Sent == nil || m.begun || !containsString(kinds, m.Kind) {
			continue
		}
		if m.Sent.matches(text) {
			for j := range s.unsent.Messages {
				if o := &s.unsent.Messages[j]; o.Sent != nil && o.Sent.Batch == m.Sent.Batch {
					o.begun = true
				}
			}
			return
		}
		// The turn's own prompt can also have been rewritten by an extension.
		if changed == nil && (strings.HasPrefix(m.Text, "/") || m.Kind == "send") {
			changed = m
		}
	}
	if changed == nil {
		return
	}
	for _, m := range s.unsent.Messages {
		if m.Sent != nil && m.Sent.matches(text) {
			return // another one, already known
		}
	}
	sum := sha256.Sum256([]byte(text))
	changed.begun = true
	changed.Sent.Digest, changed.Sent.Bytes = hex.EncodeToString(sum[:]), len(text)
	_ = c.saveUnsentLocked(s)
}

// noteUnsentQueued reads what a queue update added.
func (c *ConversationController) noteUnsentQueued(s *conversation, steering, followUp []string) {
	if s.unsent.empty() || c.closed {
		return
	}
	for _, text := range multisetMinus(steering, s.queueSteering) {
		c.beginUnsentLocked(s, text, "steer")
	}
	for _, text := range multisetMinus(followUp, s.queueFollowUp) {
		c.beginUnsentLocked(s, text, "follow_up")
	}
}

// consumedLocked names the writes a settled Pi has finished with whatever
// history shows: seen among its events and no longer in its queue. An abort leaves
// Pi's queue as it is, and those still wait. A dialog's answer went to the
// tool that asked, which has ended.
func (c *ConversationController) consumedLocked(s *conversation) map[string]bool {
	out := map[string]bool{}
	if s.unsent == nil {
		return out
	}
	queued := append(append([]string{}, s.queueSteering...), s.queueFollowUp...)
	for _, m := range s.unsent.Messages {
		if m.Sent == nil || m.Problem != "" || m.Taken || !(m.acked && m.begun) && m.Kind != "answer" {
			continue
		}
		waits := false
		for _, text := range queued {
			waits = waits || m.Sent.matches(text)
		}
		if !waits {
			out[m.Sent.Batch] = true
		}
	}
	return out
}

// ---- History as the proof ----

type unsentDeliveries struct {
	found    map[string]bool // by batch
	agentIDs []string        // exact agent-message IDs seen in complete native rows, never inferred from events
	// unexplained are user messages no known write accounts for.
	unexplained []struct {
		offset int64
		at     time.Time
	}
}

// unsentDeliveries reads the conversation's history, or proves that Pi wrote
// none. A history that exists and cannot be read proves nothing.
func (c *ConversationController) unsentDeliveries(id, path string, rec unsentRecord) (unsentDeliveries, bool) {
	if path == "" {
		sessions, err := nativeSessions(c.nativeCfg())
		if err != nil {
			return unsentDeliveries{}, false
		}
		for _, n := range sessions {
			if n.id != id {
				continue
			}
			if path != "" || n.state != "readable" {
				return unsentDeliveries{}, false
			}
			path = n.path
		}
		if path == "" {
			// The listing is bounded: a file named for it is not "none".
			for _, tree := range []string{historyRoot, multiplayerHistoryRoot, subscriptionHistoryRoot} {
				if files, err := filepath.Glob(filepath.Join(c.home, tree, "*", "*_"+id+".jsonl")); err != nil || len(files) > 0 {
					return unsentDeliveries{}, false
				}
			}
		}
	}
	return readUnsentDeliveries(path, c.cfg.UID, rec)
}

func readUnsentDeliveries(path string, uid int, rec unsentRecord) (unsentDeliveries, bool) {
	out := unsentDeliveries{found: map[string]bool{}}
	if path == "" {
		return out, true // Pi wrote nothing at all
	}
	// Oldest write first, so equal texts pair up in the order they went.
	var writes []unsentMessage
	seen := map[string]bool{}
	for _, m := range append(append([]unsentMessage{}, rec.Settled...), rec.Messages...) {
		if m.Sent == nil || m.Sent.Batch == "" || seen[m.Sent.Batch] {
			continue
		}
		seen[m.Sent.Batch] = true
		at := len(writes)
		for at > 0 && parseStamp(writes[at-1].Sent.At).After(parseStamp(m.Sent.At)) {
			at--
		}
		writes = append(writes[:at], append([]unsentMessage{m}, writes[at:]...)...)
	}
	f, info, ok := openNative(path, uid)
	if !ok {
		return out, false
	}
	defer f.Close()
	// Nothing before the oldest write can be one of them.
	offset := unsentReadFrom(f, info.Size(), writes)
	completeLine := true
	visit := func(line []byte) bool {
		start := offset
		offset += int64(len(line)) + 1
		if !bytes.Contains(line, []byte(`user`)) && !bytes.Contains(line, []byte(`toolResult`)) && !bytes.Contains(line, []byte(`bashExecution`)) && !bytes.Contains(line, []byte(participantMessageType)) && !bytes.Contains(line, []byte(conversationLineType)) {
			return true
		}
		var e struct {
			Type       string `json:"type"`
			Timestamp  string `json:"timestamp"`
			CustomType string `json:"customType"`
			Details    struct {
				MessageID string `json:"message_id"`
				LineID    string `json:"line_id"`
			} `json:"details"`
			Message struct {
				Role    string          `json:"role"`
				Content json.RawMessage `json:"content"`
				IsError bool            `json:"isError"`
				CallID  string          `json:"toolCallId"`
				Command string          `json:"command"`
			} `json:"message"`
		}
		if json.Unmarshal(line, &e) != nil {
			return true
		}
		at, _ := time.Parse(time.RFC3339Nano, e.Timestamp)
		text, isText := "", false
		if e.Type == "message" && e.Message.Role == "user" {
			text, isText = piUserText(e.Message.Content)
		}
		for _, m := range writes {
			if out.found[m.Sent.Batch] {
				continue
			}
			shown := false
			switch m.Kind {
			case "participant":
				head := m.Sent.GuestHead
				if head == "" {
					head = m.ID
				}
				shown = e.CustomType == participantMessageType && e.Details.MessageID == head
			case "release":
				shown = e.CustomType == conversationLineType && e.Details.LineID == m.ID
			case "bash":
				shown = e.Message.Role == "bashExecution" && strings.TrimLeft(m.Text, "!") == e.Message.Command && m.Sent.after(start, at)
			case "answer":
				shown = e.Message.Role == "toolResult" && !e.Message.IsError && containsString(m.Calls, e.Message.CallID)
			default:
				shown = isText && m.Sent.matches(text) && m.Sent.after(start, at)
			}
			if shown {
				out.found[m.Sent.Batch] = true
				if completeLine && isText && m.Delivery != "" {
					if block, _, ok := agentblock.Parse(text); ok && block.Message == m.ID {
						out.agentIDs = append(out.agentIDs, m.ID)
					}
				}
				return true
			}
		}
		if e.Type == "message" && e.Message.Role == "user" {
			out.unexplained = append(out.unexplained, struct {
				offset int64
				at     time.Time
			}{start, at})
		}
		return true
	}
	tail, err := eachNativeLine(io.LimitReader(f, info.Size()-offset), visit)
	if err != nil {
		out.agentIDs = nil
		return out, false
	}
	if len(tail) > 0 {
		completeLine = false
		visit(tail)
	}
	return out, true
}

func undeliveredGuest(s *conversation, subject, messageID string) *unsentMessage {
	if s != nil {
		if m := s.unsent.find(messageID); m != nil && m.Kind == "participant" && m.Guest.Undelivered && m.Guest.Subject == subject {
			return m
		}
	}
	return nil
}

// recheckGuestDelivery lets a writer try again as soon as the old writer
// fence or history becomes readable. Never split, resend or give back an
// uncertain batch: only its head's ID appears in native history.
func (c *ConversationController) recheckGuestDelivery(id, subject, messageID string) {
	c.mu.Lock()
	s := c.sessions[id]
	m := undeliveredGuest(s, subject, messageID)
	if c.closed || m == nil || m.Sent == nil {
		c.mu.Unlock()
		return
	}
	batch, path := m.Sent.Batch, s.historyPath
	fenced := s.owner != nil && liveChild(s) // the successor acquired the same writer fence
	var probe unsentRecord
	for _, m := range s.unsent.Messages {
		if m.Sent != nil && m.Sent.Batch == batch {
			probe.Messages = append(probe.Messages, m)
		}
	}
	c.mu.Unlock()
	if !fenced {
		owner, err := acquirePiOwnership(c.home, id)
		if err != nil {
			return
		}
		defer owner.release()
	}
	seen, ok := c.unsentDeliveries(id, path, probe)
	if !ok {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	s = c.sessions[id]
	m = undeliveredGuest(s, subject, messageID)
	if c.closed || m == nil || m.Sent == nil || m.Sent.Batch != batch {
		return
	}
	if !c.applyDeliveriesLocked(s, seen.found, seen.agentIDs...) {
		for i := range s.unsent.Messages {
			m := &s.unsent.Messages[i]
			if m.Kind == "participant" && m.Guest.Undelivered && m.Sent != nil && m.Sent.Batch == batch {
				m.Sent = nil
			}
		}
	}
	_ = c.saveUnsentLocked(s)
	c.invalidateLocked(s)
}

// unsentReadFrom moves f to the first record that can matter and returns its
// place: the smallest known offset, when it is the start of a record.
func unsentReadFrom(f *os.File, size int64, writes []unsentMessage) int64 {
	from := size
	for _, m := range writes {
		from = min(from, m.Sent.Offset)
	}
	var before [1]byte
	if from > 0 {
		if _, err := f.ReadAt(before[:], from-1); err == nil && before[0] == '\n' {
			if _, err := f.Seek(from, io.SeekStart); err == nil {
				return from
			}
		}
	}
	_, _ = f.Seek(0, io.SeekStart)
	return 0
}

// absent decides an undelivered write: unsentUndelivered when history proves
// it, unsentUnknown when something else may have been this message.
func (d unsentDeliveries) absent(m unsentMessage) string {
	if m.Sent == nil {
		return unsentUndelivered
	}
	switch m.Kind {
	case "participant", "release":
		return unsentUndelivered // named by its ID
	case "bash", "answer":
		return unsentUnknown
	case "send":
		// With no established file at the write, Pi may have begun this
		// prompt without ever recording it, even if it is now gone.
		if m.Sent.Offset <= 0 {
			return unsentUnknown
		}
	}
	for _, u := range d.unexplained {
		if m.Sent.after(u.offset, u.at) {
			return unsentUnknown
		}
	}
	// An extension's own command runs without a trace in history.
	if m.Kind == "send" && strings.HasPrefix(m.Text, "/") && !m.acked {
		return unsentUnknown
	}
	return unsentUndelivered
}

// applyDeliveriesLocked moves what history shows out of the waiting list.
func (c *ConversationController) applyDeliveriesLocked(s *conversation, found map[string]bool, provedAgentIDs ...string) bool {
	if s.unsent == nil || len(found) == 0 {
		return false
	}
	kept := s.unsent.Messages[:0:0]
	for _, m := range s.unsent.Messages {
		if m.Sent == nil || !found[m.Sent.Batch] {
			kept = append(kept, m)
			continue
		}
		if r := s.receipts[m.ID]; r == "uncertain" || r == "kept" {
			c.receipt(s, m.ID, "accepted")
		}
		s.unsent.Settled = append(s.unsent.Settled, unsentMessage{ID: m.ID, Kind: m.Kind, At: m.At, Sent: m.Sent, QuestionReply: m.QuestionReply})
	}
	if len(kept) == len(s.unsent.Messages) {
		return false
	}
	s.unsent.Messages = kept
	c.forgetAgentHandoffsLocked(s.id, provedAgentIDs)
	if over := len(s.unsent.Settled) - maxUnsentSettled; over > 0 {
		s.unsent.Settled = s.unsent.Settled[over:]
	}
	return true
}

// settleUnsent reads history for a running Pi's messages. consumed are the
// writes a settled Pi is done with even if history shows another text.
func (c *ConversationController) settleUnsent(s *conversation, consumed map[string]bool) {
	c.mu.Lock()
	if s.unsentRead == nil {
		s.unsentRead = &sync.Mutex{}
	}
	one := s.unsentRead
	c.mu.Unlock()
	one.Lock() // one read of a long history at a time
	defer one.Unlock()
	c.mu.Lock()
	if c.closed || s.unsent.empty() {
		c.mu.Unlock()
		return
	}
	rec, path := s.unsent.clone(), s.historyPath
	c.mu.Unlock()
	seen, ok := c.unsentDeliveries(s.id, path, rec)
	if !ok {
		// The next event, or this Pi's end, reads it again.
		seen.found = map[string]bool{}
	}
	for batch := range consumed {
		seen.found[batch] = true
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.sessions[s.id] != s {
		return
	}
	if c.applyDeliveriesLocked(s, seen.found, seen.agentIDs...) {
		_ = c.saveUnsentLocked(s)
	}
}

// unsentWritesLocked are the writes this Pi was given; its exit watcher
// settles exactly those (endUnsent), never a successor's.
func (s *conversation) unsentWritesLocked() map[string]bool {
	out := map[string]bool{}
	if s.unsent != nil {
		for _, m := range s.unsent.Messages {
			if m.Sent != nil {
				out[m.Sent.Batch] = true
			}
		}
	}
	return out
}

// endUnsent compares an ended Pi's writes with its final history. The daemon
// lives on, so nothing is sent again by itself: what did not arrive stands in
// the conversation.
func (c *ConversationController) endUnsent(id string, writes map[string]bool) {
	if len(writes) == 0 {
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if c.closed || s == nil || s.unsent.empty() {
		c.mu.Unlock()
		return
	}
	rec, path := s.unsent.clone(), s.historyPath
	c.mu.Unlock()
	seen, ok := c.unsentDeliveries(id, path, rec)
	c.mu.Lock()
	defer c.mu.Unlock()
	// A start meanwhile passed the record on to its own handle.
	if s = c.sessions[id]; c.closed || s == nil || s.unsent.empty() {
		return
	}
	c.applyDeliveriesLocked(s, seen.found, seen.agentIDs...)
	for i := range s.unsent.Messages {
		m := &s.unsent.Messages[i]
		if m.Sent == nil || !writes[m.Sent.Batch] {
			continue
		}
		if m.Guest != nil {
			// Handed to the companion, which knows it by its ID if it did
			// arrive: it waits for the next Pi.
			m.Sent = nil
			waits := false
			for _, h := range s.guestHeld {
				waits = waits || h.id == m.ID
			}
			if !waits {
				s.guestHeld = append([]guestHeld{m.guestItem()}, s.guestHeld...)
			}
			continue
		}
		problem := unsentUnknown
		if ok {
			problem = seen.absent(*m)
		}
		c.failUnsentLocked(s, m, problem)
	}
	_ = c.saveUnsentLocked(s)
	c.invalidateLocked(s)
}

// ---- The daemon's own stop and start ----

// stopUnsent is the last step of a planned stop for one conversation. A
// close attempt can time out; only read final history if it reaped Pi.
// personal: the person's own Stop was under way, which a restart does not
// turn into a send.
func (c *ConversationController) stopUnsent(s *conversation, personal bool) {
	select {
	case <-s.rpc.exited:
	default:
		// Leave the write stamps intact for crash recovery to compare
		// after it can take the old Pi's writer fence.
		return
	}
	c.mu.Lock()
	if s.unsent.empty() {
		c.mu.Unlock()
		return
	}
	rec, path := s.unsent.clone(), s.historyPath
	c.mu.Unlock()
	seen, ok := c.unsentDeliveries(s.id, path, rec)
	c.mu.Lock()
	defer c.mu.Unlock()
	if s.unsent.empty() {
		return
	}
	c.applyDeliveriesLocked(s, seen.found, seen.agentIDs...)
	for i := range s.unsent.Messages {
		m := &s.unsent.Messages[i]
		if m.Problem != "" || m.Guest != nil && m.Guest.Undelivered {
			continue
		}
		problem := unsentUnknown
		if ok {
			problem = seen.absent(*m)
		}
		switch {
		case m.Kind == "participant" && m.Sent != nil && !ok:
			// An unreadable history cannot prove a batch safe to replay.
			m.Guest.Undelivered = true
		case m.Guest != nil:
			m.Sent = nil // the companion knows a delivered one by its ID
		case problem == unsentUndelivered && !personal && !m.Taken && m.Kind != "bash" && m.Kind != "answer":
			m.Sent = nil // goes on by itself
		default:
			m.Problem, m.Sent = problem, nil
		}
	}
	if s.unsent.empty() && len(s.unsent.Settled) == 0 {
		return
	}
	s.unsent.Stopped = stamp(time.Now())
	_ = c.saveUnsentLocked(s)
}

// restoreUnsent gives each conversation back what an earlier daemon had not
// delivered, before this one answers anybody. After a planned stop the
// messages wait and go on by themselves (wake_linux.go); after a crash they
// stand as not delivered.
func (c *ConversationController) restoreUnsent() {
	if c.home == "" {
		return
	}
	dir, err := personalDir(c.home, false, "pi-owners")
	if err != nil {
		return
	}
	defer dir.Close()
	names, _ := dir.Readdirnames(-1)
	for _, name := range names {
		id, ok := strings.CutSuffix(name, unsentSuffix)
		if !ok || !sessionIDPattern.MatchString(id) {
			continue
		}
		rec, err := readUnsent(c.home, id)
		if err != nil {
			// Someone's words may be in it: set it aside, never over.
			diagnostic.New(os.Stderr, "daemon").Warn("unsent_messages", "outcome", "unreadable", "agent_id", "pi:"+id)
			_ = unix.Renameat(int(dir.Fd()), name, int(dir.Fd()), name+".damaged")
			continue
		}
		c.restoreConversationUnsent(id, rec, c.waitForUnsentOwner)
	}
}

func (c *ConversationController) waitForUnsentOwner(id string) *piOwnership {
	deadline := time.Now().Add(unsentLockWait)
	for {
		if owner, err := acquirePiOwnership(c.home, id); err == nil {
			return owner
		}
		if time.Now().After(deadline) {
			return nil
		}
		time.Sleep(50 * time.Millisecond)
	}
}

func (c *ConversationController) restoreConversationUnsent(id string, rec *unsentRecord, waitForOwner func(string) *piOwnership) {
	origin, err := peekBrowserOrigin(c.home, id)
	if err != nil {
		diagnostic.New(os.Stderr, "daemon").Warn("unsent_messages", "outcome", "no_origin", "agent_id", "pi:"+id)
		return
	}
	stopped := parseStamp(rec.Stopped)
	planned := !stopped.IsZero() && time.Since(stopped) <= wakeHorizon
	var owner *piOwnership
	if stopped.IsZero() {
		// A crash: Pi may create the file while giving up its writer fence.
		owner = waitForOwner(id)
	}
	path, native := c.rewindSessionPath(id)
	seen, ok := unsentDeliveries{}, false
	if owner != nil {
		seen, ok = c.unsentDeliveries(id, path, *rec)
		_ = owner.release()
	}
	s := &conversation{id: id, workspace: origin.Workspace, cwd: origin.Cwd, rpc: stoppedRPC(), state: "stopped", dead: true, historyPath: path, events: make([]json.RawMessage, 0, 64), commands: make(map[string]bool), unsent: rec}
	if native {
		s.acceptedMessages = 1
	} else {
		s.created, s.launchChoice, s.startupChoice, s.scheduledModel, s.pendingName = true, rec.Launch, rec.Launch, rec.Scheduled, rec.Name
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.sessions[id] != nil {
		return
	}
	rec.Messages = slices.DeleteFunc(rec.Messages, func(m unsentMessage) bool {
		if m.Delivery == "" {
			return false
		}
		receipt, _ := readAgentMessageReceipt(c.home, id, m.ID)
		return receipt.Outcome == messageWithdrawn
	})
	for _, m := range rec.Messages {
		s.commands[m.ID] = true
		if m.Delivery != "" {
			if block, rest, ok := agentblock.Parse(m.Text); ok {
				quote := ""
				if block.Quote != nil {
					quote = block.Quote.Message
				}
				c.rememberAgentMessageLocked(s, m.ID, agentDigest(m.Delivery, rest, quote), block.Quote)
			}
		}
	}
	c.applyDeliveriesLocked(s, seen.found, seen.agentIDs...)
	waiting := 0
	for i := range rec.Messages {
		m := &rec.Messages[i]
		s.heldSeq = max(s.heldSeq, m.Seq)
		if m.Problem == "" && !planned && m.Guest == nil {
			m.Problem = unsentUnknown
			if ok || m.Sent == nil {
				m.Problem = seen.absent(*m)
			}
			m.Sent = nil
		}
		switch {
		case m.Problem != "":
			s.setReceipt(m.ID, "kept")
		case m.Kind == "participant" && (!planned || m.Guest.Undelivered):
			m.Guest.Undelivered = true
			// Keep the write stamp if we couldn't check history. It may
			// describe a batch whose head alone names the delivered text.
			if ok {
				m.Sent = nil
			}
		case m.Guest != nil:
			s.guestHeld = append(s.guestHeld, m.guestItem())
			waiting++
		default:
			m.restored = true
			h := heldMessage{id: m.ID, text: m.Text, seq: m.Seq, questionReply: m.QuestionReply, alone: m.Alone}
			if m.Kind != "send" {
				h.kind, h.alone = m.Kind, true
			}
			if h.seq == 0 {
				h.seq = s.nextHeldSeq()
			}
			if m.Choice != nil && len(s.held) == 0 {
				s.heldChoice = m.Choice
			}
			s.held = append(s.held, h)
			s.setReceipt(m.ID, "held")
			waiting++
		}
	}
	// A resend takes a new place in the shared order without changing its ID.
	slices.SortStableFunc(s.guestHeld, func(a, b guestHeld) int { return cmp.Compare(a.seq, b.seq) })
	for _, m := range rec.Settled {
		s.commands[m.ID] = true
		s.setReceipt(m.ID, "accepted")
	}
	s.restored = planned && waiting > 0
	rec.Stopped, rec.Settled = "", nil
	_ = c.saveUnsentLocked(s)
	if len(s.commands) == 0 || !native && s.unsent == nil {
		return
	}
	c.sessions[id] = s
	diagnostic.New(os.Stderr, "daemon").Info("unsent_messages", "outcome", "restored", "agent_id", "pi:"+id, "waiting", waiting, "undelivered", len(s.undeliveredView(c.home)), "planned", planned)
}

func (m unsentMessage) guestItem() guestHeld {
	g := m.Guest
	return guestHeld{seq: m.Seq, kind: g.Kind, id: m.ID, subject: g.Subject, displayName: g.DisplayName, text: m.Text, image: g.Image, at: g.At, request: g.Request, action: g.Action, waited: g.Waited, resendGrant: g.ResendGrant}
}

func (s *conversation) setReceipt(id, outcome string) {
	if s.receipts == nil {
		s.receipts = make(map[string]string)
	}
	s.receipts[id] = outcome
}

// ---- What the person sees and does ----

// returnedMessage names a person's text Stop or a queue restore took back.
// The daemon keeps it as not delivered until the person sends or removes it.
// reply_to is the question or message the text answers, read from the block
// already in its stored text, so the field can show and send the tie again.
type returnedMessage struct {
	MessageID string         `json:"message_id"`
	Text      string         `json:"text"`
	ReplyTo   *returnedReply `json:"reply_to,omitempty"`
}

type returnedReply struct {
	EntryKey string `json:"entry_key"`
	Excerpt  string `json:"excerpt"`
	Question bool   `json:"question,omitempty"`
}

func returnedReplyOf(text string, question bool) *returnedReply {
	key, excerpt, _, ok := replyblock.Parse(text)
	if !ok || strings.TrimSpace(excerpt) == "" {
		return nil
	}
	// An offer reply's body is the host's English offer line, not a message
	// excerpt; the field cannot show or address it without the offer details.
	if _, offer := replyblock.ParseOffer(excerpt); offer {
		return nil
	}
	return &returnedReply{EntryKey: key, Excerpt: excerpt, Question: question}
}

func returnedReplyOfMessage(m *unsentMessage) *returnedReply {
	if m == nil {
		return nil
	}
	return returnedReplyOf(m.Text, m.QuestionReply)
}

// keepReturnedLocked turns texts the daemon returned to the person into
// undelivered messages, under their original command IDs where the record
// still names them. The page puts the texts in the field, and the daemon
// keeps them so closing the tab loses nothing. Caller holds c.mu.
func (c *ConversationController) keepReturnedLocked(s *conversation, raw []string, kind, problem string) (out []returnedMessage, changed bool) {
	if c.home == "" || len(raw) == 0 {
		return nil, false
	}
	if s.unsent == nil {
		s.unsent = &unsentRecord{}
	}
	used := map[string]bool{}
	for _, text := range raw {
		if _, _, ok := agentblock.Parse(text); ok {
			continue
		}
		if _, _, ok := scheduleblock.Parse(text); ok {
			continue
		}
		display := writtenText(c.home, text)
		if display == "" {
			continue
		}
		var found *unsentMessage
		for i := range s.unsent.Messages {
			m := &s.unsent.Messages[i]
			if used[m.ID] || m.Guest != nil || m.Problem != "" {
				continue
			}
			if m.Sent != nil && m.Sent.matches(text) || m.Text != "" && (m.Text == text || writtenText(c.home, m.Text) == display) {
				found = m
				break
			}
		}
		if found != nil {
			used[found.ID] = true
			found.Problem, found.Sent, found.Taken, found.restored = problem, nil, true, false
			found.acked, found.begun = false, false
			if found.Text == "" {
				found.Text = display
			}
			out = append(out, returnedMessage{MessageID: found.ID, Text: writtenText(c.home, found.Text), ReplyTo: returnedReplyOfMessage(found)})
			changed = true
			continue
		}
		for i := range s.unsent.Settled {
			m := &s.unsent.Settled[i]
			if used[m.ID] || m.Guest != nil {
				continue
			}
			if m.Sent != nil && m.Sent.matches(text) {
				used[m.ID] = true
				reply := returnedReplyOf(text, m.QuestionReply)
				if reply == nil {
					reply = returnedReplyOf(m.Text, m.QuestionReply)
				}
				stored := display
				if reply != nil {
					stored = replyblock.Build(reply.EntryKey, reply.Excerpt, display)
				}
				kept := unsentMessage{ID: m.ID, Kind: m.Kind, Text: stored, At: m.At, Seq: m.Seq, QuestionReply: m.QuestionReply, Alone: m.Alone, Question: m.Question, Delivery: m.Delivery, Problem: unsentUnknown, Taken: true}
				s.unsent.Settled = append(s.unsent.Settled[:i:i], s.unsent.Settled[i+1:]...)
				s.unsent.Messages = append(s.unsent.Messages, kept)
				out = append(out, returnedMessage{MessageID: kept.ID, Text: writtenText(c.home, kept.Text), ReplyTo: reply})
				changed = true
				found = &kept
				break
			}
		}
		if found != nil {
			continue
		}
		id, ok := uuid()
		if !ok {
			continue
		}
		reply := returnedReplyOf(text, false)
		stored := display
		if reply != nil {
			stored = replyblock.Build(reply.EntryKey, reply.Excerpt, display)
		}
		kept := unsentMessage{ID: id, Kind: kind, Text: stored, At: stamp(time.Now()), Problem: problem, Taken: true}
		s.unsent.Messages = append(s.unsent.Messages, kept)
		s.commands[id] = true
		c.receipt(s, id, "kept")
		used[id] = true
		out = append(out, returnedMessage{MessageID: id, Text: display, ReplyTo: reply})
		changed = true
	}
	return out, changed
}

// keepReturnedIDsLocked is keepReturnedLocked for held messages the daemon
// already names by command ID: the person's held ones stay as undelivered
// under those IDs, and the rest are dropped.
func (c *ConversationController) keepReturnedIDsLocked(s *conversation, returnIDs map[string]bool, dropIDs []string) {
	if c.home == "" {
		c.dropUnsentLocked(s, dropIDs...)
		return
	}
	if s.unsent == nil {
		s.unsent = &unsentRecord{}
	}
	kept := map[string]bool{}
	for i := len(s.unsent.Messages) - 1; i >= 0; i-- {
		m := &s.unsent.Messages[i]
		if returnIDs[m.ID] {
			kept[m.ID] = true
			m.Problem, m.Sent, m.Taken, m.restored = unsentUndelivered, nil, true, false
			m.acked, m.begun = false, false
			continue
		}
		for _, id := range dropIDs {
			if m.ID == id {
				s.unsent.Messages = append(s.unsent.Messages[:i], s.unsent.Messages[i+1:]...)
				break
			}
		}
	}
	for i := 0; i < len(s.unsent.Settled); i++ {
		m := s.unsent.Settled[i]
		if !returnIDs[m.ID] {
			continue
		}
		kept[m.ID] = true
		s.unsent.Messages = append(s.unsent.Messages, unsentMessage{ID: m.ID, Kind: m.Kind, Text: m.Text, At: m.At, Sent: nil, Problem: unsentUndelivered, Taken: true})
		s.unsent.Settled = append(s.unsent.Settled[:i:i], s.unsent.Settled[i+1:]...)
		i--
	}
	for _, id := range dropIDs {
		if !returnIDs[id] || kept[id] {
			continue
		}
		// A held message whose record predates this daemon still stays.
		text := ""
		for _, h := range s.held {
			if h.id == id {
				text = writtenText(c.home, h.text)
				break
			}
		}
		if text == "" {
			continue
		}
		s.unsent.Messages = append(s.unsent.Messages, unsentMessage{ID: id, Kind: "send", Text: text, At: stamp(time.Now()), Problem: unsentUndelivered, Taken: true})
		kept[id] = true
	}
	_ = c.saveUnsentLocked(s)
}

// undeliveredView lists what stands in the conversation as not delivered, in
// the order it was sent. Caller holds c.mu.
func (s *conversation) undeliveredView(home string) []map[string]any {
	out := []map[string]any{}
	if s.unsent == nil {
		return out
	}
	for _, m := range s.unsent.Messages {
		if m.Problem == "" {
			continue
		}
		view := map[string]any{"message_id": m.ID, "kind": "message", "source": "person", "certain": m.Problem == unsentUndelivered, "sent_at": m.At, "text": writtenText(home, m.Text)}
		switch m.Kind {
		case "bash":
			view["kind"] = "command"
		case "answer":
			view["kind"], view["question"], view["text"] = "answer", m.Question, m.Text
		default:
			if m.QuestionReply {
				if reply := returnedReplyOfMessage(&m); reply != nil {
					view["question"] = reply.Excerpt
				}
			}
		}
		if _, rest, ok := agentblock.Parse(m.Text); ok {
			view["source"], view["text"] = "agent", rest
		} else if _, rest, ok := scheduleblock.Parse(m.Text); ok {
			view["source"], view["text"] = "schedule", rest
		}
		out = append(out, view)
	}
	return out
}

func (s *conversation) runningCalls() []string {
	var out []string
	for id := range s.running {
		out = append(out, id)
	}
	return out
}

// answerMessage is an answer as a message: the question it was given to is
// gone with the Pi that asked it.
func answerMessage(m unsentMessage) string {
	if m.Question == "" {
		return m.Text
	}
	return "> " + strings.ReplaceAll(m.Question, "\n", "\n> ") + "\n\n" + m.Text
}

// resolveUndelivered is POST /api/v1/conversations/<id>/undelivered: the
// person's own press on a message that did not arrive. The daemon owns the
// text, so a second press, in this page or another, finds nothing to send.
func (c *ConversationController) resolveUndelivered(w http.ResponseWriter, r *http.Request, id string) {
	var body struct {
		MessageID string `json:"message_id"`
		Action    string `json:"action"`
	}
	if decodeControl(r, &body, 1024) != nil || !sessionIDPattern.MatchString(body.MessageID) || body.Action != "send" && body.Action != "discard" {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if body.Action == "send" {
		if refusal := c.turnRefusal(r.Context(), id, nil); refusal != nil {
			writeAIRuleRefusal(w, refusal)
			return
		}
	}
	archive := "active"
	if c.home != "" {
		annotations, err := loadVisibility(c.home)
		archive = archiveFact(annotations, err, "pi:"+id)
	}
	c.mu.Lock()
	s := c.sessions[id]
	var m *unsentMessage
	if s != nil {
		m = s.unsent.find(body.MessageID)
	}
	if m == nil || m.Problem == "" {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	reply := map[string]any{"schema_version": 1, "message_id": m.ID, "state": "discarded"}
	if body.Action == "discard" {
		c.dropUnsentLocked(s, m.ID)
		if s.receipts[body.MessageID] == "kept" {
			s.receipts[body.MessageID] = "cancelled"
		}
		c.invalidateLocked(s)
		c.mu.Unlock()
		historyJSON(w, reply)
		return
	}
	if route, problem := c.subscriptionConversation(id); problem != "" {
		c.mu.Unlock()
		subscriptionProblem(w, problem)
		return
	} else if route.assigned() {
		if _, problem := c.subscriptionAgent(r.Context(), route); problem != "" {
			c.mu.Unlock()
			subscriptionProblem(w, problem)
			return
		}
	}
	if c.closed || c.runtime == nil || archive != "active" || m.Kind == "bash" || s.state == "stopping" || s.state == "uncertain" || s.aborting || len(s.held) >= maxHeldMessages || s.handoffOpening || s.handoff != nil && s.handoff.claimed {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	before := *m
	if m.Kind == "answer" {
		m.Text, m.Question = answerMessage(*m), ""
	}
	m.Kind, m.Problem, m.Taken, m.Alone, m.restored = "send", "", false, true, true
	if s.state == "accepted" && s.runActive {
		m.Kind = "steer" // as a message the person writes while the agent works
	}
	m.Seq = s.nextHeldSeq()
	if err := c.saveUnsentLocked(s); err != nil {
		*m = before
		c.mu.Unlock()
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	s.commands[m.ID] = true
	h := heldMessage{id: m.ID, text: m.Text, seq: m.Seq, questionReply: m.QuestionReply, alone: true}
	if m.Kind == "steer" {
		h.kind = m.Kind
	}
	s.held = append(s.held, h)
	c.receipt(s, m.ID, "held")
	start := (s.state == "stopped" || s.state == "start_failed") && !s.waking && !s.compacting && !s.reloading
	if start {
		s.state, s.startProblem, s.lazy = "starting", "", true
	}
	c.invalidateLocked(s)
	c.mu.Unlock()
	if start {
		go c.startHeld(s)
	} else {
		go c.deliverHeld(s)
		go c.feedQueue(s)
	}
	reply["state"] = "held"
	historyJSON(w, reply)
}

// feedQueue hands messages that waited in Pi's queue before a restart, or
// that came while those did, to the running turn's queue again, one at a
// time and in order.
func (c *ConversationController) feedQueue(s *conversation) {
	for {
		c.mu.Lock()
		if c.closed || c.sessions[s.id] != s || s.dead || s.waking || s.aborting || s.state != "accepted" || !s.runActive || len(s.held) == 0 || s.held[0].kind == "" || s.rpc.overflow.Load() || s.rpc.inputEndCause() != "" {
			c.mu.Unlock()
			return
		}
		h := s.held[0]
		if err := c.markSentLocked(s, []string{h.id}, h.text); err != nil {
			c.mu.Unlock()
			return
		}
		if s.held = s.held[1:]; len(s.held) == 0 {
			s.held = nil
		}
		if m := s.unsent.find(h.id); m != nil {
			// Also one that came behind the restored: Habitat writes it now,
			// so Habitat takes it back if the turn settles first
			// (strandedLocked), and shows it if Pi refuses it.
			m.restored = true
		}
		if h.questionReply {
			s.beginQuestionWrite(h.id, h.text)
		}
		c.beginPrompt(s, h.kind, []string{h.id})
		c.receipt(s, h.id, "pending")
		c.mu.Unlock()
		c.finishPrompt(s, h.kind, []string{h.id}, h.text, nil, "accepted", false, nil)
		c.mu.Lock()
		if s.receipts[h.id] == "pending" && s.ack == "accepted" {
			c.receipt(s, h.id, "accepted")
		}
		c.mu.Unlock()
	}
}

// strandedLocked names messages Pi acknowledged for its queue and still has
// with no turn to take them: a steer or follow-up that arrives as the turn
// settles stays there until some later prompt, which would then overtake it.
// Restored messages have no page holding their text, so both kinds come back
// here; a live follow-up is still the page's queued message and is only taken
// when Pi's own queue still lists it, while a live steer is left for the
// composer to show as undelivered. Caller holds c.mu.
func (c *ConversationController) strandedLocked(s *conversation) []string {
	if s.unsent.empty() || c.closed || s.dead || s.state != "idle" || s.runActive || s.runAborted || s.aborting || s.waking || s.compacting || s.reloading || s.rewinding || s.rpc.overflow.Load() {
		return nil
	}
	var out []string
	for _, m := range s.unsent.Messages {
		if !m.acked || m.Sent == nil || m.Problem != "" || (m.Kind != "steer" && m.Kind != "follow_up") {
			continue
		}
		if m.restored || m.Kind == "follow_up" && queuedWrite(s.queueFollowUp, m.Sent) {
			out = append(out, m.ID)
		}
	}
	return out
}

func queuedWrite(texts []string, w *unsentWrite) bool {
	for _, text := range texts {
		if w.matches(text) {
			return true
		}
	}
	return false
}

// takeStranded takes such messages out of Pi's queue again, to go first as
// prompts of their own. Pi's correlated reply says exactly what it still had;
// one it does not return was taken by a turn, and history has it.
func (c *ConversationController) takeStranded(s *conversation) {
	c.mu.Lock()
	ids := c.strandedLocked(s)
	if len(ids) == 0 {
		c.mu.Unlock()
		return
	}
	for _, id := range ids {
		s.unsent.find(id).restored = false // looked at once
	}
	s.state = "pending"
	s.clearStop, s.clearReturn = false, nil
	c.mu.Unlock()
	reply, err := s.rpc.requestQueue("clear_queue", "", 4*time.Second)
	c.mu.Lock()
	defer c.mu.Unlock()
	if s.state == "pending" {
		if s.state = "idle"; err != nil {
			s.state = "uncertain" // Pi ends, and its history decides (endUnsent)
		}
	}
	if err != nil || !reply.Accepted || c.closed {
		return
	}
	var back []heldMessage
	for _, q := range []struct {
		kind  string
		texts []string
	}{{"steer", reply.Steering}, {"follow_up", reply.FollowUp}} {
		for _, text := range q.texts {
			var m *unsentMessage
			for i := range s.unsent.messages() {
				if x := &s.unsent.Messages[i]; x.Kind == q.kind && x.Sent != nil && x.Problem == "" && x.Sent.matches(text) {
					m = x
					break
				}
			}
			if m == nil {
				// Queued by someone else: it goes on all the same.
				id, ok := uuid()
				if !ok {
					continue
				}
				s.commands[id] = true
				_ = c.keepUnsentLocked(s, unsentMessage{ID: id, Kind: q.kind, Text: text, Seq: s.nextHeldSeq()}, nil)
				if m = s.unsent.find(id); m == nil {
					back = append(back, heldMessage{id: id, text: text, seq: s.nextHeldSeq(), kind: q.kind, alone: true})
					continue
				}
			}
			m.Sent, m.acked, m.begun, m.restored = nil, false, false, true
			if s.runActive {
				// A turn of the agent's own began meanwhile and may have taken
				// it at that moment.
				c.failUnsentLocked(s, m, unsentUnknown)
				continue
			}
			c.receipt(s, m.ID, "held")
			back = append(back, heldMessage{id: m.ID, text: m.Text, seq: m.Seq, questionReply: m.QuestionReply, kind: m.Kind, alone: true})
		}
	}
	s.held = append(back, s.held...)
	_ = c.saveUnsentLocked(s)
	c.invalidateLocked(s)
}

func (r *unsentRecord) messages() []unsentMessage {
	if r == nil {
		return nil
	}
	return r.Messages
}

// leaveQueuedLocked leaves what still waited for Pi's queue in the
// conversation as not delivered: the turn it was for was stopped, and a stop
// starts no other. Caller holds c.mu.
func (c *ConversationController) leaveQueuedLocked(s *conversation) {
	if !heldQueued(s.held) || c.closed {
		return
	}
	var rest []heldMessage
	for _, h := range s.held {
		m := s.unsent.find(h.id)
		if h.kind == "" || m == nil {
			rest = append(rest, h)
			continue
		}
		c.failUnsentLocked(s, m, unsentUndelivered)
	}
	s.held = rest
	_ = c.saveUnsentLocked(s)
	c.invalidateLocked(s)
}

func heldQueued(held []heldMessage) bool {
	for _, h := range held {
		if h.kind != "" {
			return true
		}
	}
	return false
}

// startRestored starts Pi for messages a planned stop left waiting when no
// turn was cut, as the person's send would have.
func (c *ConversationController) startRestored(ctx context.Context, s *conversation) {
	refusal := c.turnRefusal(ctx, s.id, nil)
	visibility, err := loadVisibility(c.home)
	active := archiveFact(visibility, err, "pi:"+s.id) == "active"
	c.makeRoom(ctx)
	c.mu.Lock()
	if c.closed || c.sessions[s.id] != s || !s.restored || s.state != "stopped" || liveChild(s) || c.liveCount() >= c.liveLimit() {
		// Every place busy: the next check tries again.
		s.waitChecked = false
		c.mu.Unlock()
		return
	}
	s.restored = false
	if refusal != nil || !active {
		// A site rule pauses the model, or the conversation was put away:
		// the person decides.
		for _, h := range s.held {
			if m := s.unsent.find(h.id); m != nil {
				c.failUnsentLocked(s, m, unsentUndelivered)
			}
		}
		s.held, s.heldChoice = nil, nil
		_ = c.saveUnsentLocked(s)
		c.invalidateLocked(s)
		c.mu.Unlock()
		return
	}
	s.state, s.startProblem, s.lazy = "starting", "", true
	c.invalidateLocked(s)
	c.mu.Unlock()
	c.startHeld(s)
}

// FixtureCrash ends a synthetic daemon as SIGKILL does: its Pi goes with it
// and nothing about the stop is recorded.
func (c *ConversationController) FixtureCrash() {
	if !c.fixture {
		return
	}
	c.mu.Lock()
	c.closed = true
	list := make([]*piRPC, 0, len(c.sessions))
	for _, s := range c.sessions {
		if s.rpc.cmd != nil && s.rpc.cmd.Process != nil {
			_ = s.rpc.cmd.Process.Kill()
			list = append(list, s.rpc)
		}
	}
	c.mu.Unlock()
	for _, p := range list {
		<-p.exited
	}
}

// FixtureForgetUnsent keeps one browser case's messages out of the next.
func (c *ConversationController) FixtureForgetUnsent() {
	if !c.fixture {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, s := range c.sessions {
		s.unsent = nil
	}
	files, _ := filepath.Glob(filepath.Join(c.home, "pi-owners", "*"+unsentSuffix))
	for _, f := range files {
		_ = os.Remove(f)
	}
}

// FixtureWakeResting runs the periodic check of resting conversations once.
func (c *ConversationController) FixtureWakeResting(ctx context.Context) {
	if c.fixture {
		c.wakeWaitingRests(ctx, time.Now())
	}
}
