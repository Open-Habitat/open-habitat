//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"io"
	"strings"
	"time"
)

const scheduleContextTooLarge = "smaller_loadout_or_larger_window"

type scheduleMemoryResult struct {
	State        string               `json:"state"`
	Reason       string               `json:"reason,omitempty"`
	Limit        *scheduleMemoryLimit `json:"limit,omitempty"`
	ShortTail    bool                 `json:"shortTail,omitempty"`
	Checkpoint   string               `json:"checkpoint,omitempty"`
	Model        string               `json:"model,omitempty"`
	Usage        *scheduleMemoryUsage `json:"usage,omitempty"`
	Before       int                  `json:"before,omitempty"`
	After        int                  `json:"after,omitempty"`
	History      int                  `json:"history,omitempty"`
	WorkingLimit int                  `json:"workingLimit,omitempty"`
	Growth       *int                 `json:"growth,omitempty"`
	Leaf         string               `json:"leaf,omitempty"`
	MayStart     bool                 `json:"mayStart,omitempty"`
	Remedy       string               `json:"remedy,omitempty"`
}

type scheduleMemoryLimit struct {
	Kind  string `json:"kind"`
	Route string `json:"route,omitempty"`
}

type scheduleMemoryUsage struct {
	Input       int `json:"input"`
	Output      int `json:"output"`
	CacheRead   int `json:"cacheRead"`
	CacheWrite  int `json:"cacheWrite"`
	TotalTokens int `json:"totalTokens"`
	Cost        struct {
		Input      float64 `json:"input"`
		Output     float64 `json:"output"`
		CacheRead  float64 `json:"cacheRead"`
		CacheWrite float64 `json:"cacheWrite"`
		Total      float64 `json:"total"`
	} `json:"cost"`
}

func (m scheduleMemoryResult) valid() bool {
	switch m.State {
	case "preparing", "condensed", "unchanged", "note_failed", "writer_uncertain", "writer_unavailable", "superseded", "busy", "route_changed":
	default:
		return false
	}
	switch m.Reason {
	case "", "working_limit", "kept_less_than_three_days", "cannot_make_room_for_ordinary_run", "no_more_history", "loadout_alone_exceeds_window", "note_input_too_large", "provider", "invalid_note", "note_too_large":
	default:
		return false
	}
	if m.Limit != nil {
		switch m.Limit.Kind {
		case "route_headroom", "run_forecast":
			if !scheduleModel.MatchString(m.Limit.Route) {
				return false
			}
		case "cost":
			if m.Limit.Route != "" {
				return false
			}
		default:
			return false
		}
	}
	if m.MayStart && (m.Leaf == "" || m.Limit == nil || m.State != "condensed" && m.State != "unchanged" && m.State != "note_failed") {
		return false
	}
	return (m.Leaf == "" || entryIDPattern.MatchString(m.Leaf)) && (m.Checkpoint == "" || entryIDPattern.MatchString(m.Checkpoint)) &&
		(m.Model == "" || scheduleModel.MatchString(m.Model)) && (m.Remedy == "" || m.Remedy == scheduleContextTooLarge) &&
		m.Before >= 0 && m.After >= 0 && m.History >= 0 && (m.Growth == nil || *m.Growth >= 0)
}

type scheduleMemorySample struct {
	Loadout *int `json:"loadout,omitempty"`
	Growth  *int `json:"growth,omitempty"`
}

func (m scheduleMemorySample) valid() bool {
	return (m.Loadout != nil || m.Growth != nil) && (m.Loadout == nil || *m.Loadout >= 0) && (m.Growth == nil || *m.Growth >= 0)
}

func scheduleMemoryMeasurements(s schedule, r scheduleRun) ([]int, int) {
	growth := []int{}
	loadout := 0
	for _, prior := range s.Runs {
		if prior.N >= r.N || prior.Admission == nil || prior.State != "done" && prior.State != "asks" {
			continue
		}
		if sample := prior.Admission.latest().MemorySample; sample != nil {
			if sample.Growth != nil {
				growth = append(growth, *sample.Growth)
			}
			if sample.Loadout != nil {
				loadout = *sample.Loadout
			}
		}
	}
	if len(growth) > 5 {
		growth = growth[len(growth)-5:]
	}
	return growth, loadout
}

