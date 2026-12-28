//go:build linux

package daemon

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// Scheduled agent runs: recurring work an agent does for the person without
// anyone starting it. The person asks an agent in any conversation ("check
// the README every Monday morning"); the agent writes the prompt and runs
// `open-habitat agent schedule create`. Every run is a new conversation in
// the schedule's workspace whose first message is the prompt, carried in a
// scheduleblock that says who sent it. The person sees every schedule in the
// Ajastukset place, pauses, resumes, runs now and deletes it there, and asks
// an agent for any other change.
//
// Creating is an ordinary agent capability with no switch of its own (Jari
// 29.11.2026): Pi already runs as the person with a shell and could write a
// crontab line, so a switch would close only Habitat's visible route. What
// protects the person is that this route is visible: Habitat's line in the
// conversation that made or changed a schedule, a schedule stays new until
// the person opens it, the place counts what needs them, and every run's
// first line names its schedule. The administrator's site switch and
// per-person maximum (site facts) bound the capacity; the administrator
// never sees or uses anyone's schedules.
//
// A schedule is the person's own state, not Pi history: it lives with its
// run index in ~/.local/state/open-habitat/schedules.json (0600) beside
// wakes.json, written by this daemon only, and the wakes' timer machinery
// (the in-process timer and the person's systemd user timer running `agent
// wake due`) fires both. A run's outcome is read from its conversation;
// Habitat stores no summary of its own.
const (
	// Paused schedules count too, so the file stays bounded.
	maxStoredSchedules = 120
	maxScheduleRuns    = 60
	maxSchedulePrompt  = 8000
	maxSchedulesFile   = 4 << 20
	// The optional fallback values live beside the schedule file in a file an
	// older Habitat does not read, so it keeps loading a newer schedules.json.
	scheduleFallbacksFileName = "schedule-fallbacks.json"
	maxScheduleFallbacksFile  = 1 << 20
	// The optional own thinking levels live in their own sidecar too, so an
	// older Habitat still loads the schedules themselves.
	scheduleThinkingFileName = "schedule-thinking.json"
	maxScheduleThinkingFile  = 256 << 10
	// A run that falls while Habitat could not start it is made up for once,
	// late, when that is within this window; older misses are only recorded.
	scheduleCatchUp = 24 * time.Hour
	scheduleLate    = 2 * time.Minute
	// Runs due at the same minute start over this spread, by schedule id.
	scheduleSpread = 3 * time.Minute
	// Three failed runs in a row pause the schedule.
	scheduleFailuresToPause = 3
	// A run whose conversation shows no outcome is checked this often.
	scheduleOutcomeEvery = time.Minute
	// Skipped runs recorded per catch-up, at most.
	maxSkippedRecords = 10
)

var (
	scheduleIDPattern = regexp.MustCompile(`^sch_[0-9a-f]{16}$`)
	scheduleTime      = regexp.MustCompile(`^([01][0-9]|2[0-3]):([0-5][0-9])$`)
	scheduleModel     = regexp.MustCompile(`^([a-z0-9][a-z0-9._-]{0,39})/([A-Za-z0-9][A-Za-z0-9._:@/-]{0,159})$`)
	weekdayNames      = []string{"sun", "mon", "tue", "wed", "thu", "fri", "sat"}
)

type scheduleChange struct {
	// AgentID is the conversation that made the change; empty for a
	// command run outside a Habitat conversation.
	AgentID string `json:"agent_id,omitempty"`
	At      string `json:"at"`
	// What: created, updated, paused, resumed.
	What string `json:"what"`
}

type scheduleRun struct {
	// N is the run's number; a skipped run has none.
	N         int    `json:"n,omitempty"`
	DueAt     string `json:"due_at"`
	StartedAt string `json:"started_at,omitempty"`
	EndedAt   string `json:"ended_at,omitempty"`
	// running, done, asks, failed or skipped.
	State   string `json:"state"`
	Reason  string `json:"reason,omitempty"`
	AgentID string `json:"agent_id,omitempty"`
	// Model snapshots the checked pair. Older runs can record the empty
	// native default or omit the field entirely.
	Model   *string               `json:"model,omitempty"`
	Refusal *scheduleModelRefusal `json:"refusal,omitempty"`
	// The fallback pair used or tried for this run and why it took over.
	FallbackModel  *string `json:"-"`
	FallbackReason string  `json:"-"`
	// Trigger: schedule (its time came), person (Aja nyt) or agent.
	Trigger string `json:"trigger,omitempty"`
	// CatchUp names the late run that was made instead of a skipped one.
	CatchUp int `json:"catch_up_run,omitempty"`
	// Acknowledgment dismisses attention, never the recorded outcome.
	Acknowledged bool                 `json:"acknowledged,omitempty"`
	Evidence     *scheduleFailureFact `json:"failure_evidence,omitempty"`
	Admission    *scheduleAdmission   `json:"admission,omitempty"`
}

