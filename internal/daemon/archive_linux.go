//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// archiveSaveVisibility stands in for the atomic state commit in tests that
// prove a stop is not undone by a failure between stopping and committing.
var archiveSaveVisibility = saveVisibility

// archivePiStopProven runs after archive proved Pi reaped, before it records
// the stopped state. Tests use it to force the exit reader's ordering.
var archivePiStopProven = func() {}

// archive changes only the mapped user's presentation annotation, never Pi history.
// The shared workspace writer serializes all updates of user-state.json.
type archiveRequest struct {
	WorkspaceID      string `json:"workspace_id"`
	Archived         bool   `json:"archived"`
	ObservationToken string `json:"observation_token"`
	PreviousArchive  string `json:"previous_archive"`
	ClientCommandID  string `json:"client_command_id,omitempty"`
	// RestoreWakes is the archive notice's undo: a restore that also brings
	// back the scheduled wakes the archive cancelled.
	RestoreWakes bool `json:"restore_wakes,omitempty"`
	// StopProcesses names the exact process-tool instances the person agreed
	// to stop before archiving.
	StopProcesses []archiveProcessStop `json:"stop_processes,omitempty"`
	// StopWorkers names the exact unfinished Taskfleet workers the person
	// agreed to stop, each by run id and round.
	StopWorkers []archiveWorkerStop `json:"stop_workers,omitempty"`
	// EndSharing names the exact people whose access or invitation the person
	// agreed to end by archiving a shared conversation.
	EndSharing []string `json:"end_sharing,omitempty"`
	// SkipWorkers archives without stopping any worker when their state could
	// not be read.
	SkipWorkers    bool         `json:"skip_workers,omitempty"`
	handoff        *handoffLink // internal only, commits the link and archive together
	recoverHandoff bool         // internal recovery of an opening proven before a crash
	afterTurn      *turnArchive // no consent to end work, sharing or wakes
	replyKey       string
}

// Archive changes presentation, not history content. A completed turn or stop
// may append native entries after the browser's observation. Bind the token to
// the native identity and location instead; PreviousArchive fences competing
// annotation changes, and archiveInput re-proves settled history and ownership.
func archiveObservation(s nativeSession) string {
	return opaque("obs_", fmt.Sprintf("%q:%q:%q", s.id, s.cwd, s.path))
}

func (c *ConversationController) archive(w http.ResponseWriter, r *http.Request, id string) {
	var in archiveRequest
	if decodeControl(r, &in, 16384) != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.archiveInput(r.Context(), w, id, in)
}

// archivingLocked reports the in-memory archive fence that closes a
// conversation to new work while its processes and Pi stop and the annotation
// commits. Caller holds c.mu.
func (c *ConversationController) archivingLocked(id string) bool {
	return c.archiving != nil && c.archiving[id]
}

func (c *ConversationController) setArchivingLocked(id string, on bool) {
	if on {
		if c.archiving == nil {
			c.archiving = map[string]bool{}
		}
		c.archiving[id] = true
		return
	}
	delete(c.archiving, id)
}

// releaseArchiveFence unlocks a conversation after a refused or failed archive.
// With restore, a still-live Pi returns to the state it had before the attempt;
// a reaped Pi always shows stopped.
func (c *ConversationController) releaseArchiveFence(id string, s *conversation, prior string, restore bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.setArchivingLocked(id, false)
	if s == nil || c.sessions[id] != s || (s.state != "stopping" && s.state != "uncertain") {
		return
	}
	if liveChild(s) {
		if restore && s.state == "stopping" {
			s.state = prior
		}
		return
	}
	s.state = stoppedState(s)
}

func archiveRecordsWire(records []processRecord) []archiveProcessWire {
	out := make([]archiveProcessWire, 0, len(records))
	for _, p := range records {
		out = append(out, archiveProcessWire{
			ID:             p.ID,
			Name:           p.Name,
			CommandPreview: p.Preview,
			ProcessToken:   p.Token,
			Status:         p.Status,
		})
	}
	return out
}

func writeArchiveRefusal(w http.ResponseWriter, status int, code, message string, details any) {
	writeSnapshotProblem(w, status, code, message, details)
}

