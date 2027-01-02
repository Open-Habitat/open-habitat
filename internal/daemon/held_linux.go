//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/replyblock"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// Messages sent before Pi runs are held by the daemon, in order, under the
// browser's command IDs. When Pi is ready it receives their joined text as one
// prompt. Stop before that returns exactly the held texts. A failed start keeps
// them for a retry. unsent_linux.go keeps them on disk until Pi's history has
// them, so that a restart neither loses one nor sends it twice.
const (
	maxHeldMessages = 32
	// The joined text is one native prompt, so it shares the prompt limit.
	maxHeldBytes = 65536
	// Pi's own start includes extension and catalog initialization. Nothing waits
	// on this synchronously; it only bounds how long held messages wait. It is
	// the RPC layer's longest correlated wait.
	piReadyTimeout = 30 * time.Second
)

// notRunning reports a handle without a ready Pi child. Caller holds c.mu.
func notRunning(s *conversation) bool {
	return s.dead || s.state == "starting" || s.state == "start_failed" || s.state == "stopped"
}

// stoppedState names a closed handle: stopped once its direct child is reaped,
// uncertain while it might still run.
func stoppedState(s *conversation) string {
	select {
	case <-s.rpc.exited:
		return "stopped"
	default:
		return "uncertain"
	}
}

// settleStoppedLocked records the outcome of a deliberate stop after its close
// finished. EOF can mark the handle uncertain before the child is reaped; the
// reap proof wins then, but a new start is never overwritten. Caller holds c.mu.
func settleStoppedLocked(s *conversation) {
	if s.state == "stopping" || s.state == "uncertain" {
		s.state = stoppedState(s)
	}
}

// stoppedRPC stands in for a child that has not been launched in this daemon
// incarnation. It is already reaped, so every control path treats it as ended.
func stoppedRPC() *piRPC {
	p := &piRPC{exited: make(chan struct{}), done: make(chan struct{}), frames: make(chan json.RawMessage), events: make(chan json.RawMessage)}
	close(p.exited)
	close(p.done)
	return p
}

// heldView is the person's held messages as their page shows them and as
// cancel gives them back. An agent's held message is not the person's: it
// is not drawn as their waiting message, and a cancel never puts it in their
// field (its receipt tells the sending agent it was cancelled).
func heldView(held []heldMessage) []map[string]string {
	view := make([]map[string]string, 0, len(held))
	for _, h := range held {
		if _, _, ok := agentblock.Parse(h.text); ok {
			continue
		}
		// Nor is a scheduled run's prompt, which the Ajastin sends.
		if _, _, ok := scheduleblock.Parse(h.text); ok {
			continue
		}
		text, ok := clarificationBody(h.text)
		if !ok {
			text = replyblock.Strip(h.text)
		}
		view = append(view, map[string]string{"command_id": h.id, "text": text})
	}
	return view
}

// heldOthersView is what heldView leaves out: the held messages of another
// agent or of a scheduled run, as the person and their agents read them in
// status. Nothing else shows that such a message waits, so a conversation
// whose Pi never started would otherwise look empty while it is not, and
// what it would lose on closing could not be seen first.
func heldOthersView(held []heldMessage) []map[string]any {
	view := make([]map[string]any, 0)
	for _, h := range held {
		if block, rest, ok := agentblock.Parse(h.text); ok {
			entry := map[string]any{"command_id": h.id, "source": "agent", "from_agent_id": agentIDOrNull(block.From.Agent), "text": rest}
			view = append(view, entry)
			continue
		}
		if _, rest, ok := scheduleblock.Parse(h.text); ok {
			view = append(view, map[string]any{"command_id": h.id, "source": "schedule", "text": rest})
		}
	}
	return view
}

// logStart records one start of Pi for held messages or a wake, and its
// failure with the classified reason that start_problem also carries, so
// the operator sees why a conversation did not start without asking the
// person for it.
func logStart(id, outcome, reason string, fields ...any) {
	log := diagnostic.New(os.Stderr, "daemon")
	kv := append([]any{"outcome", outcome, "reason", reason, "agent_id", "pi:" + id}, fields...)
	if outcome == "failed" {
		log.Warn("conversation_start", kv...)
		return
	}
	log.Info("conversation_start", kv...)
}

