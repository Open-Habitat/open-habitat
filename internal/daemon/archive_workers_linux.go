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
// replies and refusal details (conversation-archive.schema.json).
type archiveWorkerWire struct {
	RunID string `json:"run_id"`
	Title string `json:"title"`
	Round int    `json:"round"`
}

const maxArchiveWorkerRound = 100000

// Tests can shorten the wait for a worker's cancellation to settle.
var archiveWorkerCancelTimeout = 15 * time.Second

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
	if v == nil {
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
	return archiveWorkerWire{RunID: r.ID, Title: cleanWorkerTitle(r.Title, name), Round: archiveWorkerRound(r)}
}

// archiveWorkerUnfinished is any live Taskfleet run: working, waiting at its
// prompt, asking its parent, or a named helper between rounds. A handed-over
// worker with no successor is unfinished work waiting for one; it has no
// process to stop, so its work stays in its branch. A merged, failed, done or
// cancelled run is finished and never touched.
func archiveWorkerUnfinished(r nativeSpinoff) bool {
	if r.Landed {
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

type archiveWorkerShowReply struct {
	Schema int `json:"schema_version"`
	Data   *struct {
		RunID  string `json:"run_id"`
		Status string `json:"status"`
	} `json:"data"`
	Error *struct {
		Code string `json:"code"`
	} `json:"error"`
}

func archiveWorkerShowStatus(ctx context.Context, home, runID string) (status, code string, ok bool) {
	var reply archiveWorkerShowReply
	sctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	ran, decoded := taskfleetRunJSON(sctx, home, []string{"run", "show", runID, "--json"}, &reply)
	if decoded && reply.Schema == 1 && reply.Error != nil {
		return "", reply.Error.Code, false
	}
	if !ran || !decoded || reply.Schema != 1 || reply.Data == nil || reply.Data.RunID != runID {
		return "", "", false
	}
	return reply.Data.Status, "", true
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

// stopArchiveWorkers cancels the live workers the request agreed to and
// reports what stopped and what could not be proven stopped. Workers that
// finished meanwhile are omitted from both lists.
func stopArchiveWorkers(ctx context.Context, home string, live []archiveWorkerWire) (stopped, remaining []archiveWorkerWire) {
	stopped = []archiveWorkerWire{}
	remaining = []archiveWorkerWire{}
	if len(live) == 0 {
		return stopped, remaining
	}
	batch, cancel := context.WithTimeout(ctx, archiveWorkerCancelTimeout)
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
			outcomes[i] = cancelArchiveWorker(batch, home, w)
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
