//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// The agent's and the person's operations on schedules, firing runs and
// reading their outcomes (schedules_linux.go has the record).

const (
	AgentSchedulesPath    = "/agent/v1/schedules"
	AgentScheduleRunsPath = "/agent/v1/schedule-runs"
	SchedulesPath         = "/api/v1/schedules"
)

// scheduleInput is a create or an update from the agent; nil fields are
// unchanged on update.
type scheduleInput struct {
	WorkspaceID      *string   `json:"workspace_id"`
	Name             *string   `json:"name"`
	Prompt           *string   `json:"prompt"`
	Every            *string   `json:"every"`
	On               *[]string `json:"on"`
	Day              *int      `json:"day"`
	Time             *string   `json:"time"`
	Zone             *string   `json:"zone"`
	Model            *string   `json:"model"`
	Thinking         *string   `json:"thinking"`
	FallbackModel    *string   `json:"fallback_model"`
	FallbackThinking *string   `json:"fallback_thinking"`
	Notify           *string   `json:"notify"`
	ConversationMode *string   `json:"conversation_mode"`
	State            *string   `json:"state"`
	IdempotencyKey   string    `json:"idempotency_key"`
}

func (c *ConversationController) scheduleChanged() {
	if c.journal != nil {
		c.journal.appendInvalidation("")
	}
	c.scheduleWakes()
}

// workspaceUsable says whether a conversation could start in the workspace
// now.
func (c *ConversationController) workspaceUsable(id string) bool {
	if c.discover == nil {
		return false
	}
	f, _, err := c.workspaceFD(id)
	if err != nil {
		return false
	}
	f.Close()
	return true
}

// createSchedule stores a new schedule made by the conversation of the
// verified current launch q. A repeat with the same idempotency key returns
// the stored schedule (replayed) when it is the same and is refused when
// it is not.
func (c *ConversationController) createSchedule(ctx context.Context, q agentConversationQuery, in scheduleInput) (map[string]any, int, string) {
	if ok, reason, _ := c.scheduleGate(); !ok {
		return nil, 409, reason
	}
	if in.State != nil || in.Name == nil || in.Prompt == nil || in.Every == nil || in.Time == nil || in.Zone == nil || in.IdempotencyKey != "" && !sessionIDPattern.MatchString(in.IdempotencyKey) {
		return nil, 400, "invalid_arguments"
	}
	now := c.wakeNow()
	s := schedule{Name: *in.Name, WorkspaceID: q.workspace, Prompt: *in.Prompt, Every: *in.Every, Time: *in.Time, Zone: *in.Zone, Notify: "always", State: "active", New: true, CreatedBy: scheduleChange{AgentID: q.id, At: stamp(now), What: "created"}, IdempotencyKey: in.IdempotencyKey, Runs: []scheduleRun{}}
	if in.WorkspaceID != nil {
		s.WorkspaceID = *in.WorkspaceID
	}
	if in.On != nil {
		s.On = *in.On
	}
	if in.Day != nil {
		s.Day = *in.Day
	}
	if in.Model != nil {
		s.Model = *in.Model
	}
	if in.Thinking != nil {
		s.Thinking = *in.Thinking
	}
	if in.FallbackModel != nil {
		s.FallbackModel = *in.FallbackModel
	}
	if in.FallbackThinking != nil {
		s.FallbackThinking = *in.FallbackThinking
	}
	if in.Notify != nil {
		s.Notify = *in.Notify
	}
	mode, status, code := c.scheduleConversationMode(in.ConversationMode)
	if status != 0 {
		return nil, status, code
	}
	s.ConversationMode = mode
	s.ID = "sch_0000000000000000"
	if !s.valid() {
		return nil, 400, "invalid_arguments"
	}
	if problem := c.subscriptionWorkspaceFeature(s.WorkspaceID); problem != "" {
		return nil, 409, problem
	}
	if q.current {
		if problem := c.subscriptionConversationFeature(q.id); problem != "" {
			return nil, 409, problem
		}
	}
	if !c.workspaceUsable(s.WorkspaceID) {
		return nil, 404, "workspace_not_found"
	}
	primary, modelCode, refusal := c.checkScheduleModel(ctx, s.WorkspaceID, s.Model, s.Thinking)
	if modelCode == "" && s.FallbackModel != "" {
		if _, fallbackCode, fallbackRefusal := c.checkScheduleFallback(ctx, s.WorkspaceID, primary.pair(), s.FallbackModel, s.FallbackThinking); fallbackCode != "" {
			modelCode, refusal = fallbackCode, fallbackRefusal
		}
	}
	modelStatus := scheduleModelStatus(modelCode)
	var made schedule
	replayed := false
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		if s.IdempotencyKey != "" {
			for _, old := range value.Schedules {
				if old.IdempotencyKey == s.IdempotencyKey {
					if old.Name != s.Name || old.Prompt != s.Prompt || old.WorkspaceID != s.WorkspaceID || old.Every != s.Every || old.Time != s.Time || old.Zone != s.Zone || old.Day != s.Day || strings.Join(old.On, ",") != strings.Join(s.On, ",") || old.Model != s.Model || old.Thinking != s.Thinking || old.FallbackModel != s.FallbackModel || old.FallbackThinking != s.FallbackThinking || old.Notify != s.Notify || old.ConversationMode != s.ConversationMode {
						status, code = 409, "idempotency_conflict"
						return false, nil
					}
					made, replayed = old, true
					return false, nil
				}
			}
		}
		if modelStatus != 0 {
			status, code = modelStatus, modelCode
			return false, nil
		}
		// Model validation could have outlived an administrator's change.
		ok, reason, limit := c.scheduleGate()
		if !ok {
			status, code = 409, reason
			return false, nil
		}
		if activeSchedules(*value) >= limit || len(value.Schedules) >= maxStoredSchedules {
			status, code = 409, "schedule_limit_reached"
			return false, nil
		}
		id, err := newScheduleID()
		if err != nil {
			return false, err
		}
		s.ID = id
		s.NextAt = stamp(s.cadence().next(now))
		made = s
		value.Schedules = append(value.Schedules, s)
		return true, nil
	})
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	if status != 0 {
		return map[string]any{"refusal": refusal}, status, code
	}
	if !replayed {
		diagnostic.New(os.Stderr, "daemon").Info("schedule", "outcome", "created", "agent_id", q.id, "schedule_id", made.ID)
		c.scheduleChanged()
	}
	return map[string]any{"schema_version": 1, "kind": "schedule_changed", "action": "created", "schedule": scheduleView(made), "replayed": replayed}, 0, ""
}

