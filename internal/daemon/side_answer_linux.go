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
	sideAnswerWait             = 60 * time.Second
)

const sideAnswerPromptPrefix = "Answer this side question about the work so far. You can read files in the workspace, but you cannot change anything. This is not a new conversation and nothing you say is added to it.\n\n"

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

	answer, status, code := c.runSideAnswer(r.Context(), sideDir, copyPath, cwd, question, provider, model, thinking, mp)
	if status != 0 {
		if r.Context().Err() != nil {
			return // the browser went away; it needs no reply
		}
		snapshotError(w, status, code)
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "agent_id": "pi:" + id, "answer": answer})
}

var errSideCopyLarge = errors.New("side answer copy over bound")

type sideCopyMeta struct {
	provider, model, thinking string
}

type sideLineFact struct {
	id          string
	parent      *string
	start, end  int64
	finished    bool
	typ         string
	provider    string
	modelID     string
	level       string
	msgProvider string
	msgModel    string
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
	var copyBytes int64 = int64(len(headerLine))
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
		var tree struct {
			ID            string  `json:"id"`
			Type          string  `json:"type"`
			ParentID      *string `json:"parentId"`
			Provider      string  `json:"provider"`
			ModelID       string  `json:"modelId"`
			ThinkingLevel string  `json:"thinkingLevel"`
			Message       *struct {
				Role       string `json:"role"`
				Provider   string `json:"provider"`
				Model      string `json:"model"`
				StopReason string `json:"stopReason"`
			} `json:"message"`
		}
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
			copyBytes += lines[idx].end - lines[idx].start
		}
	}
	if copyBytes > sideAnswerCopyLimit {
		return meta, errSideCopyLarge
	}
	dest, err := os.OpenFile(destPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY|syscall.O_NOFOLLOW, 0600)
	if err != nil {
		return meta, err
	}
	if _, err := dest.Write(headerLine); err != nil {
		dest.Close()
		return meta, err
	}
	for _, l := range prefix {
		n := l.end - l.start
		if _, err := io.Copy(dest, io.NewSectionReader(src, l.start, n)); err != nil {
			dest.Close()
			return meta, err
		}
	}
	if err := dest.Close(); err != nil {
		return meta, err
	}
	return meta, nil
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
	args := []string{cli, "--no-extensions", "--no-mcp", "--no-skills", "--no-prompt-templates", "--no-themes", "--tools", "read,grep,find,ls", "--no-approve"}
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

func (c *ConversationController) runSideAnswer(ctx context.Context, sideDir, copyPath, cwd, question, provider, model, thinking string, mp multiplayerLaunch) (string, int, string) {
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

	prompt := sideAnswerPromptPrefix + question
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
