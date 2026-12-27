//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type processSpinoff struct {
	State            string  `json:"state,omitempty"`
	Preserved        bool    `json:"preserved"`
	RunID            string  `json:"run_id"`
	Title            string  `json:"title"`
	Status           string  `json:"status"`
	Landed           bool    `json:"landed"`
	Commit           *string `json:"commit"`
	PredecessorRunID string  `json:"predecessor_run_id,omitempty"`
	SuccessorRunID   string  `json:"successor_run_id,omitempty"`
	LandedMethod     string  `json:"landed_method,omitempty"`
	// onPerson: the parent agent has passed the worker's question on to the
	// person (Taskfleet's escalated ask), so nothing in it is news.
	onPerson bool
}
type processReadBuffer struct{ bytes.Buffer }

func (b *processReadBuffer) Write(p []byte) (int, error) {
	if b.Len()+len(p) > 256*1024 {
		return 0, errors.New("native reply too large")
	}
	return b.Buffer.Write(p)
}

// settledSpinoffs remembers the runs a page names that can no longer change:
// ended (done, failed or cancelled) with neither branch nor worktree left.
// Taskfleet refuses to salvage, merge or resume such a run, so its show reply
// is final, and a conductor conversation that names dozens of them would
// otherwise start one subprocess per run on every page read. A run that is
// still live or keeps work is read again every time. The memory holds only
// the projected row for one parent, is bounded, and is lost with the daemon.
var settledSpinoffs = struct {
	sync.Mutex
	runs map[string]processSpinoff
}{runs: map[string]processSpinoff{}}

const settledSpinoffLimit = 4096

// settledSpinoff: Taskfleet reports no retained-work observation at all only
// when it verified that neither branch nor worktree exists. A row with
// preserved false may still stand on an observation it could not verify (a
// failed branch probe), which a later read can turn into kept work. Without
// a branch, landed comes from the run's recorded merge report, so it is
// fixed too.
func settledSpinoff(d nativeSpinoff) bool {
	return (d.Status == "done" || d.Status == "failed" || d.Status == "cancelled") && len(d.Preserved) == 0
}

// Read only the mapped user's native Taskfleet state, with fixed argv and
// validated IDs. No run registry, report content or native paths cross to UI.
// Up to four runs are read at once, sharing the caller's deadline.
func readProcessSpinoffs(ctx context.Context, home string, env []string, ids []string, parent nativeSession) []processSpinoff {
	runs := []processSpinoff{}
	if !filepath.IsAbs(home) || len(ids) > 20 {
		return runs
	}
	results := make([]*processSpinoff, len(ids))
	settled := make([]bool, len(ids))
	var pending []int
	settledSpinoffs.Lock()
	for i, id := range ids {
		if !taskfleetIDPattern.MatchString(id) {
			continue
		}
		if run, ok := settledSpinoffs.runs[home+"\x00"+parent.id+"\x00"+id]; ok {
			results[i] = &run
			continue
		}
		pending = append(pending, i)
	}
	settledSpinoffs.Unlock()
	binary := ""
	if len(pending) > 0 {
		binary = taskfleetBinary(home)
	}
	if binary != "" {
		var wg sync.WaitGroup
		slots := make(chan struct{}, 4)
		for _, i := range pending {
			wg.Add(1)
			slots <- struct{}{}
			go func(i int) {
				defer func() { <-slots; wg.Done() }()
				if run, final, ok := showProcessSpinoff(ctx, binary, home, env, ids[i], parent); ok {
					results[i], settled[i] = &run, final
				}
			}(i)
		}
		wg.Wait()
	}
	settledSpinoffs.Lock()
	defer settledSpinoffs.Unlock()
	for i, run := range results {
		if run == nil {
			continue
		}
		runs = append(runs, *run)
		if settled[i] {
			if len(settledSpinoffs.runs) >= settledSpinoffLimit {
				clear(settledSpinoffs.runs)
			}
			settledSpinoffs.runs[home+"\x00"+parent.id+"\x00"+ids[i]] = *run
		}
	}
	return runs
}