// updateSchedule changes a schedule for an agent: any of the person's
// agents may change any of the person's schedules, and the change records
// which conversation made it (agentID, empty outside a conversation).
func (c *ConversationController) updateSchedule(ctx context.Context, agentID, id string, in scheduleInput, includeThinking ...bool) (map[string]any, int, string) {
	if in.IdempotencyKey != "" {
		return nil, 400, "invalid_arguments"
	}
	mode, status, code := c.scheduleConversationMode(in.ConversationMode)
	if status != 0 {
		return nil, status, code
	}
	now := c.wakeNow()
	if in.WorkspaceID != nil && !c.workspaceUsable(*in.WorkspaceID) {
		return nil, 404, "workspace_not_found"
	}
	c.scheduleEdit.Lock()
	defer c.scheduleEdit.Unlock()
	if in.Model != nil || in.Thinking != nil || in.FallbackModel != nil || in.FallbackThinking != nil || in.WorkspaceID != nil || in.State != nil && *in.State == "active" {
		old, code := c.scheduleForSelection(id)
		if code != "" {
			return nil, scheduleModelStatus(code), code
		}
		if in.Model != nil {
			old.Model = *in.Model
			if in.Thinking != nil {
				old.Thinking = *in.Thinking
			} else {
				old.Thinking = ""
			}
		} else if in.Thinking != nil {
			old.Thinking = *in.Thinking
		}
		if in.FallbackModel != nil {
			old.FallbackModel = *in.FallbackModel
			if in.FallbackThinking != nil {
				old.FallbackThinking = *in.FallbackThinking
			} else {
				old.FallbackThinking = ""
			}
		} else if in.FallbackThinking != nil {
			old.FallbackThinking = *in.FallbackThinking
		}
		if in.WorkspaceID != nil {
			old.WorkspaceID = *in.WorkspaceID
		}
		if reply, status, code := c.validateScheduleUpdate(ctx, old, in); status != 0 {
			return reply, status, code
		}
	}
	var out schedule
	action := "updated"
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i := range value.Schedules {
			s := &value.Schedules[i]
			if s.ID != id {
				continue
			}
			next := *s
			if in.ConversationMode != nil {
				next.ConversationMode = mode
			}
			if in.WorkspaceID != nil {
				next.WorkspaceID = *in.WorkspaceID
			}
			if in.Name != nil {
				next.Name = *in.Name
			}
			if in.Prompt != nil {
				next.Prompt = *in.Prompt
			}
			timing := in.Every != nil || in.On != nil || in.Day != nil || in.Time != nil || in.Zone != nil
			if in.Every != nil {
				next.Every = *in.Every
				// A new cadence takes only the fields it names.
				if in.On == nil {
					next.On = nil
				}
				if in.Day == nil {
					next.Day = 0
				}
			}
			if in.On != nil {
				next.On = *in.On
			}
			if in.Day != nil {
				next.Day = *in.Day
			}
			if in.Time != nil {
				next.Time = *in.Time
			}
			if in.Zone != nil {
				next.Zone = *in.Zone
			}
			if in.Model != nil {
				next.Model = *in.Model
				if in.Thinking != nil {
					next.Thinking = *in.Thinking
				} else {
					next.Thinking = ""
				}
			} else if in.Thinking != nil {
				next.Thinking = *in.Thinking
			}
			if in.FallbackModel != nil {
				next.FallbackModel = *in.FallbackModel
				if in.FallbackThinking != nil {
					next.FallbackThinking = *in.FallbackThinking
				} else {
					next.FallbackThinking = ""
				}
			} else if in.FallbackThinking != nil {
				next.FallbackThinking = *in.FallbackThinking
			}
			if in.Notify != nil {
				next.Notify = *in.Notify
			}
			if in.State != nil {
				switch *in.State {
				case "active":
					if s.State != "active" {
						ok, reason, limit := c.scheduleGate()
						if !ok {
							status, code = 409, reason
							return false, nil
						}
						if activeSchedules(*value) >= limit {
							status, code = 409, "schedule_limit_reached"
							return false, nil
						}
						next.State, next.PausedBy, next.PausedAt, next.ResumedAt = "active", "", "", stamp(now)
						next.ModelRefusal = nil
						timing = true
						action = "resumed"
					}
				case "paused":
					if s.State == "active" {
						next.State, next.PausedBy, next.PausedAt, next.NextAt = "paused", "agent", stamp(now), ""
						action = "paused"
					}
				default:
					status, code = 400, "invalid_arguments"
					return false, nil
				}
			}
			if timing && next.State == "active" {
				next.NextAt = stamp(next.cadence().next(now))
			}
			if !next.valid() {
				status, code = 400, "invalid_arguments"
				return false, nil
			}
			next.ChangedBy = &scheduleChange{AgentID: agentID, At: stamp(now), What: action}
			*s = next
			out = next
			return true, nil
		}
		status, code = 404, "schedule_not_found"
		return false, nil
	})
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	if status != 0 {
		return nil, status, code
	}
	diagnostic.New(os.Stderr, "daemon").Info("schedule", "outcome", action, "agent_id", agentID, "schedule_id", id)
	c.scheduleChanged()
	return map[string]any{"schema_version": 1, "kind": "schedule_changed", "action": action, "schedule": scheduleView(out, includeThinking...)}, 0, ""
}

func (c *ConversationController) scheduleForSelection(id string) (schedule, string) {
	value, err := readSchedules(c.home)
	if err != nil {
		return schedule{}, "native_source_unavailable"
	}
	for _, s := range value.Schedules {
		if s.ID == id {
			return s, ""
		}
	}
	return schedule{}, "schedule_not_found"
}

// validateScheduleSelection checks the schedule's own model for resume.
// A fallback that became unusable does not stop the schedule.
func (c *ConversationController) validateScheduleSelection(ctx context.Context, s schedule) (map[string]any, int, string) {
	if !c.workspaceUsable(s.WorkspaceID) {
		return nil, 404, "workspace_not_found"
	}
	_, code, refusal := c.checkScheduleModel(ctx, s.WorkspaceID, s.Model, s.Thinking)
	return map[string]any{"refusal": refusal}, scheduleModelStatus(code), code
}

// validateScheduleUpdate checks only what the change touches: the own model
// when it or the workspace changes or the schedule resumes, and the fallback
// when one is set. Clearing a fallback or keeping an unusable one does not
// require the other model to be available.
func (c *ConversationController) validateScheduleUpdate(ctx context.Context, s schedule, in scheduleInput) (map[string]any, int, string) {
	if !c.workspaceUsable(s.WorkspaceID) {
		return nil, 404, "workspace_not_found"
	}
	needsOwn := in.Model != nil || in.Thinking != nil || in.WorkspaceID != nil || in.State != nil && *in.State == "active"
	needsFallback := (in.FallbackModel != nil && *in.FallbackModel != "") || in.FallbackThinking != nil && s.FallbackModel != ""
	var primary scheduleModelChoice
	if needsOwn {
		var code string
		var refusal *scheduleModelRefusal
		primary, code, refusal = c.checkScheduleModel(ctx, s.WorkspaceID, s.Model, s.Thinking)
		if code != "" {
			return map[string]any{"refusal": refusal}, scheduleModelStatus(code), code
		}
		changedSelection := in.Model != nil || in.Thinking != nil || in.FallbackModel != nil || in.FallbackThinking != nil || in.WorkspaceID != nil
		if changedSelection && s.FallbackModel != "" && primary.Provider != "" && s.FallbackModel == primary.pair() {
			return nil, 400, "fallback_model_conflict"
		}
	}
	if needsFallback {
		primaryPair := ""
		if needsOwn {
			primaryPair = primary.pair()
		} else {
			// Resolve the own pair for the distinctness check even when its
			// model or credential is currently unavailable.
			own, _, _ := c.checkScheduleModel(ctx, s.WorkspaceID, s.Model, s.Thinking)
			primaryPair = own.pair()
		}
		if _, fallbackCode, fallbackRefusal := c.checkScheduleFallback(ctx, s.WorkspaceID, primaryPair, s.FallbackModel, s.FallbackThinking); fallbackCode != "" {
			return map[string]any{"refusal": fallbackRefusal}, scheduleModelStatus(fallbackCode), fallbackCode
		}
	}
	return nil, 0, ""
}

