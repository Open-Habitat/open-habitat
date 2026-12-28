//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"io"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/replyblock"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// Replies answer one agent message or one view or file offer card.
// The browser sends only
// the entry's native key (and for an offer, optionally one file's path in
// it); this daemon reads the excerpt or the offer's facts from the native
// session and the person's own offer store and writes them as a `<reply-to>`
// block at the start of the person's text (internal/replyblock), so a block
// this daemon builds never carries text from the browser.
// (A person can still type such a block into their own message, as they can
// Pi's <skill> wrapper; it is projected the same way and misleads only them.)
// replyRef is the projection of a person's message that answers one agent
// message or one offer card: the entry and the block's body the agent
// received. Offer is set when the body names an offer the daemon wrote, so
// the view can draw the card's title instead of the English body.
type replyRef struct {
	EntryKey string      `json:"entry_key"`
	Excerpt  string      `json:"excerpt"`
	Offer    *replyOffer `json:"offer,omitempty"`
}

type replyOffer struct {
	Kind  string `json:"kind"`
	Title string `json:"title"`
	Path  string `json:"path,omitempty"`
}

// replyBody reads what the block says about entry key on the conversation's
// current branch (the compacted part included): an agent message's excerpt,
// or the facts of a view or file offer whose notice is there (path: one
// file of a several-file offer). It refuses a key that is not on this
// branch, an entry of another kind, a message without text, an offer that
// was removed and a path the offer does not hold.
func (c *ConversationController) replyBody(id, key, path string) (string, bool) {
	text, ok, source := c.replyTarget(id, key, path)
	if source != "" {
		text = openQuestionExcerpt(source, c.cfg.UID, key)
		return text, text != ""
	}
	return text, ok
}

// taskfleetReplyKey names a worker's escalated Taskfleet question in a
// quoted reply. It carries no authority: answering reads Taskfleet's own
// open ask again and refuses one no longer waiting for the person.
func taskfleetReplyKey(runID string, askID uint64) string {
	return "tf_" + runID + "_" + strconv.FormatUint(askID, 10)
}

func parseTaskfleetReplyKey(key string) (runID string, askID uint64, ok bool) {
	rest, found := strings.CutPrefix(key, "tf_")
	if !found {
		return "", 0, false
	}
	at := strings.LastIndexByte(rest, '_')
	if at <= 0 {
		return "", 0, false
	}
	runID, digits := rest[:at], rest[at+1:]
	if !taskfleetIDPattern.MatchString(runID) {
		return "", 0, false
	}
	askID, err := strconv.ParseUint(digits, 10, 64)
	if err != nil || askID == 0 || strconv.FormatUint(askID, 10) != digits {
		return "", 0, false
	}
	return runID, askID, true
}

// taskfleetAskExcerpt reads the still-escalated question from Taskfleet.
// Answered, expired or withdrawn questions have no excerpt and refuse the
// reply, just as a gone native entry does.
func (c *ConversationController) taskfleetAskExcerpt(id, runID string, askID uint64) string {
	ctx, cancel := context.WithTimeout(context.Background(), 900*time.Millisecond)
	defer cancel()
	detail, ok := showSpinoff(ctx, c.home, runID, nativeSession{id: id})
	if !ok || detail.OpenAsk == nil || detail.OpenAsk.AskID != askID ||
		detail.OpenAsk.State != "escalated" || spinoffState(detail) != "waiting_parent" {
		return ""
	}
	return replyblock.Excerpt(detail.OpenAsk.Question)
}

// The source path is returned only for open questions: their admission must
// check the current branch again at the same fence as Pi's queue.
func (c *ConversationController) replyTarget(id, key, path string) (text string, ok bool, questionSource string) {
	if !replyblock.ValidKey(key) || path != "" && !validViewPath(path) {
		return "", false, ""
	}
	if runID, askID, isTaskfleet := parseTaskfleetReplyKey(key); isTaskfleet {
		if path != "" {
			return "", false, ""
		}
		excerpt := c.taskfleetAskExcerpt(id, runID, askID)
		return excerpt, excerpt != "", ""
	}
	s, ok := c.rewindSource(id)
	if !ok {
		return "", false, ""
	}
	branch, ok := s.branch(s.leaf)
	if !ok {
		return "", false, ""
	}
	for _, line := range branch {
		if line.id != key {
			// A moved question keeps its key in the record data while its
			// native entry has a new id.
			if line.kind == "custom" && line.customType == openQuestionType && path == "" {
				if record, ok := readNativeRecord(s.path, s.uid, line.offset); ok {
					var e nativeEntry
					if json.Unmarshal(record, &e) == nil {
						e.Raw = record
						if q, ok := readQuestionChange(e); ok && q.Action == "open" && q.EntryKey == key {
							return "", false, s.path
						}
					}
				}
			}
			continue
		}
		switch {
		case line.kind == "assistant" && line.text && path == "":
			record, ok := readNativeRecord(s.path, s.uid, line.offset)
			if !ok {
				return "", false, ""
			}
			text, ok := assistantText(record)
			if !ok {
				return "", false, ""
			}
			excerpt := replyblock.Excerpt(text)
			return excerpt, excerpt != "", ""
		case line.kind == "custom" && line.customType == openQuestionType && path == "":
			return "", false, s.path
		case line.kind == "custom" && line.customType == noticeType:
			record, ok := readNativeRecord(s.path, s.uid, line.offset)
			if !ok {
				return "", false, ""
			}
			var e nativeEntry
			if json.Unmarshal(record, &e) != nil || e.ID != key {
				return "", false, ""
			}
			e.Raw = record
			notice, ok := nativeNotice(e)
			if !ok {
				return "", false, ""
			}
			text, ok := c.offerReplyBody(notice, path, s.cwd)
			return text, ok, ""
		}
		return "", false, ""
	}
	return "", false, ""
}

