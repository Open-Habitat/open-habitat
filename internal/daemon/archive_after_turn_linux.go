//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

const archiveAfterTurnField = "archive_after_turn"
const archiveAfterTurnHeader = "X-Open-Habitat-Archive-After-Turn"

// The annotation carries only a receipt. A restart cannot re-prove that a
// saved reply belongs to the requesting turn, so a pending receipt with no
// live request is shown as interrupted rather than replayed.
type afterTurnArchive struct {
	Key     string `json:"key"`
	Problem string `json:"problem,omitempty"`
}

type turnArchive struct {
	key       string
	turn      uint64
	cancelled bool
	finishing bool
}

func readAfterTurnArchive(state workspaceVisibility, id string) afterTurnArchive {
	var fields map[string]json.RawMessage
	var out afterTurnArchive
	_ = json.Unmarshal(state.Conversations[id], &fields)
	_ = json.Unmarshal(fields[archiveAfterTurnField], &out)
	return out
}

func (c *ConversationController) afterTurnArchiveProblem(id string, record afterTurnArchive) string {
	if !sessionIDPattern.MatchString(record.Key) {
		return ""
	}
	switch record.Problem {
	case "":
	case "question", "agreement", "wake", "unverified", "stop", "commit", "busy", "reply":
		return record.Problem
	default:
		return "failed"
	}
	if c != nil {
		c.mu.Lock()
		defer c.mu.Unlock()
		if s := c.sessions[strings.TrimPrefix(id, "pi:")]; s != nil && s.turnArchive != nil && s.turnArchive.key == record.Key && (liveChild(s) || s.turnArchive.finishing) {
			return ""
		}
	}
	return "interrupted"
}

// Called with c.mu. Once a later input or dialog has been admitted, even
// removing it from the queue cannot revive the old request.
func (s *conversation) cancelTurnArchive() {
	s.archiveActivity++
	if s.turnArchive != nil {
		s.turnArchive.cancelled = true
	}
}

