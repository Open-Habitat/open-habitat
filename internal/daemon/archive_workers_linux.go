//go:build linux

package daemon

import (
	"context"
	"strings"
	"sync"
	"time"
	"unicode"
)

// archiveWorkerStop is one exact unfinished Taskfleet worker the person agreed
// to stop: its run and, for a named helper, the round they saw.
type archiveWorkerStop struct {
	RunID string `json:"run_id"`
	Round int    `json:"round"`
}

// archiveWorkerWire is the browser-facing worker identity in archive requests,
// replies and refusal details (conversation-archive.schema.json). interrupt is
// internal: a named helper's working round stops with `run interrupt` rather
// than `run cancel`, which would end the helper.
type archiveWorkerWire struct {
	RunID     string `json:"run_id"`
	Title     string `json:"title"`
	Round     int    `json:"round"`
	interrupt bool
}

const maxArchiveWorkerRound = 100000

// Tests can shorten the waits for a worker's cancellation or interrupted
// helper round to settle.
var archiveWorkerCancelTimeout = 15 * time.Second
var archiveWorkerInterruptTimeout = 18 * time.Second
var archiveWorkerInterruptExitWait = 15 * time.Second

func validArchiveStopWorkers(list []archiveWorkerStop) bool {
	if len(list) > 200 {
		return false
	}
	seen := map[string]bool{}
	for _, w := range list {
		if !taskfleetIDPattern.MatchString(w.RunID) || w.Round < 0 || w.Round > maxArchiveWorkerRound || seen[w.RunID] {
			return false
		}
		seen[w.RunID] = true
	}
	return true
}

func cleanWorkerTitle(title, fallback string) string {
	clean := func(v string) string {
		v = strings.Map(func(r rune) rune {
			if unicode.IsControl(r) {
				return ' '
			}
			return r
		}, v)
		return prefixBytes(strings.TrimSpace(v), 200)
	}
	if t := clean(title); t != "" {
		return t
	}
	if f := clean(fallback); f != "" {
		return f
	}
	return "worker"
}

// archiveWorkerRound is the round the person sees: a working named helper is
// on its next round; a helper between rounds shows the round it reported.
// Ordinary workers have no rounds, so their identity is their run alone.
func archiveWorkerRound(r nativeSpinoff) int {
	v := r.resident()
	// A cancelled helper whose supervisor still lives is retried with
	// `run cancel`; it is not a round this archive interrupts, so the browser
	// must not say the helper stayed.
	if v == nil || r.Status == "cancelled" {
		return 0
	}
	round := v.RoundsReported
	if v.RoundState == "working" {
		round++
	}
	if round < 0 {
		return 0
	}
	if round > maxArchiveWorkerRound {
		return maxArchiveWorkerRound
	}
	return round
}

func archiveWorkerWireOf(r nativeSpinoff) archiveWorkerWire {
	name := ""
	if v := r.resident(); v != nil {
		name = v.Name
	}
	return archiveWorkerWire{RunID: r.ID, Title: cleanWorkerTitle(r.Title, name), Round: archiveWorkerRound(r), interrupt: archiveWorkerInterrupts(r)}
}

// archiveWorkerBetweenRounds is a named helper waiting between rounds with
// nothing running: it stays with the conversation, untouched.
func archiveWorkerBetweenRounds(r nativeSpinoff) bool {
	v := r.resident()
	return v != nil && (r.Status == "pending" || r.Status == "running") &&
		v.RoundState != "working" && !v.WorkerRunning
}

// archiveWorkerInterrupts says to interrupt a named helper's working round
// rather than cancel the helper. A failed interrupt records the round as
// waiting while its worker is still running; that is still interrupted again,
// not left behind as a helper between rounds.
func archiveWorkerInterrupts(r nativeSpinoff) bool {
	if r.resident() == nil {
		return false
	}
	switch r.Status {
	case "pending", "running", "blocked":
		return true
	}
	return false
}

