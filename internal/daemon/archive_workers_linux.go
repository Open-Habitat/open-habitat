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
	RunID          string `json:"run_id"`
	Title          string `json:"title"`
	Round          int    `json:"round"`
	StartedWorkers int    `json:"started_workers"`
	interrupt      bool
	covered        bool
	children       []archiveWorkerWire
}

const maxArchiveWorkerRound = 100000
const maxArchiveWorkerStarted = 100000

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
	// A cancelled or ended helper whose supervisor still lives is handled as
	// an ordinary worker, not a round this archive interrupts, so the browser
	// must not present it as a working round that stays.
	if v == nil || !archiveWorkerInterrupts(r) {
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

func archiveWorkerWireOf(r nativeSpinoff, started int) archiveWorkerWire {
	name := ""
	if v := r.resident(); v != nil {
		name = v.Name
	}
	if started < 0 {
		started = 0
	}
	if started > maxArchiveWorkerStarted {
		started = maxArchiveWorkerStarted
	}
	return archiveWorkerWire{RunID: r.ID, Title: cleanWorkerTitle(r.Title, name), Round: archiveWorkerRound(r), StartedWorkers: started, interrupt: archiveWorkerInterrupts(r)}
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

// archiveWorkerAlive is a worker process that cancellation can still stop:
// pending, running or blocked, or a cancelled run whose supervisor still
// lives after a failed stop. Handed-over work has no process and Taskfleet
// already sees it as ended.
func archiveWorkerAlive(r nativeSpinoff) bool {
	switch r.Status {
	case "pending", "running", "blocked":
		return true
	case "cancelled":
		return r.Supervisor.State == "alive"
	}
	return false
}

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
	if archiveWorkerAlive(r) {
		return true
	}
	return r.Status == "handed-over" && r.SuccessorRunID == ""
}

// archiveWorkersRead is the conversation's unfinished workers. known=false
// means Taskfleet or its ownership record could not be read, never that there
// are no workers.
type archiveWorkersRead struct {
	live  []archiveWorkerWire
	known bool
}

func archiveWorkerLinked(r nativeSpinoff, parent string) bool {
	return r.CreatorRun != nil && *r.CreatorRun == parent || r.ParentRun != nil && *r.ParentRun == parent
}

// archiveWorkerDescendants returns every run below id at any depth, following
// both recorded creator and parent links once each.
func archiveWorkerDescendants(runs []nativeSpinoff, id string) []nativeSpinoff {
	seen := map[string]bool{id: true}
	queue := []string{id}
	var out []nativeSpinoff
	for len(queue) > 0 {
		parent := queue[0]
		queue = queue[1:]
		for _, r := range runs {
			if seen[r.ID] || !archiveWorkerLinked(r, parent) {
				continue
			}
			seen[r.ID] = true
			out = append(out, r)
			queue = append(queue, r.ID)
		}
	}
	return out
}

// archiveWorkerStarted counts the live workers below a worker at any depth:
// those are what `run cancel --with-children` stops with it.
func archiveWorkerStarted(runs []nativeSpinoff, id string) int {
	started := 0
	for _, r := range archiveWorkerDescendants(runs, id) {
		if archiveWorkerAlive(r) {
			started++
		}
	}
	return started
}

// archiveWorkerRunsBelow says whether a worker has any live descendant that
// is not a named helper waiting between rounds. Those descend
// `run cancel --with-children` stops; an idle helper stays untouched.
func archiveWorkerRunsBelow(runs []nativeSpinoff, id string) bool {
	for _, r := range archiveWorkerDescendants(runs, id) {
		if archiveWorkerAlive(r) && !archiveWorkerBetweenRounds(r) {
			return true
		}
	}
	return false
}

// readArchiveWorkers reads the conversation's unfinished workers without a
// Taskfleet listing when the daemon's cached inventory is still stamped
// current and names none of them. The takeover record is read explicitly so a
// run is never stopped on creator fallback after that record failed to read.
func (c *ConversationController) readArchiveWorkers(ctx context.Context, id string) archiveWorkersRead {
	return c.readArchiveWorkerInventory(ctx, id, true)
}

func (c *ConversationController) readArchiveWorkerInventory(ctx context.Context, id string, useCache bool) archiveWorkersRead {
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
	if useCache && c.facts != nil && c.facts.taskfleet != nil {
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
		if !belongsSpinoff(r, parent) {
			continue
		}
		if archiveWorkerUnfinished(r) {
			liveSet[r.ID] = true
			continue
		}
		if archiveWorkerRunsBelow(runs, r.ID) {
			// A waiting helper, or a finished worker after a partial tree
			// stop, is left alone; name only the live workers below it so
			// they can be stopped without stopping or interrupting it.
			for _, d := range archiveWorkerDescendants(runs, r.ID) {
				if archiveWorkerAlive(d) && !archiveWorkerBetweenRounds(d) {
					liveSet[d.ID] = true
				}
			}
		}
	}
	if len(liveSet) == 0 {
		return archiveWorkersRead{known: true}
	}
	live := make([]archiveWorkerWire, 0, len(liveSet))
	byID := map[string]archiveWorkerWire{}
	for _, r := range runs {
		if liveSet[r.ID] {
			w := archiveWorkerWireOf(r, archiveWorkerStarted(runs, r.ID))
			live = append(live, w)
			byID[w.RunID] = w
		}
	}
	for i := range live {
		if !live[i].interrupt {
			continue
		}
		for _, r := range runs {
			if liveSet[r.ID] || !archiveWorkerLinked(r, live[i].RunID) {
				continue
			}
			if archiveWorkerAlive(r) || archiveWorkerStarted(runs, r.ID) > 0 {
				live[i].children = append(live[i].children, archiveWorkerWireOf(r, archiveWorkerStarted(runs, r.ID)))
			}
		}
	}
	// An ordinary worker whose ordinary ancestor is also live is already in
	// that ancestor's cancellation tree. Keep it named once in the question,
	// but do not cancel it a second time on its own.
	for i := range live {
		w := &live[i]
		if w.interrupt {
			continue
		}
		for _, ancestor := range archiveWorkerAncestors(runs, w.RunID) {
			if a, ok := byID[ancestor]; ok && !a.interrupt {
				w.covered = true
				break
			}
		}
	}
	return archiveWorkersRead{live: live, known: true}
}

// archiveWorkerAncestors names the runs above id through recorded creator or
// parent links.
func archiveWorkerAncestors(runs []nativeSpinoff, id string) []string {
	parents := map[string][]string{}
	known := map[string]bool{}
	for _, r := range runs {
		known[r.ID] = true
		if r.CreatorRun != nil && *r.CreatorRun != "" {
			parents[r.ID] = append(parents[r.ID], *r.CreatorRun)
		}
		if r.ParentRun != nil && *r.ParentRun != "" && (r.CreatorRun == nil || *r.ParentRun != *r.CreatorRun) {
			parents[r.ID] = append(parents[r.ID], *r.ParentRun)
		}
	}
	seen := map[string]bool{id: true}
	queue := []string{id}
	var ancestors []string
	for len(queue) > 0 {
		cur := queue[0]
		queue = queue[1:]
		for _, parent := range parents[cur] {
			if seen[parent] || !known[parent] {
				continue
			}
			seen[parent] = true
			ancestors = append(ancestors, parent)
			queue = append(queue, parent)
		}
	}
	return ancestors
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

type archiveWorkerTreeRun struct {
	RunID          string  `json:"run_id"`
	Title          string  `json:"title"`
	Depth          int     `json:"depth"`
	ParentRunID    *string `json:"parent_run_id"`
	CreatedByRunID *string `json:"created_by_run_id"`
	Status         string  `json:"status"`
	Outcome        string  `json:"outcome"`
	ProvenEnded    bool    `json:"proven_ended"`
	Reason         *string `json:"reason"`
}

type archiveWorkerTreeReply struct {
	Schema int `json:"schema_version"`
	Data   *struct {
		RunID    string                 `json:"run_id"`
		DryRun   bool                   `json:"dry_run"`
		Complete bool                   `json:"complete"`
		Runs     []archiveWorkerTreeRun `json:"runs"`
	} `json:"data"`
	Error *struct {
		Code         string `json:"code"`
		Message      string `json:"message"`
		InvalidValue string `json:"invalid_value"`
	} `json:"error"`
}

func archiveWorkerTreeStarted(runs []archiveWorkerTreeRun, id string) int {
	children := map[string][]string{}
	for _, r := range runs {
		for _, p := range []*string{r.CreatedByRunID, r.ParentRunID} {
			if p != nil && *p != "" {
				children[*p] = append(children[*p], r.RunID)
			}
		}
	}
	seen := map[string]bool{id: true}
	queue := []string{id}
	started := 0
	for len(queue) > 0 {
		cur := queue[0]
		queue = queue[1:]
		for _, child := range children[cur] {
			if seen[child] {
				continue
			}
			seen[child] = true
			queue = append(queue, child)
			for _, r := range runs {
				if r.RunID == child && r.Outcome != "already_ended" {
					started++
					break
				}
			}
		}
	}
	if started > maxArchiveWorkerStarted {
		return maxArchiveWorkerStarted
	}
	return started
}

func archiveWorkerTreeWire(run archiveWorkerTreeRun, runs []archiveWorkerTreeRun, requested archiveWorkerWire) archiveWorkerWire {
	if run.RunID == requested.RunID {
		return requested
	}
	title := run.Title
	if title == "" {
		title = run.RunID
	}
	return archiveWorkerWire{
		RunID:          run.RunID,
		Title:          cleanWorkerTitle(title, run.RunID),
		StartedWorkers: archiveWorkerTreeStarted(runs, run.RunID),
	}
}

// cancelArchiveWorker cancels one agreed ordinary worker together with every
// live worker below it, and reads the tree reply as the proof: each run it
// names must be proven ended. Runs that did not stop are returned as
// remaining so the archive refusal names those still running.
func cancelArchiveWorker(ctx context.Context, home string, w archiveWorkerWire) (stopped, remaining []archiveWorkerWire) {
	cctx, cancel := context.WithTimeout(ctx, archiveWorkerCancelTimeout)
	defer cancel()
	var reply archiveWorkerTreeReply
	_, decoded := taskfleetRunJSON(cctx, home, []string{"run", "cancel", w.RunID, "--with-children", "--json"}, &reply)
	if !decoded || reply.Schema != 1 {
		return nil, []archiveWorkerWire{w}
	}
	if reply.Error != nil {
		switch reply.Error.Code {
		case "run_not_found":
			return nil, nil
		default:
			return nil, []archiveWorkerWire{w}
		}
	}
	if reply.Data == nil || reply.Data.RunID != w.RunID || reply.Data.DryRun || len(reply.Data.Runs) == 0 {
		return nil, []archiveWorkerWire{w}
	}
	rootFound := false
	for _, run := range reply.Data.Runs {
		if !taskfleetIDPattern.MatchString(run.RunID) {
			return nil, []archiveWorkerWire{w}
		}
		if run.RunID == w.RunID {
			rootFound = true
		}
		switch run.Outcome {
		case "stopped":
			if run.ProvenEnded {
				stopped = append(stopped, archiveWorkerTreeWire(run, reply.Data.Runs, w))
			} else {
				remaining = append(remaining, archiveWorkerTreeWire(run, reply.Data.Runs, w))
			}
		case "already_ended":
			// Already finished before or during the walk; nothing to report.
		case "not_stopped":
			remaining = append(remaining, archiveWorkerTreeWire(run, reply.Data.Runs, w))
		default:
			return nil, []archiveWorkerWire{w}
		}
	}
	if !rootFound {
		return nil, []archiveWorkerWire{w}
	}
	if !reply.Data.Complete && len(remaining) == 0 {
		remaining = []archiveWorkerWire{w}
	}
	return stopped, remaining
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
// ordinary workers with their children and interrupts a named helper's
// working round. It reports what stopped and what could not be proven
// stopped. Workers that finished meanwhile are omitted from both lists; a
// worker is named at most once even when a tree reply repeats it.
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
	type outcome struct {
		stopped, remaining []archiveWorkerWire
	}
	tasks := make([]archiveWorkerWire, 0, len(live))
	for _, w := range live {
		if w.covered && !w.interrupt {
			continue
		}
		tasks = append(tasks, w)
	}
	outcomes := make([]outcome, len(tasks))
	slots := make(chan struct{}, 8)
	var wg sync.WaitGroup
	for i, w := range tasks {
		wg.Add(1)
		go func(i int, w archiveWorkerWire) {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			if w.interrupt {
				switch interruptArchiveWorker(batch, home, w) {
				case "stopped":
					outcomes[i].stopped = []archiveWorkerWire{w}
				case "finished":
				default:
					outcomes[i].remaining = append([]archiveWorkerWire{w}, w.children...)
					return
				}
				// The question names the workers this helper started too;
				// interrupting its round keeps the helper but stops them.
				for _, child := range w.children {
					stopped, remaining := cancelArchiveWorker(batch, home, child)
					outcomes[i].stopped = append(outcomes[i].stopped, stopped...)
					outcomes[i].remaining = append(outcomes[i].remaining, remaining...)
				}
			} else {
				outcomes[i].stopped, outcomes[i].remaining = cancelArchiveWorker(batch, home, w)
			}
		}(i, w)
	}
	wg.Wait()
	seenStopped := map[string]bool{}
	seenRemaining := map[string]bool{}
	var remain []archiveWorkerWire
	for _, o := range outcomes {
		for _, w := range o.remaining {
			if !seenRemaining[w.RunID] {
				seenRemaining[w.RunID] = true
				remain = append(remain, w)
			}
		}
	}
	for _, o := range outcomes {
		for _, w := range o.stopped {
			if seenRemaining[w.RunID] || seenStopped[w.RunID] {
				continue
			}
			seenStopped[w.RunID] = true
			stopped = append(stopped, w)
		}
	}
	remaining = append(remaining, remain...)
	return stopped, remaining
}
