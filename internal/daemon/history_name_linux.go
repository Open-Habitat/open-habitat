//go:build linux

package daemon

import (
	"net/http"
	"os"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
)

// nameHistory proves that a settled native history has no writer before
// recording the person’s name with Pi’s native session writer.
func (c *ConversationController) nameHistory(w http.ResponseWriter, r *http.Request, id, workspaceID, name string) {
	c.mu.Lock()
	c.beginTitleWork(id)
	c.mu.Unlock()
	defer c.endTitleWork(id)
	c.mu.Lock()
	available := !c.closed && c.runtime != nil
	c.mu.Unlock()
	if !available {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	ws, cwd, err := c.workspaceFD(workspaceID)
	if err != nil {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	defer ws.Close()
	sessions, err := nativeSessions(c.nativeCfg())
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	var native *nativeSession
	for i := range sessions {
		s := &sessions[i]
		if s.id == id {
			if native != nil || s.cwd != cwd || s.state != "readable" {
				snapshotError(w, 409, "control_uncertain")
				return
			}
			native = s
		}
	}
	if native == nil {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	path := native.path
	revision, err := reconciledNativeHistory(path, c.cfg.UID, id, cwd)
	if err != nil {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	c.mu.Lock()
	old := c.sessions[id]
	live := false
	if old != nil && old.rpc != nil {
		select {
		case <-old.rpc.exited:
		default:
			live = true
		}
	}
	c.mu.Unlock()
	if live {
		snapshotError(w, 409, "writer_conflict")
		return
	}
	switch c.piWriter(path, cwd) {
	case "writer_present":
		snapshotError(w, 409, "writer_conflict")
		return
	case "not_observed":
	default:
		snapshotError(w, 409, "control_uncertain")
		return
	}
	nameBefore, valid := nativeNameExact(*native, c.cfg.UID)
	if !valid {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	release, ok := c.proofPermit(r.Context())
	if !ok {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	defer release()
	c.mu.Lock()
	if c.closed || c.runtime == nil {
		c.mu.Unlock()
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if old := c.sessions[id]; old != nil && old.rpc != nil {
		select {
		case <-old.rpc.exited:
			if old.owner != nil {
				_ = old.owner.release()
			}
		default:
		}
	}
	c.mu.Unlock()
	owner, err := acquirePiOwnership(c.home, id)
	if err != nil {
		snapshotError(w, 409, "writer_conflict")
		return
	}
	defer owner.release()
	if c.piWriter(path, cwd) != "not_observed" {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	current, valid := nativeNameExact(*native, c.cfg.UID)
	freshRevision, freshErr := reconciledNativeHistory(path, c.cfg.UID, id, cwd)
	writer := c.piWriter(path, cwd)
	if writer == "writer_present" {
		snapshotError(w, 409, "writer_conflict")
		return
	}
	if !valid || current != nameBefore || freshErr != nil || freshRevision != revision || writer != "not_observed" {
		snapshotError(w, 409, "control_uncertain")
		return
	}
	var prefix []string
	if c.fixture {
		prefix, err = c.piArgs()
		if err != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
	}
	// A deletion may have fenced or moved the workspace while acquiring the proof permit.
	c.mu.Lock()
	if !c.admits(ws, cwd) {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	c.mu.Unlock()
	if !c.fixture {
		if err := c.nameSettled(path, id, cwd, name, owner, ws); err != nil {
			diagnostic.New(os.Stderr, "daemon").Warn("conversation_title", "outcome", "failed", "operation", "given", "reason", "name_write_failed")
			historyJSON(w, map[string]any{"schema_version": 1, "state": "failed", "reason": "name_write_failed"})
			return
		}
		var cursor string
		if c.journal != nil {
			cursor = c.journal.appendInvalidation("pi:" + id)
		}
		historyJSON(w, map[string]any{"schema_version": 1, "state": "done", "event_cursor": cursor})
		return
	}
	c.mu.Lock()
	if !c.admits(ws, cwd) {
		c.mu.Unlock()
		snapshotError(w, 409, "control_uncertain")
		return
	}
	p, err := launchPiRPCSession(c.runtime.Node, prefix, c.home, cwd, []string{agentPath(c.home), "USER=" + c.cfg.Username}, owner, ws, path, "")
	c.mu.Unlock()
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	// This is a cold Pi, unlike a live controller's already-ready RPC child.
	// Native extension loading alone can exceed four seconds; include startup
	// in the acknowledgement budget, without retrying an uncertain write.
	accepted, err := p.request("set_session_name", name, 15*time.Second)
	_ = p.close() // Reap the temporary child before publishing an idle result.
	select {
	case <-p.exited:
	default:
		historyJSON(w, map[string]any{"schema_version": 1, "state": "failed", "reason": "name_write_failed"})
		return
	}
	if err != nil || !accepted {
		historyJSON(w, map[string]any{"schema_version": 1, "state": "failed", "reason": "name_write_failed"})
		return
	}
	var cursor string
	if c.journal != nil {
		cursor = c.journal.appendInvalidation("pi:" + id)
	}
	historyJSON(w, map[string]any{"schema_version": 1, "state": "done", "event_cursor": cursor})
}