type schedule struct {
	ID               string   `json:"id"`
	Name             string   `json:"name"`
	WorkspaceID      string   `json:"workspace_id"`
	Prompt           string   `json:"prompt"`
	Every            string   `json:"every"`
	On               []string `json:"on,omitempty"`
	Day              int      `json:"day,omitempty"`
	Time             string   `json:"time"`
	Zone             string   `json:"zone"`
	Model            string   `json:"model,omitempty"`
	Thinking         string   `json:"-"`
	FallbackModel    string   `json:"-"`
	FallbackThinking string   `json:"-"`
	Notify           string   `json:"notify"`
	ConversationMode string   `json:"conversation_mode,omitempty"`
	// active, paused or paused_after_failures.
	State string `json:"state"`
	// PausedBy: person, agent, failures, workspace or model.
	PausedBy     string                `json:"paused_by,omitempty"`
	PausedAt     string                `json:"paused_at,omitempty"`
	ModelRefusal *scheduleModelRefusal `json:"model_refusal,omitempty"`
	// ResumedAt starts the count of failures in a row afresh.
	ResumedAt string `json:"resumed_at,omitempty"`
	// New until the person has opened the schedule.
	New            bool            `json:"new"`
	CreatedBy      scheduleChange  `json:"created_by"`
	ChangedBy      *scheduleChange `json:"changed_by,omitempty"`
	IdempotencyKey string          `json:"idempotency_key,omitempty"`
	// NextAt is the next due time while active, kept so that a run missed
	// while the daemon was down is known when it comes back.
	NextAt   string        `json:"next_at,omitempty"`
	RunCount int           `json:"run_count"`
	Runs     []scheduleRun `json:"runs"`
}

type schedulesFile struct {
	SchemaVersion int        `json:"schema_version"`
	Schedules     []schedule `json:"schedules"`
}

type scheduleFallbacksFile struct {
	SchemaVersion int                      `json:"schema_version"`
	Schedules     []scheduleFallbackRecord `json:"schedules"`
}

type scheduleFallbackRecord struct {
	ScheduleID string                `json:"schedule_id"`
	Model      string                `json:"fallback_model,omitempty"`
	Runs       []scheduleRunFallback `json:"runs,omitempty"`
}

type scheduleRunFallback struct {
	N      int    `json:"n"`
	Model  string `json:"fallback_model"`
	Reason string `json:"fallback_reason"`
}

type scheduleThinkingFile struct {
	SchemaVersion int                      `json:"schema_version"`
	Schedules     []scheduleThinkingRecord `json:"schedules"`
}

type scheduleThinkingRecord struct {
	ScheduleID       string `json:"schedule_id"`
	Model            string `json:"model,omitempty"`
	Thinking         string `json:"thinking,omitempty"`
	FallbackModel    string `json:"fallback_model,omitempty"`
	FallbackThinking string `json:"fallback_thinking,omitempty"`
}

func validFallbackReason(reason string) bool {
	switch reason {
	case "model_unavailable", "schedule_model_required", "provider_usage_limit", "provider_rate_limit", "provider_access_denied":
		return true
	}
	return false
}

// schedulesLock serializes every read-change-replace of the file.
var schedulesLock sync.Mutex

var errSchedulesUnreadable = errors.New("schedules unreadable")

func validScheduleName(name string) bool { return scheduleblock.ValidName(name) }

func validSchedulePrompt(p string) bool {
	return strings.TrimSpace(p) != "" && len(p) <= maxSchedulePrompt && !strings.ContainsRune(p, 0)
}

