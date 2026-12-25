//go:build linux

package cli

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon"
)

// The takeover command refuses before reaching the socket anything the
// daemon would have to guess: another conversation, a run prefix or name,
// a repeated run, or no run at all.
func TestRunUpdateArgumentsRefuseBeforeSocket(t *testing.T) {
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "")
	id := "01m521vczarx5bkx086n64t1t2"
	many := []string{"update", "--current"}
	for i := 0; i < 21; i++ {
		many = append(many, "--run", "01m53wnktnxb4w2xgdd79a6"+string("0123456789abcdefghjkmnpqrstvwxyz"[i])+"de")
	}
	for _, args := range [][]string{
		{},
		{"adopt", "--current", "--run", id},
		{"show", "--current", "--run", id},
		{"update", "--run", id}, // no --current
		{"update", "--current"}, // no run
		{"update", "--current", "--run"},
		{"update", "--current", "--run", "01m521vc"},
		{"update", "--current", "--run", "proto-m365"},
		{"update", "--current", "--run", strings.ToUpper(id)},
		{"update", "--current", "--run", id, "--run", id},
		{"update", "--current", "--current", "--run", id},
		{"update", "--current", "--run", id, "--dry-run", "--dry-run"},
		{"update", "--conversation", "pi:11111111-1111-4111-8111-111111111111", "--run", id},
		many,
	} {
		_, err := agentRunCommand(args)
		if e, ok := err.(*cliError); !ok || e.code != "invalid_arguments" {
			t.Fatalf("%q: %v", args, err)
		}
	}
	// A valid request outside a daemon launch is no current context.
	if _, err := agentRunCommand([]string{"update", "--current", "--run", id}); err == nil || err.(*cliError).code != "current_context_unavailable" {
		t.Fatalf("outside launch: %v", err)
	}
	if budget := agentRequestTimeout(daemon.AgentRunsPath); budget < 20*time.Second {
		t.Fatalf("run takeover timeout %v does not cover listing and cleanup", budget)
	}
}

// An all-or-nothing refusal reaches the agent naming each refused run, so it
// can run the command again without them; a reply that applied nothing
// without saying why is not success.
func TestRunUpdateRefusalNamesTheRuns(t *testing.T) {
	reply := func(applied, dry bool, outcomes ...string) json.RawMessage {
		runs := []map[string]string{}
		for i, o := range outcomes {
			runs = append(runs, map[string]string{"run_id": "01m53wnktnxb4w2xgdd79a66d" + string("abcdef"[i]), "outcome": o})
		}
		b, _ := json.Marshal(map[string]any{"schema_version": 1, "applied": applied, "dry_run": dry, "runs": runs})
		return b
	}
	if err := runTakeoverRefusal(reply(true, false, "taken_over", "unchanged")); err != nil {
		t.Fatal(err)
	}
	if err := runTakeoverRefusal(reply(false, true, "taken_over")); err != nil {
		t.Fatalf("dry run: %v", err)
	}
	err := runTakeoverRefusal(reply(false, false, "taken_over", "not_found", "not_adoptable"))
	if e, ok := err.(*cliError); !ok || e.code != "run_not_found" || e.exit != 1 || !strings.Contains(e.message, "01m53wnktnxb4w2xgdd79a66db") || !strings.Contains(e.message, "01m53wnktnxb4w2xgdd79a66dc") || strings.Contains(e.message, "01m53wnktnxb4w2xgdd79a66da") || !strings.Contains(e.message, "no run was taken over") {
		t.Fatalf("refusal: %v", err)
	}
	if e, ok := runTakeoverRefusal(reply(false, false, "not_adoptable")).(*cliError); !ok || e.code != "run_not_adoptable" {
		t.Fatalf("not adoptable: %v", e)
	}
	for _, bad := range []json.RawMessage{reply(false, false, "taken_over"), reply(true, false, "adopted"), json.RawMessage(`[]`)} {
		if e, ok := runTakeoverRefusal(bad).(*cliError); !ok || e.exit != 2 {
			t.Fatalf("%s: %v", bad, e)
		}
	}
	if e, ok := agentResponseError("POST", "/agent/v1/runs?current=true", 404, "taskfleet_unavailable").(*cliError); !ok || e.code != "taskfleet_unavailable" || e.exit != 1 {
		t.Fatalf("taskfleet absent: %v", e)
	}
	if e, ok := agentResponseError("POST", "/agent/v1/runs?current=true", 409, "run_owners_full").(*cliError); !ok || e.code != "run_owners_full" || e.exit != 1 {
		t.Fatalf("full: %v", e)
	}
	if e, ok := agentResponseError("POST", "/agent/v1/runs?current=true", 409, "current_context_stale").(*cliError); !ok || e.exit != 1 {
		t.Fatalf("stale: %v", e)
	}
}