// archiveWorkerUnfinished is any live Taskfleet run: working, waiting at its
// archiveWorkerUnfinished is any live Taskfleet run: working, waiting at its
// prompt, or asking its parent. A named helper waiting between rounds with
// nothing running is left alone. A handed-over worker with no successor is
// unfinished work waiting for one; it has no process to stop, so its work
// stays in its branch. A merged, failed, done or cancelled run is finished
// and never touched.
func archiveWorkerUnfinished(r nativeSpinoff) bool {
	if r.Landed || archiveWorkerBetweenRounds(r) {
		return false
	}
	switch r.Status {
	case "pending", "running", "blocked":
		return true
	case "handed-over":
		return r.SuccessorRunID == ""
	// Taskfleet records a cancel before stopping the worker. A failed stop
	// leaves the run cancelled while its supervisor still lives; retrying the
	// cancel must converge and prove it before an archive may pass over it.
	case "cancelled":
		return r.Supervisor.State == "alive"
	}
	return false
}

// archiveWorkersRead is the conversation's unfinished workers and any among
// them that started other live runs. known=false means Taskfleet or its
// ownership record could not be read, never that there are no workers.
type archiveWorkersRead struct {
	live    []archiveWorkerWire
	drivers []archiveWorkerWire
	known   bool
}

// readArchiveWorkers reads the conversation's unfinished workers without a
// Taskfleet listing when the daemon's cached inventory is still stamped
// current and names none of them. The takeover record is read explicitly so a
// run is never stopped on creator fallback after that record failed to read.
func (c *ConversationController) readArchiveWorkers(ctx context.Context, id string) archiveWorkersRead {
	home := c.home
	if taskfleetAbsent(home) {
		return archiveWorkersRead{known: true}
	}
	owners, err := readRunOwners(home)
	if err != nil {
		return archiveWorkersRead{}
	}
	var runs []nativeSpinoff
	ok := false
	if c.facts != nil && c.facts.taskfleet != nil {
		runs, ok = c.facts.taskfleet.cached(home)
	}
	if !ok {
		var warnings bool
		runs, warnings, ok = listTaskfleetInventory(ctx, home)
		if !ok || warnings {
			return archiveWorkersRead{}
		}
	}
	// Apply only the record read above (creator fallback applies only to runs
	// the readable record does not mention), not a second silent read.
	for i := range runs {
		runs[i].adoptedBy = ""
		if o, found := owners.Runs[runs[i].ID]; found {
			runs[i].adoptedBy = strings.TrimPrefix(o.Conversation, "pi:")
		}
	}
	parent := nativeSession{id: id, state: "readable"}
	liveSet := map[string]bool{}
	for _, r := range runs {
		if belongsSpinoff(r, parent) && archiveWorkerUnfinished(r) {
			liveSet[r.ID] = true
		}
	}
	if len(liveSet) == 0 {
		return archiveWorkersRead{known: true}
	}
	live := make([]archiveWorkerWire, 0, len(liveSet))
	for _, r := range runs {
		if liveSet[r.ID] {
			live = append(live, archiveWorkerWireOf(r))
		}
	}
	driverSet := map[string]bool{}
	for _, r := range runs {
		if !archiveWorkerUnfinished(r) {
			continue
		}
		for _, parentRun := range []*string{r.CreatorRun, r.ParentRun} {
			if parentRun != nil && liveSet[*parentRun] {
				driverSet[*parentRun] = true
			}
		}
	}
	var drivers []archiveWorkerWire
	for _, w := range live {
		if driverSet[w.RunID] {
			drivers = append(drivers, w)
		}
	}
	return archiveWorkersRead{live: live, drivers: drivers, known: true}
}

func archiveWorkersNeedAgreement(live []archiveWorkerWire, agreed []archiveWorkerStop) bool {
	ok := map[string]int{}
	for _, a := range agreed {
		ok[a.RunID] = a.Round
	}
	for _, w := range live {
		round, found := ok[w.RunID]
		if !found || round != w.Round {
			return true
		}
	}
	return false
}