// cadence is a schedule's when: its vocabulary is what the browser can say
// in words, with daily as the finest step.
type cadence struct {
	Every string
	On    []string
	Day   int
	Time  string
	Zone  string
}

func (k cadence) valid() bool {
	if !scheduleTime.MatchString(k.Time) || k.Zone == "" || len(k.Zone) > 64 {
		return false
	}
	if _, err := time.LoadLocation(k.Zone); err != nil || k.Zone == "Local" {
		return false
	}
	switch k.Every {
	case "daily", "weekdays":
		return len(k.On) == 0 && k.Day == 0
	case "weekly":
		if len(k.On) == 0 || len(k.On) > 7 || k.Day != 0 {
			return false
		}
		seen := map[string]bool{}
		for _, d := range k.On {
			if weekdayIndex(d) < 0 || seen[d] {
				return false
			}
			seen[d] = true
		}
		return true
	case "monthly":
		return len(k.On) == 0 && k.Day >= 1 && k.Day <= 28
	}
	return false
}

func weekdayIndex(name string) int {
	for i, n := range weekdayNames {
		if n == name {
			return i
		}
	}
	return -1
}

// sortedWeekdays orders days Monday first, as the person reads a week.
func sortedWeekdays(days []string) []string {
	out := append([]string{}, days...)
	sort.Slice(out, func(i, j int) bool { return (weekdayIndex(out[i])+6)%7 < (weekdayIndex(out[j])+6)%7 })
	return out
}

func (s schedule) cadence() cadence {
	return cadence{Every: s.Every, On: s.On, Day: s.Day, Time: s.Time, Zone: s.Zone}
}

// next is the first due time strictly after `after`, as a wall-clock time
// in the schedule's zone, so 6.00 stays 6.00 across daylight saving.
func (k cadence) next(after time.Time) time.Time {
	loc, err := time.LoadLocation(k.Zone)
	if err != nil {
		return time.Time{}
	}
	m := scheduleTime.FindStringSubmatch(k.Time)
	if m == nil {
		return time.Time{}
	}
	hour, minute := int(m[1][0]-'0')*10+int(m[1][1]-'0'), int(m[2][0]-'0')*10+int(m[2][1]-'0')
	local := after.In(loc)
	for i := 0; i < 62; i++ {
		day := time.Date(local.Year(), local.Month(), local.Day()+i, hour, minute, 0, 0, loc)
		if !day.After(after) {
			continue
		}
		wd := day.Weekday()
		switch k.Every {
		case "daily":
			return day
		case "weekdays":
			if wd >= time.Monday && wd <= time.Friday {
				return day
			}
		case "weekly":
			for _, d := range k.On {
				if weekdayIndex(d) == int(wd) {
					return day
				}
			}
		case "monthly":
			if day.Day() == k.Day {
				return day
			}
		}
	}
	return time.Time{}
}

// words says the cadence in English for the agent (the browser says it in
// the person's language from the fields).
func (k cadence) words() string {
	long := map[string]string{"mon": "Monday", "tue": "Tuesday", "wed": "Wednesday", "thu": "Thursday", "fri": "Friday", "sat": "Saturday", "sun": "Sunday"}
	at := " at " + k.Time + " " + k.Zone
	switch k.Every {
	case "daily":
		return "every day" + at
	case "weekdays":
		return "every weekday" + at
	case "monthly":
		return "on day " + strconv.Itoa(k.Day) + " of every month" + at
	}
	names := []string{}
	for _, d := range sortedWeekdays(k.On) {
		names = append(names, long[d])
	}
	return "every " + strings.Join(names, ", ") + at
}

// spread is the schedule's fixed offset after its due time, so runs due at
// the same minute do not all start Pi at once.
func (s schedule) spread() time.Duration {
	h := sha256.Sum256([]byte(s.ID))
	return time.Duration(binary.BigEndian.Uint64(h[:8])%uint64(scheduleSpread/time.Second)) * time.Second
}

func parseStamp(s string) time.Time {
	t, _ := time.Parse(time.RFC3339Nano, s)
	return t
}

