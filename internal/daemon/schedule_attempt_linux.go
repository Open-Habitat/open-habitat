//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"regexp"
	"strings"
	"time"
)

const scheduleSettleType = "oh-schedule-settled"

var scheduleAdmissionID = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

// The occurrence owns one admission ID. Each attempt is reserved before its
// native call; DispatchAt means that a lost response is ambiguous, not an
// invitation to send again. No public schedule writer opts in yet.
type scheduleAdmission struct {
	ID        string            `json:"id"`
	ExpiresAt string            `json:"expires_at,omitempty"`
	Attempts  []scheduleAttempt `json:"attempts"`
}

type scheduleAttempt struct {
	DispatchAt     string                `json:"dispatch_at,omitempty"`
	Start          string                `json:"start_entry,omitempty"`
	Settle         string                `json:"settle_entry,omitempty"`
	Model          string                `json:"model,omitempty"`
	Thinking       string                `json:"thinking,omitempty"`
	FallbackReason string                `json:"fallback_reason,omitempty"`
	Memory         *scheduleMemoryResult `json:"memory,omitempty"`
	MemorySample   *scheduleMemorySample `json:"memory_sample,omitempty"`
}

func reserveScheduleAdmission() (*scheduleAdmission, error) {
	id, ok := uuid()
	if !ok {
		return nil, errors.New("schedule admission ID unavailable")
	}
	return &scheduleAdmission{ID: id, Attempts: []scheduleAttempt{{}}}, nil
}

func (a *scheduleAdmission) latest() *scheduleAttempt {
	if n := len(a.Attempts); n > 0 {
		return &a.Attempts[n-1]
	}
	return nil
}

func (a scheduleAdmission) valid(r scheduleRun) bool {
	if !scheduleAdmissionID.MatchString(a.ID) || r.N < 1 || r.State == "skipped" || len(a.Attempts) < 1 || len(a.Attempts) > 2 {
		return false
	}
	if a.ExpiresAt != "" && (!validStamp(a.ExpiresAt) || !parseStamp(a.ExpiresAt).After(parseStamp(r.DueAt))) {
		return false
	}
	for i, v := range a.Attempts {
		if v.DispatchAt != "" && (r.AgentID == "" || !validStamp(v.DispatchAt)) || v.Start != "" && (v.DispatchAt == "" || !entryIDPattern.MatchString(v.Start)) ||
			v.Settle != "" && (v.Start == "" || v.Start == v.Settle || !entryIDPattern.MatchString(v.Settle)) ||
			v.Model != "" && !scheduleModel.MatchString(v.Model) || v.Thinking != "" && (v.Model == "" || !validThinking(v.Thinking)) ||
			v.FallbackReason != "" && (v.Model == "" || !validFallbackReason(v.FallbackReason)) ||
			v.Memory != nil && (a.ExpiresAt == "" || r.AgentID == "" || !v.Memory.valid() || v.DispatchAt != "" && !v.Memory.MayStart) ||
			v.MemorySample != nil && (a.ExpiresAt == "" || v.Settle == "" || !v.MemorySample.valid()) {
			return false
		}
		if i == 1 && (a.Attempts[0].Settle == "" || a.Attempts[0].FallbackReason != "" || !validScheduleRetryReason(v.FallbackReason)) {
			return false
		}
	}
	return !((r.State == "asks" || r.State == "done") && a.latest().Settle == "")
}

func validScheduleRetryReason(reason string) bool {
	return reason == "provider_usage_limit" || reason == "provider_rate_limit" || reason == "provider_access_denied"
}

type scheduleNativeAdmission struct {
	Version    int    `json:"schema_version"`
	ID         string `json:"admission_id"`
	Attempt    int    `json:"attempt"`
	ScheduleID string `json:"schedule_id"`
	Run        int    `json:"run"`
}

func (s schedule) nativeAdmission(r scheduleRun) scheduleNativeAdmission {
	return scheduleNativeAdmission{Version: 1, ID: r.Admission.ID, Attempt: len(r.Admission.Attempts), ScheduleID: s.ID, Run: r.N}
}

