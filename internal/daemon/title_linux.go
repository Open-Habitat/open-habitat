//go:build linux

package daemon

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

//go:embed title-helper.mjs
var titleHelper string

// Title failures carry only fixed codes. Neither provider errors nor excerpts
// may cross into daemon logs or browser responses.
type titleFailure string

const (
	titleModelInteractiveOnly  titleFailure = providerregistry.ModelInteractiveOnly
	titleModelUnavailable      titleFailure = "model_unavailable"
	titleUnavailable           titleFailure = "title_unavailable"
	titleModelTimeout          titleFailure = "model_timeout"
	titleModelInvalid          titleFailure = "model_invalid_response"
	titleNativeUnavailable     titleFailure = "native_name_unavailable"
	titleNativeChanged         titleFailure = "native_name_changed"
	titleControllerUnavailable titleFailure = "controller_unavailable"
	titleNameWriteFailed       titleFailure = "name_write_failed"
)

func (f titleFailure) Error() string { return string(f) }

func titleReason(err error) titleFailure {
	var reason titleFailure
	if errors.As(err, &reason) {
		switch reason {
		case titleModelTimeout, titleModelInvalid, titleModelInteractiveOnly:
			return reason
		}
	}
	return titleModelUnavailable // Never reflect fixture or provider error text.
}

// model is the conversation's own model, nil when unknown: the background
// policy (background-model.mjs) prefers its provider's small model and falls
// back to it.
func (c *ConversationController) generateTitle(ctx context.Context, text string, model *piStartupChoice) (string, error) {
	if c.runtime == nil || !utf8.ValidString(text) {
		return "", titleModelUnavailable
	}
	text = prefixBytes(text, 4096)
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	bridge := filepath.Join(filepath.Dir(filepath.Dir(c.runtime.Node)), "node_modules/pi-claude-bridge/src/index.ts")
	if info, err := os.Stat(bridge); err != nil || !info.Mode().IsRegular() {
		bridge = ""
	}
	args := append(modelKeysImport(c.runtime.Node), "--input-type=module", "-e", titleHelper, c.runtime.Entry, backgroundModelURL)
	if model != nil {
		args = append(args, model.Provider, model.Model)
	} else {
		args = append(args, "", "")
	}
	args = append(args, bridge)
	cmd := exec.CommandContext(ctx, c.runtime.Node, args...)
	cmd.Env = []string{"HOME=" + c.home, "PATH=/usr/bin:/bin", "USER=" + c.cfg.Username}
	cmd.Dir = filepath.Dir(c.runtime.Entry)
	if c.fixture {
		cmd.Dir = c.home // the synthetic runtime's entry has no directory
	}
	cmd.Stdin = strings.NewReader(text)
	var output bytes.Buffer
	cmd.Stdout = &output
	cmd.Stderr = &storageDiagnostics{operation: "conversation_title"}
	// Provider diagnostics may contain credentials or user text; never echo them.
	if err := cmd.Run(); err != nil {
		if ctx.Err() != nil {
			return "", titleModelTimeout
		}
		return "", titleModelUnavailable
	}
	if output.Len() > 512 {
		return "", titleModelInvalid
	}
	var response struct {
		Title   string `json:"title"`
		Model   string `json:"model"`
		Failure string `json:"failure"`
	}
	if json.Unmarshal(output.Bytes(), &response) != nil {
		return "", titleModelInvalid
	}
	switch titleFailure(response.Failure) {
	case titleModelInteractiveOnly:
		// Use the checked choice, not arbitrary stdout from the subprocess.
		if model != nil && providerregistry.IsInteractiveOnly(model.Provider) {
			pair := model.Provider + "/" + model.Model
			message := c.interactiveOnlyMessage(pair, "name the conversation manually.", "nimeä keskustelu itse.")
			diagnostic.New(os.Stderr, "daemon").Info("conversation_title", "outcome", "skipped", "reason", response.Failure, "model", pair, "message", message)
			return "", titleModelInteractiveOnly
		}
		return "", titleModelInvalid
	case titleModelUnavailable, titleModelTimeout:
		return "", titleFailure(response.Failure)
	}
	if response.Model == "" || !validTitle(response.Title) {
		return "", titleModelInvalid
	}
	return boundGeneratedTitle(response.Title)
}

// The helper normalizes model formatting and caps generated names. Keep the
// native write boundary strict; user-chosen names have a separate safety limit.
func boundGeneratedTitle(title string) (string, error) {
	words := strings.Fields(title)
	name := strings.Join(words, " ")
	if !validTitle(title) || len(words) == 0 || utf8.RuneCountInString(name) > 32 {
		return "", titleModelInvalid
	}
	return name, nil
}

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

