//go:build linux

package daemon

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/deathsig"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"golang.org/x/sys/unix"
)

// A side answer (ADR 0055) asks one question beside a running turn. It is a
// separate Pi run on a temporary copy of the session up to the last finished
// answer, with only Pi's built-in reading tools. The original session file is
// only read and the running Pi is never sent a fork, clone or change.

const (
	SideAnswerFeature = "side-answer"

	sideAnswerQuestionMaxRunes = 4000
	sideAnswerAnswerLimit      = 16000
	sideAnswerCopyLimit        = 32 << 20
	// sideAnswerHistoryTokens bounds the copied conversation from the end
	// backwards, estimated from text as Pi estimates it (about four characters
	// per token). The number lives here so the bound and the measurement share
	// one place.
	sideAnswerHistoryTokens = 30000
	sideAnswerWait          = 3 * time.Minute
)

const sideAnswerPromptPrefix = "Answer this side question about the work so far. You can read files in the workspace, but you cannot change anything. This is not a new conversation and nothing you say is added to it.\n\n"

const sideAnswerOmittedNote = "The older part of this conversation was left out; only its latest part is here. Read files in the workspace if you need details that are missing.\n\n"

var sideAnswerDirName = regexp.MustCompile(`^side-[0-9a-fA-F-]{36}$`)

type sideAnswerRequest struct {
	Question string `json:"question"`
}