type scheduleNativeSettle struct {
	scheduleNativeAdmission
	Start                string                `json:"start_entry"`
	Aborted              *bool                 `json:"aborted"`
	FirstRequestOverflow bool                  `json:"first_request_overflow,omitempty"` // older native marker
	ContextTooLarge      bool                  `json:"context_too_large,omitempty"`
	MemorySample         *scheduleMemorySample `json:"memory_sample,omitempty"`
}

type scheduleSpanFact struct {
	id, parent string
	admission  *scheduleNativeAdmission
	settle     *scheduleNativeSettle
	question   *questionChange
	failure    *scheduleFailureFact
	at         int64

	activity, input, produced, reply, refused, failed, aborted, stop, incomplete, closesQuestions bool
}

type scheduleSpan struct {
	start, settle string
	outcome       scheduleOutcome
	memorySample  *scheduleMemorySample
	// Only the selected, otherwise untouched branch can be quieted or retried.
	later     bool
	ambiguous bool
}

// Select the one native start by identity, not by prompt, chronology, the
// latest person input or the branch's last answer. A rewind does not change a
// completed span; an abandoned branch may never be retried or quiet the rail.
func readScheduleSpan(facts []scheduleSpanFact, leaf string, key scheduleNativeAdmission, saved scheduleAttempt) scheduleSpan {
	var span scheduleSpan
	byID := make(map[string]scheduleSpanFact, len(facts))
	var marker scheduleSpanFact
	for _, f := range facts {
		if marker.id != "" && (f.activity || f.question != nil || f.stop) {
			span.later = true
		}
		if _, dup := byID[f.id]; dup {
			return scheduleSpan{ambiguous: true}
		}
		byID[f.id] = f
		if f.admission != nil && *f.admission == key {
			if span.start != "" || saved.Start != "" && saved.Start != f.id {
				return scheduleSpan{ambiguous: true}
			}
			span.start = f.id
		}
		if f.settle != nil && f.settle.scheduleNativeAdmission == key {
			if marker.id != "" || saved.Settle != "" && saved.Settle != f.id {
				return scheduleSpan{ambiguous: true}
			}
			marker = f
		}
	}
	if marker.id == "" || marker.settle.Start != span.start || span.start == "" || marker.settle.Aborted == nil || marker.at <= 0 {
		span.ambiguous = marker.id != "" || saved.Start != "" && span.start == "" || saved.Settle != ""
		return span
	}
	var suffix, prefix []scheduleSpanFact
	id := marker.parent
	for id != "" && id != span.start {
		f, ok := byID[id]
		if !ok || len(suffix) >= len(facts) || f.input || f.settle != nil {
			span.ambiguous = true
			return span
		}
		suffix = append(suffix, f)
		id = f.parent
	}
	if id != span.start {
		span.ambiguous = true
		return span
	}
	for id := byID[span.start].parent; id != ""; {
		f, ok := byID[id]
		if !ok || len(prefix)+len(suffix)+2 >= len(facts) {
			span.ambiguous = true
			return span
		}
		prefix = append(prefix, f)
		id = f.parent
	}
	span.settle = marker.id
	// Later messages on the selected branch, or rewinding off this span,
	// are not part of its result, but defeat a retry or quieting.
	for id, seen := leaf, 0; id != span.settle; seen++ {
		f, ok := byID[id]
		if !ok || seen >= len(facts) {
			span.later = true
			break
		}
		id = f.parent
	}
	var questions []openQuestion
	apply := func(f scheduleSpanFact) {
		if f.question != nil {
			questions = applyQuestionChange(questions, *f.question)
		}
		if f.closesQuestions {
			settleQuestionThreads(questions)
		}
	}
	for i := len(prefix) - 1; i >= 0; i-- {
		apply(prefix[i])
	}
	before := make(map[string]string, len(questions))
	for _, q := range questions {
		b, _ := json.Marshal(q)
		before[q.EntryKey] = string(b)
	}
	changed := map[string]bool{}
	var last scheduleSpanFact
	produced, stopped, refused := false, false, false
	for i := len(suffix) - 1; i >= 0; i-- {
		f := suffix[i]
		apply(f)
		if f.question != nil {
			changed[f.question.EntryKey] = true
		}
		produced = produced || f.produced
		stopped = stopped || f.stop
		if f.reply || f.failed || f.aborted || f.incomplete {
			last = f
			refused = refused || f.refused
		}
	}
	o := scheduleOutcome{state: "failed", reason: "interrupted", ended: stamp(time.UnixMilli(marker.at)), empty: !produced, attention: hasOpenQuestion(questions) || span.later}
	o.aborted = *marker.settle.Aborted || stopped || last.aborted
	switch {
	case marker.settle.ContextTooLarge:
		o.reason = scheduleContextTooLarge
	case o.aborted || refused:
	case marker.settle.FirstRequestOverflow:
		o.reason = scheduleContextTooLarge
	case last.failed:
		o.reason, o.evidence = "turn_error", last.failure
	default:
		if last.reply && last.produced {
			o.state, o.reason = "done", ""
		}
		for _, q := range questions {
			if q.Withdrawn != "" || !changed[q.EntryKey] {
				continue
			}
			if b, _ := json.Marshal(q); string(b) != before[q.EntryKey] {
				o.state, o.reason = "asks", ""
				break
			}
		}
	}
	span.outcome = o
	if sample := marker.settle.MemorySample; !o.aborted && (o.state == "done" || o.state == "asks") && sample != nil && sample.valid() {
		span.memorySample = sample
	}
	return span
}

