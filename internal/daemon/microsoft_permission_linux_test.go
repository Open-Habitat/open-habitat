//go:build linux

package daemon

import (
	"os"
	"os/exec"
	"regexp"
	"slices"
	"testing"

	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// The hook asks about exactly the calls the Microsoft slot refuses from a
// relay no conversation started: a tool guarded in one place only would
// either run unasked in a worker or be refused in a conversation that asked.
func TestMicrosoftPermissionGuardsWhatTheSlotGuards(t *testing.T) {
	set := regexp.MustCompile(`(?s)export const guardedTools = new Set\(\[(.*?)\]\);`).FindSubmatch(microsoftPermission)
	if set == nil {
		t.Fatal("guardedTools not found in the hook")
	}
	var hook []string
	for _, m := range regexp.MustCompile(`'([a-z0-9-]+)'`).FindAllSubmatch(set[1], -1) {
		hook = append(hook, string(m[1]))
	}
	slot := slices.Clone(msmcp.Guarded)
	slices.Sort(hook)
	slices.Sort(slot)
	if !slices.Equal(hook, slot) {
		t.Fatalf("hook guards %v, slot guards %v", hook, slot)
	}
}

// Only a conversation's own Pi, while it runs, is accepted; once reaped its
// PID is not, even before the session notices the exit.
func TestAsksMicrosoftOnlyOwnLivePi(t *testing.T) {
	cmd := exec.Command("sleep", "30")
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	pid := cmd.Process.Pid
	c := &ConversationController{sessions: map[string]*conversation{"a": {rpc: &piRPC{cmd: cmd, exited: make(chan struct{})}}}}
	if c.asksMicrosoft(pid) != cmd.Process {
		t.Fatal("the conversation's live Pi was refused")
	}
	if c.asksMicrosoft(0) != nil || c.asksMicrosoft(os.Getpid()) != nil {
		t.Fatal("a process that is no conversation's Pi was accepted")
	}
	_ = cmd.Process.Kill()
	_ = cmd.Wait()
	if c.asksMicrosoft(pid) != nil {
		t.Fatal("a reaped Pi's PID was accepted")
	}
}
