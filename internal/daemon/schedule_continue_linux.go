//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func (c *ConversationController) scheduleContinuationEnabled() bool {
	return c.fixtureScheduleContinuation.Load() || scheduleContinuationChosen(c.home)
}

func scheduleContinuationChosen(home string) bool {
	return experimentOn(home, experimental.ScheduleContinuationID)
}

// Only the synthetic browser host can bypass the release's experiment mask.
func (c *ConversationController) FixtureEnableScheduleContinuation() {
	if c.fixture {
		c.fixtureScheduleContinuation.Store(true)
	}
}

func (c *ConversationController) scheduleConversationMode(mode *string) (string, int, string) {
	if mode == nil {
		return "", 0, ""
	}
	if *mode != "fresh" && *mode != "continue" {
		return "", 400, "invalid_arguments"
	}
	if !c.scheduleContinuationEnabled() {
		return "", 409, "experiment_off"
	}
	if *mode == "fresh" {
		return "", 0, "" // omit the default from the v1 store
	}
	return *mode, 0, ""
}

func (c *ConversationController) continuationSelector() func(schedule) bool {
	if c.scheduleContinues != nil {
		return c.scheduleContinues // native fixture selector
	}
	on := c.scheduleContinuationEnabled()
	return func(s schedule) bool { return on && s.ConversationMode == "continue" }
}

func reserveContinuation(s schedule, r *scheduleRun, selectContinuation func(schedule) bool) error {
	if !selectContinuation(s) {
		return nil
	}
	a, err := reserveScheduleAdmission()
	if err != nil {
		return err
	}
	due := parseStamp(r.DueAt)
	expires := s.cadence().next(due)
	if r.Trigger != "schedule" {
		expires = parseStamp(s.NextAt)
		if s.State == "active" && !expires.After(due) {
			expires = s.cadence().next(due)
		}
	}
	if !expires.After(due) || expires.After(due.Add(24*time.Hour)) {
		expires = due.Add(24 * time.Hour)
	}
	a.ExpiresAt = stamp(expires)
	r.Admission = a
	return nil
}

func (r scheduleRun) continued() bool { return r.Admission != nil && r.Admission.ExpiresAt != "" }

func (r *scheduleRun) expireContinuation(now time.Time, supersedingDue ...time.Time) bool {
	superseded := len(supersedingDue) > 0 && supersedingDue[0].After(parseStamp(r.DueAt))
	if !r.continued() || r.State != "running" || len(r.Admission.Attempts) != 1 || r.Admission.latest().DispatchAt != "" ||
		r.Admission.latest().Memory != nil || now.Before(parseStamp(r.Admission.ExpiresAt)) && !superseded {
		return false
	}
	*r = scheduleRun{DueAt: r.DueAt, State: "skipped", Reason: "conversation_busy"}
	return true
}

// The lease covers preparation, both native attempts, and model restoration.
// done is closed only after the conversation can take ordinary work again.
// All fields other than the immutable id and done channel are under c.mu.
type continuedScheduleLease struct {
	id     string
	done   chan struct{}
	model  *piStartupChoice // effective route for observation, not owner intent
	scoped bool             // a model-scope request might have been applied
}

type continuedCreationKey struct{}

var errContinuedRunInProgress = errors.New("continued schedule in progress")

const (
	scheduleTargetBusy  = "busy"
	scheduleTargetFresh = "fresh"
)

func (c *ConversationController) previousContinuedRun(s schedule, n int) *scheduleRun {
	var latest *scheduleRun
	for _, r := range s.Runs {
		if r.N >= n || r.AgentID == "" || latest != nil && r.N <= latest.N {
			continue
		}
		if r.Admission != nil {
			// A failed retry may have no start of its own. Its primary still
			// makes this conversation the latest one.
			started := false
			for _, a := range r.Admission.Attempts {
				started = started || a.Start != ""
			}
			if !started {
				continue
			}
		} else if r.State == "failed" && r.Reason == "start_unavailable" {
			// Legacy startup could assign an ID before its prompt was sent.
			// Only skip that record on positive evidence it has no start.
			id := strings.TrimPrefix(r.AgentID, "pi:")
			if source, err := c.noticeSource(id); err == nil {
				if source == nil {
					continue // a legacy start failure left no native conversation
				}
				started, complete := false, true
				_, stable := readNativeStream(source.path, c.cfg.UID, func(in io.Reader) {
					// Check all entries: a later rewind can leave the actual
					// legacy start off the current branch.
					tail, err := eachNativeLine(in, func(line []byte) bool {
						var e nativeEntry
						if json.Unmarshal(line, &e) != nil {
							complete = false
							return false
						}
						if fact, ok := receivedScheduledRun(e.Message); ok && fact.ScheduleID == s.ID && fact.Run == r.N {
							started = true
						}
						return !started
					})
					complete = complete && len(tail) == 0 && err == nil
				})
				if stable && complete && !started {
					continue
				}
			}
		}
		latest = &r
	}
	return latest
}