func (c *ConversationController) scheduleSpan(s schedule, r scheduleRun) (scheduleSpan, bool) {
	id := strings.TrimPrefix(r.AgentID, "pi:")
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		return scheduleSpan{}, false
	}
	for _, session := range sessions {
		if session.id == id && session.state == "readable" {
			var scan branchScan
			key := s.nativeAdmission(r)
			_, ok := readNativeStream(session.path, c.cfg.UID, func(in io.Reader) {
				scan = scanBranchStreamForSchedule(in, true, &key, *r.Admission.latest())
			})
			return scan.schedule, ok && !scan.incomplete
		}
	}
	return scheduleSpan{}, true
}

// Update only the same durable attempt. Adjacent steps (a retry or a settings
// edit) can never apply an old observation to a different attempt.
func (c *ConversationController) changeScheduleAttempt(s schedule, r scheduleRun, change func(*scheduleRun) bool, currentSelection ...bool) bool {
	var changed bool
	err := changeSchedules(c.home, func(value *schedulesFile) (bool, error) {
		for i := range value.Schedules {
			stored := &value.Schedules[i]
			if stored.ID != s.ID {
				continue
			}
			if len(currentSelection) != 0 && currentSelection[0] && (stored.WorkspaceID != s.WorkspaceID || stored.Model != s.Model || stored.Thinking != s.Thinking ||
				stored.FallbackModel != s.FallbackModel || stored.FallbackThinking != s.FallbackThinking || stored.ConversationMode != s.ConversationMode || stored.Prompt != s.Prompt || stored.Name != s.Name || r.Trigger == "schedule" && stored.State != "active") {
				return false, nil
			}
			for j := range stored.Runs {
				current := &stored.Runs[j]
				if current.N == r.N && current.State == "running" && current.Admission != nil &&
					current.Admission.ID == r.Admission.ID && len(current.Admission.Attempts) == len(r.Admission.Attempts) {
					changed = change(current)
					if changed && current.State == "failed" {
						c.pauseAfterFailures(stored, c.wakeNow())
					}
					return changed, nil
				}
			}
		}
		return false, nil
	})
	return err == nil && changed
}

var (
	errContinuedNotDispatched = errors.New("continued schedule not dispatched")
	errContinuedRejected      = errors.New("continued schedule refused by Pi")
)

