//go:build linux

package daemon

import (
	_ "embed"
	"os"
	"path/filepath"
	"syscall"
)

// microsoftPermission is the hook that asks the person before a Microsoft
// call deletes, sends or shares a calendar or file, or sends a Teams
// message, through the companion's typed
// permission question. It is loaded into every browser conversation's Pi
// beside the companion; Pi sessions the person starts themselves load
// neither, as they load no other Habitat extension. Its guardedTools are
// msmcp.Guarded, and the Microsoft slot makes those calls only for a relay
// a conversation's Pi started (asksMicrosoft), so a Taskfleet worker or any
// other Pi without the hook is refused rather than left unasked.
//
//go:embed microsoft-permission.mjs
var microsoftPermission []byte

func installMicrosoftPermission(dir string) (string, error) {
	path := filepath.Join(dir, "microsoft-permission.mjs")
	return path, os.WriteFile(path, microsoftPermission, 0600)
}

// asksMicrosoft returns the process handle for one of this daemon's live
// conversation Pi processes. Every one is launched with the permission hook
// (piArgs), so its guarded Microsoft calls have been put to the person. A
// session's exited channel closes only after a diagnostic drain that follows
// the reaping, so the process itself is asked: os.Process answers for the
// child it started and never for a later process given the same PID.
func (c *ConversationController) asksMicrosoft(pid int) *os.Process {
	if pid <= 0 {
		return nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, s := range c.sessions {
		if s.rpc == nil || s.rpc.cmd == nil || s.rpc.cmd.Process == nil || s.rpc.cmd.Process.Pid != pid {
			continue
		}
		select {
		case <-s.rpc.exited:
			continue
		default:
		}
		if s.rpc.cmd.Process.Signal(syscall.Signal(0)) == nil {
			return s.rpc.cmd.Process
		}
	}
	return nil
}