// deleteSchedule removes a schedule; its runs stay as ordinary
// conversations.
func (c *ConversationController) deleteSchedule(id, by string, includeThinking ...bool) (map[string]any, int, string) {
	var gone schedule
	found := false
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i, s := range value.Schedules {
			if s.ID == id {
				if running := s.runningRun(); running != nil && running.continued() {
					return false, errContinuedRunInProgress
				}
				gone, found = s, true
				value.Schedules = append(value.Schedules[:i], value.Schedules[i+1:]...)
				return true, nil
			}
		}
		return false, nil
	})
	if errors.Is(err, errContinuedRunInProgress) {
		return nil, 409, "run_in_progress"
	}
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	if !found {
		return nil, 404, "schedule_not_found"
	}
	diagnostic.New(os.Stderr, "daemon").Info("schedule", "outcome", "deleted", "by", by, "schedule_id", id)
	c.scheduleChanged()
	return map[string]any{"schema_version": 1, "kind": "schedule_changed", "action": "deleted", "schedule": scheduleView(gone, includeThinking...)}, 0, ""
}

// personSchedule is the person's own pause, resume or seen from the browser.
func (c *ConversationController) personSchedule(ctx context.Context, id, action string, includeThinking ...bool) (map[string]any, int, string) {
	if action == "resume" {
		c.scheduleEdit.Lock()
		defer c.scheduleEdit.Unlock()
		old, code := c.scheduleForSelection(id)
		if code != "" {
			return nil, scheduleModelStatus(code), code
		}
		if reply, status, code := c.validateScheduleSelection(ctx, old); status != 0 {
			return reply, status, code
		}
	}
	now := c.wakeNow()
	var out schedule
	status, code := 0, ""
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i := range value.Schedules {
			s := &value.Schedules[i]
			if s.ID != id {
				continue
			}
			switch action {
			case "seen":
				if !s.New {
					out = *s
					return false, nil
				}
				s.New = false
			case "pause":
				if s.State != "active" {
					out = *s
					return false, nil
				}
				s.State, s.PausedBy, s.PausedAt, s.NextAt = "paused", "person", stamp(now), ""
			case "resume":
				if s.State == "active" {
					out = *s
					return false, nil
				}
				ok, reason, limit := c.scheduleGate()
				if !ok {
					status, code = 409, reason
					return false, nil
				}
				if activeSchedules(*value) >= limit {
					status, code = 409, "schedule_limit_reached"
					return false, nil
				}
				s.State, s.PausedBy, s.PausedAt, s.ResumedAt = "active", "", "", stamp(now)
				s.ModelRefusal = nil
				s.NextAt = stamp(s.cadence().next(now))
			}
			// Opening a schedule is enough to have seen it.
			s.New = false
			out = *s
			return true, nil
		}
		status, code = 404, "schedule_not_found"
		return false, nil
	})
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	if status != 0 {
		return nil, status, code
	}
	c.scheduleChanged()
	return map[string]any{"schema_version": 1, "schedule": scheduleView(out, includeThinking...)}, 0, ""
}

// listSchedules is what both the agent's `schedule list` and the browser's
// Ajastukset read: every schedule, outcomes brought up to date first.
func (c *ConversationController) listSchedules(workspace string, runs int, attention bool, includeThinking ...bool) (map[string]any, int, string) {
	c.settleRuns()
	value, err := readSchedules(c.home)
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	enabled, reason, limit := c.scheduleGate()
	list := []map[string]any{}
	for _, s := range value.Schedules {
		if workspace != "" && s.WorkspaceID != workspace {
			continue
		}
		v := scheduleView(s, includeThinking...)
		if runs > 0 {
			v["runs"] = runsView(s, runs, attention)
		}
		if attention {
			v["attention_run"] = s.attentionRun()
		}
		list = append(list, v)
	}
	reply := map[string]any{"schema_version": 1, "schedules": list, "enabled": enabled, "limits": map[string]any{"active": activeSchedules(value), "max_active": limit}}
	if !enabled {
		reply["disabled_reason"] = reason
	}
	return reply, 0, ""
}

// ---- Firing ----

// nextScheduleWake is when the timers must next look at schedules: the
// earliest due run (with its spread), or soon while a run's outcome is
// still open. Zero when nothing is scheduled or the site has turned scheduled runs off.
func (c *ConversationController) nextScheduleWake(now time.Time) time.Time {
	due, settle := c.nextScheduleTimes(now)
	if due.IsZero() || !settle.IsZero() && settle.Before(due) {
		return settle
	}
	return due
}

// nextScheduleTimes separates the earliest due run, which the person's user
// timer must also know so it fires while the daemon is stopped, from the
// in-process check of an open run's outcome: rewriting the user timer every
// minute would reload the person's user manager for nothing.
func (c *ConversationController) nextScheduleTimes(now time.Time) (due, settle time.Time) {
	if c.home == "" {
		return
	}
	value, err := readSchedules(c.home)
	if err != nil || len(value.Schedules) == 0 {
		return
	}
	if ok, _, _ := c.scheduleGate(); !ok {
		// Turned off by the person or the site: no run is due, but the
		// in-process timer looks again each minute so that runs resume,
		// with their catch-up, soon after the switch comes back on.
		for _, s := range value.Schedules {
			if s.State == "active" || s.runningRun() != nil {
				settle = now.Add(scheduleOutcomeEvery)
			}
		}
		return
	}
	for _, s := range value.Schedules {
		if r := s.runningRun(); r != nil {
			check := now.Add(scheduleOutcomeEvery)
			if r.continued() && r.Admission.latest().DispatchAt == "" {
				if expiry := parseStamp(r.Admission.ExpiresAt); expiry.After(now) && expiry.Before(check) {
					check = expiry
				}
			}
			if settle.IsZero() || check.Before(settle) {
				settle = check
			}
		}
		if s.State != "active" || s.NextAt == "" {
			continue
		}
		if t := parseStamp(s.NextAt).Add(s.spread()); due.IsZero() || t.Before(due) {
			due = t
		}
	}
	return
}

func runKey(id string, n int) string { return id + "#" + strconv.Itoa(n) }

// starting marks reserved runs as being started by this daemon, or no
// longer (on false).
func (c *ConversationController) starting(on bool, keys ...string) {
	c.scheduleStartingMu.Lock()
	defer c.scheduleStartingMu.Unlock()
	if c.scheduleStarting == nil {
		c.scheduleStarting = map[string]bool{}
	}
	for _, k := range keys {
		if on {
			c.scheduleStarting[k] = true
		} else {
			delete(c.scheduleStarting, k)
		}
	}
}

func (c *ConversationController) isStarting(key string) bool {
	c.scheduleStartingMu.Lock()
	defer c.scheduleStartingMu.Unlock()
	return c.scheduleStarting[key]
}

// plannedRun is a run reserved in the file, still to be started.
type plannedRun struct {
	schedule schedule
	run      scheduleRun
	previous *scheduleRun
}

