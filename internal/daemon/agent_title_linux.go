//go:build linux

package daemon

import (
	"context"
	_ "embed"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

const AgentTitlePath = "/agent/v1/title"
const AgentTitlesFeature = "agent-titles"
const nativeTitleCommandPrefix = "oh-title-"

//go:embed title-extension.mjs
var titleExtension string

// A settings write cancels outstanding legacy generation, including work
// that would otherwise finish after a quick on/off cycle. preferencesLock
// also orders the setting change against the final native name write.
var generatedTitleJobs = map[string]map[context.Context]context.CancelFunc{}

func titleExperiment(home string) (bool, error) {
	p, err := readPreferences(home)
	return p.Experimental[AgentTitlesFeature], err
}

func legacyTitlesEnabled(home string) bool {
	on, err := titleExperiment(home)
	return err == nil && !on
}

func beginGeneratedTitle(home string) (context.Context, func(), bool) {
	preferencesLock.Lock()
	defer preferencesLock.Unlock()
	if !legacyTitlesEnabled(home) {
		return nil, nil, false
	}
	ctx, cancel := context.WithCancel(context.Background())
	if generatedTitleJobs[home] == nil {
		generatedTitleJobs[home] = map[context.Context]context.CancelFunc{}
	}
	generatedTitleJobs[home][ctx] = cancel
	return ctx, func() {
		cancel()
		preferencesLock.Lock()
		jobs := generatedTitleJobs[home]
		delete(jobs, ctx)
		if len(jobs) == 0 {
			delete(generatedTitleJobs, home)
		}
		preferencesLock.Unlock()
	}, true
}

// Called under preferencesLock when enablement may have reached disk.
func cancelGeneratedTitles(home string) {
	for _, cancel := range generatedTitleJobs[home] {
		cancel()
	}
}

type nativeTitleOutcome struct {
	Nonce   string `json:"nonce"`
	Outcome string `json:"outcome"`
	Title   string `json:"title"`
	NameID  string `json:"name_id"`
}

func (p *piRPC) noteTitleOutcome(frame json.RawMessage) bool {
	var request struct {
		Method  string `json:"method"`
		Message string `json:"message"`
	}
	if json.Unmarshal(frame, &request) != nil || request.Method != "notify" || !strings.HasPrefix(request.Message, "oh-title:") {
		return false
	}
	var note nativeTitleOutcome
	if len(request.Message) <= 64<<10 && json.Unmarshal([]byte(strings.TrimPrefix(request.Message, "oh-title:")), &note) == nil {
		p.recapMu.Lock()
		p.titleNote = note
		p.recapMu.Unlock()
	}
	return true
}

// Caller serializes naming through nameMu. A native command can run during
// streaming; it is not a user message and cannot call a model. A deadline in
// the command prevents a timed-out request from writing later.
func (p *piRPC) writeTitle(id, name, mode, key, expected string) nativeTitleOutcome {
	nonce, ok := uuid()
	if !ok || p.titleCommand == "" {
		return nativeTitleOutcome{}
	}
	commands, err := p.requestQueue("get_commands", "", 4*time.Second)
	if err != nil || !commands.Accepted || !hasExtensionCommand(commands.Commands, p.titleCommand) {
		return nativeTitleOutcome{}
	}
	deadline := time.Now().Add(4 * time.Second)
	args, _ := json.Marshal(map[string]any{"session": id, "title": name, "mode": mode, "key": key, "nonce": nonce, "deadline": deadline.UnixMilli(), "expected": expected})
	reply, err := p.requestQueue("prompt", "/"+p.titleCommand+" "+string(args), time.Until(deadline))
	if err != nil || !reply.Accepted || !reply.Handled {
		return nativeTitleOutcome{}
	}
	p.recapMu.Lock()
	defer p.recapMu.Unlock()
	if p.titleNote.Nonce != nonce {
		return nativeTitleOutcome{}
	}
	return p.titleNote
}

func (c *ConversationController) agentTitleSet(w http.ResponseWriter, r *http.Request) {
	q, bad := parseAgentConversation(r)
	var body struct {
		Title string `json:"title"`
		Key   string `json:"idempotency_key"`
	}
	if bad || !q.current || decodeControl(r, &body, 2048) != nil || !validTitle(body.Title) || !attachmentID.MatchString(body.Key) {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(20 * time.Second))
	id := strings.TrimPrefix(q.id, "pi:")
	c.nameMu.Lock()
	defer c.nameMu.Unlock()
	preferencesLock.Lock()
	defer preferencesLock.Unlock()

	c.mu.Lock()
	s := c.sessions[id]
	if c.closed || s == nil || s.dead || !liveChild(s) || s.rpc.closing.Load() || s.rpc.overflow.Load() || s.rpc.processGeneration != q.generation || s.workspace != q.workspace || s.state == "starting" || s.state == "stopping" {
		c.mu.Unlock()
		snapshotError(w, 409, "current_context_stale")
		return
	}
	excluded := s.scheduledModel || s.recapOnly || s.pendingName != ""
	path := s.historyPath
	c.mu.Unlock()
	on, err := titleExperiment(c.home)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if !on || excluded {
		snapshotError(w, 409, "title_unavailable")
		return
	}
	if path != "" {
		entry, _ := firstNativeUser(readNativeHeader(path, c.cfg.UID), c.cfg.UID)
		if _, scheduled := receivedScheduledRun(entry.Message); scheduled {
			snapshotError(w, 409, "title_unavailable")
			return
		}
	}
	out := s.rpc.writeTitle(id, body.Title, "agent", body.Key, "")
	by := "agent"
	switch out.Outcome {
	case "set":
		if out.Title != body.Title {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		if c.journal != nil {
			c.journal.appendInvalidation(q.id)
		}
	case "title_given":
		by = "person"
	case "idempotency_conflict":
		snapshotError(w, 409, "idempotency_conflict")
		return
	default:
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "title": out.Title, "outcome": out.Outcome, "set_by": by, "idempotency_key": body.Key})
}