// dispatchScheduleAttempt takes a live conversation already reserved by the
// admission caller. A mismatched destination must never receive the prompt.
func (c *ConversationController) dispatchScheduleAttempt(ctx context.Context, s schedule, r scheduleRun, live *conversation, prompt string) error {
	if live == nil || live.rpc == nil || r.Admission == nil || r.AgentID != "pi:"+live.id || live.workspace != s.WorkspaceID {
		return errors.New("schedule attempt destination mismatch")
	}
	var workspace *os.File
	if r.continued() {
		if ctx.Err() != nil {
			return errContinuedNotDispatched
		}
		var cwd string
		var err error
		workspace, cwd, err = c.workspaceFD(s.WorkspaceID)
		if err != nil {
			return errContinuedNotDispatched
		}
		defer workspace.Close()
		if cwd != live.cwd {
			return errContinuedNotDispatched
		}
	}
	c.mu.Lock()
	if c.sessions[live.id] != live || live.dead || live.state != "pending" || r.continued() && (live.runActive || live.questionID != "" || live.aborting || live.reloading || live.rewinding || live.compacting || live.rpc.closing.Load()) {
		c.mu.Unlock()
		return errContinuedNotDispatched
	}
	if r.continued() && (ctx.Err() != nil || live.scheduleLease == nil || live.scheduleLease.id != r.Admission.ID || !c.admits(workspace, live.cwd) || c.continuedVisibilityLocked(live.id) != "") {
		c.mu.Unlock()
		return errContinuedNotDispatched
	}
	// The commit belongs to the same admission section as the final privacy
	// check. No invitation, handoff claim or person send can cross between.
	if !c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		a := current.Admission.latest()
		if a.DispatchAt != "" || current.AgentID != "" && current.AgentID != r.AgentID ||
			a.Memory != nil && (!a.Memory.MayStart || r.Admission.latest().Memory == nil || a.Memory.Leaf != r.Admission.latest().Memory.Leaf) {
			return false
		}
		if a := current.Admission; a.ExpiresAt != "" && len(a.Attempts) == 1 && !c.wakeNow().Before(parseStamp(a.ExpiresAt)) {
			return false
		}
		current.AgentID, current.Model = r.AgentID, r.Model
		if r.continued() && len(r.Admission.Attempts) == 1 {
			current.StartedAt = r.StartedAt
		}
		a.DispatchAt = stamp(c.wakeNow())
		if r.FallbackModel != nil {
			a.Model, a.FallbackReason = *r.FallbackModel, r.FallbackReason
		} else if r.Model != nil {
			a.Model = *r.Model
		}
		return true
	}, r.continued() && len(r.Admission.Attempts) == 1) {
		c.mu.Unlock()
		return errContinuedNotDispatched
	}
	key := s.nativeAdmission(r)
	live.state, live.scheduleTurn = "accepted", &key
	if r.continued() {
		live.turnGeneration++
		live.settled, live.settlement = false, nil
	}
	c.mu.Unlock()
	var result struct{ Accepted bool }
	err := live.rpc.processRequest(ctx, map[string]any{"op": "schedule_attempt", "session_id": live.id,
		"generation": live.rpc.processGeneration, "admission": key, "prompt": prompt, "scoped": r.continued(),
		"memory_prepared": r.Admission.latest().Memory != nil}, &result)
	if err != nil || !result.Accepted {
		// A transport failure is ambiguous. Do not retry the native send.
		c.mu.Lock()
		if err == nil && c.sessions[live.id] == live && live.state == "accepted" && !live.runActive {
			live.state, live.scheduleTurn = "idle", nil
			if r.continued() {
				live.state = "pending"
			}
		}
		c.mu.Unlock()
		if err == nil && r.continued() {
			return errContinuedRejected
		}
		return errors.New("schedule attempt admission unconfirmed")
	}
	return nil
}

func (c *ConversationController) settleScheduleAttempt(s schedule, r scheduleRun, now time.Time) scheduleSettlement {
	st := scheduleSettlement{admission: r.Admission, outcome: scheduleOutcome{state: "running"}}
	a := r.Admission.latest()
	if a.DispatchAt == "" {
		// The durable claim is still safe to resume after eligibility is
		// rechecked. The admission caller owns that decision and its expiry.
		return st
	}
	if span, ok := c.scheduleSpan(s, r); ok {
		st.span = span
	}
	span := st.span
	if span.settle != "" {
		// The writer stamps before emitting agent_settled. Don't decide that
		// the live process cannot take a fallback in that small interval.
		if c.scheduleAttemptActive(s.nativeAdmission(r), r.AgentID, true) {
			return st
		}
		st.outcome = span.outcome
		if r.Admission.ExpiresAt == "" && !span.later && st.outcome.empty && st.outcome.evidence != nil && r.FallbackReason == "" && s.FallbackModel != "" {
			retry, model, reason, outcome := c.retryScheduleRunWithFallback(s, r, st.outcome)
			if retry {
				st.outcome = scheduleOutcome{state: "running"}
			} else {
				st.fallbackModel, st.fallbackReason, st.outcome = model, reason, outcome
			}
		}
		return st
	}
	if span.start != "" && !span.ambiguous && a.Start == "" {
		c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
			current.Admission.latest().Start = span.start
			return true
		})
	}
	if !span.ambiguous && (now.Sub(parseStamp(a.DispatchAt)) <= scheduleLate || c.scheduleAttemptActive(s.nativeAdmission(r), r.AgentID, false)) {
		return st
	}
	st.outcome = scheduleOutcome{state: "failed", reason: "interrupted", ended: stamp(now)}
	return st
}