// processDueSchedules starts every run whose time has come, records the
// runs missed meanwhile, and settles the outcomes of runs that have ended.
// It runs on the wake timers (processDueWakes).
func (c *ConversationController) processDueSchedules(ctx context.Context) int {
	if c.home == "" {
		return 0
	}
	c.scheduleFire.Lock()
	defer c.scheduleFire.Unlock()
	c.settleRuns()
	if ok, _, _ := c.scheduleGate(); !ok {
		return 0
	}
	now := c.wakeNow()
	var plans []plannedRun
	selectContinuation := c.continuationSelector()
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		changed := false
		for i := range value.Schedules {
			s := &value.Schedules[i]
			if s.State != "active" || s.NextAt == "" || parseStamp(s.NextAt).Add(s.spread()).After(now) {
				continue
			}
			k := s.cadence()
			var dues []time.Time
			for t := parseStamp(s.NextAt); !t.IsZero() && !t.After(now) && len(dues) < 1000; t = k.next(t) {
				dues = append(dues, t)
			}
			s.NextAt = stamp(k.next(now))
			changed = true
			if len(dues) == 0 {
				continue
			}
			last := dues[len(dues)-1]
			missed := dues[:len(dues)-1]
			if r := s.runningRun(); r != nil {
				r.expireContinuation(now, last)
			}
			fire := now.Sub(last) <= scheduleCatchUp && s.runningRun() == nil
			if !fire {
				missed = dues
			}
			if len(missed) > maxSkippedRecords {
				missed = missed[len(missed)-maxSkippedRecords:]
			}
			catchUp := 0
			if fire {
				catchUp = s.RunCount + 1
			}
			for _, t := range missed {
				reason := "missed"
				if t.Equal(last) && s.runningRun() != nil && now.Sub(last) <= scheduleCatchUp {
					reason = "previous_running"
				}
				r := scheduleRun{DueAt: stamp(t), State: "skipped", Reason: reason}
				if fire {
					r.CatchUp = catchUp
				}
				s.Runs = append(s.Runs, r)
			}
			if !fire {
				continue
			}
			prev := s.previousRun()
			var previous *scheduleRun
			if prev != nil {
				p := *prev
				previous = &p
			}
			s.RunCount++
			run := scheduleRun{N: s.RunCount, DueAt: stamp(last), StartedAt: stamp(now), State: "running", Trigger: "schedule", Model: new(s.Model)}
			if err := reserveContinuation(*s, &run, selectContinuation); err != nil {
				return false, err
			}
			s.Runs = append(s.Runs, run)
			plans = append(plans, plannedRun{schedule: *s, run: run, previous: previous})
			c.starting(true, runKey(s.ID, run.N))
		}
		return changed, nil
	})
	if err != nil {
		// Nothing was reserved: a run started now could start again on the
		// next pass. The timers try again.
		for _, p := range plans {
			c.starting(false, runKey(p.schedule.ID, p.run.N))
		}
		diagnostic.New(os.Stderr, "daemon").Warn("schedule_run", "outcome", "not_reserved", "reason", "schedules_unwritable")
		return 0
	}
	fired := len(plans)
	for _, p := range plans {
		if p.run.continued() {
			c.workContinuedRun(p.schedule, p.run)
			continue
		}
		if ctx.Err() != nil {
			c.recordRunStart(p, "", "start_unavailable")
			c.starting(false, runKey(p.schedule.ID, p.run.N))
			continue
		}
		agentID, problem := c.startRun(ctx, p.schedule, &p.run, p.previous)
		if problem == "site_disabled" || problem == "site_rules_unavailable" {
			fired--
		}
		c.recordRunStart(p, agentID, problem)
		c.starting(false, runKey(p.schedule.ID, p.run.N))
	}
	if len(plans) > 0 {
		c.scheduleChanged()
	}
	return fired
}

// runNow starts a run outside the schedule's time: the person's Aja nyt or
// an agent's schedule-run create. It does not move the next run.
func (c *ConversationController) runNow(id, trigger string) (map[string]any, int, string) {
	c.scheduleFire.Lock()
	defer c.scheduleFire.Unlock()
	if ok, reason, _ := c.scheduleGate(); !ok {
		return nil, 409, reason
	}
	c.settleRuns()
	now := c.wakeNow()
	var plan *plannedRun
	selectContinuation := c.continuationSelector()
	status, code := 0, ""
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i := range value.Schedules {
			s := &value.Schedules[i]
			if s.ID != id {
				continue
			}
			if problem := c.subscriptionWorkspaceFeature(s.WorkspaceID); problem != "" {
				status, code = 409, problem
				return false, nil
			}
			if r := s.runningRun(); r != nil && !r.expireContinuation(now) {
				status, code = 409, "run_in_progress"
				return false, nil
			}
			var previous *scheduleRun
			if prev := s.previousRun(); prev != nil {
				p := *prev
				previous = &p
			}
			s.RunCount++
			s.New = s.New && trigger != "person"
			run := scheduleRun{N: s.RunCount, DueAt: stamp(now), StartedAt: stamp(now), State: "running", Trigger: trigger, Model: new(s.Model)}
			if err := reserveContinuation(*s, &run, selectContinuation); err != nil {
				return false, err
			}
			s.Runs = append(s.Runs, run)
			plan = &plannedRun{schedule: *s, run: run, previous: previous}
			c.starting(true, runKey(s.ID, run.N))
			return true, nil
		}
		status, code = 404, "schedule_not_found"
		return false, nil
	})
	if err != nil {
		if plan != nil {
			c.starting(false, runKey(id, plan.run.N))
		}
		return nil, 503, "native_source_unavailable"
	}
	if status != 0 {
		return nil, status, code
	}
	if plan.run.continued() {
		c.workContinuedRun(plan.schedule, plan.run)
		c.scheduleChanged()
		return map[string]any{"schema_version": 1, "kind": "schedule_run_started", "schedule_id": id, "run": runView(plan.run)}, 0, ""
	}
	agentID, problem := c.startRun(context.Background(), plan.schedule, &plan.run, plan.previous)
	saved := c.recordRunStart(*plan, agentID, problem)
	c.starting(false, runKey(id, plan.run.N))
	c.scheduleChanged()
	if !saved {
		return nil, 503, "native_source_unavailable"
	}
	switch problem {
	case "site_disabled", "site_rules_unavailable":
		return nil, 409, problem
	case ScheduleModelInteractiveOnly, siterules.CapabilityOff, "schedule_model_required", "model_unavailable":
		return map[string]any{"refusal": plan.run.Refusal}, scheduleModelStatus(problem), problem
	}
	run := plan.run
	run.AgentID = agentID
	if problem != "" {
		run.State, run.Reason, run.EndedAt = "failed", problem, stamp(c.wakeNow())
	}
	return map[string]any{"schema_version": 1, "kind": "schedule_run_started", "schedule_id": id, "run": runView(run)}, 0, ""
}

// recordRunStart stores the conversation a reserved run started, or why it
// could not start. A workspace that is gone pauses the schedule: every
// later run would fail the same way.
func (c *ConversationController) recordRunStart(plan plannedRun, agentID, problem string) bool {
	id, run := plan.schedule.ID, plan.run
	now := c.wakeNow()
	saved := false
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i := range value.Schedules {
			s := &value.Schedules[i]
			if s.ID != id {
				continue
			}
			for j := range s.Runs {
				r := &s.Runs[j]
				if r.N != run.N || r.State != "running" {
					continue
				}
				r.Model, r.Refusal = run.Model, run.Refusal
				r.FallbackModel, r.FallbackReason = run.FallbackModel, run.FallbackReason
				saved = true
				if skippedBySiteRule(problem) {
					// A rule stopped this reservation, not the schedule. It
					// doesn't count as a run failure or pause the schedule.
					*r = scheduleRun{DueAt: r.DueAt, State: "skipped", Reason: problem}
					return true, nil
				}
				if problem == "" {
					r.AgentID = agentID
				} else {
					r.State, r.Reason, r.EndedAt = "failed", problem, stamp(now)
					if agentID != "" {
						r.AgentID = agentID
					}
					if run.Refusal != nil {
						// An outdated attempt still belongs in Runs, but it must
						// not undo a selection edit or resume during validation.
						if s.Model == plan.schedule.Model && s.WorkspaceID == plan.schedule.WorkspaceID && s.ResumedAt == plan.schedule.ResumedAt {
							s.State, s.PausedBy, s.PausedAt, s.NextAt = "paused", "model", stamp(now), ""
							s.ModelRefusal = run.Refusal
						}
					} else {
						if problem == "workspace_missing" && s.State == "active" {
							s.State, s.PausedBy, s.PausedAt, s.NextAt = "paused_after_failures", "workspace", stamp(now), ""
						}
						c.pauseAfterFailures(s, now)
					}
				}
				return true, nil
			}
		}
		return false, nil
	})
	log := diagnostic.New(os.Stderr, "daemon")
	if err != nil {
		log.Warn("schedule_run", "outcome", "not_recorded", "reason", "schedules_unwritable", "schedule_id", id, "run", run.N)
	} else if skippedBySiteRule(problem) {
		log.Info("schedule_run", "outcome", "skipped", "reason", problem, "schedule_id", id)
	} else if problem != "" {
		log.Warn("schedule_run", "outcome", "failed", "reason", problem, "schedule_id", id, "run", run.N)
	} else {
		log.Info("schedule_run", "outcome", "started", "schedule_id", id, "run", run.N, "agent_id", agentID)
	}
	return err == nil && saved
}

