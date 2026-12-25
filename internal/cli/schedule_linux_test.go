//go:build linux

package cli

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// The schedule commands refuse before reaching the socket what the daemon
// would refuse anyway: a cadence outside the vocabulary, a zone that is not
// IANA, a prompt out of bounds, a create outside a conversation.
func TestScheduleArgumentsRefuseBeforeSocket(t *testing.T) {
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "")
	prompt := filepath.Join(t.TempDir(), "prompt.md")
	if err := os.WriteFile(prompt, []byte("Check the README."), 0600); err != nil {
		t.Fatal(err)
	}
	empty := filepath.Join(t.TempDir(), "empty.md")
	_ = os.WriteFile(empty, []byte(" \n"), 0600)
	base := []string{"--name", "README", "--prompt-file", prompt, "--every", "weekly", "--days", "mon", "--time", "06:00", "--zone", "Europe/Helsinki"}
	with := func(extra ...string) []string { return append(append([]string{"create"}, base...), extra...) }
	id := "sch_0123456789abcdef"
	for _, args := range [][]string{
		{},
		{"snooze"},
		with(), // outside a conversation
		with("--dry-run"),
		{"create", "--name", "x", "--prompt-file", prompt, "--every", "hourly", "--time", "06:00", "--zone", "UTC"},
		{"create", "--name", "x", "--prompt-file", prompt, "--every", "weekly", "--time", "06:00", "--zone", "UTC"},
		{"create", "--name", "x", "--prompt-file", prompt, "--every", "daily", "--days", "mon", "--time", "06:00", "--zone", "UTC"},
		{"create", "--name", "x", "--prompt-file", prompt, "--every", "monthly", "--day", "31", "--time", "06:00", "--zone", "UTC"},
		{"create", "--name", "x", "--prompt-file", prompt, "--every", "daily", "--time", "6:00", "--zone", "UTC"},
		{"create", "--name", "x", "--prompt-file", prompt, "--every", "daily", "--time", "06:00", "--zone", "Mars/Olympus"},
		{"create", "--name", `quo"te`, "--prompt-file", prompt, "--every", "daily", "--time", "06:00", "--zone", "UTC"},
		{"create", "--name", "x", "--prompt-file", empty, "--every", "daily", "--time", "06:00", "--zone", "UTC"},
		with("--notify", "sometimes"),
		with("--model", "no-slash"),
		with("--fallback-model", "no-slash"),
		with("--idempotency-key", "key"),
		{"update", id},
		{"update", "sch_nothex", "--name", "x"},
		{"update", id, "--state", "gone"},
		{"show"},
		{"delete"},
		{"list", "--output", "schedules.json"},
		{"list", "--workspace", "nope"},
	} {
		if _, err := agentScheduleCommand(args); err == nil {
			t.Fatalf("accepted %q", args)
		} else if e, ok := err.(*cliError); !ok || e.exit != 1 || strings.TrimSpace(e.message) == "" {
			t.Fatalf("%q: %v", args, err)
		}
	}
	body, err := scheduleBody("update", map[string]string{"--fallback-model": "openai-codex/backup"})
	if err != nil || body["fallback_model"] != "openai-codex/backup" {
		t.Fatalf("fallback body: %v %v", body, err)
	}
	body, err = scheduleBody("update", map[string]string{"--fallback-model": ""})
	if err != nil || body["fallback_model"] != "" {
		t.Fatalf("clear fallback body: %v %v", body, err)
	}
	for _, args := range [][]string{
		{},
		{"list"},
		{"list", "--schedule", id, "--current"},
		{"list", "--schedule", "x"},
		{"list", "--schedule", id, "--limit", "0"},
		{"create"},
		{"create", "--schedule", id, "--dry-run"},
	} {
		if _, err := agentScheduleRunCommand(args); err == nil {
			t.Fatalf("schedule-run accepted %q", args)
		}
	}
}