type archiveWorkerCancelReply struct {
	Schema int `json:"schema_version"`
	Data   *struct {
		RunID                 string   `json:"run_id"`
		CancelledNodes        []string `json:"cancelled_nodes"`
		AlreadyCancelled      bool     `json:"already_cancelled"`
		Cancelled             *bool    `json:"cancelled"`
		CancellationRequested *bool    `json:"cancellation_requested"`
	} `json:"data"`
	Error *struct {
		Code         string `json:"code"`
		Message      string `json:"message"`
		InvalidValue string `json:"invalid_value"`
	} `json:"error"`
}

type archiveWorkerInterruptReply struct {
	Schema int `json:"schema_version"`
	Data   *struct {
		RunID       string   `json:"run_id"`
		Outcome     string   `json:"outcome"`
		Round       int      `json:"round"`
		WorkerState string   `json:"worker_state"`
		Signals     []string `json:"signals"`
	} `json:"data"`
	Error *struct {
		Code         string `json:"code"`
		Message      string `json:"message"`
		InvalidValue string `json:"invalid_value"`
	} `json:"error"`
}

type archiveWorkerShowReply struct {
	Schema int `json:"schema_version"`
	Data   *struct {
		RunID    string             `json:"run_id"`
		Status   string             `json:"status"`
		Resident *taskfleetResident `json:"resident"`
	} `json:"data"`
	Error *struct {
		Code string `json:"code"`
	} `json:"error"`
}

func archiveWorkerShowState(ctx context.Context, home, runID string) (status string, resident *taskfleetResident, code string, ok bool) {
	var reply archiveWorkerShowReply
	sctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	ran, decoded := taskfleetRunJSON(sctx, home, []string{"run", "show", runID, "--json"}, &reply)
	if decoded && reply.Schema == 1 && reply.Error != nil {
		return "", nil, reply.Error.Code, false
	}
	if !ran || !decoded || reply.Schema != 1 || reply.Data == nil || reply.Data.RunID != runID {
		return "", nil, "", false
	}
	return reply.Data.Status, reply.Data.Resident, "", true
}

func archiveWorkerShowStatus(ctx context.Context, home, runID string) (status, code string, ok bool) {
	status, _, code, ok = archiveWorkerShowState(ctx, home, runID)
	return status, code, ok
}

// cancelArchiveWorker cancels one agreed worker and proves it settled. A worker
// that finished or disappeared while the question was open is finished, not a
// failed stop; a handed-over worker without a successor has no process to stop
// and Taskfleet refuses its cancel as terminal, which leaves it finished too.
// A cancellation that did not settle leaves it for the caller's refusal.
func cancelArchiveWorker(ctx context.Context, home string, w archiveWorkerWire) string {
	cctx, cancel := context.WithTimeout(ctx, archiveWorkerCancelTimeout)
	defer cancel()
	var reply archiveWorkerCancelReply
	ran, decoded := taskfleetRunJSON(cctx, home, []string{"run", "cancel", w.RunID, "--json"}, &reply)
	if !ran {
		if decoded && reply.Schema == 1 && reply.Error != nil && (reply.Error.Code == "run_already_terminal" || reply.Error.Code == "run_not_found") {
			return "finished"
		}
		return "failed"
	}
	if !decoded || reply.Schema != 1 || reply.Data == nil {
		return "failed"
	}
	if reply.Data.AlreadyCancelled {
		// A repeat cancel converges a cancellation recorded before a failed
		// stop; Taskfleet has now confirmed the worker's shutdown.
		return "stopped"
	}
	// A structured cancellation may be recorded before the worker's verified
	// shutdown; poll the settled state inside the same deadline.
	for {
		status, code, ok := archiveWorkerShowStatus(cctx, home, w.RunID)
		if !ok {
			if code == "run_not_found" {
				return "stopped"
			}
		} else {
			switch status {
			case "cancelled":
				return "stopped"
			case "done", "failed":
				return "finished"
			}
		}
		if cctx.Err() != nil {
			return "failed"
		}
		select {
		case <-cctx.Done():
			return "failed"
		case <-time.After(50 * time.Millisecond):
		}
	}
}