// Keep the original topic for context, but let the latest user message set
// the language. A first-turn title has only one message to go on.
func titleExcerpt(first, latest string) string {
	if latest == "" || latest == first {
		return first
	}
	// Leave room under generateTitle's 4096-byte cap for the latest message.
	return "First user message:\n" + prefixBytes(first, 1024) + "\nLatest user message:\n" + prefixBytes(latest, 2048)
}

// A continued handle has no accepted-prompt memory. Use only the active native
// branch, and never treat an unreadable history as evidence of newer language.
func latestNativeUserPrompt(path string, uid int, id, cwd string) string {
	if e, ok := latestNativeEntry(path, uid, id, cwd, func(e historyEntry) bool { return e.Kind == "user" }); ok {
		return prefixBytes(e.full, 2048)
	}
	return ""
}

// latestNativeEntry reads the active branch back from the tail and stops at
// the first match, so a long history is read only as far back as the answer.
func latestNativeEntry(path string, uid int, id, cwd string, matches func(historyEntry) bool) (historyEntry, bool) {
	for limit := 16; ; limit *= 8 {
		s := readNativeTail(path, uid, limit)
		if s.state != "readable" || s.id != id || s.cwd != cwd {
			return historyEntry{}, false
		}
		for i := len(s.entries) - 1; i >= 0; i-- {
			if matches(s.entries[i]) {
				return s.entries[i], true
			}
		}
		if s.olderComplete {
			return historyEntry{}, false
		}
	}
}

// The newest selection or physical reply identifies the route in native
// history. Pi can resume on a fallback without writing a model_change; a
// subsequent reply is evidence of the route the chat actually used.
func latestNativeModel(path string, uid int, id, cwd string) *piStartupChoice {
	var choice *piStartupChoice
	latestNativeEntry(path, uid, id, cwd, func(e historyEntry) bool {
		provider, model := e.ModelProvider, e.Model
		if e.Kind == "model_change" {
			provider, model, _ = strings.Cut(e.full, "/")
		}
		if provider == "" || model == "" {
			return false
		}
		choice = &piStartupChoice{Provider: provider, Model: model}
		return true
	})
	return choice
}

func titleConversationModel(live, recorded *piStartupChoice) *piStartupChoice {
	// Pi may have restored a chat-only default even if the last reply used
	// an eligible account. Conversely, an eligible startup must not bypass a
	// recorded chat-only route which Pi could not restore.
	if recorded == nil || live != nil && providerregistry.IsInteractiveOnly(live.Provider) {
		return live
	}
	return recorded
}

// The only source of truth is Pi's history. This is a precondition read, not a title store.
func (c *ConversationController) sessionName(s *conversation) (string, bool) {
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		return "", false
	}
	for _, item := range sessions {
		if item.id == s.id && item.cwd == s.cwd && item.state == "readable" {
			return nativeNameExact(item, c.cfg.UID)
		}
	}
	return "", false
}

// Caller holds c.mu. Pi does not persist a fresh session until an assistant
// message exists, so the first attempt starts only after native settlement.
func (c *ConversationController) startAutomaticTitle(s *conversation) {
	if c.closed || s.dead || c.sessions[s.id] != s || !legacyTitlesEnabled(c.home) {
		return
	}
	// Latch the third settlement even while the first model call is running.
	// A fourth prompt must not consume the one scheduled refinement.
	if s.acceptedMessages == 3 && s.settled && s.thirdText != "" && !s.automaticRefined {
		s.refinementDue = true
	}
	if s.naming {
		return
	}
	if s.acceptedMessages == 1 && s.settled && !s.automaticFirst && s.firstText != "" {
		s.automaticFirst = true
		c.beginNaming(s)
		go c.nameConversation(s, s.firstText, false)
	} else if s.titleOwed && !s.recapOnly && s.settled && !s.automaticFirst {
		// A continued handle: the daemon that ran the first turn may have
		// stopped before its title was written, and that job went with it.
		// A recap-only Pi waits until the person takes it over.
		// nameConversation leaves any existing name alone, so a history
		// named before the restart costs one native read and no model call.
		s.titleOwed = false
		s.automaticFirst = true
		c.beginNaming(s)
		go c.nameConversation(s, titleExcerpt(s.firstText, s.latestText), false)
	} else if s.titleRetryAfter > 0 && s.acceptedMessages > s.titleRetryAfter && s.settled && !s.automaticRetried {
		s.automaticRetried = true
		if s.acceptedMessages >= 3 {
			// This retry already includes the context a refinement would use.
			s.refinementDue, s.automaticRefined = false, true
		}
		c.beginNaming(s)
		go c.nameConversation(s, titleExcerpt(s.firstText, s.latestText), false)
	} else if s.refinementDue && s.automaticName != "" && !s.automaticRefined {
		s.refinementDue = false
		s.automaticRefined = true
		c.beginNaming(s)
		go c.nameConversation(s, titleExcerpt(s.firstText, s.thirdText), false)
	}
}