// heldFailed tells the event stream that the start failed while the messages
// are still held. Caller holds c.mu.
func (c *ConversationController) heldFailed(s *conversation) {
	// A held `!` command is not kept for a retry: a shell command repeated
	// later, unasked, could act on a changed workspace.
	if s.bash != nil && s.bash.state == "held" {
		s.bash.state = "not_started"
		c.dropUnsentLocked(s, s.bash.commandID)
	}
	if c.journal == nil {
		return
	}
	for _, h := range s.held {
		c.journal.appendEvent("command.changed", "pi:"+s.id, map[string]string{"client_command_id": h.id, "acceptance": "pending", "execution": "failed", "error_code": "pi_start_failed"})
	}
	c.journal.appendInvalidation("pi:" + s.id)
}

// holdLocked admits one message into the held queue and starts Pi when nothing
// is starting it yet. Caller holds c.mu; holdLocked releases it.
func (c *ConversationController) holdLocked(w http.ResponseWriter, s *conversation, message, commandID string, choice *piStartupChoice, questionReply bool, delivery string, replaces []string) {
	size := len(message)
	for _, h := range s.held {
		size += len(h.text) + 2
	}
	// sendKind has already answered a spent command ID under this lock.
	if c.closed || c.runtime == nil || s.state == "stopping" || len(s.commands) >= maxConversationCommands || len(s.held) >= maxHeldMessages || size > maxHeldBytes {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	// The first-message model intent belongs only to a fresh, still-empty child.
	if choice != nil && (!s.created || s.acceptedMessages != 0 || len(s.commands) != 0 || len(s.held) != 0) {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if c.retireHandoffLocked(s.id) != nil {
		c.mu.Unlock()
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	h := heldMessage{id: commandID, text: message, seq: s.nextHeldSeq(), questionReply: questionReply}
	if err := c.keepAdmittedUnsentLocked(s, unsentMessage{ID: h.id, Kind: "send", Text: h.text, Seq: h.seq, QuestionReply: questionReply, Delivery: delivery, Choice: choice}, nil, replaces); err != nil {
		c.mu.Unlock()
		if errors.Is(err, errReplacesGone) {
			snapshotError(w, 409, "replaces_gone")
		} else {
			snapshotError(w, 503, "native_source_unavailable")
		}
		return
	}
	s.commands[commandID] = true
	s.recapOnly, s.autoWake = false, false
	s.held = append(s.held, h)
	if choice != nil {
		s.heldChoice = choice
	}
	c.receipt(s, commandID, "held")
	start := s.scheduleLease == nil && s.state != "starting" && !s.waking && !s.compacting && !s.reloading
	if start {
		s.state = "starting"
		s.startProblem = ""
		s.lazy = true
	}
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
	if start {
		go c.startHeld(s)
	}
	historyJSON(w, map[string]any{"schema_version": 1, "command_id": commandID, "state": "held"})
}

// startHeld starts Pi for a handle without a running child. A conversation
// with native history must pass the same ownership proof as continuation; a
// conversation created in this incarnation that has no native file yet is
// started fresh under its own ID.
func (c *ConversationController) startHeld(s *conversation) {
	problem, route := "", "fresh"
	if s.created && !c.nativeFileExists(s.id) {
		logStart(s.id, "attempt", route)
		problem = c.relaunchFresh(s)
	} else if release, ok := c.proofPermit(context.Background()); !ok {
		route = "continue"
		logStart(s.id, "attempt", route)
		problem = "source_unavailable"
	} else {
		route = "continue"
		logStart(s.id, "attempt", route)
		_, problem = c.resume(s.id, s, startHeldSend)
		release()
	}
	if problem == "" {
		return
	}
	c.mu.Lock()
	failed := c.sessions[s.id] == s && s.state == "starting"
	if failed {
		s.scheduleRecovery = nil
		s.state = "start_failed"
		s.startProblem = problem
		c.heldFailed(s)
	}
	c.mu.Unlock()
	// A start someone cancelled meanwhile is not a failure of theirs.
	if failed {
		logStart(s.id, "failed", problem, "route", route)
	}
}

func (c *ConversationController) nativeFileExists(id string) bool {
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		return true // unknown: take the path that requires a native proof
	}
	for _, n := range sessions {
		if n.id == id {
			return true
		}
	}
	return false
}

// relaunchFresh starts a new child for a conversation created in this daemon
// incarnation whose earlier child ended before Pi wrote any history.
func (c *ConversationController) relaunchFresh(old *conversation) string {
	// The workspace has gone (deleted, moved to the Trash, renamed or
	// unreadable) or is another directory now: Pi must not start elsewhere.
	ws, cwd, err := c.workspaceFD(old.workspace)
	if err != nil {
		return "workspace_unavailable"
	}
	defer ws.Close()
	if cwd != old.cwd {
		return "workspace_moved"
	}
	select {
	case <-old.rpc.exited:
		_ = old.owner.release()
	default:
		return "writer_present"
	}
	owner, err := acquirePiOwnership(c.home, old.id)
	if err != nil {
		return "writer_present"
	}
	releaseOwner := true
	defer func() {
		if releaseOwner {
			_ = owner.release()
		}
	}()
	policy, problem := c.multiplayerContinuation(context.Background(), old.id)
	if problem != "" {
		return problem
	}
	if err := owner.markBrowser(old.workspace, cwd); err != nil {
		return "source_unavailable"
	}
	c.makeRoom(context.Background())
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.sessions[old.id] != old || old.state != "starting" {
		return "unproven"
	}
	if c.liveCount() >= c.liveLimit() {
		return "capacity_exceeded"
	}
	if !c.admits(ws, cwd) {
		return "workspace_unavailable"
	}
	prefix, err := c.piArgs()
	if err != nil {
		return "source_unavailable"
	}
	if old.launchChoice != nil {
		prefix = append(prefix, "--provider", old.launchChoice.Provider, "--model", old.launchChoice.Model)
		if old.launchChoice.Thinking != "" {
			prefix = append(prefix, "--thinking", old.launchChoice.Thinking)
		}
	}
	p, subscriptionProblem, err := c.launchWorkspacePi(c.life, prefix, cwd, []string{agentPath(c.home), "USER=" + c.cfg.Username}, owner, ws, "", old.workspace, policy, false, true, nil)
	if subscriptionProblem != "" {
		return subscriptionProblem
	}
	if err != nil {
		return "source_unavailable"
	}
	s := &conversation{id: old.id, workspace: old.workspace, cwd: cwd, rpc: p, owner: owner, state: "starting", created: true, lazy: old.lazy, lastUsed: time.Now(), launchChoice: old.launchChoice, startupChoice: old.launchChoice, scheduledModel: old.scheduledModel, goalModelUnavailable: old.goalModelUnavailable, events: make([]json.RawMessage, 0, 64), commands: old.commands, agentSent: old.agentSent, receipts: old.receipts, command: old.command, held: old.held, heldChoice: old.heldChoice, guestHeld: old.guestHeld, heldSeq: old.heldSeq, unsent: old.unsent, bash: old.bash, givenName: old.givenName, pendingName: old.pendingName}
	if chosen := policy.choice(); chosen != nil {
		s.startupChoice = chosen
	}
	// Pi kept a name given to the empty conversation only in its memory.
	if s.pendingName == "" {
		s.pendingName = old.givenName
	}
	old.held, old.heldChoice, old.bash, old.guestHeld, old.unsent = nil, nil, nil, nil, nil
	c.sessions[old.id] = s
	releaseOwner = false
	if c.journal != nil {
		c.journal.reset("pi:"+s.id, "idle")
		c.journal.appendInvalidation("pi:" + s.id)
	}
	go c.watch(s)
	go c.drain(s)
	go c.watchProcesses(s)
	go c.awaitReady(s)
	return ""
}

// awaitReady observes the new child's native state, then delivers what was
// held meanwhile. A lazily started Pi with nothing left to deliver (its
// messages were taken back) is closed again: Stop before Pi runs leaves no Pi.
func (c *ConversationController) awaitReady(s *conversation) {
	initial, err := s.rpc.requestQueue("get_state", "", piReadyTimeout)
	c.mu.Lock()
	if c.sessions[s.id] != s || s.state != "starting" || s.startupCancelled {
		c.mu.Unlock()
		return
	}
	modelMismatch := (s.scheduledModel || s.handoffOpening) && (initial.Choice == nil || s.launchChoice == nil || initial.Choice.Provider != s.launchChoice.Provider || initial.Choice.Model != s.launchChoice.Model || s.handoffOpening && s.launchChoice.Thinking != "" && initial.Choice.Thinking != s.launchChoice.Thinking)
	if err != nil || !initial.Accepted || s.dead || modelMismatch {
		// EOF is not a reap: publishing failure first lets an immediate retry
		// race the old child (and its writer lock). Finish bounded cleanup
		// before making the held messages available for another start.
		c.mu.Unlock()
		ownerModel := s.rpc.scheduleOwnerUnavailable()
		_ = s.rpc.close()
		c.mu.Lock()
		var failure []any // logged after unlocking: the log write may block
		if c.sessions[s.id] == s && s.state == "starting" && !s.startupCancelled {
			if s.recapOnly || s.autoWake && len(s.held) == 0 {
				// Nobody asked for this start (recap_resting_linux.go,
				// wake_linux.go): its failure is no problem of the person's,
				// and the conversation simply rests on.
				s.state = "stopped"
				event := "conversation_recap"
				if s.autoWake {
					event = "conversation_wake"
				}
				diagnostic.New(os.Stderr, "daemon").Warn(event, "outcome", "failed", "reason", "pi_start_failed", "trigger", "resting", "agent_id", "pi:"+s.id)
				if c.journal != nil {
					c.journal.appendInvalidation("pi:" + s.id)
				}
			} else {
				s.state = "start_failed"
				s.startProblem = "pi_start_failed"
				c.heldFailed(s)
				failure = startFailureDetail(s, err, initial.Accepted)
				if ownerModel != nil {
					s.startupChoice = ownerModel
					s.startProblem = "schedule_owner_model_unavailable"
					failure = []any{"detail", s.startProblem}
				} else if modelMismatch && err == nil && initial.Accepted {
					if s.handoffOpening {
						s.startProblem = "handoff_model_unavailable"
						failure = []any{"detail", "handoff_model_mismatch"}
					} else {
						failure = []any{"detail", "scheduled_model_mismatch"}
					}
				}
			}
		}
		c.mu.Unlock()
		if failure != nil {
			logStart(s.id, "failed", "pi_start_failed", failure...)
		}
		return
	}
	if initial.Choice != nil {
		if chosen := s.launchChoice; chosen != nil && chosen.Provider == initial.Choice.Provider && chosen.Model == initial.Choice.Model {
			initial.Choice.Source = chosen.Source
		}
		s.startupChoice = initial.Choice
	}
	s.state = "idle"
	if s.scheduleLease != nil {
		s.state = "pending"
	}
	if s.runActive {
		s.state = "accepted"
	}
	heldCommand := s.bash != nil && s.bash.state == "held"
	// Started to finish a turn a restart cut: that turn comes first, and the
	// messages that waited go into it or after it (wakeRest).
	if s.wakeFirst {
		s.waking = true
	}
	unneeded := !s.wakeFirst && s.lazy && len(s.held) == 0 && len(s.guestHeld) == 0 && !heldCommand && s.state == "idle"
	if unneeded {
		s.state = "stopping"
		stopFor(s, "person") // what it was started for was taken back
	}
	if heldCommand {
		s.bash.state = "running"
		s.bash.started = time.Now()
		c.markSentLocked(s, []string{s.bash.commandID}, s.bash.command)
		go c.runBash(s, s.bash)
	}
	// Take the held batch in the same critical section that makes the child
	// ready, so no direct send can be admitted ahead of it.
	batch, ok := c.takeHeldLocked(s)
	guest := !ok && participantFirst(s)
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
	if unneeded {
		c.closeUnneeded(s)
		return
	}
	// Record a held name before the first turn can ask to title itself.
	c.writePendingName(s)
	if ok {
		c.finishPrompt(s, "send", batch.ids, batch.text, batch.choice, batch.oldState, batch.wasSettled, batch.previousSettlement)
	} else if guest {
		go c.deliverGuest(s)
	} else {
		// Membership lines that waited for Pi; a held prompt's run takes
		// them at its settle instead.
		go c.deliverMemberLines(s)
	}
}

// startFailureDetail says how a launched Pi failed to become ready, for the
// log only: it exited (with its exit status and the class of its last stderr
// line, never the text), it did not answer in time, or it refused the state
// request. Caller holds c.mu.
func startFailureDetail(s *conversation, err error, accepted bool) []any {
	switch {
	case s.dead:
		exit := "unknown"
		if s.rpc.cmd != nil && s.rpc.cmd.ProcessState != nil {
			exit = strconv.Itoa(s.rpc.cmd.ProcessState.ExitCode())
		}
		return []any{"detail", "exited", "exit_status", exit, "stderr_class", s.rpc.stderrDiagnostics.lastClass()}
	case err != nil:
		return []any{"detail", "no_answer", "stderr_class", s.rpc.stderrDiagnostics.lastClass()}
	case !accepted:
		return []any{"detail", "refused"}
	}
	return []any{"detail", "unknown"}
}

type heldBatch struct {
	ids                []string
	text, oldState     string
	choice             *piStartupChoice
	wasSettled         bool
	previousSettlement map[string]string
}

func (c *ConversationController) closeUnneeded(s *conversation) {
	_ = s.rpc.close()
	c.mu.Lock()
	settleStoppedLocked(s)
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	c.mu.Unlock()
}

// takeHeldLocked moves every held message into one pending native prompt.
// Their command IDs share that prompt's correlated receipt. Caller holds c.mu
// and calls finishPrompt after unlocking when ok.
func (c *ConversationController) takeHeldLocked(s *conversation) (heldBatch, bool) {
	if c.sessions[s.id] != s || c.closed || s.scheduleLease != nil || len(s.held) == 0 || (s.state != "idle" && s.state != "rejected") || s.wakeFirst && s.waking || s.aborting || s.compacting || s.reloading || s.dead || s.rpc.overflow.Load() || participantFirst(s) {
		return heldBatch{}, false
	}
	b := heldBatch{choice: s.heldChoice, oldState: s.state, wasSettled: s.settled, previousSettlement: s.settlement}
	texts := make([]string, 0, len(s.held))
	// Only the owner's messages older than the first held participant
	// message or release: those are joined, the rest wait their turn.
	taken := 0
	for _, h := range s.held {
		if len(s.guestHeld) > 0 && h.seq > s.guestHeld[0].seq {
			break
		}
		if taken > 0 && (!joinable(h) || !joinable(s.held[0])) {
			break // its own prompt, after this one's turn
		}
		b.ids = append(b.ids, h.id)
		texts = append(texts, h.text)
		taken++
	}
	b.text = strings.Join(texts, "\n\n")
	if err := c.markSentLocked(s, b.ids, b.text); err != nil {
		return heldBatch{}, false
	}
	if s.held[0].questionReply {
		s.beginQuestionWrite(b.ids[0], b.text)
	}
	s.held = append([]heldMessage(nil), s.held[taken:]...)
	if len(s.held) == 0 {
		s.held = nil
	}
	s.heldChoice, s.lazy = nil, false
	for _, id := range b.ids {
		// A refusal now has no page to go back to: the one that sent it may
		// be long gone.
		if m := s.unsent.find(id); m != nil {
			// What waited for the queue goes as a prompt now.
			m.restored, m.Kind, m.Alone = true, "send", m.Alone || m.Kind != "send"
		}
	}
	c.beginPrompt(s, "send", b.ids)
	return b, true
}

// joinable says whether a held message may share one prompt with others: a
// quote or a sender's block is read only at the start of a message, and what
// was already queued as a message of its own stays one.
func joinable(h heldMessage) bool {
	if h.alone || h.questionReply {
		return false
	}
	if _, _, ok := agentblock.Parse(h.text); ok {
		return false
	}
	if _, _, ok := scheduleblock.Parse(h.text); ok {
		return false
	}
	_, clarifies := clarificationBody(h.text)
	return !clarifies
}

func heldAlone(held []heldMessage) bool {
	for _, h := range held {
		if h.alone {
			return true
		}
	}
	return false
}

// deliverHeld sends what is still held once Pi is idle again: the owner's
// held text, or a participant's message or release when one is older.
func (c *ConversationController) deliverHeld(s *conversation) {
	c.takeStranded(s)
	c.mu.Lock()
	b, ok := c.takeHeldLocked(s)
	guest := !ok && participantFirst(s)
	c.mu.Unlock()
	if ok {
		c.finishPrompt(s, "send", b.ids, b.text, b.choice, b.oldState, b.wasSettled, b.previousSettlement)
	} else if guest {
		go c.deliverGuest(s)
	}
}

// heldStopTarget fences a Stop pressed while a prompt is on its way.
// Match the held batch or its active prompt under the controller lock.
type heldStopTarget struct {
	Instance string   `json:"instance"`
	Messages []string `json:"messages"`
}

func (t *heldStopTarget) valid() bool {
	if t == nil {
		return true
	}
	if !sessionIDPattern.MatchString(t.Instance) || len(t.Messages) == 0 || len(t.Messages) > 2*maxHeldMessages {
		return false
	}
	for i, id := range t.Messages {
		if !sessionIDPattern.MatchString(id) || slices.Contains(t.Messages[:i], id) {
			return false
		}
	}
	return true
}

func (t *heldStopTarget) matches(c *ConversationController, ids []string) bool {
	if len(ids) == 0 || !strings.HasPrefix(c.journalPosition(), "ev1:"+t.Instance+":") {
		return false
	}
	for _, id := range ids {
		if !slices.Contains(t.Messages, id) {
			return false
		}
	}
	return true
}

func (t *heldStopTarget) matchesTurn(c *ConversationController, s *conversation) bool {
	return s.promptStopTurn && s.state == "accepted" && !s.settled && t.matches(c, s.promptIDs)
}

// cancelHeld removes every held message and returns exactly those texts, in
// order. Messages Pi has already taken are not returned: their receipts say so.
// A Pi started only to deliver them is stopped; a new conversation's own start
// continues.
func (c *ConversationController) cancelHeld(w http.ResponseWriter, r *http.Request, id string) {
	var body struct {
		CommandID string          `json:"command_id"`
		Target    *heldStopTarget `json:"stop_target"`
	}
	if decodeControl(r, &body, 4096) != nil || !sessionIDPattern.MatchString(body.CommandID) || !body.Target.valid() {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if c.closed || s.commands[body.CommandID] || len(s.commands) >= maxConversationCommands {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if body.Target != nil {
		ids := make([]string, 0, len(s.held))
		for _, h := range s.held {
			ids = append(ids, h.id)
		}
		if !body.Target.matches(c, ids) {
			c.mu.Unlock()
			snapshotError(w, 409, "stop_target_changed")
			return
		}
	}
	for _, h := range s.held {
		if _, ok := clarificationBody(h.text); ok {
			c.mu.Unlock()
			snapshotError(w, 409, "control_uncertain")
			return
		}
	}
	s.commands[body.CommandID] = true
	returned := heldView(s.held)
	back := make([]string, 0, len(s.held))
	returnIDs := map[string]bool{}
	for _, h := range s.held {
		c.receipt(s, h.id, "cancelled")
		back = append(back, h.id)
		if _, _, ok := agentblock.Parse(h.text); ok {
			continue
		}
		if _, _, ok := scheduleblock.Parse(h.text); ok {
			continue
		}
		returnIDs[h.id] = true
	}
	c.keepReturnedIDsLocked(s, returnIDs, back)
	s.held, s.heldChoice = nil, nil
	stopChild := false
	switch {
	// A start the person woke (lazy cleared) is theirs and goes on without
	// the messages, also before its child exists.
	case len(s.guestHeld) > 0:
		// Participants' messages still need the start.
	case s.state == "start_failed" || s.state == "starting" && s.dead && s.lazy:
		s.startupCancelled = true
		s.state = "stopped"
		s.startProblem = ""
	case s.state == "starting" && s.lazy && !s.dead:
		s.startupCancelled = true
		s.state = "stopping"
		stopFor(s, "person")
		stopChild = true
	}
	// The start is cancelled, so a `!` command waiting for it never runs.
	if (s.startupCancelled || s.state == "stopped") && s.bash != nil && s.bash.state == "held" {
		s.bash.state = "not_started"
		c.dropUnsentLocked(s, s.bash.commandID)
	}
	// A lazy start still proving ownership has no child yet; awaitReady closes
	// the child it launches because nothing is left to deliver.
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + id)
	}
	c.mu.Unlock()
	if stopChild {
		go c.closeUnneeded(s)
	}
	historyJSON(w, map[string]any{"schema_version": 1, "command_id": body.CommandID, "state": "accepted", "returned": returned})
}

// resumableOrigin reads the browser-origin marker of a conversation without
// taking its lock and checks that its workspace is still the same directory.
// It decides only what the browser may offer; a start repeats the full proof.
func (c *ConversationController) resumableOrigin(id string) (browserOrigin, error) {
	origin, err := peekBrowserOrigin(c.home, id)
	if err != nil {
		return origin, err
	}
	ws, cwd, _, err := c.originWorkspaceFD(origin)
	if err != nil {
		return origin, err
	}
	_ = ws.Close()
	if cwd != origin.Cwd {
		return origin, errors.New("workspace changed")
	}
	return origin, nil
}

// peekBrowserOrigin reads the origin marker that a browser-started Pi child's
// lock file carries, without locking it. A terminal Pi never writes one.
func peekBrowserOrigin(home, id string) (browserOrigin, error) {
	var origin browserOrigin
	if !sessionIDPattern.MatchString(id) || !filepath.IsAbs(home) {
		return origin, errors.New("invalid origin context")
	}
	dir := filepath.Join(home, "pi-owners")
	info, err := os.Lstat(dir)
	if err != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return origin, errors.New("no browser origin")
	}
	if uid, ok := fileOwner(info); !ok || uid != os.Geteuid() {
		return origin, errors.New("origin directory mismatch")
	}
	fd, err := unix.Open(filepath.Join(dir, id+".lock"), unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if err != nil {
		return origin, errors.New("no browser origin")
	}
	f := os.NewFile(uintptr(fd), "origin")
	defer f.Close()
	fi, err := f.Stat()
	if err != nil || !fi.Mode().IsRegular() {
		return origin, errors.New("no browser origin")
	}
	if uid, ok := fileOwner(fi); !ok || uid != os.Geteuid() {
		return origin, errors.New("origin owner mismatch")
	}
	b, err := io.ReadAll(io.LimitReader(f, 1025))
	if err != nil || len(b) > 1024 || json.Unmarshal(b, &origin) != nil || !idPattern.MatchString(origin.Workspace) || !filepath.IsAbs(origin.Cwd) || (origin.CreationKey != "" && !validCreationKey(origin.CreationKey)) {
		return browserOrigin{}, errors.New("no browser origin")
	}
	return origin, nil
}

// stoppedStatus describes a browser-started conversation without a Pi child in
// this daemon incarnation: readable native history and a composer that will
// start Pi on send. Reading it never starts or reserves anything.
// position is the journal cursor read when no handle was found.
func (c *ConversationController) stoppedStatus(w http.ResponseWriter, id, position string) {
	origin, err := peekBrowserOrigin(c.home, id)
	if err != nil {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	path := ""
	for _, n := range sessions {
		if n.id != id {
			continue
		}
		if path != "" || n.cwd != origin.Cwd || n.state != "readable" {
			snapshotError(w, 404, "resource_not_found")
			return
		}
		path = n.path
	}
	if path == "" {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	history, revision := "unavailable", ""
	if info, err := os.Lstat(path); err == nil && info.Mode().IsRegular() {
		if owner, ok := fileOwner(info); ok && owner == c.cfg.UID {
			history = "present"
			revision = opaque("rev_", fmt.Sprintf("%d:%d:%d", info.Size(), info.ModTime().UnixNano(), info.Mode()))
		}
	}
	reply := map[string]any{"schema_version": 1, "agent_id": "pi:" + id, "workspace_id": origin.Workspace, "state": "stopped", "recap_failure": c.recapRecoveryFailure(id), "run_active": false, "startup_choice": nil, "continuation": "unproven", "command_id": "", "ack": "", "send_receipt": "", "turn_settled": nil, "auth_error": "", "pending_question": nil, "event_cursor": 0, "journal_cursor": position, "events": []json.RawMessage{}, "event_loss": false, "native_history": history, "native_revision": revision, "history_query": "/api/v1/agents/pi:" + id + "/history", "queue": map[string]any{"revision": 0, "steering": []string{}, "follow_up": []string{}}, "held": []map[string]string{}, "held_others": []map[string]any{}, "undelivered": []map[string]any{}, "start_problem": "", "interrupted_turn": history == "present" && c.turnCut(path), "bash": nil}
	if successor := c.archivedSuccessor(id); successor != nil {
		reply["successor"] = successor
	}
	historyJSON(w, reply)
}