// interruptArchiveWorker interrupts one agreed named helper's round and
// proves its worker ended, keeping the helper, its session and uncommitted
// work. A helper that had already reached a between-rounds state finished
// meanwhile and is not a failed stop. A round whose worker did not exit leaves
// it for refusal.
func interruptArchiveWorker(ctx context.Context, home string, w archiveWorkerWire) string {
	cctx, cancel := context.WithTimeout(ctx, archiveWorkerInterruptTimeout)
	defer cancel()
	var reply archiveWorkerInterruptReply
	ran, decoded := taskfleetRunJSON(cctx, home, []string{"run", "interrupt", w.RunID, "--wait-exit", archiveWorkerInterruptExitWait.String(), "--json"}, &reply)
	if !ran {
		if decoded && reply.Schema == 1 && reply.Error != nil {
			switch reply.Error.Code {
			case "worker_not_active", "run_already_terminal", "run_not_found":
				return "finished"
			}
		}
		return "failed"
	}
	if !decoded || reply.Schema != 1 || reply.Data == nil {
		return "failed"
	}
	gone := "finished"
	switch reply.Data.Outcome {
	case "between-rounds":
		return "finished"
	case "interrupted":
		// Taskfleet returned this only after the worker's told exit or, when
		// its shim was lost, a provably gone process after its grace. Either
		// ends the round; `run show` may still have no recorded exit.
		return "stopped"
	case "interrupt-recorded":
		// The structured transport records the round and drains the worker
		// itself; wait until it is shown gone, and report the round stopped.
		gone = "stopped"
	case "round-reported":
		// The worker reported its own round and is stopping by itself. If its
		// process is already provably gone without a told exit (its shim was
		// lost), nothing runs and the round is finished. Otherwise wait until
		// it is shown gone so the archive commits with nothing running; it is
		// not a round this archive interrupted.
		if reply.Data.WorkerState == "gone" {
			return "finished"
		}
	default:
		return "failed"
	}
	for {
		status, resident, code, ok := archiveWorkerShowState(cctx, home, w.RunID)
		if !ok {
			if code == "run_not_found" {
				return gone
			}
		} else {
			switch status {
			case "done", "failed", "cancelled":
				return "finished"
			}
			if resident != nil && !resident.WorkerRunning && resident.RoundState != "working" {
				return gone
			}
		}
		if cctx.Err() != nil {
			return "failed"
		}
		select {
		case <-cctx.Done():
			return "failed"
		case <-time.After(50 * time.Millisecond):
		}
	}
}

// stopArchiveWorkers stops the live workers the request agreed to: it cancels
// ordinary workers and interrupts a named helper's working round. It reports
// what stopped and what could not be proven stopped. Workers that finished
// meanwhile are omitted from both lists.
func stopArchiveWorkers(ctx context.Context, home string, live []archiveWorkerWire) (stopped, remaining []archiveWorkerWire) {
	stopped = []archiveWorkerWire{}
	remaining = []archiveWorkerWire{}
	if len(live) == 0 {
		return stopped, remaining
	}
	batchTimeout := archiveWorkerCancelTimeout
	if archiveWorkerInterruptTimeout > batchTimeout {
		batchTimeout = archiveWorkerInterruptTimeout
	}
	batch, cancel := context.WithTimeout(ctx, batchTimeout)
	defer cancel()
	outcomes := make([]string, len(live))
	slots := make(chan struct{}, 8)
	var wg sync.WaitGroup
	for i, w := range live {
		wg.Add(1)
		go func(i int, w archiveWorkerWire) {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			if w.interrupt {
				outcomes[i] = interruptArchiveWorker(batch, home, w)
			} else {
				outcomes[i] = cancelArchiveWorker(batch, home, w)
			}
		}(i, w)
	}
	wg.Wait()
	for i, outcome := range outcomes {
		switch outcome {
		case "stopped":
			stopped = append(stopped, live[i])
		case "finished":
		default:
			remaining = append(remaining, live[i])
		}
	}
	return stopped, remaining
}