func (r scheduleRun) valid() bool {
	if r.Admission != nil && !r.Admission.valid(r) {
		return false
	}
	if !validStamp(r.DueAt) || r.N < 0 || r.CatchUp < 0 || r.Acknowledged && r.State != "failed" ||
		r.Evidence != nil && (r.State != "failed" || r.Reason != "turn_error" || !r.Evidence.valid()) {
		return false
	}
	if r.Model != nil && (*r.Model != "" && !scheduleModel.MatchString(*r.Model) || r.State == "skipped") {
		return false
	}
	if r.FallbackModel != nil || r.FallbackReason != "" {
		if r.FallbackModel == nil || !scheduleModel.MatchString(*r.FallbackModel) || !validFallbackReason(r.FallbackReason) || r.State == "skipped" {
			return false
		}
	}
	if (r.Reason == ScheduleModelInteractiveOnly) != (r.Refusal != nil) || r.Refusal != nil &&
		(!r.Refusal.valid() || r.State != "failed" || r.AgentID != "" || r.Model == nil || *r.Model != r.Refusal.Choice.pair()) {
		return false
	}
	for _, s := range []string{r.StartedAt, r.EndedAt} {
		if s != "" && !validStamp(s) {
			return false
		}
	}
	if r.AgentID != "" && (!strings.HasPrefix(r.AgentID, "pi:") || !sessionIDPattern.MatchString(strings.TrimPrefix(r.AgentID, "pi:"))) {
		return false
	}
	switch r.Trigger {
	case "", "schedule", "person", "agent":
	default:
		return false
	}
	switch r.State {
	case "skipped":
		return r.N == 0 && r.AgentID == ""
	case "running", "done", "asks", "failed":
		return r.N >= 1
	}
	return false
}

func (c scheduleChange) valid() bool {
	if !validStamp(c.At) || c.AgentID != "" && (!strings.HasPrefix(c.AgentID, "pi:") || !sessionIDPattern.MatchString(strings.TrimPrefix(c.AgentID, "pi:"))) {
		return false
	}
	switch c.What {
	case "created", "updated", "paused", "resumed":
		return true
	}
	return false
}

func (s schedule) valid() bool {
	if s.ConversationMode != "" && s.ConversationMode != "continue" {
		return false
	}
	if !scheduleIDPattern.MatchString(s.ID) || !validScheduleName(s.Name) || !idPattern.MatchString(s.WorkspaceID) || !validSchedulePrompt(s.Prompt) || !s.cadence().valid() || s.Model != "" && !scheduleModel.MatchString(s.Model) || s.Thinking != "" && (s.Model == "" || !validThinking(s.Thinking)) || s.FallbackModel != "" && !scheduleModel.MatchString(s.FallbackModel) || s.FallbackThinking != "" && (s.FallbackModel == "" || !validThinking(s.FallbackThinking)) || s.RunCount < 0 || len(s.Runs) > maxScheduleRuns+maxSkippedRecords+1 {
		return false
	}
	if s.Notify != "always" && s.Notify != "attention" {
		return false
	}
	switch s.State {
	case "active":
		if s.PausedBy != "" || s.NextAt != "" && !validStamp(s.NextAt) {
			return false
		}
	case "paused", "paused_after_failures":
		switch s.PausedBy {
		case "person", "agent", "failures", "workspace", "model":
		default:
			return false
		}
	default:
		return false
	}
	if (s.PausedBy == "model") != (s.ModelRefusal != nil) || s.ModelRefusal != nil && (!s.ModelRefusal.valid() || s.State != "paused") {
		return false
	}
	for _, t := range []string{s.PausedAt, s.ResumedAt} {
		if t != "" && !validStamp(t) {
			return false
		}
	}
	if s.IdempotencyKey != "" && !sessionIDPattern.MatchString(s.IdempotencyKey) || !s.CreatedBy.valid() || s.ChangedBy != nil && !s.ChangedBy.valid() {
		return false
	}
	for _, r := range s.Runs {
		if !r.valid() || r.N > s.RunCount {
			return false
		}
	}
	return true
}

