//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"strings"
	"time"
)

const scheduleChangeType = "oh-schedule-change"

type scheduleChangeRecord struct {
	ID   string             `json:"id"`
	Fact scheduleChangeFact `json:"fact"`
}

func nativeScheduleChange(e nativeEntry) (scheduleChangeRecord, bool) {
	var v struct {
		CustomType string               `json:"customType"`
		Data       scheduleChangeRecord `json:"data"`
	}
	if e.Type != "custom" || json.Unmarshal(e.Raw, &v) != nil || v.CustomType != scheduleChangeType || !sessionIDPattern.MatchString(v.Data.ID) {
		return scheduleChangeRecord{}, false
	}
	f := v.Data.Fact
	switch f.Action {
	case "created", "updated", "paused", "resumed", "deleted":
	default:
		return scheduleChangeRecord{}, false
	}
	k := cadence{Every: f.Every, On: f.On, Day: f.Day, Time: f.Time, Zone: f.Zone}
	return v.Data, scheduleIDPattern.MatchString(f.ScheduleID) && validScheduleName(f.Name) && idPattern.MatchString(f.WorkspaceID) && k.valid() && (f.NextRunAt == "" || validStamp(f.NextRunAt))
}

// The schedule is already committed. A failed history append must not turn
// that success into a retryable mutation failure. Report the two outcomes
// separately, and never retry a native write whose acknowledgement was lost.
func (c *ConversationController) recordScheduleChange(parent context.Context, q agentConversationQuery, reply map[string]any) bool {
	if c.staleLaunch(q) {
		return false
	}
	id := strings.TrimPrefix(q.id, "pi:")
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil || s.dead || s.rpc == nil {
		c.mu.Unlock()
		return false
	}
	rpc := s.rpc
	c.mu.Unlock()
	source, err := c.noticeSource(id)
	if err != nil || source == nil {
		return false
	}
	raw, err := json.Marshal(reply["schedule"])
	if err != nil {
		return false
	}
	var f scheduleChangeFact
	if json.Unmarshal(raw, &f) != nil {
		return false
	}
	var target struct {
		ID string `json:"id"`
	}
	if json.Unmarshal(raw, &target) != nil {
		return false
	}
	f.ScheduleID = target.ID
	f.Action, _ = reply["action"].(string)
	key, ok := uuid()
	if !ok {
		return false
	}
	record := scheduleChangeRecord{ID: key, Fact: f}
	ctx, cancel := context.WithTimeout(parent, 3*time.Second)
	defer cancel()
	var outcome struct {
		Written bool `json:"written"`
	}
	_ = rpc.processRequest(ctx, map[string]any{"op": "schedule_change", "change": record, "session_id": id, "generation": q.generation}, &outcome)
	// Only the native file, not Pi's in-memory branch, proves persistence.
	recorded := scheduleChangeRecorded(source.path, c.cfg.UID, key)
	if recorded && c.journal != nil {
		c.journal.appendInvalidation(q.id)
	}
	return recorded
}

// The entry was just appended. Walk only the recent active branch and stop
// at its unique ID, rather than projecting a conversation's entire screenshot
// history on the already-committed mutation's reply path. A moving or excessively
// advanced tail is unverified, never a reason to repeat the write.
func scheduleChangeRecorded(path string, uid int, key string) bool {
	for attempt := 0; attempt < 2; attempt++ {
		if scheduleChangeRecordedOnce(path, uid, key) {
			return true
		}
	}
	return false
}

func scheduleChangeRecordedOnce(path string, uid int, key string) bool {
	f, _, ok := openNative(path, uid)
	if !ok {
		return false
	}
	defer f.Close()
	before, err := stampOfFile(f)
	if err != nil {
		return false
	}
	target, found, scanned := "", false, 0
	err = reverseLines(f, int64(before.size), func(line []byte) bool {
		scanned++
		if scanned > 64 {
			return false
		}
		var e nativeEntry
		if json.Unmarshal(line, &e) != nil || !entryIDPattern.MatchString(e.ID) {
			return false
		}
		if scanned == 1 {
			target = e.ID
		}
		if e.ID != target {
			return true
		}
		e.Raw = line
		if record, ok := nativeScheduleChange(e); ok && record.ID == key {
			found = true
			return false
		}
		if e.ParentID == nil {
			return false
		}
		target = *e.ParentID
		return true
	})
	return err == nil && found && nativeStill(path, before)
}