// Caller holds c.mu. Reuse the controller reservation, not a title store.
func (c *ConversationController) beginNaming(s *conversation) {
	s.naming = true
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
}

// One worker per session. Native history is the precondition on either side
// of the model call. The controller lock never spans filesystem or RPC I/O.
func (c *ConversationController) nameConversation(s *conversation, text string, explicit bool) (failure titleFailure) {
	defer func() {
		if failure != "" && failure != titleModelInteractiveOnly && failure != titleUnavailable {
			operation := "automatic"
			if explicit {
				operation = "manual"
			}
			diagnostic.New(os.Stderr, "daemon").Warn("conversation_title", "outcome", "failed", "operation", operation, "reason", string(failure))
		}
		c.mu.Lock()
		s.naming = false
		if c.journal != nil {
			c.journal.appendInvalidation("pi:" + s.id)
		}
		c.startAutomaticTitle(s)
		c.mu.Unlock()
	}()
	ctx, end, ok := beginGeneratedTitle(c.home)
	if !ok {
		return titleUnavailable
	}
	defer end()
	if model, err := readMultiplayerModel(c.home, s.id); err != nil || model != "" {
		return titleNativeUnavailable
	}
	var expected string
	if !c.fixture && s.rpc.titleCommand != "" {
		c.nameMu.Lock()
		observed := s.rpc.writeTitle(s.id, "", "observe", "", "")
		c.nameMu.Unlock()
		if observed.Outcome != "observed" {
			return titleNativeUnavailable
		}
		expected = observed.NameID
	}
	before, ok := c.sessionName(s)
	if !ok {
		return titleNativeUnavailable
	}
	c.mu.Lock()
	ours := s.automaticName
	attemptTurn := s.acceptedMessages
	c.mu.Unlock()
	if !explicit && before != "" && before != ours {
		// A name this handle did not generate, such as one the person gave
		// or a goal's, always wins over an automatic title.
		return ""
	}
	c.mu.Lock()
	model, path := s.startupChoice, s.historyPath
	c.mu.Unlock()
	if path != "" {
		model = titleConversationModel(model, latestNativeModel(path, c.cfg.UID, s.id, s.cwd))
	}
	generate := func(text string) (string, error) { return c.generateTitle(ctx, text, model) }
	if c.fixture && c.titleGenerator != nil {
		generate = c.titleGenerator
	}
	if ctx.Err() != nil {
		return titleUnavailable
	}
	name, err := generate(text)
	if ctx.Err() != nil {
		return titleUnavailable
	}
	if err != nil {
		// A later settled turn gets one new chance, not an immediate retry
		// loop. Existing and explicitly chosen names are left alone.
		if !explicit && before == "" {
			c.mu.Lock()
			s.titleRetryAfter = attemptTurn
			c.mu.Unlock()
		}
		return titleReason(err)
	}
	c.mu.Lock()
	live := !c.closed && c.sessions[s.id] == s && !s.dead && !s.rpc.overflow.Load()
	c.mu.Unlock()
	if !live {
		return titleControllerUnavailable
	}
	// A name given meanwhile is written under the same lock, so the check
	// below sees it before this write could replace it.
	c.nameMu.Lock()
	defer c.nameMu.Unlock()
	preferencesLock.Lock()
	defer preferencesLock.Unlock()
	if ctx.Err() != nil || !legacyTitlesEnabled(c.home) {
		return titleUnavailable
	}
	c.mu.Lock()
	given := !explicit && s.automaticName != ours
	c.mu.Unlock()
	if given {
		return "" // a name given meanwhile wins, even one equal to ours
	}
	current, ok := c.sessionName(s)
	if !ok {
		return titleNativeUnavailable
	}
	if current != before {
		return titleNativeChanged
	}
	if !c.fixture && s.rpc.titleCommand != "" {
		mode := "legacy"
		if explicit {
			mode = "legacy_explicit"
		}
		switch s.rpc.writeTitle(s.id, name, mode, "", expected).Outcome {
		case "superseded":
			return titleNativeChanged
		case "set":
		default:
			return titleNameWriteFailed
		}
	} else if accepted, err := s.rpc.request("set_session_name", name, 4*time.Second); err != nil || !accepted {
		return titleNameWriteFailed
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.sessions[s.id] != s {
		return titleControllerUnavailable
	}
	s.givenName = ""
	if explicit {
		// Even an identical regenerated string is now a user-chosen name.
		s.automaticName = ""
	} else {
		s.automaticName = name
	}
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	return ""
}
