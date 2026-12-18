//go:build linux

package daemon

import (
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// ValidConversationTitle applies the native title limits to agent CLI input.
func ValidConversationTitle(title string) bool { return validTitle(title) }

func validTitle(title string) bool {
	if title == "" || len(title) > 160 || strings.TrimSpace(title) != title || !utf8.ValidString(title) {
		return false
	}
	for _, ch := range title {
		if ch < 32 || ch == 127 {
			return false
		}
	}
	return true
}

// Match messageText in web/src/components/AttachmentChips.tsx: only whole
// reference lines and paths paired with those references are attachment metadata.
var titleAttachmentReference = regexp.MustCompile(`^!?\[[^\]\n]*\]\(/api/v1/attachments/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)$`)
var titleAttachmentPath = regexp.MustCompile(`^Attachment path: /.*/attachments/([0-9a-f-]{36})$`)

func fallbackTitle(text string) string {
	lines := strings.Split(text, "\n")
	ids := make(map[string]bool)
	kept := lines[:0]
	for _, line := range lines {
		if match := titleAttachmentReference.FindStringSubmatch(line); match != nil {
			ids[match[1]] = true
		} else {
			kept = append(kept, line)
		}
	}
	lines = kept
	kept = lines[:0]
	for _, line := range lines {
		if match := titleAttachmentPath.FindStringSubmatch(line); match == nil || !ids[match[1]] {
			kept = append(kept, line)
		}
	}
	runes := []rune(strings.TrimSpace(strings.Join(kept, "\n")))
	if len(runes) > 80 {
		runes = runes[:80]
	}
	return prefixBytes(string(runes), 160)
}

// Before Pi saves a new session, the controller already has the first
// accepted prompt. This is a display fallback, not a native name or a write.
// Caller holds c.mu.
func (s *conversation) inMemoryTitleInputs() (prompt, name string) {
	if s.pendingName != "" {
		return "", s.pendingName
	}
	if s.givenName != "" {
		return "", s.givenName
	}
	if s.handoffTitle != "" {
		return "", s.handoffTitle
	}
	return s.acceptedPromptTitle(), ""
}

// Only a fresh handle's prompt is a fallback. Continued sessions get their
// titles from history, not from whatever the controller last read there.
func (s *conversation) acceptedPromptTitle() string {
	if !s.created || s.firstText == "" {
		return ""
	}
	return fallbackTitle(scheduleblock.Strip(s.firstText))
}

// The first native read can catch a header without its prompt, or the prompt
// can lie past the bounded scan. Use the explicit name from a fresh matching
// handle while Pi's history has not supplied one. Never replace a native
// name, or replace a native prompt with an in-memory prompt.
func (c *ConversationController) titleWithLiveFallback(native nativeSession, prompt, name string) (string, string) {
	if name == "" && native.state == "readable" {
		c.mu.Lock()
		if s := c.sessions[native.id]; s != nil && s.created && s.cwd == native.cwd {
			fallbackPrompt, fallbackName := s.inMemoryTitleInputs()
			name = fallbackName
			if prompt == "" {
				prompt = fallbackPrompt
			}
		}
		c.mu.Unlock()
	}
	return prompt, name
}