// readSchedules returns the person's schedules. A missing file is none; an
// unsafe or unreadable one is an error, never silently empty, so a write
// does not replace schedules it could not read.
func readSchedules(home string) (schedulesFile, error) {
	result := schedulesFile{SchemaVersion: 1, Schedules: []schedule{}}
	dir, err := personalDir(home, false, ".local", "state", "open-habitat")
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	defer dir.Close()
	b, err := readOwnedFile(dir, "schedules.json", maxSchedulesFile)
	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	var value schedulesFile
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&value) != nil || dec.Decode(new(any)) != io.EOF || (value.SchemaVersion != 1 && value.SchemaVersion != 2) || len(value.Schedules) > maxStoredSchedules {
		return result, errors.New("invalid schedules file")
	}
	fallbacks, err := readScheduleFallbacks(dir)
	if err != nil {
		return result, err
	}
	thinking, err := readScheduleThinking(dir)
	if err != nil {
		return result, err
	}
	for i := range value.Schedules {
		s := &value.Schedules[i]
		if rec, ok := fallbacks[s.ID]; ok {
			s.FallbackModel = rec.Model
			for j := range s.Runs {
				for _, r := range rec.Runs {
					if s.Runs[j].N == r.N && s.Runs[j].Admission == nil {
						s.Runs[j].FallbackModel = new(r.Model)
						s.Runs[j].FallbackReason = r.Reason
						break
					}
				}
			}
		}
		for j := range s.Runs {
			r := &s.Runs[j]
			if r.Admission == nil {
				continue
			}
			if value.SchemaVersion != 2 {
				return result, errors.New("unversioned schedule admission")
			}
			if a := r.Admission.latest(); a != nil && a.FallbackReason != "" {
				r.FallbackModel, r.FallbackReason = new(a.Model), a.FallbackReason
			}
		}
		if rec, ok := thinking[s.ID]; ok {
			if s.Model != "" && (rec.Model == "" || rec.Model == s.Model) {
				s.Thinking = rec.Thinking
			}
			if s.FallbackModel != "" && (rec.FallbackModel == "" || rec.FallbackModel == s.FallbackModel) {
				s.FallbackThinking = rec.FallbackThinking
			}
		}
	}
	seen := map[string]bool{}
	for _, s := range value.Schedules {
		if !s.valid() || seen[s.ID] || s.ConversationMode != "" && value.SchemaVersion != 2 {
			return result, errors.New("invalid schedules file")
		}
		seen[s.ID] = true
	}
	if value.Schedules == nil {
		value.Schedules = []schedule{}
	}
	return value, nil
}

// readScheduleFallbacks reads the newer optional values kept outside
// schedules.json so an older Habitat still loads the schedules themselves.
func readScheduleFallbacks(dir *os.File) (map[string]scheduleFallbackRecord, error) {
	out := map[string]scheduleFallbackRecord{}
	b, err := readOwnedFile(dir, scheduleFallbacksFileName, maxScheduleFallbacksFile)
	if errors.Is(err, os.ErrNotExist) {
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	var value scheduleFallbacksFile
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&value) != nil || dec.Decode(new(any)) != io.EOF || value.SchemaVersion != 1 || len(value.Schedules) > maxStoredSchedules {
		return nil, errors.New("invalid schedule fallbacks file")
	}
	for _, rec := range value.Schedules {
		if !scheduleIDPattern.MatchString(rec.ScheduleID) || rec.Model != "" && !scheduleModel.MatchString(rec.Model) {
			return nil, errors.New("invalid schedule fallbacks file")
		}
		if _, dup := out[rec.ScheduleID]; dup {
			return nil, errors.New("invalid schedule fallbacks file")
		}
		seen := map[int]bool{}
		for _, r := range rec.Runs {
			if r.N < 1 || seen[r.N] || !scheduleModel.MatchString(r.Model) || !validFallbackReason(r.Reason) {
				return nil, errors.New("invalid schedule fallbacks file")
			}
			seen[r.N] = true
		}
		out[rec.ScheduleID] = rec
	}
	return out, nil
}

// readScheduleThinking reads the own thinking levels kept outside
// schedules.json so an older Habitat still loads the schedules themselves.
func readScheduleThinking(dir *os.File) (map[string]scheduleThinkingRecord, error) {
	out := map[string]scheduleThinkingRecord{}
	b, err := readOwnedFile(dir, scheduleThinkingFileName, maxScheduleThinkingFile)
	if errors.Is(err, os.ErrNotExist) {
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	var value scheduleThinkingFile
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&value) != nil || dec.Decode(new(any)) != io.EOF || value.SchemaVersion != 1 || len(value.Schedules) > maxStoredSchedules {
		return nil, errors.New("invalid schedule thinking file")
	}
	for _, rec := range value.Schedules {
		if !scheduleIDPattern.MatchString(rec.ScheduleID) || rec.Model != "" && !scheduleModel.MatchString(rec.Model) || rec.Thinking != "" && !validThinking(rec.Thinking) || rec.FallbackModel != "" && !scheduleModel.MatchString(rec.FallbackModel) || rec.FallbackThinking != "" && !validThinking(rec.FallbackThinking) {
			return nil, errors.New("invalid schedule thinking file")
		}
		if _, dup := out[rec.ScheduleID]; dup {
			return nil, errors.New("invalid schedule thinking file")
		}
		out[rec.ScheduleID] = rec
	}
	return out, nil
}

