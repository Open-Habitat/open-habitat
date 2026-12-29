//go:build linux

package daemon

import (
	"net/http"
	"os"
	"path/filepath"
	"strconv"

	"github.com/open-habitat/open-habitat/internal/transport"
)

// A managed history read carries text back to its calling agent just as a
// managed send carries it to its recipient. The Unix peer identifies the
// client process; the browser-origin record identifies the conversation.
// A person can still read either history in the browser or open files themselves.
func (c *ConversationController) subscriptionReadScope(r *http.Request) (func(string) string, string) {
	records, err := readWorkspaceSubscriptionRecords(c.home)
	if err != nil {
		return nil, "subscription_enforcement_unavailable"
	}
	if len(records.SignIns) == 0 {
		return func(string) string { return "" }, ""
	}
	caller := c.subscriptionCaller(transport.AgentPeerPID(r))
	if caller == "" {
		return nil, "subscription_history_read_only"
	}
	source, problem := c.subscriptionConversation(caller)
	if problem != "" {
		return nil, problem
	}
	return func(target string) string {
		dest, problem := c.subscriptionConversation(target)
		return subscriptionTransferProblem(source.choice, dest.choice, true, problem == "")
	}, ""
}

func (c *ConversationController) subscriptionCaller(pid int) string {
	c.mu.Lock()
	defer c.mu.Unlock()
	for depth := 0; pid > 1 && depth < 32; depth++ {
		proc, ok := readProcStatPath(filepath.Join("/proc", strconv.Itoa(pid), "stat"))
		if !ok || proc.ppid == pid {
			return ""
		}
		if proc.ppid == os.Getpid() {
			for id, s := range c.sessions {
				if liveChild(s) && s.rpc.cmd != nil && s.rpc.cmd.Process != nil && s.rpc.cmd.Process.Pid == pid {
					return id
				}
			}
			return ""
		}
		pid = proc.ppid
	}
	return ""
}
