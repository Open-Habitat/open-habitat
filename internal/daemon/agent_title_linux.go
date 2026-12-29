//go:build linux

package daemon

import (
	_ "embed"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

const AgentTitlePath = "/agent/v1/title"
const nativeTitleCommandPrefix = "oh-title-"

//go:embed title-extension.mjs
var titleExtension string

type nativeTitleOutcome struct {
	Nonce   string `json:"nonce"`
	Outcome string `json:"outcome"`
	Title   string `json:"title"`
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
func (p *piRPC) writeTitle(id, name, mode, key string) nativeTitleOutcome {
	nonce, ok := uuid()
	if !ok || p.titleCommand == "" {
		return nativeTitleOutcome{}
	}
	commands, err := p.requestQueue("get_commands", "", 4*time.Second)
	if err != nil || !commands.Accepted || !hasExtensionCommand(commands.Commands, p.titleCommand) {
		return nativeTitleOutcome{}
	}
	deadline := time.Now().Add(4 * time.Second)
	args, _ := json.Marshal(map[string]any{"session": id, "title": name, "mode": mode, "key": key, "nonce": nonce, "deadline": deadline.UnixMilli()})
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

	c.mu.Lock()
	if problem := c.subscriptionConversationFeature(id); problem != "" {
		c.mu.Unlock()
		subscriptionProblem(w, problem)
		return
	}
	s := c.sessions[id]
	if c.closed || s == nil || s.dead || !liveChild(s) || s.rpc.closing.Load() || s.rpc.overflow.Load() || s.rpc.processGeneration != q.generation || s.workspace != q.workspace || s.state == "starting" || s.state == "stopping" {
		c.mu.Unlock()
		snapshotError(w, 409, "current_context_stale")
		return
	}
	excluded := s.scheduledModel || s.recapOnly || s.pendingName != ""
	path := s.historyPath
	c.mu.Unlock()
	if excluded {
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
	out := s.rpc.writeTitle(id, body.Title, "agent", body.Key)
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