func skippedBySiteRule(code string) bool {
	return code == siterules.CapabilityOff || code == "site_disabled" || code == "site_rules_unavailable" || code == "continuation_paused"
}

func (c *ConversationController) pauseAfterFailures(s *schedule, now time.Time) {
	if s.State == "active" && s.failuresInARow() >= scheduleFailuresToPause {
		s.State, s.PausedBy, s.PausedAt, s.NextAt = "paused_after_failures", "failures", stamp(now), ""
	}
}

// startRun starts the run's conversation: a new conversation in the
// schedule's workspace, named after the schedule and the day, whose first
// message is the prompt behind Habitat's block. It returns the
// conversation, or why it did not start.
func (c *ConversationController) startRun(ctx context.Context, s schedule, run *scheduleRun, previous *scheduleRun) (string, string) {
	if problem := c.subscriptionWorkspaceFeature(s.WorkspaceID); problem != "" {
		return "", problem
	}
	if ok, reason, _ := c.scheduleGate(); !ok {
		return "", reason
	}
	if !c.workspaceUsable(s.WorkspaceID) {
		return "", "workspace_missing"
	}
	choice, problem := c.checkedScheduleStartModel(ctx, s, run)
	if problem != "" {
		return "", problem
	}
	if c.scheduleStart != nil {
		return c.scheduleStart(s, *run)
	}
	body := map[string]any{"workspace_id": s.WorkspaceID, "name": c.runTitle(s, parseStamp(run.DueAt)), "provider": choice.Provider, "model": choice.Model, "thinking": choice.thinking}
	status, reply := c.internalCall(ctx, func(w http.ResponseWriter, r *http.Request) { c.createConversation(w, r, &choice) }, body)
	if status != 200 {
		return "", scheduleStartFailure(status, reply, run.Model != nil && *run.Model != "")
	}
	var created struct {
		AgentID string `json:"agent_id"`
	}
	if json.Unmarshal(reply, &created) != nil || !strings.HasPrefix(created.AgentID, "pi:") {
		return "", "start_unavailable"
	}
	message, ok := scheduleRunPrompt(s, *run, previous)
	if !ok {
		return created.AgentID, "start_unavailable"
	}
	command, ok := uuid()
	if !ok {
		return created.AgentID, "start_unavailable"
	}
	id := strings.TrimPrefix(created.AgentID, "pi:")
	status, _ = c.internalCall(ctx, func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, id, "send") }, map[string]any{"message": message, "command_id": command})
	if status != 200 {
		return created.AgentID, "start_unavailable"
	}
	return created.AgentID, ""
}

func (c *ConversationController) checkedScheduleStartModel(ctx context.Context, s schedule, run *scheduleRun) (scheduleModelChoice, string) {
	choice, problem, refusal := c.checkScheduleModel(ctx, s.WorkspaceID, s.Model, s.Thinking)
	if choice.Provider != "" {
		run.Model = new(choice.pair())
	}
	run.Refusal = refusal
	// An earlier launch or the model check can outlast the policy observed
	// when this run was reserved. Never admit new work on that observation.
	if ok, reason, _ := c.scheduleGate(); !ok {
		return choice, reason
	}
	if problem == "model_unavailable" || problem == "schedule_model_required" {
		primaryPair := ""
		if run.Model != nil {
			primaryPair = *run.Model
		}
		if s.FallbackModel != "" {
			fallback, fallbackProblem, _ := c.checkScheduleFallback(ctx, s.WorkspaceID, primaryPair, s.FallbackModel, s.FallbackThinking)
			if fallbackProblem != "fallback_model_conflict" {
				run.FallbackModel = new(s.FallbackModel)
				run.FallbackReason = problem
			}
			if fallbackProblem == "" {
				reason := problem
				choice, problem, refusal = fallback, "", nil
				run.Refusal = nil
				run.FallbackModel = new(fallback.pair())
				run.FallbackReason = reason
			}
		}
	}
	if problem == "native_source_unavailable" {
		problem = "start_unavailable"
	}
	return choice, problem
}

func scheduleStartFailure(status int, reply []byte, explicitModel bool) string {
	var failure struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	_ = json.Unmarshal(reply, &failure)
	switch {
	case status == 400 && (failure.Error.Code == "workspace_model_unavailable" || explicitModel):
		return "model_unavailable"
	case status == 404:
		return "workspace_missing"
	case failure.Error.Code == siterules.CapabilityOff:
		return siterules.CapabilityOff
	case status == 429 || status == 409:
		return "capacity"
	}
	return "start_unavailable"
}

// internalCall runs one of the controller's own handlers for a request the
// daemon itself makes, as the browser's would arrive.
func (c *ConversationController) internalCall(ctx context.Context, handler func(http.ResponseWriter, *http.Request), body any) (int, []byte) {
	b, _ := json.Marshal(body)
	ctx, cancel := context.WithTimeout(ctx, 50*time.Second)
	defer cancel()
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://unix/internal", bytes.NewReader(b))
	if err != nil {
		return 0, nil
	}
	r.Header.Set("Content-Type", "application/json")
	w := &agentReply{header: http.Header{}}
	handler(w, r)
	if w.status == 0 {
		w.status = 200
	}
	return w.status, w.body.Bytes()
}

// runTitle is the run conversation's name: the schedule's and the day's, in
// the person's chosen language.
func (c *ConversationController) runTitle(s schedule, due time.Time) string {
	if loc, err := time.LoadLocation(s.Zone); err == nil {
		due = due.In(loc)
	}
	prefs, _ := readPreferences(c.home)
	day := due.Format("2006-01-02")
	switch {
	case strings.HasPrefix(prefs.Language, "fi"):
		day = []string{"su", "ma", "ti", "ke", "to", "pe", "la"}[due.Weekday()] + " " + strconv.Itoa(due.Day()) + "." + strconv.Itoa(int(due.Month())) + "."
	case strings.HasPrefix(prefs.Language, "en"):
		day = due.Format("Mon 2 Jan")
	}
	title := s.Name + " · " + day
	if !validTitle(title) {
		return ""
	}
	return title
}

// ---- Outcomes ----