func questionVersionMatches(path string, read os.FileInfo) bool {
	current, err := os.Lstat(path)
	return err == nil && read != nil && os.SameFile(read, current) &&
		read.Size() == current.Size() && read.ModTime().Equal(current.ModTime())
}

func openQuestionExcerpt(path string, uid int, key string) string {
	if scan, ok := scanBranchFile(path, uid); ok {
		for _, q := range scan.questions {
			if q.EntryKey == key && q.Withdrawn == "" {
				return replyblock.Excerpt(q.Text)
			}
		}
	}
	return ""
}

// readNativeRecord reads one native record at offset, with the same owner
// check as the session read that found it.
func readNativeRecord(path string, uid int, offset int64) ([]byte, bool) {
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || offset < 0 || offset >= info.Size() {
		return nil, false
	}
	if uid >= 0 {
		if owner, ok := fileOwner(info); !ok || owner != uid {
			return nil, false
		}
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, false
	}
	defer f.Close()
	if opened, err := f.Stat(); err != nil || !os.SameFile(info, opened) {
		return nil, false
	}
	if _, err := f.Seek(offset, io.SeekStart); err != nil {
		return nil, false
	}
	var record []byte
	if _, err := eachNativeLine(io.LimitReader(f, info.Size()-offset), func(line []byte) bool {
		record = append([]byte(nil), line...)
		return false
	}); err != nil || record == nil {
		return nil, false
	}
	return record, true
}

// assistantText returns an assistant record's text blocks (never thinking
// or tool calls).
func assistantText(record []byte) (string, bool) {
	var e struct {
		Message struct {
			Role    string          `json:"role"`
			Content json.RawMessage `json:"content"`
		} `json:"message"`
	}
	if json.Unmarshal(record, &e) != nil || e.Message.Role != "assistant" {
		return "", false
	}
	var plain string
	if json.Unmarshal(e.Message.Content, &plain) == nil {
		return plain, true
	}
	var blocks []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	}
	if json.Unmarshal(e.Message.Content, &blocks) != nil {
		return "", false
	}
	parts := []string{}
	for _, b := range blocks {
		if b.Type == "text" && strings.TrimSpace(b.Text) != "" {
			parts = append(parts, b.Text)
		}
	}
	return strings.Join(parts, "\n\n"), true
}

// nativeUserText reads a person's plain string content or first text block.
func nativeUserText(message json.RawMessage) (string, bool) {
	var m struct {
		Role    string          `json:"role"`
		Content json.RawMessage `json:"content"`
	}
	if json.Unmarshal(message, &m) != nil || m.Role != "user" {
		return "", false
	}
	var text string
	if json.Unmarshal(m.Content, &text) != nil {
		var blocks []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		}
		if json.Unmarshal(m.Content, &blocks) != nil || len(blocks) == 0 || blocks[0].Type != "text" {
			return "", false
		}
		text = blocks[0].Text
	}
	return text, true
}

func projectUserReply(message json.RawMessage) (*replyRef, bool) {
	text, ok := nativeUserText(message)
	if !ok {
		return nil, false
	}
	if key, excerpt, _, ok := parseClarification(text); ok {
		return &replyRef{EntryKey: key, Excerpt: excerpt}, true
	}
	key, excerpt, _, ok := replyblock.Parse(text)
	if !ok {
		return nil, false
	}
	ref := &replyRef{EntryKey: key, Excerpt: excerpt}
	if o, ok := replyblock.ParseOffer(excerpt); ok {
		ref.Offer = &replyOffer{Kind: o.Kind, Title: o.Title, Path: o.Path}
	}
	return ref, true
}

// userText is a person's message text as the view shows it: without a
// leading reply block or, failing that, a skill wrapper. The two are
// exclusive, as in the history projection, so block reads and the preview
// read the same text.
func userText(text string) string {
	if rest, ok := clarificationBody(text); ok {
		return rest
	}
	if _, _, rest, ok := replyblock.Parse(text); ok {
		return rest
	}
	if _, rest, ok := agentblock.Parse(text); ok {
		return rest
	}
	if _, rest, ok := scheduleblock.Parse(text); ok {
		return rest
	}
	return skillInstruction(text)
}