func (c *ConversationController) sideAnswer(w http.ResponseWriter, r *http.Request, id string) {
	if !experimentOn(c.home, SideAnswerFeature) {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	var body sideAnswerRequest
	if decodeControl(r, &body, 64<<10) != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	question := strings.TrimSpace(body.Question)
	if question == "" || !utf8.ValidString(question) || utf8.RuneCountInString(question) > sideAnswerQuestionMaxRunes || strings.ContainsRune(question, 0) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	if c.closed || c.runtime == nil {
		c.mu.Unlock()
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	s := c.sessions[id]
	if s == nil || !liveChild(s) {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if c.sideBusy == nil {
		c.sideBusy = map[string]bool{}
	}
	if c.sideBusy[id] {
		c.mu.Unlock()
		snapshotError(w, 409, "side_answer_busy")
		return
	}
	c.sideBusy[id] = true
	cwd, workspace := s.cwd, s.workspace
	startup := s.startupChoice
	if startup != nil {
		copyChoice := *startup
		startup = &copyChoice
	}
	multiplayerModel, mpErr := readMultiplayerModel(c.home, id)
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		delete(c.sideBusy, id)
		c.mu.Unlock()
	}()

	// The side answer may wait up to a minute; extend the socket deadline
	// before any work begins, as other native waits do.
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(sideAnswerWait + 10*time.Second))
	if mpErr != nil {
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	var mp multiplayerLaunch
	if multiplayerModel != "" {
		var problem string
		mp, problem = c.multiplayerContinuation(r.Context(), id)
		if problem != "" || mp.model == "" || mp.model != multiplayerModel {
			snapshotError(w, 503, "side_answer_failed")
			return
		}
	}

	// Pin and check the workspace's directory before reading anything else.
	ws, _, err := c.workspaceFD(workspace)
	if err != nil {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	_ = ws.Close()

	var srcPath string
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	for i := range sessions {
		if sessions[i].id != id {
			continue
		}
		if srcPath != "" || sessions[i].state != "readable" || sessions[i].cwd != cwd {
			snapshotError(w, 503, "side_answer_failed")
			return
		}
		srcPath = sessions[i].path
	}

	dirName := "side-"
	sideID, ok := uuid()
	if !ok {
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	dirName += sideID
	sideDir, err := createSideAnswerDir(c.home, dirName)
	if err != nil {
		snapshotError(w, 503, "side_answer_failed")
		return
	}
	defer func() {
		if err := removeSideAnswerDir(c.home, dirName); err != nil {
			diagnostic.New(os.Stderr, "daemon").Warn("side_answer_cleanup", "outcome", "failed", "reason", "side_answer_cleanup_failed")
		}
	}()
	copyPath := filepath.Join(sideDir, sideID+".jsonl")
	meta, err := writeSideAnswerCopy(srcPath, copyPath, sideID, cwd, c.cfg.UID)
	if err != nil {
		switch {
		case errors.Is(err, errSideCopyLarge):
			snapshotError(w, 409, "side_answer_too_large")
		default:
			snapshotError(w, 503, "side_answer_failed")
		}
		return
	}

	provider, model, thinking := meta.provider, meta.model, meta.thinking
	if provider == "" || model == "" || !scheduleModel.MatchString(provider+"/"+model) {
		if startup != nil && startup.Model != "" && startup.Provider != "" {
			provider, model, thinking = startup.Provider, startup.Model, startup.Thinking
		}
	}
	if thinking != "" && !validThinking(thinking) {
		thinking = ""
	}
	if multiplayerModel != "" {
		provider, model, thinking = mp.provider, mp.model, ""
	}
	if provider == "" || model == "" || !scheduleModel.MatchString(provider+"/"+model) {
		snapshotError(w, 503, "side_answer_failed")
		return
	}

	answer, status, code := c.runSideAnswer(r.Context(), sideDir, copyPath, cwd, question, provider, model, thinking, meta.limited, mp)
	if status != 0 {
		if r.Context().Err() != nil {
			return // the browser went away; it needs no reply
		}
		snapshotError(w, status, code)
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "agent_id": "pi:" + id, "answer": answer, "limited": meta.limited})
}

var errSideCopyLarge = errors.New("side answer copy over bound")

type sideCopyMeta struct {
	provider, model, thinking string
	limited                   bool
}

type sideLineFact struct {
	id            string
	parent        *string
	start, end    int64
	finished      bool
	typ           string
	provider      string
	modelID       string
	level         string
	msgProvider   string
	msgModel      string
	role          string
	summary       string
	firstKeptID   string
	context       bool
	turnStart     bool
	lightKeep     bool
	extra         bool
	fullTokens    int
	lightTokens   int
	toolCalls     []string
	toolResultFor string
	targetID      string
}

type sideSessionLine struct {
	ID               string          `json:"id"`
	Type             string          `json:"type"`
	ParentID         *string         `json:"parentId"`
	Provider         string          `json:"provider"`
	ModelID          string          `json:"modelId"`
	ThinkingLevel    string          `json:"thinkingLevel"`
	Summary          string          `json:"summary"`
	FirstKeptEntryID string          `json:"firstKeptEntryId"`
	TargetID         string          `json:"targetId"`
	Content          json.RawMessage `json:"content"`
	Message          *struct {
		Role               string          `json:"role"`
		Provider           string          `json:"provider"`
		Model              string          `json:"model"`
		StopReason         string          `json:"stopReason"`
		ToolCallID         string          `json:"toolCallId"`
		Content            json.RawMessage `json:"content"`
		Command            string          `json:"command"`
		Output             string          `json:"output"`
		ExcludeFromContext bool            `json:"excludeFromContext"`
	} `json:"message"`
}

type sideBlock struct {
	Type      string          `json:"type"`
	Text      string          `json:"text"`
	Thinking  string          `json:"thinking"`
	ID        string          `json:"id"`
	Name      string          `json:"name"`
	Arguments json.RawMessage `json:"arguments"`
}

// sideTextTokens is the one estimate for the history bound. Pi estimates a
// token as about four characters of text; using runes keeps non-ASCII text
// from being over-counted.
func sideTextTokens(text string) int {
	if text == "" {
		return 0
	}
	return (utf8.RuneCountInString(text) + 3) / 4
}

func sideCharsTokens(chars int) int {
	if chars <= 0 {
		return 0
	}
	return (chars + 3) / 4
}

func sideContentChars(raw json.RawMessage) int {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || trimmed == "null" {
		return 0
	}
	if trimmed[0] == '"' {
		var text string
		if json.Unmarshal(raw, &text) == nil {
			return utf8.RuneCountInString(text)
		}
		return 0
	}
	var blocks []sideBlock
	if json.Unmarshal(raw, &blocks) != nil {
		return 0
	}
	chars := 0
	for _, block := range blocks {
		switch block.Type {
		case "text":
			chars += utf8.RuneCountInString(block.Text)
		case "image":
			chars += 4800
		default:
			if block.Text != "" {
				chars += utf8.RuneCountInString(block.Text)
			}
		}
	}
	return chars
}

func sideAssistantCost(raw json.RawMessage) (full, light int, extra bool, calls []string) {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || trimmed == "null" {
		return 0, 0, false, nil
	}
	if trimmed[0] == '"' {
		var text string
		if json.Unmarshal(raw, &text) == nil {
			tokens := sideTextTokens(text)
			return tokens, tokens, false, nil
		}
		return 0, 0, false, nil
	}
	var blocks []sideBlock
	if json.Unmarshal(raw, &blocks) != nil {
		return 0, 0, false, nil
	}
	fullChars, lightChars := 0, 0
	for _, block := range blocks {
		switch block.Type {
		case "text":
			chars := utf8.RuneCountInString(block.Text)
			fullChars += chars
			lightChars += chars
		case "thinking":
			fullChars += utf8.RuneCountInString(block.Thinking)
			extra = true
		case "toolCall":
			fullChars += utf8.RuneCountInString(block.Name) + utf8.RuneCountInString(string(block.Arguments))
			if block.ID != "" {
				calls = append(calls, block.ID)
			}
			extra = true
		case "image":
			fullChars += 4800
			extra = true
		default:
			fullChars += utf8.RuneCountInString(block.Text)
			extra = true
		}
	}
	return sideCharsTokens(fullChars), sideCharsTokens(lightChars), extra, calls
}

func classifySideLine(fact *sideLineFact, line *sideSessionLine) {
	fact.typ = line.Type
	switch line.Type {
	case "message":
		if line.Message == nil {
			return
		}
		fact.role = line.Message.Role
		switch fact.role {
		case "system":
			return // the side run builds its own small system prompt
		case "assistant":
			full, light, extra, calls := sideAssistantCost(line.Message.Content)
			fact.context = true
			fact.fullTokens = full
			fact.lightTokens = light
			fact.lightKeep = light > 0
			fact.extra = extra
			fact.toolCalls = calls
		case "toolResult":
			fact.context = true
			fact.fullTokens = sideCharsTokens(sideContentChars(line.Message.Content))
			fact.extra = true
			fact.toolResultFor = line.Message.ToolCallID
		case "bashExecution":
			if line.Message.ExcludeFromContext {
				return
			}
			chars := utf8.RuneCountInString(line.Message.Command) + utf8.RuneCountInString(line.Message.Output)
			tokens := sideCharsTokens(chars)
			fact.context = true
			fact.turnStart = true
			fact.fullTokens = tokens
			fact.lightTokens = tokens
			fact.lightKeep = true
		default: // user, custom, and any other person-facing message
			tokens := sideCharsTokens(sideContentChars(line.Message.Content))
			fact.context = true
			fact.turnStart = true
			fact.fullTokens = tokens
			fact.lightTokens = tokens
			fact.lightKeep = true
		}
	case "custom_message":
		tokens := sideCharsTokens(sideContentChars(line.Content))
		fact.context = true
		fact.turnStart = true
		fact.fullTokens = tokens
		fact.lightTokens = tokens
		fact.lightKeep = true
	case "branch_summary":
		tokens := sideTextTokens(line.Summary)
		fact.context = true
		fact.turnStart = true
		fact.fullTokens = tokens
		fact.lightTokens = tokens
		fact.lightKeep = true
	case "compaction":
		fact.summary = line.Summary
		fact.firstKeptID = line.FirstKeptEntryID
	case "context_edit":
		fact.targetID = line.TargetID
	}
}

type sideEntryPlan struct {
	fact       sideLineFact
	light      bool
	stripCalls bool
	keepCalls  map[string]bool
}

type sideSelection struct {
	compaction *sideLineFact
	entries    []sideEntryPlan
	limited    bool
}

type sideTurn struct {
	idxs  []int
	full  int
	light int
	extra bool
}

// planSideAnswerSelection keeps the context the latest compaction left and
// then takes whole turns from its end within sideAnswerHistoryTokens. It
// keeps person messages and assistant text first by omitting old thinking and
// tool output before dropping older turns; a turn's beginning and every kept
// tool call with its result stay together.
func planSideAnswerSelection(prefix []sideLineFact) sideSelection {
	var sel sideSelection
	compIdx := -1
	for i := len(prefix) - 1; i >= 0; i-- {
		if prefix[i].typ == "compaction" {
			compIdx = i
			break
		}
	}
	summaryTokens := 0
	var retained []int
	if compIdx >= 0 {
		comp := prefix[compIdx]
		sel.compaction = &comp
		summaryTokens = sideTextTokens(comp.summary)
		found := false
		for i := 0; i < compIdx; i++ {
			if prefix[i].id == comp.firstKeptID {
				found = true
			}
			if found && !(prefix[i].typ == "message" && prefix[i].role == "system") {
				retained = append(retained, i)
			}
		}
		for i := compIdx + 1; i < len(prefix); i++ {
			if prefix[i].typ == "message" && prefix[i].role == "system" {
				continue
			}
			retained = append(retained, i)
		}
	} else {
		for i := range prefix {
			if prefix[i].typ == "message" && prefix[i].role == "system" {
				continue
			}
			retained = append(retained, i)
		}
	}
	var contextIdx []int
	var contextEdits []int
	for _, idx := range retained {
		if prefix[idx].context {
			contextIdx = append(contextIdx, idx)
		} else if prefix[idx].typ == "context_edit" && prefix[idx].targetID != "" {
			contextEdits = append(contextEdits, idx)
		}
	}
	limited := false
	start := 0
	for start < len(contextIdx) && !prefix[contextIdx[start]].turnStart {
		start++
		limited = true
	}
	contextIdx = contextIdx[start:]
	var turns []sideTurn
	for _, idx := range contextIdx {
		f := prefix[idx]
		if f.turnStart || len(turns) == 0 {
			turns = append(turns, sideTurn{})
		}
		t := &turns[len(turns)-1]
		t.idxs = append(t.idxs, idx)
		t.full += f.fullTokens
		t.light += f.lightTokens
		if f.extra {
			t.extra = true
		}
	}

	budget := sideAnswerHistoryTokens - summaryTokens
	if budget < 0 {
		budget = 0
	}
	modes := make([]bool, len(turns)) // true means light: no old tool output or thinking
	selectedFrom := 0
	if len(turns) > 0 {
		totalFull := 0
		for _, t := range turns {
			totalFull += t.full
		}
		if totalFull > budget {
			used := 0
			selectedFrom = len(turns)
			for i := len(turns) - 1; i >= 0; i-- {
				if selectedFrom == len(turns) || used+turns[i].light <= budget {
					selectedFrom = i
					used += turns[i].light
				} else {
					break
				}
			}
			if selectedFrom > 0 {
				limited = true
			}
			remaining := budget - used
			restoring := true
			for i := len(turns) - 1; i >= selectedFrom; i-- {
				if !restoring {
					modes[i] = true
					continue
				}
				inc := turns[i].full - turns[i].light
				if inc <= remaining {
					modes[i] = false
					remaining -= inc
				} else {
					modes[i] = true
					restoring = false
				}
			}
			for i := selectedFrom; i < len(turns); i++ {
				if modes[i] && turns[i].extra {
					limited = true
				}
				if modes[i] && !turns[i].extra {
					modes[i] = false
				}
			}
		}
	}
	selected := map[string]bool{}
	for i := selectedFrom; i < len(turns); i++ {
		light := modes[i]
		for _, idx := range turns[i].idxs {
			f := prefix[idx]
			if light {
				if !f.lightKeep {
					continue
				}
				sel.entries = append(sel.entries, sideEntryPlan{fact: f, light: true})
			} else {
				sel.entries = append(sel.entries, sideEntryPlan{fact: f, light: false})
			}
			selected[f.id] = true
		}
	}
	// Preserve context edits whose target was kept; Pi applies the same
	// replacement or omission when it projects the copied session, so failed
	// retry attempts and redactions stay as the original conversation saw them.
	for _, idx := range contextEdits {
		f := prefix[idx]
		if selected[f.targetID] {
			sel.entries = append(sel.entries, sideEntryPlan{fact: f})
		}
	}
	sel.limited = limited
	sel.sanitizeCalls()
	return sel
}

// sanitizeCalls guarantees that no kept tool call lacks its result and no
// orphan result remains, even if the source session was interrupted mid-tool.
func (sel *sideSelection) sanitizeCalls() {
	resultIDs := map[string]bool{}
	for _, e := range sel.entries {
		if !e.light && e.fact.typ == "message" && e.fact.role == "toolResult" && e.fact.toolResultFor != "" {
			resultIDs[e.fact.toolResultFor] = true
		}
	}
	validCalls := map[string]bool{}
	for _, e := range sel.entries {
		if !e.light && e.fact.typ == "message" && e.fact.role == "assistant" {
			for _, id := range e.fact.toolCalls {
				if id != "" && resultIDs[id] {
					validCalls[id] = true
				}
			}
		}
	}
	out := make([]sideEntryPlan, 0, len(sel.entries))
	for _, e := range sel.entries {
		if !e.light && e.fact.typ == "message" {
			switch e.fact.role {
			case "assistant":
				missing := false
				for _, id := range e.fact.toolCalls {
					if id == "" || !validCalls[id] {
						missing = true
					}
				}
				if missing {
					e.stripCalls = true
					e.keepCalls = validCalls
					sel.limited = true
				}
			case "toolResult":
				if e.fact.toolResultFor == "" || !validCalls[e.fact.toolResultFor] {
					sel.limited = true
					continue
				}
			}
		}
		out = append(out, e)
	}
	sel.entries = out
}

func createSideAnswerDir(home, name string) (string, error) {
	if !sideAnswerDirName.MatchString(name) {
		return "", errors.New("invalid side answer directory")
	}
	dir, err := personalDir(home, true, ".local", "state", "open-habitat", "side-answers")
	if err != nil {
		return "", err
	}
	defer dir.Close()
	if err := unix.Mkdirat(int(dir.Fd()), name, 0700); err != nil {
		return "", err
	}
	sub, err := unix.Openat(int(dir.Fd()), name, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		_ = unix.Unlinkat(int(dir.Fd()), name, unix.AT_REMOVEDIR)
		return "", err
	}
	st := unix.Stat_t{}
	if err := unix.Fstat(sub, &st); err != nil || st.Uid != uint32(os.Geteuid()) || st.Mode&0077 != 0 {
		unix.Close(sub)
		return "", errors.New("unsafe side answer directory")
	}
	unix.Close(sub)
	return filepath.Join(home, ".local", "state", "open-habitat", "side-answers", name), nil
}

func removeSideAnswerDir(home, name string) error {
	if !sideAnswerDirName.MatchString(name) {
		return errors.New("invalid side answer directory")
	}
	dir, err := personalDir(home, false, ".local", "state", "open-habitat", "side-answers")
	if err != nil {
		if errors.Is(err, os.ErrNotExist) || errors.Is(err, unix.ENOENT) {
			return nil
		}
		return err
	}
	defer dir.Close()
	path := filepath.Join(home, ".local", "state", "open-habitat", "side-answers", name)
	info, err := os.Lstat(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}
	if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return errors.New("side answer path is not a directory")
	}
	if owner, ok := fileOwner(info); !ok || owner != os.Geteuid() {
		return errors.New("side answer directory owner mismatch")
	}
	return os.RemoveAll(path)
}

// cleanupStaleSideAnswers removes temporary copies left by an earlier daemon
// incarnation. Only private directories with this product's own name and owner
// are removed; nothing is followed through a symlink.
func cleanupStaleSideAnswers(home string) error {
	dir, err := personalDir(home, false, ".local", "state", "open-habitat", "side-answers")
	if err != nil {
		if errors.Is(err, os.ErrNotExist) || errors.Is(err, unix.ENOENT) {
			return nil
		}
		return err
	}
	defer dir.Close()
	dup, err := unix.Dup(int(dir.Fd()))
	if err != nil {
		return err
	}
	f := os.NewFile(uintptr(dup), "side-answers")
	defer f.Close()
	entries, err := f.ReadDir(-1)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		if !sideAnswerDirName.MatchString(entry.Name()) || entry.Type()&os.ModeSymlink != 0 || !entry.IsDir() {
			continue
		}
		info, err := os.Lstat(filepath.Join(home, ".local", "state", "open-habitat", "side-answers", entry.Name()))
		if err != nil {
			continue
		}
		if owner, ok := fileOwner(info); !ok || owner != os.Geteuid() {
			continue
		}
		_ = removeSideAnswerDir(home, entry.Name())
	}
	return nil
}

// writeSideAnswerCopy builds a fresh session file from the original, read-only.
// It keeps the active branch through the last finished assistant answer and
// records the conversation's current model and thinking level from the whole
// active branch. Entries after the last finished answer (the running turn) are
// not copied.
func writeSideAnswerCopy(srcPath, destPath, newID, cwd string, uid int) (sideCopyMeta, error) {
	var meta sideCopyMeta
	header := map[string]any{"type": "session", "version": 3, "id": newID, "timestamp": time.Now().UTC().Format(time.RFC3339Nano), "cwd": cwd}
	headerLine, _ := json.Marshal(header)
	headerLine = append(headerLine, '\n')

	// No source yet: Pi writes at the first message; an empty copy is still a
	// valid session for the side question.
	if srcPath == "" {
		f, err := os.OpenFile(destPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY|syscall.O_NOFOLLOW, 0600)
		if err != nil {
			return meta, err
		}
		_, werr := f.Write(headerLine)
		cerr := f.Close()
		if werr != nil {
			return meta, werr
		}
		return meta, cerr
	}

	src, _, ok := openNative(srcPath, uid)
	if !ok {
		return meta, errors.New("side answer source unavailable")
	}
	defer src.Close()
	var lines []sideLineFact
	byID := map[string]int{}
	headerSeen := false
	var headerCwd string
	seen := map[string]bool{}
	invalid := false
	scan := func(line []byte, start, end int64) bool {
		if !headerSeen {
			headerSeen = true
			var h nativeHeader
			if json.Unmarshal(line, &h) != nil || h.Type != "session" || h.Version != 3 || !sessionIDPattern.MatchString(h.ID) || !filepath.IsAbs(h.Cwd) {
				invalid = true
				return false
			}
			headerCwd = h.Cwd
			return true
		}
		record, _ := slimNativeLine(line)
		var tree sideSessionLine
		if json.Unmarshal(record, &tree) != nil || !entryIDPattern.MatchString(tree.ID) || seen[tree.ID] {
			invalid = true
			return false
		}
		seen[tree.ID] = true
		fact := sideLineFact{id: tree.ID, parent: tree.ParentID, start: start, end: end, typ: tree.Type, provider: tree.Provider, modelID: tree.ModelID, level: tree.ThinkingLevel}
		if tree.Message != nil {
			fact.msgProvider, fact.msgModel = tree.Message.Provider, tree.Message.Model
			if tree.Message.Role == "assistant" && (tree.Message.StopReason == "stop" || tree.Message.StopReason == "length") {
				fact.finished = true
			}
		}
		classifySideLine(&fact, &tree)
		byID[fact.id] = len(lines)
		lines = append(lines, fact)
		return true
	}
	if err := scanSideLines(src, scan); err != nil {
		if errors.Is(err, errNativeLine) {
			return meta, errSideCopyLarge
		}
		return meta, err
	}
	if invalid || !headerSeen {
		return meta, errors.New("side answer source unreadable")
	}
	if headerCwd != cwd {
		return meta, errors.New("side answer source moved")
	}

	// Follow the last entry's parent chain: only the active branch belongs to
	// this conversation.
	var active []int
	if len(lines) > 0 {
		node := lines[len(lines)-1].id
		pathSeen := map[string]bool{}
		for node != "" {
			if pathSeen[node] {
				return meta, errors.New("side answer source branch cycle")
			}
			pathSeen[node] = true
			idx, ok := byID[node]
			if !ok {
				return meta, errors.New("side answer source branch broken")
			}
			active = append(active, idx)
			p := lines[idx].parent
			if p == nil || *p == "" {
				break
			}
			node = *p
		}
		for i, j := 0, len(active)-1; i < j; i, j = i+1, j-1 {
			active[i], active[j] = active[j], active[i]
		}
	}
	cut := -1
	for i := len(active) - 1; i >= 0; i-- {
		if lines[active[i]].finished {
			cut = i
			break
		}
	}
	// Current model/level come from the whole active branch (a model change
	// made for the running turn still describes the conversation). As in the
	// recap extension, the newest model_change or assistant message decides.
	for _, idx := range active {
		l := lines[idx]
		if l.typ == "model_change" && l.provider != "" && l.modelID != "" {
			meta.provider, meta.model = l.provider, l.modelID
		}
		if l.typ == "thinking_level_change" && l.level != "" {
			meta.thinking = l.level
		}
		if l.msgProvider != "" && l.msgModel != "" && l.msgProvider != "pi-virtual" {
			meta.provider, meta.model = l.msgProvider, l.msgModel
		}
	}
	var prefix []sideLineFact
	if cut >= 0 {
		for _, idx := range active[:cut+1] {
			prefix = append(prefix, lines[idx])
		}
	}
	sel := planSideAnswerSelection(prefix)
	meta.limited = sel.limited

	dest, err := os.OpenFile(destPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY|syscall.O_NOFOLLOW, 0600)
	if err != nil {
		return meta, err
	}
	copiedBytes := int64(len(headerLine))
	if _, err := dest.Write(headerLine); err != nil {
		dest.Close()
		return meta, err
	}
	parentID := ""
	if sel.compaction != nil {
		raw, err := readSideLineAt(src, *sel.compaction)
		if err != nil {
			dest.Close()
			return meta, err
		}
		out, err := rewriteSideCompaction(raw, sel.compaction.id, parentID)
		if err != nil {
			dest.Close()
			return meta, err
		}
		if copiedBytes+int64(len(out))+1 > sideAnswerCopyLimit {
			dest.Close()
			return meta, errSideCopyLarge
		}
		if _, err := dest.Write(out); err != nil {
			dest.Close()
			return meta, err
		}
		if _, err := dest.Write([]byte{'\n'}); err != nil {
			dest.Close()
			return meta, err
		}
		copiedBytes += int64(len(out)) + 1
		parentID = sel.compaction.id
	}
	for _, e := range sel.entries {
		raw, err := readSideLineAt(src, e.fact)
		if err != nil {
			dest.Close()
			return meta, err
		}
		out, kept, err := rewriteSideEntry(raw, e, parentID)
		if err != nil {
			dest.Close()
			return meta, err
		}
		if !kept {
			continue
		}
		if copiedBytes+int64(len(out))+1 > sideAnswerCopyLimit {
			dest.Close()
			return meta, errSideCopyLarge
		}
		if _, err := dest.Write(out); err != nil {
			dest.Close()
			return meta, err
		}
		if _, err := dest.Write([]byte{'\n'}); err != nil {
			dest.Close()
			return meta, err
		}
		copiedBytes += int64(len(out)) + 1
		parentID = e.fact.id
	}
	if err := dest.Close(); err != nil {
		return meta, err
	}
	return meta, nil
}

func readSideLineAt(src *os.File, fact sideLineFact) ([]byte, error) {
	n := fact.end - fact.start
	if n <= 0 {
		return nil, errors.New("side answer source range invalid")
	}
	buf := make([]byte, n)
	if _, err := src.ReadAt(buf, fact.start); err != nil {
		return nil, err
	}
	if len(buf) > 0 && buf[len(buf)-1] == '\n' {
		buf = buf[:len(buf)-1]
	}
	if len(buf) > 0 && buf[len(buf)-1] == '\r' {
		buf = buf[:len(buf)-1]
	}
	return buf, nil
}

func sideRawParent(parent string) json.RawMessage {
	if parent == "" {
		return json.RawMessage("null")
	}
	b, _ := json.Marshal(parent)
	return b
}

func rewriteSideCompaction(raw []byte, id, parentID string) ([]byte, error) {
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(raw, &obj); err != nil {
		return nil, err
	}
	keep := map[string]json.RawMessage{}
	for _, key := range []string{"type", "id", "timestamp", "summary", "tokensBefore"} {
		if value, ok := obj[key]; ok {
			keep[key] = value
		}
	}
	keep["type"] = json.RawMessage(`"compaction"`)
	keep["id"] = sideRawParent(id)
	keep["parentId"] = sideRawParent(parentID)
	// The compaction is the root of the copied path, so firstKeptEntryId
	// pointing at itself keeps Pi from looking for an entry that was trimmed.
	keep["firstKeptEntryId"] = sideRawParent(id)
	return json.Marshal(keep)
}

func rewriteSideEntry(raw []byte, entry sideEntryPlan, parentID string) ([]byte, bool, error) {
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(raw, &obj); err != nil {
		return nil, false, err
	}
	obj["parentId"] = sideRawParent(parentID)
	rewriteContent := entry.light || entry.stripCalls
	if !rewriteContent || entry.fact.typ != "message" || entry.fact.role != "assistant" {
		out, err := json.Marshal(obj)
		return out, true, err
	}
	var msg map[string]json.RawMessage
	if err := json.Unmarshal(obj["message"], &msg); err != nil {
		return nil, false, err
	}
	content, ok := msg["content"]
	if !ok {
		return nil, false, nil
	}
	trimmed := strings.TrimSpace(string(content))
	if !strings.HasPrefix(trimmed, "[") {
		if entry.light && strings.HasPrefix(trimmed, `"`) {
			out, err := json.Marshal(obj)
			return out, true, err
		}
		return nil, false, nil
	}
	var blocks []json.RawMessage
	if err := json.Unmarshal(content, &blocks); err != nil {
		return nil, false, err
	}
	kept := make([]json.RawMessage, 0, len(blocks))
	for _, block := range blocks {
		var parsed struct {
			Type string `json:"type"`
			ID   string `json:"id"`
		}
		if json.Unmarshal(block, &parsed) != nil {
			continue
		}
		if entry.light {
			if parsed.Type == "text" {
				kept = append(kept, block)
			}
			continue
		}
		if parsed.Type == "toolCall" && (parsed.ID == "" || !entry.keepCalls[parsed.ID]) {
			continue
		}
		kept = append(kept, block)
	}
	if len(kept) == 0 {
		return nil, false, nil
	}
	contentJSON, err := json.Marshal(kept)
	if err != nil {
		return nil, false, err
	}
	msg["content"] = contentJSON
	messageJSON, err := json.Marshal(msg)
	if err != nil {
		return nil, false, err
	}
	obj["message"] = messageJSON
	out, err := json.Marshal(obj)
	return out, true, err
}

// scanSideLines reads newline-terminated records with their byte ranges; an
// unterminated tail is ignored because the original may be appending now.
func scanSideLines(r io.Reader, visit func(line []byte, start, end int64) bool) error {
	reader := bufio.NewReaderSize(r, 64<<10)
	var offset int64
	var long []byte
	var longStart int64
	for {
		chunk, err := reader.ReadSlice('\n')
		if err != nil && err != bufio.ErrBufferFull && err != io.EOF {
			return err
		}
		if len(long)+len(chunk) > maxNativeLine {
			return errNativeLine
		}
		if err == bufio.ErrBufferFull {
			if len(long) == 0 {
				longStart = offset
			}
			long = append(long, chunk...)
			offset += int64(len(chunk))
			continue
		}
		if err == io.EOF {
			return nil
		}
		line := chunk[:len(chunk)-1]
		start := offset
		if len(long) > 0 {
			line = append(long, line...)
			start = longStart
		}
		end := offset + int64(len(chunk))
		offset = end
		keep := visit(line, start, end)
		long = long[:0]
		if !keep {
			return nil
		}
	}
}

func (c *ConversationController) sideAnswerArgs(sideDir, copyPath, cwd, provider, model, thinking string, mp multiplayerLaunch) ([]string, []string, error) {
	cli := filepath.Join(filepath.Dir(c.runtime.Entry), "bundle", "cli.js")
	args := []string{cli, "--no-extensions", "--no-mcp", "--no-skills", "--no-prompt-templates", "--no-themes", "--no-context-files", "--system-prompt", "", "--append-system-prompt", "", "--tools", "read,grep,find,ls", "--no-approve"}
	env := []string{agentPath(c.home), "USER=" + c.cfg.Username, "HOME=" + c.home, "SHELL=" + terminalShell, "PI_SKIP_VERSION_CHECK=1"}
	if mp.model != "" {
		if c.fixture {
			args = append(args, "--provider", provider, "--model", model)
		} else {
			agentDir := filepath.Join(sideDir, "agent")
			if err := os.Mkdir(agentDir, 0700); err != nil {
				return nil, nil, err
			}
			ext, mpArgs, err := prepareMultiplayerPi(agentDir, c.home, cwd, mp.provider, mp.model)
			if err != nil {
				return nil, nil, err
			}
			args = append(args, ext...)
			for i := 0; i < len(mpArgs); i++ {
				if mpArgs[i] == "--session-dir" {
					i++
					continue
				}
				args = append(args, mpArgs[i])
			}
			env = append(env, "PI_CODING_AGENT_DIR="+agentDir, "OH_MULTIPLAYER_MODEL="+mp.model, "OH_MULTIPLAYER_PROVIDER="+mp.provider)
		}
	} else {
		if !c.fixture {
			bridge := filepath.Join(filepath.Dir(filepath.Dir(c.runtime.Node)), "node_modules/pi-claude-bridge/src/index.ts")
			if info, err := os.Stat(bridge); err == nil && info.Mode().IsRegular() {
				args = append(args, "--extension", bridge)
			}
			if route := modelKeysRoute(c.runtime.Node); route != "" {
				args = append(args, "--extension", route)
			}
		}
		args = append(args, "--provider", provider, "--model", model)
		if thinking != "" {
			args = append(args, "--thinking", thinking)
		}
	}
	args = append(args, "--mode", "rpc", "--session", copyPath)
	return args, env, nil
}

func launchSideAnswerPi(node string, args, env []string, cwd, sideDir string) (*piRPC, error) {
	cmd := exec.Command(node, args...)
	cmd.Dir = cwd
	cmd.Env = env
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	outR, outW, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	inR, inW, err := os.Pipe()
	if err != nil {
		outR.Close()
		outW.Close()
		return nil, err
	}
	cmd.Stdout, cmd.Stdin = outW, inR
	if err := deathsig.Start(cmd, syscall.SIGKILL); err != nil {
		outR.Close()
		outW.Close()
		inR.Close()
		inW.Close()
		return nil, err
	}
	inR.Close()
	outW.Close()
	p := &piRPC{
		processDir: sideDir,
		cmd:        cmd,
		in:         inW,
		out:        outR,
		frames:     make(chan json.RawMessage, 8),
		events:     make(chan json.RawMessage, 128),
		done:       make(chan struct{}),
		exited:     make(chan struct{}),
	}
	go func() {
		_ = cmd.Wait()
		close(p.exited)
	}()
	go p.read()
	return p, nil
}

func (c *ConversationController) runSideAnswer(ctx context.Context, sideDir, copyPath, cwd, question, provider, model, thinking string, limited bool, mp multiplayerLaunch) (string, int, string) {
	args, env, err := c.sideAnswerArgs(sideDir, copyPath, cwd, provider, model, thinking, mp)
	if err != nil {
		return "", 503, "side_answer_failed"
	}
	p, err := launchSideAnswerPi(c.runtime.Node, args, env, cwd, sideDir)
	if err != nil {
		return "", 503, "side_answer_failed"
	}
	defer func() { _ = p.close() }()

	runCtx, cancel := context.WithTimeout(ctx, sideAnswerWait)
	defer cancel()
	watchDone := make(chan struct{})
	defer close(watchDone)
	go func() {
		select {
		case <-runCtx.Done():
			p.endInput("side answer ended")
		case <-watchDone:
		}
	}()
	settled := make(chan struct{})
	eventAnswer := make(chan string, 1)
	go func() {
		var answer string
		settledClosed := false
		for {
			select {
			case frame, ok := <-p.events:
				if !ok {
					return
				}
				var e struct {
					Type    string `json:"type"`
					Message *struct {
						Role       string `json:"role"`
						StopReason string `json:"stopReason"`
						Content    []struct {
							Type string `json:"type"`
							Text string `json:"text"`
						} `json:"content"`
					} `json:"message"`
				}
				if json.Unmarshal(frame, &e) != nil {
					continue
				}
				if e.Type == "message_end" && e.Message != nil && e.Message.Role == "assistant" {
					if e.Message.StopReason == "stop" || e.Message.StopReason == "length" {
						var b strings.Builder
						for _, block := range e.Message.Content {
							if block.Type == "text" {
								b.WriteString(block.Text)
							}
						}
						if strings.TrimSpace(b.String()) != "" {
							answer = b.String()
						}
					}
				}
				if e.Type == "agent_settled" && !settledClosed {
					select {
					case eventAnswer <- answer:
					default:
					}
					close(settled)
					settledClosed = true
				}
			case <-p.done:
				select {
				case eventAnswer <- answer:
				default:
				}
				return
			}
		}
	}()

	prompt := sideAnswerPrompt(question, limited)
	accepted, err := p.request("prompt", prompt, 20*time.Second)
	if err != nil || !accepted {
		if ctx.Err() != nil {
			return "", 0, ""
		}
		return "", 503, "side_answer_failed"
	}
	select {
	case <-settled:
	case <-p.done:
	case <-runCtx.Done():
		if ctx.Err() != nil {
			return "", 0, ""
		}
		if runCtx.Err() == context.DeadlineExceeded {
			return "", 504, "side_answer_timeout"
		}
		return "", 503, "side_answer_failed"
	}
	answer, ok := lastSideAnswer(copyPath, os.Geteuid())
	if !ok || strings.TrimSpace(answer) == "" {
		select {
		case answer = <-eventAnswer:
		default:
		}
	}
	answer = strings.TrimSpace(answer)
	if answer == "" {
		return "", 503, "side_answer_failed"
	}
	if len(answer) > sideAnswerAnswerLimit {
		cut := sideAnswerAnswerLimit - len("…")
		for cut > 0 && !utf8.RuneStart(answer[cut]) {
			cut--
		}
		answer = strings.TrimSpace(answer[:cut]) + "…"
	}
	return answer, 0, ""
}

func sideAnswerPrompt(question string, limited bool) string {
	prompt := sideAnswerPromptPrefix
	if limited {
		prompt += sideAnswerOmittedNote
	}
	return prompt + question
}

// lastSideAnswer reads the newest assistant reply appended to our own copy.
// Only the copy is read; the original session file is never opened here.
func lastSideAnswer(path string, uid int) (string, bool) {
	f, _, ok := openNative(path, uid)
	if !ok {
		return "", false
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || st.Size() == 0 {
		return "", false
	}
	var answer string
	var found bool
	var failed bool
	err = reverseLines(f, st.Size(), func(line []byte) bool {
		var entry struct {
			Type    string `json:"type"`
			Message *struct {
				Role       string `json:"role"`
				StopReason string `json:"stopReason"`
				Content    []struct {
					Type string `json:"type"`
					Text string `json:"text"`
				} `json:"content"`
			} `json:"message"`
		}
		if json.Unmarshal(line, &entry) != nil || entry.Type != "message" || entry.Message == nil || entry.Message.Role != "assistant" {
			return true
		}
		if entry.Message.StopReason == "error" || entry.Message.StopReason == "aborted" {
			failed = true
			return false
		}
		if entry.Message.StopReason != "stop" && entry.Message.StopReason != "length" {
			return true
		}
		var b strings.Builder
		for _, block := range entry.Message.Content {
			if block.Type == "text" {
				b.WriteString(block.Text)
			}
		}
		if strings.TrimSpace(b.String()) != "" {
			answer, found = b.String(), true
		}
		return false
	})
	if err != nil || failed {
		return "", false
	}
	return answer, found
}