// settleRuns reads the outcome of every run still marked running from its
// conversation: running while its turn goes on, asks when it waits on the
// person's answer to a question, failed when the turn ended in an error or
// was cut off, done when the model's answer ends the turn. A run that has
// ended counts toward pausing the schedule after failures, and a done run of
// a schedule that notifies only when needed is placed in Hiljaiset.
type scheduleSettlement struct {
	outcome        scheduleOutcome
	fallbackModel  string
	fallbackReason string
	span           scheduleSpan
	admission      *scheduleAdmission
}

func (c *ConversationController) settleRuns() {
	if c.home == "" {
		return
	}
	c.scheduleSettle.Lock()
	defer c.scheduleSettle.Unlock()
	value, err := readSchedules(c.home)
	if err != nil {
		return
	}
	now := c.wakeNow()
	found := map[string]scheduleSettlement{}
	for _, s := range value.Schedules {
		for _, r := range s.Runs {
			if r.State != "running" {
				continue
			}
			key := runKey(s.ID, r.N)
			if r.continued() {
				if !c.isStarting(key) {
					c.starting(true, key)
					c.workContinuedRun(s, r)
				}
				continue
			}
			if r.Admission != nil {
				if c.isStarting(key) {
					continue
				}
				st := c.settleScheduleAttempt(s, r, now)
				if st.outcome.state != "running" {
					found[key] = st
				}
				continue
			}
			if r.AgentID == "" {
				// Reserved but never recorded: this daemon stopped while
				// starting it, unless it is starting it still.
				if !c.isStarting(key) && now.Sub(parseStamp(r.StartedAt)) > 2*time.Minute {
					found[key] = scheduleSettlement{outcome: scheduleOutcome{state: "failed", reason: "interrupted"}}
				}
				continue
			}
			o := c.runOutcomeWithFallback(r.AgentID, parseStamp(r.StartedAt), now, r.FallbackReason != "")
			if o.state == "running" {
				continue
			}
			if o.state == "failed" && o.reason == "turn_error" && !o.aborted && r.FallbackReason == "" && s.FallbackModel != "" && o.evidence != nil && o.empty {
				retry, fbModel, fbReason, fallbackOutcome := c.retryScheduleRunWithFallback(s, r, o)
				if retry {
					continue
				}
				if fbModel != "" {
					found[key] = scheduleSettlement{outcome: fallbackOutcome, fallbackModel: fbModel, fallbackReason: fbReason}
					continue
				}
			}
			found[key] = scheduleSettlement{outcome: o}
		}
	}
	if len(found) == 0 {
		return
	}
	var quiet []string
	var quietAttempts []plannedRun
	err = changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		changed := false
		for i := range value.Schedules {
			s := &value.Schedules[i]
			for j := range s.Runs {
				r := &s.Runs[j]
				st, ok := found[runKey(s.ID, r.N)]
				if !ok || r.State != "running" {
					continue
				}
				if st.admission != nil {
					if r.Admission == nil || r.Admission.ID != st.admission.ID || len(r.Admission.Attempts) != len(st.admission.Attempts) {
						continue
					}
					if st.span.start != "" && !st.span.ambiguous {
						a := r.Admission.latest()
						a.Start, a.Settle = st.span.start, st.span.settle
					}
				}
				o := st.outcome
				r.State, r.Reason, r.EndedAt, r.Evidence = o.state, o.reason, o.ended, o.evidence
				if st.fallbackModel != "" {
					r.FallbackModel = new(st.fallbackModel)
					r.FallbackReason = st.fallbackReason
				}
				changed = true
				if o.state == "done" && !o.attention && s.Notify == "attention" && r.AgentID != "" {
					if r.Admission == nil {
						quiet = append(quiet, r.AgentID)
					} else {
						quietAttempts = append(quietAttempts, plannedRun{schedule: *s, run: *r})
					}
				}
			}
			c.pauseAfterFailures(s, now)
		}
		return changed, nil
	})
	if err == nil {
		for _, plan := range quietAttempts {
			c.quietScheduleAttempt(plan.schedule, plan.run, now)
		}
	}
	for _, id := range quiet {
		if _, changed, err := setAgentSection(c.home, id, "quiet", now); err == nil && changed && c.journal != nil {
			c.journal.appendInvalidation(id)
		}
	}
	if c.journal != nil {
		c.journal.appendInvalidation("")
	}
}

type scheduleOutcome struct {
	state, reason, ended string
	evidence             *scheduleFailureFact
	// empty says the first turn produced no visible text and called no tool.
	empty bool
	// aborted says Pi's last settled turn was stopped, not a provider failure
	// to continue from.
	aborted bool
	// attention protects inherited questions and activity outside this attempt.
	attention bool
}

// runOutcome reads one run's state from its conversation.
func (c *ConversationController) runOutcome(agentID string, started, now time.Time) scheduleOutcome {
	return c.runOutcomeWithFallback(agentID, started, now, false)
}

func (c *ConversationController) runOutcomeWithFallback(agentID string, started, now time.Time, fallbackUsed bool) scheduleOutcome {
	if c.runOutcomeOf != nil {
		state, reason, ended := c.runOutcomeOf(agentID)
		return scheduleOutcome{state: state, reason: reason, ended: ended}
	}
	id := strings.TrimPrefix(agentID, "pi:")
	c.mu.Lock()
	s := c.sessions[id]
	alive := s != nil && !s.dead && s.state != "stopped"
	aborted := s != nil && s.runAborted
	if s != nil {
		if s.state == "start_failed" {
			c.mu.Unlock()
			return scheduleOutcome{state: "failed", reason: "start_failed"}
		}
		if s.questionID != "" {
			c.mu.Unlock()
			return scheduleOutcome{state: "asks", ended: stamp(now)}
		}
		if s.restored {
			// Its prompt waited over a restart and goes on by itself.
			c.mu.Unlock()
			return scheduleOutcome{state: "running"}
		}
		if alive && (s.runActive || s.waking || len(s.held) > 0 || s.state == "starting" || s.state == "pending" || s.state == "accepted") {
			c.mu.Unlock()
			return scheduleOutcome{state: "running"}
		}
	}
	c.mu.Unlock()
	var path string
	if sessions, err := nativeSessions(c.nativeCfg()); err == nil {
		for _, n := range sessions {
			if n.id == id && n.state == "readable" {
				path = n.path
			}
		}
	}
	if path == "" {
		if alive || now.Sub(started) < 2*time.Minute {
			return scheduleOutcome{state: "running"}
		}
		return scheduleOutcome{state: "failed", reason: "interrupted"}
	}
	scan, ok := scanBranchFileWithRunEvidence(path, c.cfg.UID, true)
	if !ok {
		return scheduleOutcome{state: "running"}
	}
	at := func(ms int64) string {
		if ms <= 0 {
			return stamp(now)
		}
		return stamp(time.UnixMilli(ms))
	}
	switch {
	case scan.turnError:
		o := scheduleOutcome{state: "failed", reason: "turn_error", empty: !scan.producedOutput, aborted: aborted}
		failure, failureAt, inputAt := scan.runFailure, scan.runFailureAt, scan.runInputAt
		if fallbackUsed || !scan.laterInput {
			failure, failureAt = scan.finalFailure, scan.finalFailureAt
			if !fallbackUsed {
				inputAt = scan.firstPersonAt
			}
		}
		if !started.IsZero() && (fallbackUsed || inputAt >= started.UnixMilli()) && failure != nil && failureAt > 0 {
			o.ended, o.evidence = at(failureAt), failure
		}
		return o
	case hasOpenQuestion(scan.questions) && !scan.turnCut:
		return scheduleOutcome{state: "asks", ended: at(scan.activityAt.UnixMilli())}
	case scan.reply != "" && scan.replyRefused:
		return scheduleOutcome{state: "failed", reason: "interrupted", ended: at(scan.replyAt)}
	case scan.reply != "":
		return scheduleOutcome{state: "done", ended: at(scan.replyAt)}
	case now.Sub(started) > 2*time.Minute:
		// Neither an answer nor an error, and no turn runs: the turn was
		// stopped (an abort leaves Pi alive and idle) or Pi ended mid-turn.
		return scheduleOutcome{state: "failed", reason: "interrupted"}
	}
	return scheduleOutcome{state: "running"}
}

