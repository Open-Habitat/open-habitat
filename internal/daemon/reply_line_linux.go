//go:build linux

package daemon

import (
	"encoding/json"
	"regexp"
	"strings"
	"sync"
	"unicode/utf8"
)

// A wire opt-in keeps the snapshot valid against older closed v1 schemas:
// only a browser that sends the header receives last_reply.first_line.
const replyLineHeader = "X-Open-Habitat-Reply-Line"

// maxReplyLineCharacters bounds first_line in characters, not bytes.
const maxReplyLineCharacters = 120

var (
	replyFence          = regexp.MustCompile(`^\s{0,3}(?:` + "`" + `{3,}|~{3,})`)
	replyHRule          = regexp.MustCompile(`^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$`)
	replyHeading        = regexp.MustCompile(`^\s{0,3}#{1,6}(?:\s+|$)`)
	replyHeadingTail    = regexp.MustCompile(`\s+#+\s*$`)
	replyListMark       = regexp.MustCompile(`^\s{0,3}(?:[-*+]|\d{1,9}[.)])(?:\s+|$)`)
	replyTaskBox        = regexp.MustCompile(`^\[[ xX]\]\s+`)
	replyQuoteMark      = regexp.MustCompile(`^\s{0,3}>\s?`)
	replyLinkDefinition = regexp.MustCompile(`^\s{0,3}\[[^\]]+\]:\s*\S+`)
	replyTableDelimiter = regexp.MustCompile(`^\s{0,3}\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$`)
	replyImageLink      = regexp.MustCompile(`!\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)`)
	replyInlineLink     = regexp.MustCompile(`\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)`)
	replyRefLink        = regexp.MustCompile(`\[([^\]]+)\]\[[^\]]*\]`)
	replyAutoLink       = regexp.MustCompile(`<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^<>\s]+>`)
	replyEmailLink      = regexp.MustCompile(`<[^<>\s]+@[^<>\s]+>`)
	replyHTMLTag        = regexp.MustCompile(`</?[A-Za-z][^<>]*>`)
	replyCodeTicks      = regexp.MustCompile("`+([^`]*)`+")
	replyStrongStar     = regexp.MustCompile(`\*\*([^*]+)\*\*`)
	replyStrongUnder    = regexp.MustCompile(`__([^_]+)__`)
	replyStrike         = regexp.MustCompile(`~~([^~]+)~~`)
	replyEmStar         = regexp.MustCompile(`\*([^*\s][^*]*?)\*`)
	replyEmUnder        = regexp.MustCompile(`(^|[\s(])_([^_\s][^_]*?)_($|[\s).,;:!?])`)
	replyEscaped        = regexp.MustCompile("\\\\([\\\\`*{}\\[\\]()#+\\-.!_>~|])")
)

// replyFirstLine is the first line of a reply that has something to say: the
// first non-empty line with markup removed, whitespace collapsed and cut by
// characters. A reply that begins with a fenced code block or a table has no
// line.
func replyFirstLine(text string) string {
	text = strings.ReplaceAll(strings.ReplaceAll(text, "\r\n", "\n"), "\r", "\n")
	lines := strings.Split(text, "\n")
	for i, raw := range lines {
		line := strings.TrimRight(raw, " \t")
		trimmed := strings.TrimSpace(line)
		if trimmed == "" {
			continue
		}
		if replyFence.MatchString(trimmed) || strings.HasPrefix(trimmed, "|") || replyTableDelimiter.MatchString(trimmed) || replyStartsTable(lines, i) {
			return ""
		}
		if replyHRule.MatchString(trimmed) || replyLinkDefinition.MatchString(trimmed) {
			continue
		}
		line = stripReplyMarks(line)
		line = stripReplyInline(line)
		line = strings.Join(strings.Fields(line), " ")
		if line == "" {
			continue
		}
		return cutReplyLine(line)
	}
	return ""
}

// replyStartsTable recognizes a header row followed by a delimiter row.
func replyStartsTable(lines []string, i int) bool {
	if !strings.Contains(lines[i], "|") {
		return false
	}
	for j := i + 1; j < len(lines) && j <= i+2; j++ {
		if strings.TrimSpace(lines[j]) == "" {
			continue
		}
		return replyTableDelimiter.MatchString(lines[j])
	}
	return false
}

// stripReplyMarks removes line-level Markdown prefixes: quotes, headings,
// list and task markers. Repeated markers are stripped as nested Markdown
// allows.
func stripReplyMarks(line string) string {
	for depth := 0; depth < 8; depth++ {
		if loc := replyQuoteMark.FindStringIndex(line); loc != nil {
			line = line[loc[1]:]
			continue
		}
		if replyHeading.MatchString(line) {
			line = replyHeading.ReplaceAllString(line, "")
			line = replyHeadingTail.ReplaceAllString(line, "")
			continue
		}
		if replyListMark.MatchString(line) {
			line = replyListMark.ReplaceAllString(line, "")
			line = replyTaskBox.ReplaceAllString(line, "")
			continue
		}
		break
	}
	return line
}

// stripReplyInline removes inline Markdown markup and link/image targets.
func stripReplyInline(line string) string {
	line = replyEscaped.ReplaceAllString(line, "$1")
	line = replyCodeTicks.ReplaceAllString(line, "$1")
	line = replyImageLink.ReplaceAllString(line, "$1")
	line = replyInlineLink.ReplaceAllString(line, "$1")
	line = replyRefLink.ReplaceAllString(line, "$1")
	line = replyAutoLink.ReplaceAllString(line, "")
	line = replyEmailLink.ReplaceAllString(line, "")
	line = replyHTMLTag.ReplaceAllString(line, "")
	for range 3 {
		next := replyStrongStar.ReplaceAllString(line, "$1")
		next = replyStrongUnder.ReplaceAllString(next, "$1")
		next = replyStrike.ReplaceAllString(next, "$1")
		next = replyEmStar.ReplaceAllString(next, "$1")
		next = replyEmUnder.ReplaceAllString(next, "${1}${2}${3}")
		if next == line {
			break
		}
		line = next
	}
	return line
}

