//go:build linux

package daemon

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
)

// Opening a resting conversation lists its slash commands with a short-lived
// Pi in the conversation's workspace. While that helper runs, the daemon must
// still be able to say that nothing else writes the conversation, and must
// still find a Pi it did not start.
func TestOwnCommandHelperIsNotAnUnknownWriter(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("daemon never runs as root")
	}
	home := t.TempDir()
	workspace := filepath.Join(home, "src", "project")
	if err := os.MkdirAll(workspace, 0700); err != nil {
		t.Fatal(err)
	}
	session := filepath.Join(home, "resting.jsonl")
	if err := os.WriteFile(session, []byte("session"), 0600); err != nil {
		t.Fatal(err)
	}
	// Stands in for Node running Pi's command line: it reports its PID,
	// reads the request and answers only once the test lets it.
	node := filepath.Join(home, "node")
	script := `#!/bin/sh
echo $$ > "$HOME/helper.pid.tmp" && mv "$HOME/helper.pid.tmp" "$HOME/helper.pid"
read request
while [ ! -e "$HOME/release" ]; do sleep 0.02; done
echo '{"id":"oh-list","type":"response","command":"get_commands","success":true,"data":{"commands":[{"name":"skill:sample","description":"","source":"skill","sourceInfo":{"path":"","source":"","scope":"user"}}]}}'
`
	if err := os.WriteFile(node, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	proc := t.TempDir()
	c := &ConversationController{writerProc: proc, home: home, cfg: transport.Config{UID: os.Geteuid(), Home: home, Username: "sample"}, runtime: &core.PiRuntimeConfig{Node: node}, sessions: map[string]*conversation{}}
	original := settleWait
	t.Cleanup(func() { settleWait = original })
	settleWait = func() {}
	ws, err := os.Open(workspace)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	type listed struct {
		commands []piCommand
		ok       bool
	}
	done := make(chan listed, 1)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	go func() {
		commands, ok := c.listCommands(ctx, []string{filepath.Join(home, "pi-coding-agent", "dist", "bundle", "cli.js")}, ws)
		done <- listed{commands, ok}
	}()
	var helper int
	for deadline := time.Now().Add(10 * time.Second); helper == 0; time.Sleep(10 * time.Millisecond) {
		if raw, err := os.ReadFile(filepath.Join(home, "helper.pid")); err == nil {
			helper, _ = strconv.Atoi(strings.TrimSpace(string(raw)))
		}
		if time.Now().After(deadline) {
			t.Fatal("the helper did not start")
		}
	}
	exposeTestProcess(t, proc, helper)
	// The fixture is what the census would otherwise hold against us: a Pi
	// command line in the conversation's workspace.
	if got := scanPiWriter(proc, session, workspace, os.Geteuid()); got != "unknown" {
		t.Fatalf("a census that does not know the helper: %s, want unknown", got)
	}
	if got := c.piWriter(session, workspace); got != "not_observed" {
		t.Fatalf("with the daemon's own helper running: %s, want not_observed", got)
	}

	// A Pi somebody started in a terminal in the same workspace is still
	// uncertain, and one that holds the session is still a writer.
	foreign := exec.Command("bash", "-c", "exec -a pi sleep 30")
	foreign.Dir = workspace
	if err := foreign.Start(); err != nil {
		t.Fatal(err)
	}
	exposeTestProcess(t, proc, foreign.Process.Pid)
	observe := func(label, want string) {
		t.Helper()
		got := c.piWriter(session, workspace)
		for deadline := time.Now().Add(5 * time.Second); got != want && time.Now().Before(deadline); got = c.piWriter(session, workspace) {
			time.Sleep(10 * time.Millisecond)
		}
		if got != want {
			t.Fatalf("%s: %s, want %s", label, got, want)
		}
	}
	observe("foreign Pi in the workspace", "unknown")
	_ = foreign.Process.Kill()
	_ = foreign.Wait()
	if err := os.Remove(filepath.Join(proc, strconv.Itoa(foreign.Process.Pid))); err != nil {
		t.Fatal(err)
	}
	writer := exec.Command("bash", "-c", "exec -a pi sleep 30 3<\"$1\"", "bash", session)
	writer.Dir = home
	if err := writer.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = writer.Process.Kill(); _ = writer.Wait() }()
	exposeTestProcess(t, proc, writer.Process.Pid)
	observe("foreign Pi holding the session", "writer_present")
	_ = writer.Process.Kill()
	_ = writer.Wait()
	if err := os.Remove(filepath.Join(proc, strconv.Itoa(writer.Process.Pid))); err != nil {
		t.Fatal(err)
	}

	if err := os.WriteFile(filepath.Join(home, "release"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	got := <-done
	if !got.ok || len(got.commands) != 1 {
		t.Fatalf("the helper's answer: %v %v", got.commands, got.ok)
	}
	// Once the helper is gone its number means nothing to the daemon: a
	// stranger that later receives it is examined like any other.
	c.mu.Lock()
	kept := len(c.helperPIDs)
	c.mu.Unlock()
	if kept != 0 {
		t.Fatalf("%d helper PIDs kept after the helper ended", kept)
	}
}