// ---- The agent's routes ----

// agentSchedules serves /agent/v1/schedules[/<id>|/due] on the person's own
// agent socket. Creating needs a conversation's live launch context, which
// it records as the maker; changing, deleting and reading take it when the
// command runs in a conversation and work without it from the person's
// own terminal, which is the same Unix user.
func (c *ConversationController) agentSchedules(w http.ResponseWriter, r *http.Request) {
	if c == nil || c.home == "" {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	rest := strings.TrimPrefix(r.URL.Path, AgentSchedulesPath)
	if rest == "/due" {
		if r.Method != http.MethodPost || r.URL.RawQuery != "" {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
		c.detachWakeWork(func() { c.processDueWakes(context.Background()) })
		reply := map[string]any{"schema_version": 1, "due": 0}
		if next := c.nextScheduleWake(c.wakeNow()); !next.IsZero() {
			reply["next_at"] = stamp(next)
		}
		historyJSON(w, reply)
		return
	}
	id := ""
	if rest != "" {
		id = strings.TrimPrefix(rest, "/")
		if !strings.HasPrefix(rest, "/") || !scheduleIDPattern.MatchString(id) {
			snapshotError(w, 404, "route_not_found")
			return
		}
	}
	q, workspace, bad := parseScheduleQuery(r)
	if bad || workspace != "" && (id != "" || r.Method != http.MethodGet) {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	if q.current && c.staleLaunch(q) {
		snapshotError(w, 409, "current_context_stale")
		return
	}
	var reply map[string]any
	status, code := 0, ""
	switch {
	case r.Method == http.MethodGet && id == "":
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(45 * time.Second))
		reply, status, code = c.listSchedules(workspace, 0, false)
	case r.Method == http.MethodGet:
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(45 * time.Second))
		reply, status, code = c.showSchedule(id)
	case r.Method == http.MethodPost && id == "":
		if !q.current {
			snapshotError(w, 409, "current_context_required")
			return
		}
		var in scheduleInput
		if !decodeAgentBody(w, r, 16<<10, &in) {
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(30 * time.Second))
		reply, status, code = c.createSchedule(r.Context(), q, in)
	case r.Method == http.MethodPatch && id != "":
		var in scheduleInput
		if !decodeAgentBody(w, r, 16<<10, &in) {
			return
		}
		if in == (scheduleInput{}) {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(30 * time.Second))
		reply, status, code = c.updateSchedule(r.Context(), q.id, id, in)
	case r.Method == http.MethodDelete && id != "":
		if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
		by := "terminal"
		if q.current {
			by = q.id
		}
		reply, status, code = c.deleteSchedule(id, by)
	default:
		snapshotError(w, 404, "route_not_found")
		return
	}
	if status != 0 {
		scheduleHTTPError(w, status, code, reply)
		return
	}
	if q.current && reply["kind"] == "schedule_changed" && reply["replayed"] != true {
		reply["history_recorded"] = c.recordScheduleChange(r.Context(), q, reply)
	}
	historyJSON(w, scheduleContinuationView(reply, c.scheduleContinuationEnabled()))
}

func (c *ConversationController) showSchedule(id string, includeThinking ...bool) (map[string]any, int, string) {
	c.settleRuns()
	value, err := readSchedules(c.home)
	if err != nil {
		return nil, 503, "native_source_unavailable"
	}
	for _, s := range value.Schedules {
		if s.ID == id {
			return map[string]any{"schema_version": 1, "schedule": scheduleView(s, includeThinking...), "runs": runsView(s, maxScheduleRuns, false)}, 0, ""
		}
	}
	return nil, 404, "schedule_not_found"
}

// parseScheduleQuery reads an optional current launch context and an
// optional workspace filter.
func parseScheduleQuery(r *http.Request) (agentConversationQuery, string, bool) {
	values, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		return agentConversationQuery{}, "", true
	}
	workspace := ""
	if len(values["workspace_id"]) == 1 && len(values["current"]) == 0 {
		workspace = values.Get("workspace_id")
		if !idPattern.MatchString(workspace) || len(values) != 1 {
			return agentConversationQuery{}, "", true
		}
		return agentConversationQuery{}, workspace, false
	}
	if len(values) == 0 {
		return agentConversationQuery{}, "", false
	}
	q, bad := parseAgentConversation(r)
	if bad || !q.current {
		return agentConversationQuery{}, "", true
	}
	return q, "", false
}