func (c *ConversationController) agentArchiveAfterTurn(w http.ResponseWriter, r *http.Request, id string) {
	q, bad := parseAgentConversation(r)
	var in struct {
		Archived bool `json:"archived"`
	}
	if bad || !q.current || q.id != "pi:"+id || decodeControl(r, &in, 256) != nil || !in.Archived {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(60 * time.Second))
	allowed := func(s *conversation) bool {
		return !c.closed && !c.archivingLocked(id) && s != nil && liveChild(s) && s.rpc.processGeneration == q.generation && s.workspace == q.workspace && s.runActive && !s.aborting && !s.scheduledModel && !s.recapOnly && s.scheduleLease == nil
	}
	c.mu.Lock()
	s := c.sessions[id]
	if !allowed(s) {
		c.mu.Unlock()
		snapshotError(w, 409, "current_context_stale")
		return
	}
	turn, activity, path := s.turnGeneration, s.archiveActivity, s.historyPath
	c.mu.Unlock()

	if !c.checkTurnArchiveWork(r.Context(), w, s) {
		return
	}
	if path == "" {
		path, _ = c.rewindSessionPath(id)
	}
	if !c.checkTurnArchiveQuestions(w, path) {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.sessions[id] != s || !allowed(s) || s.turnGeneration != turn || s.archiveActivity != activity {
		snapshotError(w, 409, "current_context_stale")
		return
	}
	if s.questionID != "" || len(s.queuedQuestions) != 0 {
		writeArchiveRefusal(w, 409, "archive_question_open", "A question or permission is waiting for the person; no archive was scheduled.", nil)
		return
	}
	if s.state != "accepted" || len(s.held)+len(s.guestHeld)+len(s.queueSteering)+len(s.queueFollowUp) != 0 || s.waking || s.compacting || s.reloading || s.rewinding || s.bash.active() || s.handoff != nil && s.handoff.starting {
		writeArchiveRefusal(w, 409, "archive_new_work", "The conversation already has another message or action waiting; no archive was scheduled.", nil)
		return
	}
	if request := s.turnArchive; request != nil && !request.cancelled && request.turn == turn {
		historyJSON(w, map[string]any{"schema_version": 1, "agent_id": q.id, "archive": "after_turn"})
		return
	}
	key, ok := uuid()
	if !ok {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	state, err := loadVisibility(c.home)
	if archiveFact(state, err, q.id) != "active" {
		snapshotError(w, 409, "archive_stale")
		return
	}
	// Close the same race with wake creation here as at the archive commit.
	wakesLock.Lock()
	defer wakesLock.Unlock()
	if !c.checkTurnArchiveWakes(w, id) {
		return
	}
	raw, _ := json.Marshal(afterTurnArchive{Key: key})
	if putHandoffField(state, id, archiveAfterTurnField, raw) != nil || saveVisibility(c.home, state) != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	s.turnArchive = &turnArchive{key: key, turn: turn}
	c.invalidateLocked(s)
	historyJSON(w, map[string]any{"schema_version": 1, "agent_id": q.id, "archive": "after_turn"})
}

func (c *ConversationController) checkTurnArchiveWork(ctx context.Context, w http.ResponseWriter, s *conversation) bool {
	workers := c.readArchiveWorkerInventory(ctx, s.id, false)
	processes, processOK := listArchiveProcesses(ctx, s.rpc)
	participants, sharingOK := c.readArchiveParticipants("pi:" + s.id)
	details := map[string]any{}
	if len(workers.live) > 0 {
		details["workers"] = workers.live
	}
	if len(processes.work) > 0 {
		details["processes"] = cleanedProcessWire(archiveRecordsWire(processes.work), false)
	}
	if len(participants) > 0 {
		details["participants"] = participants
	}
	wakes, err := readWakes(c.home)
	if pending := snapshotWakes(wakes, "pi:"+s.id); len(pending) > 0 {
		details["wakes"] = pending
	}
	code := ""
	switch {
	case !processOK:
		code = "process_state_unknown"
	case !workers.known:
		code = "worker_state_unknown"
	case !sharingOK || err != nil:
		code = "archive_state_unknown"
	case len(processes.work) > 0:
		code = "process_stop_required"
	case len(workers.live) > 0:
		code = "worker_stop_required"
	case len(participants) > 0:
		code = "sharing_end_required"
	case details["wakes"] != nil:
		code = "archive_wake_pending"
	}
	if code != "" {
		writeArchiveRefusal(w, 409, code, "Archiving now would put away work or a wake that needs the person's agreement, or its state could not be verified; no archive was scheduled.", details)
	}
	return code == ""
}

// Caller holds wakesLock through the state write, so a concurrently created
// wake either blocks the archive or sees the resulting archived annotation.
func (c *ConversationController) checkTurnArchiveWakes(w http.ResponseWriter, id string) bool {
	wakes, err := readWakes(c.home)
	if err != nil {
		writeArchiveRefusal(w, 409, "archive_state_unknown", "The wakes could not be read; nothing was archived or scheduled.", nil)
		return false
	}
	if pending := snapshotWakes(wakes, "pi:"+id); len(pending) > 0 {
		writeArchiveRefusal(w, 409, "archive_wake_pending", "A pending wake needs the person's agreement before archiving.", map[string]any{"wakes": pending})
		return false
	}
	return true
}

func (c *ConversationController) checkTurnArchiveQuestions(w http.ResponseWriter, path string) bool {
	branch, ok := scanBranchFile(path, c.cfg.UID)
	if !ok || hasOpenQuestion(branch.questions) {
		writeArchiveRefusal(w, 409, "archive_question_open", "There is an open question or the conversation's questions could not be checked; the conversation stays open.", nil)
		return false
	}
	return true
}

func (c *ConversationController) finishTurnArchive(s *conversation, request *turnArchive, replyKey string, unfinished bool) {
	saved := replyKey != "" && !unfinished
	var reply agentReply
	reply.header = http.Header{}
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	if saved {
		sessions, err := nativeSessions(c.nativeCfg())
		if err == nil {
			for _, native := range sessions {
				if native.id == s.id && native.cwd == s.cwd && native.state == "readable" {
					c.archiveInput(ctx, &reply, s.id, archiveRequest{WorkspaceID: s.workspace, Archived: true, PreviousArchive: "active", ObservationToken: archiveObservation(native), afterTurn: request, replyKey: replyKey})
					break
				}
			}
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	state, err := loadVisibility(c.home)
	if s.turnArchive == request {
		s.turnArchive = nil
	}
	id := "pi:" + s.id
	if err == nil && readAfterTurnArchive(state, id).Key == request.key {
		var raw json.RawMessage
		if !request.cancelled {
			var refusal struct {
				Error struct {
					Code string `json:"code"`
				} `json:"error"`
			}
			_ = json.Unmarshal(reply.body.Bytes(), &refusal)
			problem := "failed"
			switch refusal.Error.Code {
			case "archive_question_open":
				problem = "question"
			case "archive_reply_unsaved", "no_native_history", "history_damaged":
				problem = "reply"
			case "process_stop_required", "worker_stop_required", "sharing_end_required":
				problem = "agreement"
			case "archive_wake_pending":
				problem = "wake"
			case "archive_state_unknown", "process_state_unknown", "worker_state_unknown", "native_source_unavailable", "control_uncertain", "archive_stale":
				problem = "unverified"
			case "archive_pi_stop_failed", "archive_process_stop_failed":
				problem = "stop"
			case "archive_commit_failed":
				problem = "commit"
			case "writer_conflict", "archive_in_progress", "workspace_archive_running", "handoff_in_progress":
				problem = "busy"
			}
			if reply.status == 0 {
				problem = "unverified" // the native file could not be rediscovered
			}
			if !saved {
				problem = "reply"
			}
			raw, _ = json.Marshal(afterTurnArchive{Key: request.key, Problem: problem})
		}
		if putHandoffField(state, s.id, archiveAfterTurnField, raw) == nil {
			_ = saveVisibility(c.home, state) // on failure the durable pending notice remains visible
		}
	}
	c.invalidateLocked(s)
}