// Check the owner daemon's authorities, not which people are connected now.
// c.mu serializes this with a membership grant, archive and handoff claim.
func (c *ConversationController) continuedVisibilityLocked(id string) string {
	if c.closed || c.archivingLocked(id) {
		return scheduleTargetBusy
	}
	key := "pi:" + id
	state, err := loadVisibility(c.home)
	switch archiveFact(state, err, key) {
	case "archived":
		return scheduleTargetFresh
	case "active":
	default:
		return scheduleTargetBusy
	}
	if raw, ok := state.Conversations[key]; ok {
		var a map[string]json.RawMessage
		if json.Unmarshal(raw, &a) != nil {
			return scheduleTargetBusy
		}
		if _, ok := a[handoffRecordKey]; ok {
			link := handoffAnnotation(state, id)
			if link.To != "" && (link.Archived || link.ContinuedTitle != "") {
				return scheduleTargetFresh
			}
			return scheduleTargetBusy
		}
	}
	if _, err := readHandoffOffers(state, id); err != nil {
		return scheduleTargetBusy
	}
	c.memberMu.Lock()
	members, err := loadMembership(c.home)
	c.memberMu.Unlock()
	if err != nil {
		return scheduleTargetBusy
	}
	if _, shared := members.Conversations[key]; shared {
		return scheduleTargetFresh
	}
	return ""
}

// Only idle, reaped or absent owners can be considered. In particular take
// neither a daemon-held send nor a send already accepted by the native queue.
func (c *ConversationController) continuedIdleLocked(s *conversation) bool {
	return s.scheduleLease == nil && !s.dead && liveChild(s) && s.state == "idle" && heldActivity(s) == "" &&
		!s.handoffStarting && !s.handoffOpening && (s.handoff == nil || !s.handoff.starting) &&
		!s.handoffTurnUnknown && !s.rpc.closing.Load() && !s.rpc.overflow.Load() && s.rpc.inputEndCause() == "" && len(c.strandedLocked(s)) == 0
}

func (c *ConversationController) claimContinuedTarget(ctx context.Context, workspace, id string, lease *continuedScheduleLease) (*conversation, string) {
	// Do not open a stale path solely because an old handle names it. A
	// stopped target is reopened via the same native writer proof as a wake.
	source, err := c.noticeSource(id)
	if err != nil {
		return nil, scheduleTargetBusy
	}
	if source == nil {
		return nil, scheduleTargetFresh
	}
	for pass := 0; pass < 2; pass++ {
		c.mu.Lock()
		if status := c.continuedVisibilityLocked(id); status != "" {
			c.mu.Unlock()
			return nil, status
		}
		live := c.sessions[id]
		if live != nil && (live.workspace != workspace || live.cwd != source.cwd) {
			c.mu.Unlock()
			return nil, scheduleTargetFresh
		}
		if live != nil && liveChild(live) {
			if !c.continuedIdleLocked(live) {
				c.mu.Unlock()
				return nil, scheduleTargetBusy
			}
			// Confirm the same native identity under the send/membership
			// lock. From here the launch generation owns the selected tip.
			header := readNativeHeader(source.path, c.cfg.UID)
			if header.state != "readable" || header.id != id || header.cwd != live.cwd {
				c.mu.Unlock()
				return nil, scheduleTargetBusy
			}
			live.scheduleLease, live.state = lease, "pending"
			c.mu.Unlock()
			return live, ""
		}
		if live != nil && (live.scheduleLease != nil || live.state != "stopped" && live.state != "start_failed" || live.restored || len(live.held)+len(live.guestHeld) != 0 || live.bash.active()) {
			c.mu.Unlock()
			return nil, scheduleTargetBusy
		}
		c.mu.Unlock()
		if pass != 0 {
			return nil, scheduleTargetBusy
		}
		origin, err := c.resumableOrigin(id)
		if err != nil || origin.Workspace != workspace {
			return nil, scheduleTargetFresh
		}
		permit, ok := c.proofPermit(ctx)
		if !ok {
			return nil, scheduleTargetBusy
		}
		c.mu.Lock()
		status := c.continuedVisibilityLocked(id)
		if c.sessions[id] != live || live != nil && (live.state != "stopped" && live.state != "start_failed" || live.restored || len(live.held)+len(live.guestHeld) != 0 || live.bash.active()) {
			status = scheduleTargetBusy
		}
		c.mu.Unlock()
		if status != "" {
			permit()
			return nil, status
		}
		started, problem := c.resume(id, live, startScheduleTarget)
		permit()
		switch problem {
		case "no_native_history", "workspace_moved", "read_only_history":
			return nil, scheduleTargetFresh
		case "":
			if !c.waitForSchedulePi(ctx, started) {
				return nil, scheduleTargetBusy
			}
		default:
			return nil, scheduleTargetBusy
		}
	}
	return nil, scheduleTargetBusy
}