// saveSchedules trims each schedule's runs and replaces the file atomically.
func saveSchedules(home string, value schedulesFile) error {
	for i := range value.Schedules {
		s := &value.Schedules[i]
		if s.Runs == nil {
			s.Runs = []scheduleRun{}
		}
		if len(s.Runs) > maxScheduleRuns {
			s.Runs = s.Runs[len(s.Runs)-maxScheduleRuns:]
		}
	}
	if value.SchemaVersion == 0 {
		value.SchemaVersion = 1
	}
	if value.SchemaVersion != 1 && value.SchemaVersion != 2 {
		return errors.New("invalid schedules version")
	}
	fallbacks := scheduleFallbacksFile{SchemaVersion: 1, Schedules: []scheduleFallbackRecord{}}
	thinking := scheduleThinkingFile{SchemaVersion: 1, Schedules: []scheduleThinkingRecord{}}
	for _, s := range value.Schedules {
		if s.ConversationMode == "continue" {
			value.SchemaVersion = 2
		}
		rec := scheduleFallbackRecord{ScheduleID: s.ID, Model: s.FallbackModel}
		for _, r := range s.Runs {
			if r.Admission != nil {
				if !r.Admission.valid(r) {
					return errors.New("invalid schedule admission")
				}
				value.SchemaVersion = 2
				// Attempt intent must be committed with the run, not ahead
				// of it in the compatibility sidecar.
				continue
			}
			if r.FallbackModel == nil && r.FallbackReason == "" {
				continue
			}
			if r.FallbackModel == nil || !scheduleModel.MatchString(*r.FallbackModel) || !validFallbackReason(r.FallbackReason) {
				return errors.New("invalid run fallback")
			}
			rec.Runs = append(rec.Runs, scheduleRunFallback{N: r.N, Model: *r.FallbackModel, Reason: r.FallbackReason})
		}
		if rec.Model != "" || len(rec.Runs) > 0 {
			fallbacks.Schedules = append(fallbacks.Schedules, rec)
		}
		if s.Thinking != "" || s.FallbackThinking != "" {
			thinking.Schedules = append(thinking.Schedules, scheduleThinkingRecord{ScheduleID: s.ID, Model: s.Model, Thinking: s.Thinking, FallbackModel: s.FallbackModel, FallbackThinking: s.FallbackThinking})
		}
	}
	var b, fb, tb bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(value)
	if b.Len() > maxSchedulesFile {
		return errors.New("schedules exceed readable bound")
	}
	enc = json.NewEncoder(&fb)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(fallbacks)
	if fb.Len() > maxScheduleFallbacksFile {
		return errors.New("schedule fallbacks exceed readable bound")
	}
	enc = json.NewEncoder(&tb)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(thinking)
	if tb.Len() > maxScheduleThinkingFile {
		return errors.New("schedule thinking exceed readable bound")
	}
	dir, err := personalDir(home, true, ".local", "state", "open-habitat")
	if err != nil {
		return err
	}
	defer dir.Close()
	if err := writePersonalFile(dir, scheduleFallbacksFileName, fb.Bytes()); err != nil {
		return err
	}
	if err := writePersonalFile(dir, scheduleThinkingFileName, tb.Bytes()); err != nil {
		return err
	}
	return writePersonalFile(dir, "schedules.json", b.Bytes())
}

// changeSchedules runs change on the person's schedules under the lock and
// saves them when it says so.
func changeSchedules(home string, change func(*schedulesFile) (bool, error)) error {
	schedulesLock.Lock()
	defer schedulesLock.Unlock()
	value, err := readSchedules(home)
	if err != nil {
		return errSchedulesUnreadable
	}
	save, err := change(&value)
	if err != nil || !save {
		return err
	}
	return saveSchedules(home, value)
}

