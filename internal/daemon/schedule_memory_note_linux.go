//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"
)

type scheduleNoteRow struct {
	ID      string   `json:"id"`
	Origin  string   `json:"origin"`
	Text    string   `json:"text"`
	Sources []string `json:"sources"`
}

type scheduleMemoryNote struct {
	Revision  int                  `json:"revision"`
	Rows      []scheduleNoteRow    `json:"rows"`
	Reason    string               `json:"reason"`
	ShortTail bool                 `json:"shortTail,omitempty"`
	Limit     *scheduleMemoryLimit `json:"limit"`
}

func validScheduleNoteText(words string) bool {
	return utf8.ValidString(words) && len(words) <= 512 && strings.TrimSpace(words) != "" && !strings.ContainsRune(words, 0)
}

// Only the bounded fields understood by this version cross into the page.
// Questions, raw provider output and arbitrary extension details do not.
func parseScheduleMemoryNote(raw json.RawMessage) *scheduleMemoryNote {
	var detail struct {
		Kind    string `json:"kind"`
		Version int    `json:"schema_version"`
		scheduleMemoryNote
	}
	if json.Unmarshal(raw, &detail) != nil || detail.Kind != "oh-schedule-memory" || detail.Version != 1 ||
		detail.Revision < 1 || detail.Rows == nil || len(detail.Rows) > 128 || detail.Limit == nil {
		return nil
	}
	if !(&scheduleMemoryResult{State: "condensed", Reason: detail.Reason, Limit: detail.Limit}).valid() ||
		detail.Reason != "working_limit" && detail.Reason != "kept_less_than_three_days" && detail.Reason != "cannot_make_room_for_ordinary_run" && detail.Reason != "no_more_history" {
		return nil
	}
	seen := map[string]bool{}
	for _, row := range detail.Rows {
		if !scheduleAdmissionID.MatchString(row.ID) || seen[row.ID] || row.Origin != "owner" && row.Origin != "model" ||
			!validScheduleNoteText(row.Text) || len(row.Sources) < 1 || len(row.Sources) > 64 {
			return nil
		}
		seen[row.ID] = true
		for _, source := range row.Sources {
			if !entryIDPattern.MatchString(source) {
				return nil
			}
		}
	}
	return &detail.scheduleMemoryNote
}

func (c *ConversationController) scheduleNoteAt(id, key string) *scheduleMemoryNote {
	source, err := c.noticeSource(id)
	if err != nil || source == nil {
		return nil
	}
	loaded := readNativeWindowSettled(source.path, c.cfg.UID, "", 1, key)
	if loaded.state != "readable" || loaded.cutOff || loaded.id != id || loaded.cwd != source.cwd || loaded.lastCompaction != key || len(loaded.entries) != 1 {
		return nil
	}
	return loaded.entries[0].scheduleMemory
}

// One owner mutation under the same idle admission as compaction and sends.
// The native writer checks the base again; no read at the HTTP edge is a lock.
func (c *ConversationController) reviseScheduleNote(w http.ResponseWriter, r *http.Request, id string) {
	if !c.scheduleContinuationEnabled() {
		snapshotError(w, 409, "experiment_off")
		return
	}
	var body struct {
		Base string          `json:"base_checkpoint"`
		Row  string          `json:"row"`
		Text json.RawMessage `json:"text"`
	}
	var words *string
	if decodeControl(r, &body, 4096) != nil || !entryIDPattern.MatchString(body.Base) || !scheduleAdmissionID.MatchString(body.Row) ||
		json.Unmarshal(body.Text, &words) != nil || words != nil && !validScheduleNoteText(*words) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(50 * time.Second))
	prior := c.scheduleNoteAt(id, body.Base)
	if prior == nil {
		snapshotError(w, 409, "stale_checkpoint")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if c.closed || c.continuedVisibilityLocked(id) != "" {
		c.mu.Unlock()
		snapshotError(w, 409, "control_unavailable")
		return
	}
	if s == nil || !liveChild(s) {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if !c.continuedIdleLocked(s) {
		c.mu.Unlock()
		snapshotError(w, 409, "turn_running")
		return
	}
	// Keep invitation publication and person sends behind the same lease
	// as an automatic cut. This lease has no model scope or scheduled input.
	lease := &continuedScheduleLease{done: make(chan struct{})}
	s.scheduleLease, s.compacting = lease, true
	c.pauseRecap(s)
	c.mu.Unlock()
	finish := func() {
		c.mu.Lock()
		s.compacting = false
		c.mu.Unlock()
		c.finishContinuedRelease(s, lease)
		c.mu.Lock()
		if c.sessions[id] == s && s.settled && recapIdle(s) {
			c.scheduleAutomaticRecap(s)
		}
		c.mu.Unlock()
	}
	fenced := false
	defer func() {
		if !fenced || !liveChild(s) {
			finish()
		} else {
			go func() {
				select {
				case <-s.rpc.exited:
					finish()
				case <-c.life.Done():
				}
			}()
		}
	}()

	// A detach or lost receipt must never make this write eligible for replay.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 8*time.Second)
	defer cancel()
	var reply struct {
		State      string `json:"state"`
		Checkpoint string `json:"checkpoint"`
	}
	err := s.rpc.processRequest(ctx, map[string]any{"op": "schedule_memory_revise", "session_id": id,
		"generation": s.rpc.processGeneration, "base": body.Base,
		"change": map[string]any{"id": body.Row, "text": words}}, &reply)
	if err == nil {
		switch reply.State {
		case "stale_checkpoint", "busy", "invalid_revision", "note_too_large", "writer_unavailable":
			snapshotError(w, 409, reply.State)
			return
		case "revised":
			if entryIDPattern.MatchString(reply.Checkpoint) && reply.Checkpoint != body.Base {
				saved := c.scheduleNoteAt(id, reply.Checkpoint)
				if saved != nil && saved.Revision == prior.Revision+1 {
					historyJSON(w, map[string]any{"schema_version": 1, "checkpoint": reply.Checkpoint})
					return
				}
			}
		}
	}
	// The companion may still be appending. Fence it before releasing owner
	// admission; the next read says which native note actually survived.
	fenced = true
	_ = s.rpc.close()
	snapshotError(w, 503, "control_uncertain")
}