func (c *ConversationController) waitForSchedulePi(ctx context.Context, s *conversation) bool {
	ticker := time.NewTicker(25 * time.Millisecond)
	defer ticker.Stop()
	for {
		c.mu.Lock()
		valid := c.sessions[s.id] == s && !c.closed && !s.dead
		state := s.state
		c.mu.Unlock()
		if !valid || state != "starting" {
			return valid && (state == "idle" || state == "pending")
		}
		select {
		case <-ctx.Done():
			return false
		case <-ticker.C:
		}
	}
}

func (c *ConversationController) createContinuedTarget(ctx context.Context, s schedule, r scheduleRun, choice scheduleModelChoice, lease *continuedScheduleLease) (*conversation, string) {
	body := map[string]any{"workspace_id": s.WorkspaceID, "name": c.runTitle(s, parseStamp(r.DueAt)), "provider": choice.Provider, "model": choice.Model, "thinking": choice.thinking}
	status, reply := c.internalCall(context.WithValue(ctx, continuedCreationKey{}, lease), func(w http.ResponseWriter, r *http.Request) { c.createConversation(w, r, &choice) }, body)
	if status != 200 {
		return nil, scheduleStartFailure(status, reply, r.Model != nil && *r.Model != "")
	}
	var created struct {
		AgentID string `json:"agent_id"`
	}
	if json.Unmarshal(reply, &created) != nil || !strings.HasPrefix(created.AgentID, "pi:") {
		return nil, "start_unavailable"
	}
	c.mu.Lock()
	live := c.sessions[strings.TrimPrefix(created.AgentID, "pi:")]
	c.mu.Unlock()
	if live == nil || !c.waitForSchedulePi(ctx, live) {
		return live, "start_unavailable"
	}
	return live, ""
}