// A preparation has its own durable write boundary, before the native send
// intent. After a lost receipt we never call the note provider again for this
// attempt. A positively identified native checkpoint can still explain what
// was saved, but it does not prove that the writer remains safe to send to.
func (c *ConversationController) prepareContinuedSchedule(ctx context.Context, s schedule, r *scheduleRun, live *conversation, choice scheduleModelChoice, prompt string) string {
	var other *scheduleModelChoice
	if len(r.Admission.Attempts) == 1 {
		if fallback, code, _ := c.checkScheduleFallback(ctx, s.WorkspaceID, choice.pair(), s.FallbackModel, s.FallbackThinking); code == "" {
			other = &fallback
		}
	} else if r.Model != nil && *r.Model != "" && *r.Model != choice.pair() {
		if primary, code, _ := c.checkScheduleModel(ctx, s.WorkspaceID, *r.Model, s.Thinking); code == "" {
			other = &primary
		}
	}
	if !c.changeScheduleAttempt(s, *r, func(current *scheduleRun) bool {
		a := current.Admission.latest()
		if a.DispatchAt != "" || a.Memory != nil || current.AgentID != "" && current.AgentID != r.AgentID {
			return false
		}
		current.AgentID = r.AgentID
		a.Memory = &scheduleMemoryResult{State: "preparing"}
		return true
	}, len(r.Admission.Attempts) == 1) {
		return "preparation_not_reserved"
	}
	result := scheduleMemoryResult{State: "writer_uncertain"}
	growth, loadout := scheduleMemoryMeasurements(s, *r)
	payload := map[string]any{"op": "schedule_memory_prepare", "session_id": live.id, "generation": live.rpc.processGeneration,
		"admission": s.nativeAdmission(*r), "prompt": prompt, "provider": choice.Provider, "model": choice.Model,
		"zone": s.Zone, "now": c.wakeNow().UnixMilli(), "growth_samples": growth, "prior_loadout": loadout}
	if other != nil {
		payload["other_route"] = map[string]string{"provider": other.Provider, "model": other.Model}
	}
	ask, cancel := context.WithTimeout(ctx, 100*time.Second)
	var reply scheduleMemoryResult
	err := live.rpc.processRequest(ask, payload, &reply)
	cancel()
	if err == nil && reply.valid() && reply.State != "preparing" {
		result = reply
	}
	if result.State == "writer_uncertain" {
		_ = live.rpc.close()
		if !liveChild(live) && len(r.Admission.Attempts) == 1 {
			if saved := c.reconcileScheduleCheckpoint(live.id, r.Admission.ID); saved != nil {
				if result.Usage != nil {
					saved.Usage = result.Usage
				}
				result = *saved
			}
		}
	}
	if !c.changeScheduleAttempt(s, *r, func(current *scheduleRun) bool {
		a := current.Admission.latest()
		if a.DispatchAt != "" || current.AgentID != r.AgentID {
			return false
		}
		a.Memory = &result
		return true
	}) {
		return "start_unavailable"
	}
	r.Admission.latest().Memory = &result
	if result.MayStart {
		return ""
	}
	if result.Remedy == scheduleContextTooLarge {
		return scheduleContextTooLarge
	}
	return "start_unavailable"
}

func (c *ConversationController) reconcileScheduleCheckpoint(id, admission string) *scheduleMemoryResult {
	source, err := c.noticeSource(id)
	if err != nil || source == nil {
		return nil
	}
	var result *scheduleMemoryResult
	complete := false
	_, stable := readNativeStream(source.path, c.cfg.UID, func(in io.Reader) {
		tail, err := eachNativeLine(in, func(line []byte) bool {
			var e struct {
				ID      string `json:"id"`
				Type    string `json:"type"`
				Details struct {
					Kind       string               `json:"kind"`
					Version    int                  `json:"schema_version"`
					Occurrence string               `json:"occurrence"`
					Model      string               `json:"writer"`
					Reason     string               `json:"reason"`
					ShortTail  bool                 `json:"shortTail"`
					Limit      *scheduleMemoryLimit `json:"limit"`
				} `json:"details"`
				Usage *scheduleMemoryUsage `json:"usage"`
			}
			// Most native records carry chat or tool output, not a note. Read
			// the detail shape only for a compaction line.
			var base struct{ Type string }
			if json.Unmarshal(line, &base) != nil || base.Type != "compaction" || json.Unmarshal(line, &e) != nil {
				return true
			}
			if e.Details.Kind == "oh-schedule-memory" && e.Details.Version == 1 && e.Details.Occurrence == admission {
				r := &scheduleMemoryResult{State: "condensed", Checkpoint: e.ID, Model: e.Details.Model,
					Reason: e.Details.Reason, ShortTail: e.Details.ShortTail, Limit: e.Details.Limit, Usage: e.Usage}
				if r.valid() {
					result = r
				}
			}
			return true
		})
		complete = len(tail) == 0 && err == nil
	})
	if stable && complete {
		return result
	}
	return nil
}

func (c *ConversationController) failPreparedSchedule(s schedule, r scheduleRun, reason string) bool {
	return c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		current.State, current.Reason, current.EndedAt = "failed", reason, stamp(c.wakeNow())
		// Before native start AgentID is the checkpoint target, not a run
		// link. previousContinuedRun requires a positive start anchor.
		return true
	})
}

// Restart after durable preparation intent but before the native send. A
// new writer cannot inherit the prior lease or show that the measured branch
// is still current. Preserve the checkpoint if readable, not the permission.
func (c *ConversationController) recoverPreparedSchedule(s schedule, r scheduleRun) bool {
	var saved *scheduleMemoryResult
	if r.Admission.latest().Memory.State == "preparing" {
		if len(r.Admission.Attempts) == 1 {
			saved = c.reconcileScheduleCheckpoint(strings.TrimPrefix(r.AgentID, "pi:"), r.Admission.ID)
		}
		if saved == nil {
			saved = &scheduleMemoryResult{State: "writer_uncertain"}
		}
	}
	return c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		if a := current.Admission.latest(); a.DispatchAt != "" {
			return false
		} else if saved != nil && a.Memory != nil && a.Memory.State == "preparing" {
			a.Memory = saved
		}
		current.State, current.Reason, current.EndedAt = "failed", "interrupted", stamp(c.wakeNow())
		return true
	})
}