func (c *ConversationController) scheduleAttemptActive(key scheduleNativeAdmission, agentID string, includeAccepted bool) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[strings.TrimPrefix(agentID, "pi:")]
	return s != nil && !s.dead && (s.runActive || includeAccepted && s.state == "accepted") && s.scheduleTurn != nil && *s.scheduleTurn == key
}

func (c *ConversationController) quietScheduleAttempt(s schedule, r scheduleRun, now time.Time) {
	// Recheck after the record write: the person may have sent a turn or
	// answered a question while the scheduler was saving the run.
	c.mu.Lock()
	defer c.mu.Unlock()
	live := c.sessions[strings.TrimPrefix(r.AgentID, "pi:")]
	if live != nil && !live.dead && (live.state != "idle" || live.runActive || live.questionID != "" || len(live.held)+len(live.guestHeld) > 0) {
		return
	}
	span, ok := c.scheduleSpan(s, r)
	if !ok || span.settle == "" || span.outcome.state != "done" || span.outcome.attention {
		return
	}
	if _, changed, err := setAgentSection(c.home, r.AgentID, "quiet", now); err == nil && changed && c.journal != nil {
		c.journal.appendInvalidation(r.AgentID)
	}
}

func (c *ConversationController) retryScheduleAttempt(s schedule, r scheduleRun, o scheduleOutcome, live *conversation, choice scheduleModelChoice, prompt string) (bool, string, string, scheduleOutcome) {
	span, ok := c.scheduleSpan(s, r)
	if !ok || span.settle == "" || span.later || !span.outcome.empty || span.outcome.evidence == nil || *span.outcome.evidence != *o.evidence {
		c.releaseScheduleConversation(live)
		return false, "", "", o
	}
	reason := o.evidence.Cause
	if !c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		a := current.Admission.latest()
		if len(current.Admission.Attempts) != 1 || a.FallbackReason != "" || a.DispatchAt == "" {
			return false
		}
		a.Start, a.Settle = span.start, span.settle
		current.Admission.Attempts = append(current.Admission.Attempts, scheduleAttempt{Model: choice.pair(), FallbackReason: reason})
		r = *current
		return true
	}) {
		c.releaseScheduleConversation(live)
		return false, "", "", o
	}
	// Once retry intent is committed, only that attempt can settle the run.
	// A failed switch or an uncertain RPC must not restore the primary's
	// terminal record or send a third attempt.
	if switchModelForRetry(live, choice) == nil {
		r.FallbackModel, r.FallbackReason = new(choice.pair()), reason
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = c.dispatchScheduleAttempt(ctx, s, r, live, prompt)
	} else if c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		current.State, current.Reason, current.EndedAt = "failed", "interrupted", stamp(c.wakeNow())
		return true
	}) {
		c.scheduleChanged()
	}
	c.releaseScheduleConversation(live)
	return true, "", "", scheduleOutcome{state: "running"}
}

// Unlike an autonomous wake, a restart recap appended as context belongs
// alongside the admitted input; it is not the start of another turn.
func scheduleForeignInput(customType string, details json.RawMessage) bool {
	switch customType {
	case scheduledWakeMessageType:
		return true
	case catchUpMessageType, conversationLineType:
		d := decodeScheduleNative[struct{ Woke, Kind string }](details)
		return d != nil && (d.Woke != "" || d.Kind == "continue")
	}
	return false
}

func decodeScheduleNative[T any](raw json.RawMessage) *T {
	if len(raw) == 0 {
		return nil
	}
	var v T
	if json.Unmarshal(raw, &v) != nil {
		return nil
	}
	return &v
}