func (c *ConversationController) changeContinuedModel(ctx context.Context, live *conversation, lease *continuedScheduleLease, choice *scheduleModelChoice) bool {
	op := "schedule_model_restore"
	payload := map[string]any{"op": op, "session_id": live.id, "generation": live.rpc.processGeneration, "admission_id": lease.id}
	if choice != nil {
		c.mu.Lock()
		lease.scoped = true // a lost reply must also be restored
		c.mu.Unlock()
		payload["op"], payload["provider"], payload["model"], payload["thinking"] = "schedule_model_scope", choice.Provider, choice.Model, choice.thinking
	}
	var result struct {
		Applied bool             `json:"applied"`
		Model   *piStartupChoice `json:"model"`
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := live.rpc.processRequest(ctx, payload, &result); err != nil || !result.Applied {
		return false
	}
	if choice != nil && (result.Model == nil || result.Model.Provider != choice.Provider || result.Model.Model != choice.Model ||
		!validThinking(result.Model.Thinking) || choice.thinking != "" && result.Model.Thinking != choice.thinking) {
		return false
	}
	c.mu.Lock()
	if choice != nil {
		lease.model = result.Model
		if lease.model != nil {
			lease.model.Source = choice.Source
		}
	} else {
		lease.model, lease.scoped = nil, false
	}
	c.invalidateLocked(live)
	c.mu.Unlock()
	return true
}

// If the live route cannot be proved restored, do not release a held prompt
// to that child. The scope was never persisted; reopening has the native
// owner selection. Stop/reap keeps admitted unsent messages as usual.
func (c *ConversationController) releaseContinuedTarget(live *conversation, lease *continuedScheduleLease) {
	if live == nil {
		return
	}
	c.mu.Lock()
	attached := live.scheduleLease == lease
	restore := attached && lease.scoped && !live.dead && liveChild(live)
	c.mu.Unlock()
	if !attached {
		return
	}
	if restore && !c.changeContinuedModel(context.Background(), live, lease, nil) {
		_ = live.rpc.close()
		if liveChild(live) {
			// An uncertain stop must not publish the waiting invitation or
			// let ordinary work reach the unproved writer.
			go func() {
				select {
				case <-live.rpc.exited:
					c.finishContinuedRelease(live, lease)
				case <-c.life.Done():
				}
			}()
			return
		}
	}
	c.finishContinuedRelease(live, lease)
}

func (c *ConversationController) finishContinuedRelease(live *conversation, lease *continuedScheduleLease) {
	c.mu.Lock()
	if live.scheduleLease == lease {
		live.scheduleLease = nil
		if live.state == "pending" && !live.runActive && !live.dead && !live.rpc.closing.Load() {
			live.state = "idle"
		}
		close(lease.done)
		c.invalidateLocked(live)
	}
	c.mu.Unlock()
	c.deliverHeld(live)
}

func (c *ConversationController) startContinuedRun(ctx context.Context, s schedule, r scheduleRun) bool {
	if r.Admission.latest().Memory != nil {
		return c.recoverPreparedSchedule(s, r)
	}
	if !c.continuationSelector()(s) {
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", "continuation_paused")
	}
	if !c.wakeNow().Before(parseStamp(r.Admission.ExpiresAt)) {
		return c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool { return current.expireContinuation(c.wakeNow()) })
	}
	if s.State != "active" && r.Trigger == "schedule" {
		return c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
			*current = scheduleRun{DueAt: current.DueAt, State: "skipped", Reason: "schedule_paused"}
			return true
		})
	}
	if ok, reason, _ := c.scheduleGate(); !ok {
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", reason)
	}
	if !c.workspaceUsable(s.WorkspaceID) {
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", "workspace_missing")
	}
	previous := c.previousContinuedRun(s, r.N)
	choice, problem := c.checkedScheduleStartModel(ctx, s, &r)
	if problem != "" {
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", problem)
	}
	lease := &continuedScheduleLease{id: r.Admission.ID, done: make(chan struct{})}
	var live *conversation
	if previous != nil {
		live, problem = c.claimContinuedTarget(ctx, s.WorkspaceID, strings.TrimPrefix(previous.AgentID, "pi:"), lease)
	}
	if problem == scheduleTargetBusy {
		return false
	}
	reused := live != nil
	if !reused {
		previous = nil // an ineligible conversation contributes no history or locator
		live, problem = c.createContinuedTarget(ctx, s, r, choice, lease)
	}
	keep := false
	defer func() {
		if !keep {
			c.releaseContinuedTarget(live, lease)
		}
	}()
	if problem != "" {
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", problem)
	}
	if reused && !continuedBackgroundIdle(ctx, live) {
		return false
	}
	r.AgentID = "pi:" + live.id
	// The reservation may have waited for hours. Date the prompt from
	// actual admission, not from the scheduler's first attempt to claim it.
	r.StartedAt = stamp(c.wakeNow())
	prompt, ok := scheduleRunPrompt(s, r, previous)
	if !ok || !c.changeContinuedModel(ctx, live, lease, &choice) {
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", "start_unavailable")
	}
	if problem := c.continuedRunPolicy(ctx, s, choice); problem != "" {
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", problem)
	}
	if reused {
		switch problem := c.prepareContinuedSchedule(ctx, s, &r, live, choice, prompt); problem {
		case "preparation_not_reserved":
			return false // read the claim again, without repeating a saved intent
		case "":
		default:
			return c.failPreparedSchedule(s, r, problem)
		}
	}
	if problem := c.continuedRunPolicy(ctx, s, choice); problem != "" {
		if r.Admission.latest().Memory != nil {
			return c.failPreparedSchedule(s, r, "interrupted")
		}
		return c.recordRunStart(plannedRun{schedule: s, run: r}, "", problem)
	}
	switch err := c.dispatchScheduleAttempt(ctx, s, r, live, prompt); {
	case errors.Is(err, errContinuedNotDispatched):
		if r.Admission.latest().Memory != nil {
			return c.failPreparedSchedule(s, r, "interrupted")
		}
		return false // recheck a claim that could not commit; expiry still owns it
	case errors.Is(err, errContinuedRejected):
		return c.recordRunStart(plannedRun{schedule: s, run: r}, r.AgentID, "start_unavailable")
	}
	// Even a lost receipt can have entered Pi. Only native readback settles it.
	keep = true
	return true
}

