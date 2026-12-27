//go:build linux

package daemon

import (
	"bufio"
	"encoding/json"
	"os/exec"
	"testing"
)

// The helper can write its reply and exit before the waiting goroutine has
// consumed it. Waiting for the process must not close the reply pipe and
// discard the buffered answer.
func TestCommandHelperReplySurvivesWait(t *testing.T) {
	const reply = `{"id":"oh-list","type":"response","command":"get_commands","success":true,"data":{"commands":[{"name":"skill:sample","description":"","source":"skill","scope":"user"}]}}`
	cmd := exec.Command("sh", "-c", `printf '%s\n' "$1"`, "sh", reply)
	stdout, err := startCommandHelper(cmd)
	if err != nil {
		t.Fatal(err)
	}
	defer stdout.Close()
	if err := cmd.Wait(); err != nil {
		t.Fatalf("helper exited: %v", err)
	}
	scanner := bufio.NewScanner(stdout)
	if !scanner.Scan() {
		t.Fatalf("reply lost after Wait: %v", scanner.Err())
	}
	var response struct {
		ID      string          `json:"id"`
		Type    string          `json:"type"`
		Command string          `json:"command"`
		Success bool            `json:"success"`
		Data    json.RawMessage `json:"data"`
	}
	if err := json.Unmarshal(scanner.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	commands, ok := parsePiCommands(response.Data)
	if response.ID != "oh-list" || response.Type != "response" || response.Command != "get_commands" || !response.Success || !ok || len(commands) != 1 || commands[0].Name != "skill:sample" {
		t.Fatalf("reply changed after Wait: %+v, %+v", response, commands)
	}
	if scanner.Scan() {
		t.Fatalf("unexpected extra line: %s", scanner.Bytes())
	}
	if err := scanner.Err(); err != nil {
		t.Fatal(err)
	}
}