func archiveFailureMessage(code string) string {
	switch code {
	case "process_state_unknown":
		return "The conversation's process state could not be read; the conversation was not archived."
	case "process_stop_required", "worker_stop_required":
		return "The conversation has running work that needs agreement before archiving."
	case "sharing_end_required":
		return "Ending the conversation's sharing needs agreement before archiving."
	case "worker_state_unknown":
		return "The workers' state could not be read; the conversation was not archived."
	case "archive_process_stop_failed":
		return "Some processes did not stop; the conversation was not archived."
	case "archive_worker_stop_failed":
		return "Some workers did not stop; the conversation was not archived."
	case "archive_pi_stop_failed":
		return "Pi's stop could not be confirmed; the conversation was not archived."
	case "archive_commit_failed":
		return "The archive could not be saved after stopping; the conversation was not archived."
	default:
		return "The conversation was not archived."
	}
}

func (c *ConversationController) archiveInput(ctx context.Context, w http.ResponseWriter, id string, in archiveRequest) {
	if in.RestoreWakes && in.Archived || !in.Archived && (len(in.StopProcesses) > 0 || len(in.StopWorkers) > 0 || len(in.EndSharing) > 0 || in.SkipWorkers) || !validArchiveStopProcesses(in.StopProcesses) || !validArchiveStopWorkers(in.StopWorkers) || !validArchiveEndSharing(in.EndSharing) || in.SkipWorkers && len(in.StopWorkers) > 0 {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if !sessionIDPattern.MatchString(id) || (in.ClientCommandID != "" && !sessionIDPattern.MatchString(in.ClientCommandID)) || !idPattern.MatchString(in.WorkspaceID) || len(in.ObservationToken) < 8 || len(in.ObservationToken) > 200 || (in.PreviousArchive != "active" && in.PreviousArchive != "archived") {
		snapshotError(w, 400, "invalid_request")
		return
	}
	// Archives clicked in quick succession queue here instead of refusing.
	// The writer covers the checks before stopping and the commit after; the
	// conversation's own fence covers the stops, so other conversations do not
	// wait behind a process's grace period.
	if code := cloneWriter.waitBriefly(ctx, "workspace_archive_running"); code != "" {
		snapshotError(w, 409, code)
		return
	}
	writerHeld := true
	releaseWriter := func() {
		if writerHeld {
			writerHeld = false
			cloneWriter.Unlock()
		}
	}
	defer func() {
		if writerHeld {
			cloneWriter.Unlock()
		}
	}()
	// Discovery and the native header, not a browser-supplied workspace or ID,
	// establish that this session belongs to the selected workspace.
	ws, cwd, err := c.workspaceFD(in.WorkspaceID)
	if err != nil {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	defer ws.Close()
	histories, err := nativeSessions(c.nativeCfg())
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	var native *nativeSession
	for i := range histories {
		if histories[i].id == id {
			if native != nil || histories[i].cwd != cwd || histories[i].state != "readable" {
				snapshotError(w, 409, "control_uncertain")
				return
			}
			native = &histories[i]
		}
	}
	if native == nil {
		// Archive keeps a history; a conversation whose Pi never wrote one
		// (never started, or its start failed) has none to keep and is
		// removed with close instead.
		snapshotError(w, 409, "no_native_history")
		return
	}
	if in.ObservationToken != archiveObservation(*native) {
		snapshotError(w, 409, "archive_stale")
		return
	}
	// A readable header alone does not establish a native history. Prove both
	// ends of a settled file, then reject a changed header observation.
	// Archive is an annotation, so it never reads a long history whole.
	a, _, aOK, aDamaged := nativeTailProof(native.path, c.cfg.UID, id, cwd)
	b, _, bOK, bDamaged := nativeTailProof(native.path, c.cfg.UID, id, cwd)
	if a != b || readNativeHeader(native.path, c.cfg.UID).revision != native.revision {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if aDamaged && bDamaged {
		snapshotError(w, 409, "history_damaged")
		return
	}
	if !aOK || !bOK {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if in.afterTurn != nil {
		branch, ok := scanBranchFile(native.path, c.cfg.UID)
		if !ok || branch.reply == "" || branch.reply != in.replyKey {
			snapshotError(w, 409, "archive_reply_unsaved")
			return
		}
		if hasOpenQuestion(branch.questions) {
			snapshotError(w, 409, "archive_question_open")
			return
		}
	}
	if in.handoff != nil {
		// A click on Continue is not consent to put unanswered questions
		// away. Leave the source available if any remain on its branch.
		if branch, ok := scanBranchFile(native.path, c.cfg.UID); !ok || hasOpenQuestion(branch.questions) {
			snapshotError(w, 409, "handoff_work_unknown")
			return
		}
	}
	var session *conversation
	var archiveFenced bool
	stoppedProcesses := []archiveProcessWire{}
	stoppedWorkers := []archiveWorkerWire{}
	sharingEnded := []archiveParticipantWire{}
	var endedSharing *membershipSettings
	stoppedAnything := false
	// Ordinary refusals are checked before closing the conversation and
	// stopping anything: a stale or unreadable annotation must not kill work.
	earlyVisibility, earlyErr := loadVisibility(c.home)
	if earlyErr != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	earlyActual := archiveFact(earlyVisibility, nil, "pi:"+id)
	if earlyActual == "unknown" {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if earlyActual != in.PreviousArchive || (!in.Archived && earlyActual != "archived") {
		snapshotError(w, 409, "archive_stale")
		return
	}
	var releasePermit func()
	permitHeld := false
	if in.Archived {
		// Archive must be ordered against browser admission and native writers.
		// Restore only changes presentation. A terminal Pi must not block it
		// merely by being present; native proof still has to remain settled.
		var ok bool
		releasePermit, ok = c.proofPermit(ctx)
		if !ok {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		permitHeld = true
		defer func() {
			if permitHeld {
				releasePermit()
			}
		}()
		c.mu.Lock()
		live := false
		old := c.sessions[id]
		if old != nil && old.rpc != nil {
			select {
			case <-old.rpc.exited:
				if old.owner != nil {
					_ = old.owner.release()
				}
			default:
				live = true
			}
		}
		if c.closed {
			c.mu.Unlock()
			snapshotError(w, 409, "control_uncertain")
			return
		}
		if c.archivingLocked(id) {
			c.mu.Unlock()
			snapshotError(w, 409, "archive_in_progress")
			return
		}
		if in.handoff == nil && old != nil && old.handoff != nil && old.handoff.starting {
			c.mu.Unlock()
			snapshotError(w, 409, "handoff_in_progress")
			return
		}
		if old != nil && (old.workspace != in.WorkspaceID || old.cwd != cwd) {
			c.mu.Unlock()
			snapshotError(w, 409, "control_uncertain")
			return
		}
		if old != nil && (len(old.held) > 0 || old.state == "starting" || old.waking || len(old.queueSteering)+len(old.queueFollowUp) > 0) {
			c.mu.Unlock()
			snapshotError(w, 409, "writer_conflict")
			return
		}
		if old != nil && live && old.state != "idle" && old.state != "rejected" {
			c.mu.Unlock()
			snapshotError(w, 409, "writer_conflict")
			return
		}
		c.mu.Unlock()
		// A live daemon-owned child is already fenced and can be archived when
		// idle. For every other history, hold its ownership fence through the
		// census and annotation commit.
		if !live {
			owner, err := acquirePiOwnership(c.home, id)
			if err != nil {
				snapshotError(w, 409, "writer_conflict")
				return
			}
			defer owner.release()
		}
		switch c.piWriter(native.path, cwd) {
		case "writer_present":
			snapshotError(w, 409, "writer_conflict")
			return
		case "not_observed":
		default:
			snapshotError(w, 409, "control_uncertain")
			return
		}

		if in.handoff == nil {
			// Close the conversation to new work for the stop and the commit. The
			// fence also keeps a process exit from starting a turn while it stops.
			priorState := ""
			priorStopCause := ""
			restoreOnRelease := true
			defer func() {
				if archiveFenced {
					c.mu.Lock()
					var releaseRPC *piRPC
					if restoreOnRelease && session != nil && c.sessions[id] == session && liveChild(session) {
						releaseRPC = session.rpc
					}
					c.mu.Unlock()
					if releaseRPC != nil {
						releaseRPC.releaseArchive()
					}
					c.releaseArchiveFence(id, session, priorState, restoreOnRelease)
				}
			}()
			c.mu.Lock()
			session = c.sessions[id]
			if in.afterTurn != nil && (session == nil || session.turnArchive != in.afterTurn || in.afterTurn.cancelled || session.turnGeneration != in.afterTurn.turn || !liveChild(session)) {
				c.mu.Unlock()
				snapshotError(w, 409, "archive_new_work")
				return
			}
			if in.afterTurn != nil {
				wakesLock.Lock()
				ok := c.checkTurnArchiveWakes(w, id)
				wakesLock.Unlock()
				if !ok {
					c.mu.Unlock()
					return
				}
			}
			if session != nil {
				if session.workspace != in.WorkspaceID || session.cwd != cwd {
					c.mu.Unlock()
					snapshotError(w, 409, "control_uncertain")
					return
				}
				if in.handoff == nil && session.handoff != nil && session.handoff.starting {
					c.mu.Unlock()
					snapshotError(w, 409, "handoff_in_progress")
					return
				}
				conflict := session.waking || session.state == "starting" || len(session.held) > 0 || len(session.guestHeld) > 0 || len(session.queueSteering)+len(session.queueFollowUp) > 0
				if !conflict && liveChild(session) {
					for _, kind := range heldWork(session) {
						if kind != "habitat" {
							conflict = true
							break
						}
					}
				}
				if conflict {
					c.mu.Unlock()
					snapshotError(w, 409, "writer_conflict")
					return
				}
				priorState = session.state
				priorStopCause = session.stopCause
				if liveChild(session) {
					session.state = "stopping"
				}
			}
			c.setArchivingLocked(id, true)
			archiveFenced = true
			c.mu.Unlock()
			// The conversation is closed to starts by the fence; let other
			// conversations use the proof permit and the writer while its
			// processes stop.
			releasePermit()
			permitHeld = false
			releaseWriter()

			participants, participantsOK := c.readArchiveParticipants("pi:" + id)
			if !participantsOK {
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
			var liveWorkers []archiveWorkerWire
			if !in.SkipWorkers {
				workers := c.readArchiveWorkerInventory(ctx, id, in.afterTurn == nil)
				if !workers.known {
					details := map[string]any{}
					// Name agreed processes in the same unreadable-worker question
					// rather than opening a second dialog after the person skips
					// the worker stop.
					if session != nil {
						c.mu.Lock()
						rpc := session.rpc
						liveNow := liveChild(session)
						c.mu.Unlock()
						if liveNow && rpc != nil {
							if list, ok := listArchiveProcesses(context.Background(), rpc); ok && len(list.work) > 0 {
								details["processes"] = cleanedProcessWire(archiveRecordsWire(list.work), false)
							}
						}
					}
					if len(participants) > 0 {
						details["participants"] = participants
					}
					if len(details) > 0 {
						writeArchiveRefusal(w, 409, "worker_state_unknown", archiveFailureMessage("worker_state_unknown"), details)
					} else {
						writeArchiveRefusal(w, 409, "worker_state_unknown", archiveFailureMessage("worker_state_unknown"), nil)
					}
					return
				}
				liveWorkers = workers.live
			}
			checkedProcesses := false
			if session != nil {
				c.mu.Lock()
				rpc := session.rpc
				liveNow := liveChild(session)
				c.mu.Unlock()
				if liveNow && rpc != nil {
					checkedProcesses = true
					list, ok := listArchiveProcesses(context.Background(), rpc)
					if !ok {
						writeArchiveRefusal(w, 409, "process_state_unknown", archiveFailureMessage("process_state_unknown"), nil)
						return
					}
					processMissing := archiveProcessAgreementMissing(list, in.StopProcesses)
					workerMissing := archiveWorkersNeedAgreement(liveWorkers, in.StopWorkers)
					sharingMissing := archiveSharingAgreementMissing(participants, in.EndSharing)
					if processMissing || workerMissing || sharingMissing {
						details := map[string]any{}
						if len(list.work) > 0 {
							details["processes"] = cleanedProcessWire(archiveRecordsWire(list.work), false)
						}
						if len(liveWorkers) > 0 {
							details["workers"] = liveWorkers
						}
						if len(participants) > 0 {
							details["participants"] = participants
						}
						code := "sharing_end_required"
						if processMissing {
							code = "process_stop_required"
						} else if workerMissing {
							code = "worker_stop_required"
						}
						writeArchiveRefusal(w, 409, code, archiveFailureMessage(code), details)
						return
					}
					out := stopListedProcessesForArchive(context.Background(), rpc, in.StopProcesses, list, false)
					switch out.kind {
					case "unknown":
						writeArchiveRefusal(w, 409, "process_state_unknown", archiveFailureMessage("process_state_unknown"), nil)
						return
					case "refused":
						details := map[string]any{"processes": out.refused}
						if len(liveWorkers) > 0 {
							details["workers"] = liveWorkers
						}
						if len(participants) > 0 {
							details["participants"] = participants
						}
						writeArchiveRefusal(w, 409, "process_stop_required", archiveFailureMessage("process_stop_required"), details)
						return
					case "failed":
						for _, p := range out.stopped {
							stoppedProcesses = append(stoppedProcesses, p)
						}
						writeArchiveRefusal(w, 409, "archive_process_stop_failed", archiveFailureMessage("archive_process_stop_failed"), map[string]any{"stopped_processes": stoppedProcesses, "remaining_processes": out.remaining})
						return
					case "stopped":
						for _, p := range out.stopped {
							stoppedProcesses = append(stoppedProcesses, p)
						}
						if len(out.stopped) > 0 {
							stoppedAnything = true
						}
					}
				}
			}
			if !checkedProcesses && (archiveWorkersNeedAgreement(liveWorkers, in.StopWorkers) || archiveSharingAgreementMissing(participants, in.EndSharing)) {
				details := map[string]any{}
				if len(liveWorkers) > 0 {
					details["workers"] = liveWorkers
				}
				if len(participants) > 0 {
					details["participants"] = participants
				}
				code := "sharing_end_required"
				if archiveWorkersNeedAgreement(liveWorkers, in.StopWorkers) {
					code = "worker_stop_required"
				}
				writeArchiveRefusal(w, 409, code, archiveFailureMessage(code), details)
				return
			}
			if !in.SkipWorkers && len(liveWorkers) > 0 {
				stopped, remaining := stopArchiveWorkers(context.Background(), c.home, liveWorkers)
				stoppedWorkers = append(stoppedWorkers, stopped...)
				if len(stopped) > 0 {
					stoppedAnything = true
				}
				if len(remaining) > 0 {
					writeArchiveRefusal(w, 409, "archive_worker_stop_failed", archiveFailureMessage("archive_worker_stop_failed"), map[string]any{"stopped_processes": stoppedProcesses, "stopped_workers": stoppedWorkers, "remaining_workers": remaining})
					return
				}
			}
			if session != nil {
				// Stop Pi only after its listed processes and workers ended and wait
				// until it is reaped; commit happens only after this proof.
				c.mu.Lock()
				rpc := session.rpc
				liveNow := liveChild(session)
				if liveNow && rpc != nil {
					stopFor(session, "person")
				}
				c.mu.Unlock()
				if liveNow && rpc != nil {
					err := rpc.closeForArchive()
					if !channelClosed(rpc.exited) || !channelClosed(rpc.done) {
						restoreOnRelease = err != nil && strings.Contains(err.Error(), "processes did not stop")
						if restoreOnRelease {
							c.mu.Lock()
							if s := c.sessions[id]; s == session && liveChild(s) {
								s.stopCause = priorStopCause
								if priorStopCause != "person" {
									rpc.personStop.Store(false)
								}
							}
							c.mu.Unlock()
							details := map[string]any{"stopped_processes": stoppedProcesses}
							if len(stoppedWorkers) > 0 {
								details["stopped_workers"] = stoppedWorkers
							}
							writeArchiveRefusal(w, 409, "archive_process_stop_failed", archiveFailureMessage("archive_process_stop_failed"), details)
						} else {
							details := map[string]any{"stopped_processes": stoppedProcesses}
							if len(stoppedWorkers) > 0 {
								details["stopped_workers"] = stoppedWorkers
							}
							writeArchiveRefusal(w, 409, "archive_pi_stop_failed", archiveFailureMessage("archive_pi_stop_failed"), details)
						}
						return
					}
					restoreOnRelease = false
					stoppedAnything = true
					archivePiStopProven()
					c.mu.Lock()
					if c.sessions[id] == session {
						settleStoppedLocked(session)
					}
					c.mu.Unlock()
				} else {
					restoreOnRelease = false
				}
			}
		}
	}
	commitCtx := ctx
	if !writerHeld {
		// Stopping ran outside the writer; once it began, a browser reload or
		// closed tab must not cancel the commit of what already stopped.
		commitCtx = context.WithoutCancel(ctx)
		code := ""
		if stoppedAnything {
			waitCtx, cancel := context.WithTimeout(commitCtx, 15*time.Second)
			code = cloneWriter.wait(waitCtx, "workspace_archive_running")
			cancel()
		} else {
			code = cloneWriter.waitBriefly(commitCtx, "workspace_archive_running")
		}
		if code != "" {
			if stoppedAnything {
				details := map[string]any{"stopped_processes": stoppedProcesses}
				if len(stoppedWorkers) > 0 {
					details["stopped_workers"] = stoppedWorkers
				}
				writeArchiveRefusal(w, 409, "archive_commit_failed", archiveFailureMessage("archive_commit_failed"), details)
			} else {
				snapshotError(w, 409, code)
			}
			return
		}
		writerHeld = true
		if in.Archived {
			ws2, cwd2, err := c.workspaceFD(in.WorkspaceID)
			if err != nil || cwd2 != cwd {
				if ws2 != nil {
					_ = ws2.Close()
				}
				if stoppedAnything {
					details := map[string]any{"stopped_processes": stoppedProcesses}
					if len(stoppedWorkers) > 0 {
						details["stopped_workers"] = stoppedWorkers
					}
					writeArchiveRefusal(w, 409, "archive_commit_failed", archiveFailureMessage("archive_commit_failed"), details)
				} else {
					snapshotError(w, 409, "control_uncertain")
				}
				return
			}
			_ = ws2.Close()
		}
	}
	failCommit := func() {
		if stoppedAnything {
			details := map[string]any{"stopped_processes": stoppedProcesses}
			if len(stoppedWorkers) > 0 {
				details["stopped_workers"] = stoppedWorkers
			}
			writeArchiveRefusal(w, 409, "archive_commit_failed", archiveFailureMessage("archive_commit_failed"), details)
			return
		}
		snapshotError(w, 503, "native_source_unavailable")
	}
	if in.Archived && !permitHeld {
		var ok bool
		releasePermit, ok = c.proofPermit(commitCtx)
		if !ok {
			failCommit()
			return
		}
		permitHeld = true
	}
	// Keep admission and the durable annotation commit ordered against sendKind.
	// This is a short bounded state-file fsync under mu; releasing mu before
	// fsync would permit a new Pi turn to start while the archive lands.
	c.mu.Lock()
	defer c.mu.Unlock()
	if in.Archived && session == nil {
		session = c.sessions[id]
	} else if !in.Archived {
		session = c.sessions[id]
	}
	if c.closed {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if in.handoff == nil && in.Archived && session != nil && session.handoff != nil && session.handoff.starting {
		// Manual archive cancels wakes that the in-progress handoff may
		// still move to the successor. This is not a native writer conflict.
		snapshotError(w, 409, "handoff_in_progress")
		return
	}
	if in.Archived && session != nil && (session.workspace != in.WorkspaceID || session.cwd != cwd) {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	if in.Archived && session != nil && (len(session.held) > 0 || session.state == "starting" || session.waking) {
		// Messages wait for a Pi that is starting, or Habitat's own wake is
		// about to give the agent a turn; archiving would hide them.
		snapshotError(w, 409, "writer_conflict")
		return
	}
	if in.Archived && session != nil {
		// A settled turn does not prove that a process exited. Only idle or
		// positively reaped daemon-owned processes may leave the active list.
		select {
		case <-session.rpc.exited:
		default:
			if session.state != "idle" && session.state != "rejected" {
				snapshotError(w, 409, "writer_conflict")
				return
			}
		}
	}
	if in.afterTurn != nil && in.afterTurn.cancelled {
		snapshotError(w, 409, "archive_new_work")
		return
	}
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil {
		failCommit()
		return
	}
	actual := archiveFact(state, nil, "pi:"+id)
	if actual == "unknown" {
		failCommit()
		return
	}
	var handoffWakes wakesFile
	if in.handoff != nil {
		link := handoffAnnotation(state, id)
		c.memberMu.Lock()
		defer c.memberMu.Unlock()
		stored, err := readHandoffOffers(state, id)
		valid := err == nil && stored.Offer != nil && stored.Offer.Key == link.Key && link.same(*in.handoff) &&
			handoffPersonal(c.home, id) && handoffPersonal(c.home, link.To)
		began := time.Time{}
		if in.recoverHandoff {
			// After a crash the source session is a stand-in or absent; the
			// stored link and the proved opening are the authority. A live
			// source is recovered only while idle and holding no new attempt.
			if live := c.sessions[id]; live != nil && liveChild(live) {
				valid = valid && live.handoff == nil && !live.handoffTurnUnknown && handoffIdle(live)
			}
			began = link.beganTime()
			if began.IsZero() {
				began = c.wakeNow()
			}
		} else {
			valid = valid && session != nil && session.handoff.current(session) && session.handoff.Key == link.Key &&
				handoffIdle(session) && session.question == nil && len(session.queuedQuestions) == 0
			if session != nil && session.handoff != nil {
				began = session.handoff.began
			}
		}
		if !valid {
			snapshotError(w, 409, "handoff_stale")
			return
		}
		// The scheduler is fenced by this internal caller. Do not copy,
		// cancel or replay a wake whose delivery might already have begun.
		wakesLock.Lock()
		defer wakesLock.Unlock()
		handoffWakes, err = readWakes(c.home)
		if err != nil || !wakesCanFollow(handoffWakes, "pi:"+id, began) {
			snapshotError(w, 409, "handoff_wake_pending")
			return
		}
		link.Archived = true
		stored.Offer, stored.Reason = nil, "started"
		if putHandoff(state, link) != nil || putHandoffOffers(state, id, stored) != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
	}
	if actual != in.PreviousArchive || (!in.Archived && actual != "archived") {
		if stoppedAnything {
			details := map[string]any{"stopped_processes": stoppedProcesses}
			if len(stoppedWorkers) > 0 {
				details["stopped_workers"] = stoppedWorkers
			}
			writeArchiveRefusal(w, 409, "archive_commit_failed", archiveFailureMessage("archive_commit_failed"), details)
		} else {
			snapshotError(w, 409, "archive_stale")
		}
		return
	}
	key := "pi:" + id
	var annotation map[string]json.RawMessage
	if raw, ok := state.Conversations[key]; ok {
		if json.Unmarshal(raw, &annotation) != nil || annotation == nil {
			failCommit()
			return
		}
	} else {
		annotation = make(map[string]json.RawMessage)
	}
	archivedAt := ""
	if in.Archived {
		archivedAt = time.Now().UTC().Format(time.RFC3339Nano)
		stamp, _ := json.Marshal(archivedAt)
		annotation["archived_at"] = stamp
		delete(annotation, archiveAfterTurnField)
	} else {
		// The wakes this very archive cancelled carry its stamp.
		_ = json.Unmarshal(annotation["archived_at"], &archivedAt)
		delete(annotation, "archived_at")
	}
	if len(annotation) == 0 {
		delete(state.Conversations, key)
	} else {
		raw, _ := json.Marshal(annotation)
		state.Conversations[key] = raw
	}
	// The scheduled wakes change with the archive, before it is committed:
	// a wake change that cannot be written refuses the archive, and an
	// archive that cannot be written puts the wakes back.
	// Its participants' memberships end before the archive commits, so a
	// successful restore cannot bring them back (ADR 0038 section 7). A
	// record that cannot be read or written refuses the archive; if the
	// membership write itself failed after renaming, put the record back
	// before refusing. Ending sharing rechecks the agreement under memberMu,
	// so a person added after the question was shown is asked about again.
	if in.afterTurn != nil {
		wakesLock.Lock()
		defer wakesLock.Unlock()
		if !c.checkTurnArchiveWakes(w, id) {
			return
		}
	}
	if in.handoff == nil && in.Archived {
		ended, snapshot, agreed, err := c.endConversationSharing(key, in.EndSharing)
		if err != nil {
			_ = c.restoreConversationSharing(key, snapshot)
			failCommit()
			return
		}
		if !agreed {
			if stoppedAnything {
				failCommit()
			} else {
				writeArchiveRefusal(w, 409, "sharing_end_required", archiveFailureMessage("sharing_end_required"), map[string]any{"participants": ended})
			}
			return
		}
		sharingEnded = ended
		endedSharing = snapshot
	}
	undoWakes := func() {}
	if in.handoff != nil {
		undoWakes, err = transferPendingWakes(c.home, c.wakeNow(), handoffWakes, key, "pi:"+in.handoff.To)
		if err != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
	} else if in.Archived && in.afterTurn == nil {
		if err := c.archiveCancelsWakes(key, archivedAt); err != nil && !errors.Is(err, errWakesUnreadable) {
			_ = c.restoreConversationSharing(key, endedSharing)
			failCommit()
			return
		}
		undoWakes = func() { _, _ = c.restoreWakes(key, archivedAt, true) }
	} else if !in.Archived {
		undo, err := c.restoreWakes(key, archivedAt, in.RestoreWakes)
		if err != nil && !errors.Is(err, errWakesUnreadable) {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		undoWakes = undo
	}
	if archiveSaveVisibility(c.home, state) != nil {
		observed, readErr := loadVisibility(c.home)
		if in.handoff == nil {
			wanted := "active"
			if in.Archived {
				wanted = "archived"
			}
			fact := archiveFact(observed, readErr, key)
			if fact != wanted {
				// The rename did not land: undo what was written before it when
				// the state still reads as it was. A landed rename keeps the
				// committed state and falls through to its success reply.
				if fact == actual {
					undoWakes()
					_ = c.restoreConversationSharing(key, endedSharing)
				}
				failCommit()
				return
			}
		} else {
			// A failed directory sync does not undo a rename. Roll back only
			// when the source is provably still active; an unreadable annotation
			// must not strand wakes on a possibly archived source.
			if archiveFact(observed, readErr, key) == "active" {
				undoWakes()
			}
			if readErr != nil || !handoffAnnotation(observed, id).Archived {
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
		}
	}
	if in.Archived {
		// An archived conversation is put away: it neither waits raised nor
		// comes back raised when restored.
		c.clearTurnMark(id, time.Time{})
		c.browser.clearEndedRequest(func(conversation string) bool { return conversation == key })
		if c.home != "" {
			clearAgentSection(c.home, "pi:"+id, time.Now().Add(time.Second))
		}
	}
	cursor := ""
	if c.journal != nil {
		cursor = c.journal.appendInvalidation(key)
	}
	value := "active"
	if in.Archived {
		value = "archived"
	}
	reply := map[string]any{"schema_version": 1, "agent_id": key, "archive": value}
	if cursor != "" {
		reply["event_cursor"] = cursor
	}
	if in.ClientCommandID != "" {
		reply["client_command_id"] = in.ClientCommandID
	}
	if len(stoppedProcesses) > 0 {
		reply["stopped_processes"] = stoppedProcesses
	}
	if len(stoppedWorkers) > 0 {
		reply["stopped_workers"] = stoppedWorkers
	}
	if len(sharingEnded) > 0 {
		reply["sharing_ended"] = sharingEnded
	}
	if in.SkipWorkers {
		reply["workers_skipped"] = true
	}
	if in.handoff != nil && in.Archived && session != nil && liveChild(session) {
		// The handoff already stopped the source's processes; its idle Pi is
		// stopped in the background after the link and archive commit.
		go c.stopIfIdle(context.Background(), id)
	}
	if archiveFenced {
		c.setArchivingLocked(id, false)
		archiveFenced = false
	}
	historyJSON(w, reply)
}