// showProcessSpinoff projects one run's row and says whether it is settled.
func showProcessSpinoff(ctx context.Context, binary, home string, env []string, id string, parent nativeSession) (processSpinoff, bool, bool) {
	read := func(runID string) (nativeSpinoff, bool) {
		child, cancel := context.WithTimeout(ctx, 350*time.Millisecond)
		defer cancel()
		cmd := exec.CommandContext(child, binary, "run", "show", runID, "--output", "json")
		cmd.Env = append(append([]string{}, env...), "HOME="+home, "TASKFLEET_HOME="+filepath.Join(home, ".taskfleet"))
		cmd.Dir = home
		cmd.WaitDelay = 100 * time.Millisecond
		var output processReadBuffer
		cmd.Stdout = &output
		if cmd.Run() != nil {
			return nativeSpinoff{}, false
		}
		var reply struct {
			Schema int           `json:"schema_version"`
			Data   nativeSpinoff `json:"data"`
		}
		if json.Unmarshal(output.Bytes(), &reply) != nil || reply.Schema != 1 || reply.Data.ID != runID {
			return nativeSpinoff{}, false
		}
		one := []nativeSpinoff{reply.Data}
		applyRunOwners(home, one)
		if !belongsSpinoff(one[0], parent) {
			return nativeSpinoff{}, false
		}
		return one[0], true
	}
	d, ok := read(id)
	if !ok {
		return processSpinoff{}, false, false
	}
	switch d.Status {
	case "pending", "running", "done", "failed", "cancelled", "handed-over":
	default:
		return processSpinoff{}, false, false
	}
	active := d
	// A chain's row shows its active worker's state. Follow the one successor
	// Taskfleet records, bounded to a short chain and against malformed links.
	seen := map[string]bool{d.ID: true}
	for depth := 0; depth < chainLimit-1 && taskfleetIDPattern.MatchString(active.SuccessorRunID) && !seen[active.SuccessorRunID]; depth++ {
		next, ok := read(active.SuccessorRunID)
		if !ok {
			break
		}
		seen[next.ID] = true
		active = next
	}
	// worker_oid is pre-rebase, not a verified integrated commit.
	var commit *string
	preserved := false
	for _, p := range active.Preserved {
		preserved = preserved || p.BranchPresent || p.WorktreePresent
	}
	state := spinoffState(active)
	if state == "failed" && !preserved && !failedWorkGone(active) {
		state = "unknown"
	}
	title := strings.TrimSpace(active.Title)
	if resident := active.resident(); title == "" && resident != nil {
		title = resident.Name
	}
	out := processSpinoff{state, preserved, id, prefixBytes(title, 200), d.Status, active.Landed, commit,
		active.PredecessorRunID, active.SuccessorRunID, active.LandedMethod,
		state == "waiting_parent" && active.OpenAsk != nil && active.OpenAsk.State == "escalated"}
	return out, settledSpinoff(d), true
}

func processRunHome(p *piRPC) (string, []string) {
	if p.cmd == nil {
		return "", nil
	}
	home := ""
	for _, value := range p.cmd.Env {
		if strings.HasPrefix(value, "HOME=") {
			home = strings.TrimPrefix(value, "HOME=")
		}
	}
	return home, p.cmd.Env
}
func enrichProcessEntry(parent context.Context, home string, session nativeSession, entry *historyEntry) {
	ctx, cancel := context.WithTimeout(parent, 500*time.Millisecond)
	defer cancel()
	for i := range entry.Blocks {
		event := entry.Blocks[i].ProcessEvent
		if event != nil && len(event.RunIDs) > 0 {
			event.Spinoff = readProcessSpinoffs(ctx, home, []string{agentPath(home)}, event.RunIDs, session)
		}
	}
}
