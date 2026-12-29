//go:build linux

package daemon

import "os"

// The current daemon knows which of its own Pi children are pinned to other
// sessions. They cannot switch sessions through our RPC whitelist; skipping
// them avoids treating every conversation in one workspace as ambiguous.
// Children of an earlier daemon incarnation are not in this set and must still
// be observed or fenced by their inherited ownership lock. Its session-less
// helpers (ownHelper) are in the set for the same reason.
func (c *ConversationController) ownPiPIDs() map[int]bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	out := make(map[int]bool, len(c.sessions)+len(c.helperPIDs))
	for pid := range c.helperPIDs {
		out[pid] = true
	}
	for _, s := range c.sessions {
		if s.rpc == nil || s.rpc.cmd == nil || s.rpc.cmd.Process == nil {
			continue
		}
		select {
		case <-s.rpc.exited:
		default:
			out[s.rpc.cmd.Process.Pid] = true
		}
	}
	return out
}

// ownHelper records a direct child this daemon has just started as a Pi that
// cannot write any session: it was given `--no-session` and no session path.
// Only such a child may be recorded here. A helper that opens, names or
// rewrites a session is a writer like any other and stays in the census.
//
// The PID is the kernel's answer to the daemon's own fork, and the caller
// calls forget before it reaps the child, so the number never outlives the
// process it was given for. forget also waits for every census that has
// already copied the number (censusOwnPIDs), so none of them can skip a
// stranger that received it afterwards. A Pi in the same workspace that the
// daemon did not start is never in this set.
func (c *ConversationController) ownHelper(pid int) (forget func()) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.helperPIDs == nil {
		c.helperPIDs = make(map[int]bool)
	}
	c.helperPIDs[pid] = true
	return func() {
		c.helperCensus.Lock()
		defer c.helperCensus.Unlock()
		c.mu.Lock()
		defer c.mu.Unlock()
		delete(c.helperPIDs, pid)
	}
}

// censusOwnPIDs runs one process census with the daemon's own PIDs. No
// helper among them is reaped until scan returns. Never call it with c.mu
// held.
func (c *ConversationController) censusOwnPIDs(scan func(own map[int]bool)) {
	c.helperCensus.RLock()
	defer c.helperCensus.RUnlock()
	scan(c.ownPiPIDs())
}

func (c *ConversationController) piWriter(path, cwd string) string {
	proc := c.writerProc
	if proc == "" {
		proc = "/proc"
	}
	var result string
	var pending []*os.File
	var persistent bool
	scan := func(own map[int]bool) {
		result, pending, persistent = scanPiWriterPending(proc, path, cwd, c.cfg.UID, own)
	}
	c.censusOwnPIDs(scan)
	if result != "unknown" {
		return result
	}
	// Like workspace deletion, let a dying task finish before treating a
	// transient denied fd read as an opaque writer. Look again at the same
	// pinned processes, so another process exiting elsewhere does not turn a
	// settled one into a refusal.
	settleWait()
	if len(pending) > 0 {
		result = reinspectPiWriterPending(pending, path, cwd)
		pending = nil
		if !persistent || result == "writer_present" || result == "unknown" {
			return result
		}
	}
	// Only uncertainty not tied to a process remained, or pinned processes
	// cleared while an outer error persisted: retry the whole census once for
	// it, refreshing the owned-child set.
	c.censusOwnPIDs(scan)
	closePiWriterPending(pending)
	return result
}