func newScheduleID() (string, error) {
	var random [8]byte
	if _, err := rand.Read(random[:]); err != nil {
		return "", err
	}
	return "sch_" + hex.EncodeToString(random[:]), nil
}

func activeSchedules(value schedulesFile) int {
	n := 0
	for _, s := range value.Schedules {
		if s.State == "active" {
			n++
		}
	}
	return n
}

// runningRun is the schedule's run still going, if any.
func (s schedule) runningRun() *scheduleRun {
	for i := len(s.Runs) - 1; i >= 0; i-- {
		if s.Runs[i].State == "running" {
			return &s.Runs[i]
		}
	}
	return nil
}

// previousRun is the newest run with a conversation that has ended.
func (s schedule) previousRun() *scheduleRun {
	for i := len(s.Runs) - 1; i >= 0; i-- {
		if r := s.Runs[i]; r.AgentID != "" && r.State != "skipped" {
			return &s.Runs[i]
		}
	}
	return nil
}

// failuresInARow counts the newest runs that failed since the schedule was
// last resumed, skipped runs aside.
func (s schedule) failuresInARow() int {
	since := parseStamp(s.ResumedAt)
	n := 0
	for i := len(s.Runs) - 1; i >= 0; i-- {
		r := s.Runs[i]
		if r.State == "skipped" {
			continue
		}
		if r.State != "failed" || !since.IsZero() && !parseStamp(r.DueAt).After(since) && !parseStamp(r.StartedAt).After(since) {
			break
		}
		n++
	}
	return n
}

// ---- The site's and the person's switches ----

// scheduleGate says whether scheduled runs are available to this person
// now and their maximum: a zero limit and an unreadable rule both stop
// new runs, but only a known zero is a deliberate pause.
func (c *ConversationController) scheduleGate() (bool, string, int) {
	read := c.siteRules
	if read == nil {
		if c.fixture {
			return true, "", siterules.DefaultScheduleLimit
		}
		read = installedSiteRules
	}
	facts, err := read()
	if c.fixture && err == nil && len(facts.Entries) == 0 {
		return true, "", siterules.DefaultScheduleLimit
	}
	return scheduleRuleGate(facts, err, func() (siteFacts, error) { return loadSite(siteOriginPath) })
}

func scheduleRuleGate(facts siterules.Snapshot, err error, readSite func() (siteFacts, error)) (bool, string, int) {
	if errors.Is(err, core.ErrOperatorFileMissing) {
		// Before the first rules apply, use the default only if there is
		// no predecessor projection. A rejected origin record cannot establish
		// that no legacy limit was declared.
		legacy, siteErr := readSite()
		if errors.Is(siteErr, core.ErrOperatorFileMissing) || (siteErr == nil && !legacy.legacySchedules) {
			return true, "", siterules.DefaultScheduleLimit
		}
	}
	if err == nil {
		limit, _, err := siterules.Value[int](facts, siterules.ScheduledRuns)
		if err == nil {
			if limit > 0 {
				return true, "", limit
			}
			return false, "site_disabled", 0
		}
	}
	return false, "site_rules_unavailable", 0
}

// ---- Views ----

func runView(r scheduleRun) map[string]any {
	v := map[string]any{"due_at": r.DueAt, "state": r.State}
	if r.N > 0 {
		v["n"] = r.N
	}
	if r.continued() {
		v["continued"] = true
		if r.State == "running" && r.Admission.latest().DispatchAt == "" {
			v["state"] = "waiting"
		}
		// A retry is still the same occurrence. Its link begins at the
		// first proven native input, even when the answer used the fallback.
		for _, attempt := range r.Admission.Attempts {
			if attempt.Start != "" && v["start_entry_key"] == nil {
				v["start_entry_key"] = attempt.Start
			}
			if m := attempt.Memory; m != nil && m.State != "preparing" {
				// A retry's fit check must not replace the first attempt's note.
				if _, prior := v["memory"]; !prior {
					v["memory"] = scheduleMemoryView(m)
				}
			}
		}
	}
	for k, s := range map[string]string{"started_at": r.StartedAt, "ended_at": r.EndedAt, "reason": r.Reason, "agent_id": r.AgentID, "trigger": r.Trigger} {
		if s != "" {
			v[k] = s
		}
	}
	if r.CatchUp > 0 {
		v["catch_up_run"] = r.CatchUp
	}
	if r.Model != nil {
		v["model"] = *r.Model
	}
	if r.FallbackModel != nil {
		v["fallback_model"] = *r.FallbackModel
		if r.FallbackReason != "" {
			v["fallback_reason"] = r.FallbackReason
		}
	}
	if r.Refusal != nil {
		v["refusal"] = r.Refusal
	}
	if r.continued() && v["state"] == "waiting" {
		delete(v, "started_at")
	} else if r.StartedAt != "" {
		if late := parseStamp(r.StartedAt).Sub(parseStamp(r.DueAt)); late > scheduleLate {
			v["late_seconds"] = int64(late / time.Second)
		}
	}
	return v
}