// agentScheduleRuns serves /agent/v1/schedule-runs: GET lists one
// schedule's runs (?schedule=, or the schedule the current conversation is
// a run of), POST ?schedule= starts a run now.
func (c *ConversationController) agentScheduleRuns(w http.ResponseWriter, r *http.Request) {
	if c == nil || c.home == "" {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if r.URL.Path != AgentScheduleRunsPath {
		snapshotError(w, 404, "route_not_found")
		return
	}
	values, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	limit := 20
	if l := values["limit"]; len(l) == 1 {
		n, err := strconv.Atoi(l[0])
		if err != nil || n < 1 || n > maxScheduleRuns {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
		limit = n
		values.Del("limit")
	}
	scheduleID := ""
	var cur agentConversationQuery
	if len(values["schedule"]) == 1 && len(values) == 1 {
		scheduleID = values.Get("schedule")
		if !scheduleIDPattern.MatchString(scheduleID) {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
	} else {
		cr := r.Clone(r.Context())
		cr.URL.RawQuery = values.Encode()
		q, bad := parseAgentConversation(cr)
		if bad || !q.current || r.Method != http.MethodGet {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
		if c.staleLaunch(q) {
			snapshotError(w, 409, "current_context_stale")
			return
		}
		cur = q
	}
	switch r.Method {
	case http.MethodGet:
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(45 * time.Second))
		c.settleRuns()
		value, err := readSchedules(c.home)
		if err != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		for _, s := range value.Schedules {
			match := s.ID == scheduleID
			if cur.current {
				for _, run := range s.Runs {
					match = match || run.AgentID == cur.id
				}
			}
			if match {
				historyJSON(w, scheduleContinuationView(map[string]any{"schema_version": 1, "schedule_id": s.ID, "name": s.Name, "runs": runsView(s, limit, false)}, c.scheduleContinuationEnabled()))
				return
			}
		}
		if cur.current {
			snapshotError(w, 404, "not_a_scheduled_run")
			return
		}
		snapshotError(w, 404, "schedule_not_found")
	case http.MethodPost:
		if !decodeAgentBody(w, r, 64, &struct{}{}) {
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(55 * time.Second))
		reply, status, code := c.runNow(scheduleID, "agent")
		if status != 0 {
			scheduleHTTPError(w, status, code, reply)
			return
		}
		historyJSON(w, scheduleContinuationView(reply, c.scheduleContinuationEnabled()))
	default:
		snapshotError(w, 404, "route_not_found")
	}
}

// ---- The person's routes ----

// SchedulesHandler serves the Ajastukset place: GET /api/v1/schedules lists
// every schedule with its runs, POST /api/v1/schedules/<id> is the person's
// run_now, pause, resume, delete, seen or set_model. GET /api/v1/schedules/<id>
// previews the default for this schedule's workspace. Only the person's own browser
// reaches it, through the gateway's relay to this daemon.
func (c *ConversationController) SchedulesHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(c.cfg, c.trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if c.home == "" {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		if r.URL.RawQuery != "" || r.URL.EscapedPath() != r.URL.Path || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		includeThinking := r.Header.Get(scheduleThinkingHeader) == "1"
		includeContinuation := r.Header.Get(scheduleContinuationHeader) == "1" && c.scheduleContinuationEnabled()
		if r.URL.Path == SchedulesPath {
			if r.Method != http.MethodGet || r.ContentLength > 0 {
				snapshotError(w, 400, "invalid_request")
				return
			}
			_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(45 * time.Second))
			w.Header().Add("Vary", scheduleAttentionHeader)
			w.Header().Add("Vary", scheduleThinkingHeader)
			reply, status, code := c.listSchedules("", maxScheduleRuns, r.Header.Get(scheduleAttentionHeader) == "1", includeThinking)
			if status != 0 {
				snapshotError(w, status, code)
				return
			}
			if r.Header.Get(scheduleContinuationHeader) == "1" {
				w.Header().Add("Vary", scheduleContinuationHeader)
			}
			if includeContinuation {
				reply["continuation_enabled"] = true
			}
			historyJSONLegacy(w, scheduleContinuationView(reply, includeContinuation), !includeThinking)
			return
		}
		id := strings.TrimPrefix(r.URL.Path, SchedulesPath+"/")
		if !strings.HasPrefix(r.URL.Path, SchedulesPath+"/") || !scheduleIDPattern.MatchString(id) {
			snapshotError(w, 404, "route_not_found")
			return
		}
		if r.Method == http.MethodGet && r.ContentLength == 0 {
			_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(20 * time.Second))
			s, code := c.scheduleForSelection(id)
			if code != "" {
				snapshotError(w, scheduleModelStatus(code), code)
				return
			}
			choice, code := c.resolveScheduleModel(r.Context(), s.WorkspaceID, "")
			if code != "" {
				snapshotError(w, scheduleModelStatus(code), code)
				return
			}
			selection := map[string]any{"provider": choice.Provider, "model": choice.Model, "source": choice.Source}
			if includeThinking && choice.thinking != "" {
				selection["thinking"] = choice.thinking
			}
			historyJSONLegacy(w, map[string]any{"schema_version": 1, "default_selection": selection}, !includeThinking)
			return
		}
		if r.Method != http.MethodPost {
			snapshotError(w, 404, "route_not_found")
			return
		}
		var body struct {
			Action           string          `json:"action"`
			Model            json.RawMessage `json:"model"`
			Thinking         json.RawMessage `json:"thinking"`
			FallbackModel    json.RawMessage `json:"fallback_model"`
			FallbackThinking json.RawMessage `json:"fallback_thinking"`
			Run              json.RawMessage `json:"run"`
			ConversationMode json.RawMessage `json:"conversation_mode"`
		}
		if decodeControl(r, &body, 512) != nil || body.Action != "set_model" && (body.Model != nil || body.Thinking != nil) || body.Action != "set_fallback_model" && (body.FallbackModel != nil || body.FallbackThinking != nil) || body.Action != "acknowledge_run" && body.Run != nil || body.Action != "set_conversation_mode" && body.ConversationMode != nil {
			snapshotError(w, 400, "invalid_request")
			return
		}
		var reply map[string]any
		status, code := 0, ""
		switch body.Action {
		case "run_now":
			// Starting Pi can take longer than the socket's default five
			// seconds; stay below the gateway's finite-request ceiling.
			_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(55 * time.Second))
			reply, status, code = c.runNow(id, "person")
		case "pause", "resume", "seen":
			if body.Action == "resume" {
				_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(30 * time.Second))
			}
			reply, status, code = c.personSchedule(r.Context(), id, body.Action, includeThinking)
		case "acknowledge_run":
			var n int
			if json.Unmarshal(body.Run, &n) != nil || n <= 0 || int64(n) > 1<<53-1 {
				snapshotError(w, 400, "invalid_request")
				return
			}
			reply, status, code = c.acknowledgeScheduleRun(id, n)
		case "set_conversation_mode":
			var mode *string
			if json.Unmarshal(body.ConversationMode, &mode) != nil || mode == nil {
				snapshotError(w, 400, "invalid_request")
				return
			}
			reply, status, code = c.updateSchedule(r.Context(), "", id, scheduleInput{ConversationMode: mode}, includeThinking)
		case "set_model":
			var model *string
			if json.Unmarshal(body.Model, &model) != nil || model == nil || *model != "" && !scheduleModel.MatchString(*model) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			level := ""
			if body.Thinking != nil {
				if !includeThinking || json.Unmarshal(body.Thinking, &level) != nil || !validThinking(level) || *model == "" {
					snapshotError(w, 400, "invalid_request")
					return
				}
			}
			_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(30 * time.Second))
			reply, status, code = c.updateSchedule(r.Context(), "", id, scheduleInput{Model: model, Thinking: &level}, includeThinking)
		case "set_fallback_model":
			var fallback *string
			if json.Unmarshal(body.FallbackModel, &fallback) != nil || fallback == nil || *fallback != "" && !scheduleModel.MatchString(*fallback) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			level := ""
			if body.FallbackThinking != nil {
				if !includeThinking || json.Unmarshal(body.FallbackThinking, &level) != nil || !validThinking(level) || *fallback == "" {
					snapshotError(w, 400, "invalid_request")
					return
				}
			}
			_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(30 * time.Second))
			reply, status, code = c.updateSchedule(r.Context(), "", id, scheduleInput{FallbackModel: fallback, FallbackThinking: &level}, includeThinking)
		case "delete":
			reply, status, code = c.deleteSchedule(id, "person", includeThinking)
		default:
			snapshotError(w, 400, "invalid_request")
			return
		}
		if status != 0 {
			scheduleHTTPError(w, status, code, reply)
			return
		}
		historyJSONLegacy(w, scheduleContinuationView(reply, includeContinuation), !includeThinking)
	})
}

// FixtureSchedule creates a schedule for the conversation's live launch, as
// open-habitat agent schedule create run by its Pi would, and returns the
// reply. It is not mounted by the product and refuses outside the
// browser-host controller.
func (c *ConversationController) FixtureSchedule(id string, body []byte) (int, []byte) {
	if !c.fixture || !strings.HasPrefix(id, "pi:") {
		return 400, nil
	}
	c.mu.Lock()
	s := c.sessions[strings.TrimPrefix(id, "pi:")]
	q := agentConversationQuery{id: id, current: true}
	if s != nil && s.rpc != nil {
		q.workspace, q.generation = s.workspace, s.rpc.processGeneration
	}
	c.mu.Unlock()
	if c.staleLaunch(q) {
		return 409, nil
	}
	var in scheduleInput
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	if dec.Decode(&in) != nil {
		return 400, nil
	}
	reply, status, code := c.createSchedule(context.Background(), q, in)
	if status != 0 {
		b, _ := json.Marshal(map[string]string{"code": code})
		return status, b
	}
	if reply["replayed"] != true {
		reply["history_recorded"] = c.recordScheduleChange(context.Background(), q, reply)
	}
	b, _ := json.Marshal(reply)
	return 200, b
}
