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
	State     string  `json:"state,omitempty"`
	Preserved bool    `json:"preserved"`
	RunID     string  `json:"run_id"`
	Title     string  `json:"title"`
	Status    string  `json:"status"`
	Landed    bool    `json:"landed"`
	Commit    *string `json:"commit"`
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

func settledSpinoff(run processSpinoff) bool {
	return (run.Status == "done" || run.Status == "failed" || run.Status == "cancelled") && !run.Preserved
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
				if run, ok := showProcessSpinoff(ctx, binary, home, env, ids[i], parent); ok {
					results[i] = &run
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
		if settledSpinoff(*run) {
			if len(settledSpinoffs.runs) >= settledSpinoffLimit {
				clear(settledSpinoffs.runs)
			}
			settledSpinoffs.runs[home+"\x00"+parent.id+"\x00"+ids[i]] = *run
		}
	}
	return runs
}

func showProcessSpinoff(ctx context.Context, binary, home string, env []string, id string, parent nativeSession) (processSpinoff, bool) {
	child, cancel := context.WithTimeout(ctx, 350*time.Millisecond)
	defer cancel()
	cmd := exec.CommandContext(child, binary, "run", "show", id, "--output", "json")
	cmd.Env = append(append([]string{}, env...), "HOME="+home, "TASKFLEET_HOME="+filepath.Join(home, ".taskfleet"))
	cmd.Dir = home
	cmd.WaitDelay = 100 * time.Millisecond
	var output processReadBuffer
	cmd.Stdout = &output
	if cmd.Run() != nil {
		return processSpinoff{}, false
	}
	var reply struct {
		Schema int           `json:"schema_version"`
		Data   nativeSpinoff `json:"data"`
	}
	if json.Unmarshal(output.Bytes(), &reply) != nil || reply.Schema != 1 || reply.Data.ID != id || !belongsSpinoff(reply.Data, parent) {
		return processSpinoff{}, false
	}
	d := reply.Data
	switch d.Status {
	case "pending", "running", "done", "failed", "cancelled":
	default:
		return processSpinoff{}, false
	}
	// worker_oid is pre-rebase, not a verified integrated commit.
	var commit *string
	preserved := false
	for _, p := range d.Preserved {
		preserved = preserved || p.BranchPresent || p.WorktreePresent
	}
	return processSpinoff{spinoffState(d), preserved, id, prefixBytes(d.Title, 200), d.Status, d.Landed, commit}, true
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
func taskfleetPending(runs []processSpinoff) bool {
	for _, run := range runs {
		if run.Status == "pending" || run.Status == "running" {
			return true
		}
	}
	return false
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