func cutReplyLine(line string) string {
	if utf8.RuneCountInString(line) <= maxReplyLineCharacters {
		return line
	}
	r := []rune(line)
	return strings.TrimRight(string(r[:maxReplyLineCharacters-1]), " ") + "…"
}

// historyReplyText is a projected answer's text blocks: the assistant's
// visible text, or the rule extension's refusal.
func historyReplyText(e historyEntry) string {
	if e.aiRule {
		parts := make([]string, 0, len(e.Blocks))
		for _, b := range e.Blocks {
			if b.Type == "text" && strings.TrimSpace(b.Text) != "" {
				parts = append(parts, b.Text)
			}
		}
		return strings.Join(parts, "\n\n")
	}
	if e.Kind == "assistant" {
		return e.full
	}
	return ""
}

// replyRecordText reads a native record's answer text: an assistant message or
// the rule extension's refusal.
func replyRecordText(raw []byte) (string, bool) {
	var e struct {
		Type       string          `json:"type"`
		CustomType string          `json:"customType"`
		Content    json.RawMessage `json:"content"`
		Message    *struct {
			Role       string          `json:"role"`
			CustomType string          `json:"customType"`
			Content    json.RawMessage `json:"content"`
		} `json:"message"`
	}
	if json.Unmarshal(raw, &e) != nil {
		return "", false
	}
	if e.Type == "message" && e.Message != nil {
		if e.Message.Role == "assistant" {
			return assistantText(raw)
		}
		if e.Message.Role == "custom" && e.Message.CustomType == "oh-ai-rule" {
			return replyContentText(e.Message.Content), true
		}
	}
	if e.Type == "custom_message" && e.CustomType == "oh-ai-rule" {
		return replyContentText(e.Content), true
	}
	return "", false
}

func replyContentText(raw json.RawMessage) string {
	var plain string
	if json.Unmarshal(raw, &plain) == nil {
		return plain
	}
	var blocks []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	}
	if json.Unmarshal(raw, &blocks) != nil {
		return ""
	}
	parts := make([]string, 0, len(blocks))
	for _, b := range blocks {
		if b.Type == "text" && strings.TrimSpace(b.Text) != "" {
			parts = append(parts, b.Text)
		}
	}
	return strings.Join(parts, "\n\n")
}

// replyLineFacts remembers each session's resolved last-reply first line in
// memory, keyed by the reply entry ID. A settled turn supplies it from the
// entries the daemon already projects; a conversation that finished before
// this daemon started reads a bounded tail once.
type replyLineFacts struct {
	mu     sync.Mutex
	byPath map[string]replyLineEntry
}

type replyLineEntry struct {
	reply string
	line  string
}

func newReplyLineFacts() *replyLineFacts {
	return &replyLineFacts{byPath: map[string]replyLineEntry{}}
}

func (r *replyLineFacts) remember(path, reply, line string) {
	if r == nil || reply == "" {
		return
	}
	r.mu.Lock()
	if r.byPath == nil {
		r.byPath = map[string]replyLineEntry{}
	}
	r.byPath[path] = replyLineEntry{reply: reply, line: line}
	r.mu.Unlock()
}

func (r *replyLineFacts) prune(seen map[string]bool) {
	if r == nil {
		return
	}
	r.mu.Lock()
	for path := range r.byPath {
		if !seen[path] {
			delete(r.byPath, path)
		}
	}
	r.mu.Unlock()
}

func (r *replyLineFacts) firstLine(path string, uid int, reply string) string {
	if r == nil {
		line, _ := tailReplyFirstLine(path, uid, reply)
		return line
	}
	r.mu.Lock()
	if entry, ok := r.byPath[path]; ok && entry.reply == reply {
		line := entry.line
		r.mu.Unlock()
		return line
	}
	r.mu.Unlock()
	line, known := tailReplyFirstLine(path, uid, reply)
	if known {
		r.remember(path, reply, line)
	}
	return line
}

// tailReplyFirstLine reads at most the newest 256 records of a session file,
// newest first, to find the answer entry the snapshot already knows. The file
// is read once, bounded, and the caller remembers the answer for this reply.
func tailReplyFirstLine(path string, uid int, replyID string) (string, bool) {
	f, _, ok := openNative(path, uid)
	if !ok {
		return "", false
	}
	defer f.Close()
	before, err := stampOfFile(f)
	if err != nil || before.size == 0 {
		return "", false
	}
	const maxRecords = 256
	records := 0
	line := ""
	known := true
	err = reverseLines(f, int64(before.size), func(raw []byte) bool {
		records++
		var e struct {
			ID   string `json:"id"`
			Type string `json:"type"`
		}
		if json.Unmarshal(raw, &e) != nil {
			known = false
			return false
		}
		if e.Type == "session" {
			return false
		}
		if e.ID == replyID {
			if text, ok := replyRecordText(raw); ok {
				line = replyFirstLine(text)
			}
			return false
		}
		return records < maxRecords
	})
	if err != nil {
		return "", false
	}
	if !nativeStill(path, before) {
		return "", false
	}
	return line, known
}

func (f *sessionFileFacts) rememberReply(path, reply, line string) {
	if f != nil && f.replies != nil {
		f.replies.remember(path, reply, line)
	}
}

func (f *sessionFileFacts) replyFirstLine(path string, uid int, reply string) string {
	if f == nil || f.replies == nil {
		return ""
	}
	return f.replies.firstLine(path, uid, reply)
}
