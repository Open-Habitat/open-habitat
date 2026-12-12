//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"time"
)

const piReloadCommand = "oh-runtime-reload"
const reloadWait = 2 * time.Minute

// The fresh-launch rule here is deliberately narrower than Pi's native
// trust resolver: outside the managed default, a project_trust hook can
// veto even a saved true. A reload does not run that resolver.
func (p *piRPC) reloadTrustedDir(home string) string {
	if !p.reloadManaged || p.cmd == nil || p.cmd.Process == nil || p.processWorkspace == "" {
		return ""
	}
	cwd, err := os.Open(fmt.Sprintf("/proc/%d/cwd", p.cmd.Process.Pid))
	if err != nil {
		return ""
	}
	defer cwd.Close()
	dir := heldManagedWorkspace(home, p.processWorkspace, cwd)
	if dir == "" || leaveToPi(home, dir) {
		return ""
	}
	return dir
}

func (c *ConversationController) reload(w http.ResponseWriter, r *http.Request, id string) {
	var body struct {
		ConfirmJobs bool `json:"confirm_jobs"`
	}
	if decodeControl(r, &body, 64) != nil {
		snapshotError(w, 400, "invalid_request")
		return
	}
	c.mu.Lock()
	s := c.sessions[id]
	if s == nil || notRunning(s) {
		c.mu.Unlock()
		snapshotError(w, 404, "resource_not_found")
		return
	}
	if c.closed || s.dead || s.state == "uncertain" || s.rpc.overflow.Load() {
		c.mu.Unlock()
		snapshotError(w, 409, "reload_unavailable")
		return
	}
	if !recapIdle(s) || s.runActive || s.rewinding || s.compacting || s.recapping || s.naming || s.waking || s.aborting || s.bash.active() || s.questionID != "" || len(s.held)+len(s.guestHeld)+len(s.queueSteering)+len(s.queueFollowUp) != 0 {
		c.mu.Unlock()
		snapshotError(w, 409, "turn_running")
		return
	}
	p := s.rpc
	s.reloading = true
	c.pauseRecap(s)
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		s.reloading = false
		if c.sessions[id] == s && s.settled && recapIdle(s) {
			c.scheduleAutomaticRecap(s)
		}
		c.mu.Unlock()
		go c.deliverHeld(s)
		go c.deliverGuest(s)
	}()

	if p.reloadTrustedDir(c.home) == "" {
		snapshotError(w, 409, "reload_trust_required")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(reloadWait + 15*time.Second))
	commands, err := p.readCatalog(r.Context())
	if err != nil || !hasExtensionCommand(commands, piReloadCommand) {
		snapshotError(w, 409, "reload_unavailable")
		return
	}
	// Never let an ordinary prompt authorize the internal command. The
	// invocation consumes a nonce in the current child's private directory.
	nonce, ok := uuid()
	if !ok {
		snapshotError(w, 409, "reload_unavailable")
		return
	}
	dir := p.reloadTrustedDir(c.home)
	if dir == "" {
		snapshotError(w, 409, "reload_trust_required")
		return
	}
	permit := p.processSocket + ".reload-" + nonce
	grant, _ := json.Marshal(struct {
		Cwd         string `json:"cwd"`
		ConfirmJobs bool   `json:"confirm_jobs"`
	}{dir, body.ConfirmJobs})
	if err := os.WriteFile(permit, grant, 0600); err != nil {
		snapshotError(w, 409, "reload_unavailable")
		return
	}
	defer os.Remove(permit)
	defer os.Remove(permit + ".result")
	accepted, err := p.request("prompt", "/"+piReloadCommand+" "+nonce, reloadWait)
	result, readErr := os.ReadFile(permit + ".result")
	if err == nil && accepted && readErr == nil {
		switch string(result) {
		case "done":
			historyJSON(w, map[string]any{"schema_version": 1, "state": "done"})
			return
		case "turn_running", "reload_confirm_jobs", "reload_trust_required", "reload_unavailable":
			snapshotError(w, 409, string(result))
			return
		}
	}
	// An incomplete reload may have dropped the approval runner. Never
	// resume held work or send again on a child whose answer is unknown.
	c.mu.Lock()
	if s.rpc == p && !s.dead && s.state != "stopping" {
		s.state = "uncertain"
		c.invalidateLocked(s)
	}
	c.mu.Unlock()
	snapshotError(w, 503, "control_uncertain")
}