// A process exit that can start a native wake is not an idle interval in
// which to borrow Pi's model. A non-waking background job need not finish.
func continuedBackgroundIdle(ctx context.Context, live *conversation) bool {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	processes, ok := live.rpc.runningProcesses(ctx)
	if !ok {
		return false
	}
	for _, process := range processes {
		if process.Wakes == nil || *process.Wakes {
			return false
		}
	}
	return true
}

func (c *ConversationController) continuedRunPolicy(ctx context.Context, s schedule, choice scheduleModelChoice) string {
	if !c.continuationSelector()(s) {
		return "continuation_paused"
	}
	if ok, reason, _ := c.scheduleGate(); !ok {
		return reason
	}
	if !c.workspaceUsable(s.WorkspaceID) {
		return "workspace_missing"
	}
	if c.aiRefusal(ctx, choice.Provider, choice.Model, true) != nil {
		return siterules.CapabilityOff
	}
	return ""
}

func (c *ConversationController) settleContinuedRun(ctx context.Context, s schedule, r scheduleRun) bool {
	if r.Admission.latest().DispatchAt == "" {
		if len(r.Admission.Attempts) == 1 {
			return c.startContinuedRun(ctx, s, r)
		}
		return c.resumeContinuedRetry(ctx, s, r)
	}
	st := c.settleScheduleAttempt(s, r, c.wakeNow())
	if st.outcome.state == "running" {
		return false
	}
	c.mu.Lock()
	live := c.sessions[strings.TrimPrefix(r.AgentID, "pi:")]
	var lease *continuedScheduleLease
	if live != nil && live.scheduleLease != nil && live.scheduleLease.id == r.Admission.ID {
		lease = live.scheduleLease
	}
	c.mu.Unlock()
	if lease != nil && c.retryContinuedRun(ctx, s, r, st, live, lease) {
		return true
	}
	if !c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		if st.span.start != "" && !st.span.ambiguous {
			a := current.Admission.latest()
			a.Start, a.Settle, a.MemorySample = st.span.start, st.span.settle, st.span.memorySample
		}
		o := st.outcome
		current.State, current.Reason, current.EndedAt, current.Evidence = o.state, o.reason, o.ended, o.evidence
		return true
	}) {
		return false
	}
	if lease != nil {
		c.releaseContinuedTarget(live, lease)
	}
	if st.outcome.state == "done" && !st.outcome.attention && s.Notify == "attention" {
		c.quietScheduleAttempt(s, r, c.wakeNow())
	}
	return true
}

func (c *ConversationController) retryContinuedRun(ctx context.Context, s schedule, r scheduleRun, st scheduleSettlement, live *conversation, lease *continuedScheduleLease) bool {
	o := st.outcome
	if r.FallbackReason != "" || len(r.Admission.Attempts) != 1 || s.FallbackModel == "" || st.span.settle == "" || st.span.later || !o.empty || o.evidence == nil || !validScheduleRetryReason(o.evidence.Cause) {
		return false
	}
	primary := ""
	if r.Model != nil {
		primary = *r.Model
	}
	provider, model, _ := strings.Cut(primary, "/")
	if c.aiRefusal(ctx, provider, model, true) != nil {
		return false
	}
	choice, problem, _ := c.checkScheduleFallback(ctx, s.WorkspaceID, primary, s.FallbackModel, s.FallbackThinking)
	if problem != "" || c.continuedRunPolicy(ctx, s, choice) != "" {
		return false
	}
	c.mu.Lock()
	ready := c.sessions[live.id] == live && live.scheduleLease == lease && live.state == "pending" && !live.runActive && !live.dead && !live.aborting && !live.runAborted && c.continuedVisibilityLocked(live.id) == ""
	c.mu.Unlock()
	if !ready {
		return false
	}
	if !c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		current.Admission.latest().Start, current.Admission.latest().Settle = st.span.start, st.span.settle
		current.Admission.Attempts = append(current.Admission.Attempts, scheduleAttempt{Model: choice.pair(), Thinking: choice.thinking, FallbackReason: o.evidence.Cause})
		r = *current
		return true
	}) {
		return false
	}
	c.dispatchContinuedRetry(ctx, s, r, live, lease, choice)
	return true
}