// Skipped and in-progress attempts do not replace the last known outcome.
// Acknowledging the latest outcome never brings back a superseded notice.
func (s schedule) attentionRun() map[string]any {
	for i := len(s.Runs) - 1; i >= 0; i-- {
		r := s.Runs[i]
		if r.State == "running" || r.State == "skipped" {
			continue
		}
		if r.State == "failed" && !r.Acknowledged {
			return attentionRunView(r)
		}
		break
	}
	return nil
}

func attentionRunView(r scheduleRun) map[string]any {
	v := runView(r)
	if r.Evidence != nil {
		v["failure_evidence"] = r.Evidence
	}
	return v
}

// scheduleView is a schedule on the wire (agent-schedule.schema.json#/$defs/schedule):
// what `agent schedule list` prints and what the Ajastukset page draws.
func scheduleView(s schedule, includeThinking ...bool) map[string]any {
	k := s.cadence()
	v := map[string]any{
		"id": s.ID, "name": s.Name, "workspace_id": s.WorkspaceID, "prompt": s.Prompt,
		"every": s.Every, "time": s.Time, "zone": s.Zone, "cadence_text": k.words(),
		"notify": s.Notify, "state": s.State, "new": s.New, "run_count": s.RunCount,
		"created_by": changeView(s.CreatedBy),
	}
	if s.ConversationMode != "" {
		v["conversation_mode"] = s.ConversationMode
	}
	if s.Every == "weekly" {
		v["on"] = sortedWeekdays(s.On)
	}
	if s.Every == "monthly" {
		v["day"] = s.Day
	}
	if s.Model != "" {
		v["model"] = s.Model
	}
	if len(includeThinking) > 0 && includeThinking[0] {
		if s.Thinking != "" {
			v["thinking"] = s.Thinking
		}
		if s.FallbackThinking != "" {
			v["fallback_thinking"] = s.FallbackThinking
		}
	}
	if s.FallbackModel != "" {
		v["fallback_model"] = s.FallbackModel
	}
	if s.State != "active" {
		v["paused_by"] = s.PausedBy
		if s.ModelRefusal != nil {
			v["model_refusal"] = s.ModelRefusal
		}
		if s.PausedAt != "" {
			v["paused_at"] = s.PausedAt
		}
	} else if s.NextAt != "" {
		v["next_run_at"] = s.NextAt
	}
	if s.ChangedBy != nil {
		v["changed_by"] = changeView(*s.ChangedBy)
	}
	for i := len(s.Runs) - 1; i >= 0; i-- {
		if s.Runs[i].State != "skipped" || i == len(s.Runs)-1 {
			v["last_run"] = runView(s.Runs[i])
			break
		}
	}
	return v
}

func changeView(c scheduleChange) map[string]any {
	v := map[string]any{"at": c.At, "what": c.What}
	if c.AgentID != "" {
		v["agent_id"] = c.AgentID
	} else {
		v["agent_id"] = nil
	}
	return v
}

// runsView lists a schedule's runs newest first, at most limit.
func runsView(s schedule, limit int, attention bool) []map[string]any {
	project := runView
	if attention {
		project = attentionRunView
	}
	out := []map[string]any{}
	for i := len(s.Runs) - 1; i >= 0 && len(out) < limit; i-- {
		out = append(out, project(s.Runs[i]))
	}
	return out
}