func (c *ConversationController) dispatchContinuedRetry(ctx context.Context, s schedule, r scheduleRun, live *conversation, lease *continuedScheduleLease, choice scheduleModelChoice) bool {
	r.FallbackModel, r.FallbackReason = new(choice.pair()), r.Admission.latest().FallbackReason
	prompt, ok := scheduleRunPrompt(s, r, nil)
	if ok && c.changeContinuedModel(ctx, live, lease, &choice) && c.continuedRunPolicy(ctx, s, choice) == "" {
		if problem := c.prepareContinuedSchedule(ctx, s, &r, live, choice, prompt); problem != "" {
			changed := c.failPreparedSchedule(s, r, problem)
			c.releaseContinuedTarget(live, lease)
			return changed
		}
		if c.continuedRunPolicy(ctx, s, choice) == "" {
			if err := c.dispatchScheduleAttempt(ctx, s, r, live, prompt); !errors.Is(err, errContinuedNotDispatched) && !errors.Is(err, errContinuedRejected) {
				return true // native admission or ambiguous receipt, never resend
			}
		}
	}
	return c.interruptContinuedRetry(s, r, live, lease)
}

func (c *ConversationController) interruptContinuedRetry(s schedule, r scheduleRun, live *conversation, lease *continuedScheduleLease) bool {
	if !c.changeScheduleAttempt(s, r, func(current *scheduleRun) bool {
		current.State, current.Reason, current.EndedAt = "failed", "interrupted", stamp(c.wakeNow())
		return true
	}) {
		return false
	}
	if lease != nil {
		c.releaseContinuedTarget(live, lease)
	}
	return true
}

// A restart between recording retry intent and dispatch can use exactly that
// retry. An already dispatched retry always goes through native readback.
func (c *ConversationController) resumeContinuedRetry(ctx context.Context, s schedule, r scheduleRun) bool {
	a := r.Admission.latest()
	if a.Memory != nil {
		return c.recoverPreparedSchedule(s, r)
	}
	id := strings.TrimPrefix(r.AgentID, "pi:")
	c.mu.Lock()
	live := c.sessions[id]
	var lease *continuedScheduleLease
	if live != nil && live.scheduleLease != nil && live.scheduleLease.id == r.Admission.ID {
		lease = live.scheduleLease
	}
	c.mu.Unlock()
	choice, code, _ := c.checkScheduleModel(ctx, s.WorkspaceID, a.Model, a.Thinking)
	if code != "" || c.continuedRunPolicy(ctx, s, choice) != "" {
		return c.interruptContinuedRetry(s, r, live, lease)
	}
	if lease == nil {
		lease = &continuedScheduleLease{id: r.Admission.ID, done: make(chan struct{})}
		var problem string
		live, problem = c.claimContinuedTarget(ctx, s.WorkspaceID, id, lease)
		if problem != "" {
			return c.interruptContinuedRetry(s, r, nil, nil)
		}
	}
	primary := r
	admission := *r.Admission
	admission.Attempts = admission.Attempts[:1]
	primary.Admission = &admission
	span, ok := c.scheduleSpan(s, primary)
	if !ok || span.settle == "" || span.later || !span.outcome.empty || span.outcome.evidence == nil || span.outcome.evidence.Cause != a.FallbackReason {
		return c.interruptContinuedRetry(s, r, live, lease)
	}
	return c.dispatchContinuedRetry(ctx, s, r, live, lease, choice)
}

// Retry or settle a single reservation outside both scheduler mutexes.
func (c *ConversationController) workContinuedRun(s schedule, r scheduleRun) {
	key := runKey(s.ID, r.N)
	c.detachWakeWork(func() {
		// A note provider gets its own bounded call after the writer is ready.
		ctx, cancel := context.WithTimeout(context.Background(), piReadyTimeout+130*time.Second)
		defer cancel()
		changed := false
		if current, run, ok := c.currentContinuation(s.ID, r); ok {
			changed = c.settleContinuedRun(ctx, current, run)
		}
		c.starting(false, key)
		if changed {
			c.scheduleChanged()
			// Pi may have settled before our RPC finished; do not make
			// held sends wait for another minute in that case.
			c.settleRuns()
		}
	})
}

func (c *ConversationController) currentContinuation(id string, reserved scheduleRun) (schedule, scheduleRun, bool) {
	value, err := readSchedules(c.home)
	if err == nil {
		for _, s := range value.Schedules {
			if s.ID != id {
				continue
			}
			for _, r := range s.Runs {
				if r.N == reserved.N && r.State == "running" && r.continued() && r.Admission.ID == reserved.Admission.ID {
					return s, r, true
				}
			}
		}
	}
	return schedule{}, scheduleRun{}, false
}
