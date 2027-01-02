//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/daemon"
)

func TestConversationListTitleJSON(t *testing.T) {
	wire := json.RawMessage(`{"schema_version":1,"sessions":[{"agent_id":"pi:00000000-0000-4000-8000-000000000001","title":"Planning","lifecycle":"resting"}]}`)
	exchange := func(method, path string, body []byte) (json.RawMessage, error) {
		if method != "GET" || path != "/agent/v1/conversations" || len(body) != 0 {
			t.Fatalf("unexpected request: %s %s %s", method, path, body)
		}
		return wire, nil
	}
	for _, output := range []string{"", "-", filepath.Join(t.TempDir(), "conversations.jsonl")} {
		args := []string{"conversation", "list"}
		if output != "" {
			args = append(args, "--output", output)
		}
		req, err := parseConversationRequest(args)
		if err != nil {
			t.Fatal(err)
		}
		result, err := runConversationRequest(req, exchange)
		if err != nil {
			t.Fatal(err)
		}
		var row map[string]any
		if output == "" {
			encoded, err := json.Marshal(result)
			if err != nil {
				t.Fatal(err)
			}
			var envelope struct {
				Data struct {
					Result struct {
						Sessions []map[string]any `json:"sessions"`
					} `json:"result"`
				} `json:"data"`
			}
			if err := json.Unmarshal(encoded, &envelope); err != nil {
				t.Fatal(err)
			}
			if len(envelope.Data.Result.Sessions) != 1 {
				t.Fatalf("unexpected envelope: %s", encoded)
			}
			row = envelope.Data.Result.Sessions[0]
		} else if output == "-" {
			var buf bytes.Buffer
			if err := result.(stdoutExport)(&buf); err != nil {
				t.Fatal(err)
			}
			if err := json.Unmarshal(buf.Bytes(), &row); err != nil {
				t.Fatal(err)
			}
		} else {
			encoded, err := os.ReadFile(output)
			if err != nil {
				t.Fatal(err)
			}
			if err := json.Unmarshal(encoded, &row); err != nil {
				t.Fatal(err)
			}
		}
		if row["title"] != "Planning" || row["lifecycle"] != "resting" {
			t.Fatalf("title or lifecycle lost: %#v", row)
		}
	}
}

func TestAgentConversationRequest(t *testing.T) {
	id := "pi:00000000-0000-4000-8000-000000000001"
	key := "00000000-0000-4000-8000-000000000002"
	file := filepath.Join(t.TempDir(), "message")
	if err := os.WriteFile(file, []byte("message\n"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, delivery := range []string{"send", "steer", "follow-up"} {
		req, err := parseConversationRequest([]string{"message", "create", "--conversation", id, "--idempotency-key", key, "--text-file", file, "--delivery", delivery})
		if err != nil {
			t.Fatal(err)
		}
		var body map[string]any
		json.Unmarshal(req.body, &body)
		if body["command_id"] != key || body["message"] != "message\n" || req.method != "POST" || !strings.HasSuffix(req.path, "/"+strings.ReplaceAll(delivery, "-", "_")) {
			t.Fatalf("%+v %s", req, req.body)
		}
	}
	for _, args := range [][]string{
		{"conversation", "resume", "--current"},
		{"message", "create", "--text-file", file, "--idempotency-key", key},
		{"message", "create", "--conversation", id, "--text-file", file},
		{"conversation", "delete", "--conversation", id},
		{"conversation", "stop", "--conversation", id, "--conversation", id},
		{"queue", "delete", "--conversation", id, "--idempotency-key", key, "--held", "--held"},
		{"conversation", "update", "--conversation", id, "--workspace", "ws_example123", "--archived", "yes"},
		{"conversation", "create", "--workspace", "ws_example123", "--thinking", "medium"},
		{"conversation", "create", "--workspace", "ws_example123", "--provider", "openai"},
		{"conversation", "create", "--workspace", "ws_example123", "--worktree", "../escape"},
		{"conversation", "list", "--output", "x.json"},
		{"title", "create", "--conversation", id, "--workspace", "ws_example123"},
	} {
		if _, err := parseConversationRequest(args); err == nil {
			t.Fatalf("accepted %q", args)
		}
	}
	for _, args := range [][]string{
		{"conversation", "create", "--workspace", "ws_example123"},
		{"conversation", "stop", "--conversation", id},
		{"conversation", "resume", "--conversation", id},
		{"conversation", "delete", "--conversation", id, "--empty-only"},
		{"recap", "create", "--conversation", id},
		{"queue", "delete", "--conversation", id, "--idempotency-key", key, "--held"},
	} {
		req, err := parseConversationRequest(args)
		if err != nil {
			t.Fatal(err)
		}
		if req.method != "POST" {
			t.Fatal(req)
		}
		_, err = parseConversationRequest(append(args, "--dry-run"))
		ce, ok := err.(*cliError)
		if !ok || ce.code != "dry_run_unsupported" {
			t.Fatalf("%q: %v", args, err)
		}
	}
}

func TestAgentConversationTitleRequest(t *testing.T) {
	const id = "00000000-0000-4000-8000-000000000001"
	const workspace = "ws_example123"
	for _, tc := range []struct {
		args []string
		path string
	}{
		{[]string{"conversation", "create", "--workspace", workspace}, "/agent/v1/conversations"},
		{[]string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id}, "/agent/v1/conversations/" + id + "/name"},
	} {
		title := strings.Repeat("ä", 78) + " <&>"
		req, err := parseConversationRequest(append(tc.args, "--title", title))
		var body map[string]string
		if err != nil || req.method != "POST" || req.path != tc.path || json.Unmarshal(req.body, &body) != nil || len(body) != 2 || body["name"] != title || body["workspace_id"] != workspace {
			t.Fatalf("title request: %s %s %s, %v", req.method, req.path, req.body, err)
		}
		for _, bad := range []string{"", " leading", "trailing ", "two\tparts", "line\nbreak", "\xff", title + "a"} {
			if _, err := parseConversationRequest(append(tc.args, "--title", bad)); err == nil {
				t.Fatalf("%s accepted title %q", tc.args[1], bad)
			}
		}
	}
	base := []string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id}
	archive := []string{"--archived", "true", "--previous-archive", "active", "--observation-token", "obs_example"}
	if req, err := parseConversationRequest(append(base, archive...)); err != nil || !strings.HasSuffix(req.path, "/archive") || !strings.Contains(string(req.body), `"archived":true`) {
		t.Fatalf("archive update: %s %s, %v", req.path, req.body, err)
	}
	for i := 0; i < len(archive); i += 2 {
		args := append(append([]string{}, base...), "--title", "Planning")
		if _, err := parseConversationRequest(append(args, archive[i:i+2]...)); err == nil {
			t.Fatalf("accepted title with %s", archive[i])
		}
	}
}

func TestAgentArchiveAfterTurnRequest(t *testing.T) {
	t.Setenv("TASKFLEET_RUN_ID", "")
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "pi:00000000-0000-4000-8000-000000000001")
	t.Setenv("OPEN_HABITAT_WORKSPACE_ID", "ws_example123")
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "00000000-0000-4000-8000-000000000002")
	args := strings.Fields("conversation update --current --archived true --after-turn")
	req, err := parseConversationRequest(args)
	if err != nil || !strings.Contains(req.path, "/00000000-0000-4000-8000-000000000001/archive?current=true&") || string(req.body) != `{"archived":true}` {
		t.Fatalf("after-turn request: %+v %v", req, err)
	}
	if _, err := parseConversationRequest(append(args, "--skip-workers")); err == nil {
		t.Fatal("accepted an agreement override")
	}
	t.Setenv("TASKFLEET_RUN_ID", "worker-fixture")
	if _, err := parseConversationRequest(args); err == nil {
		t.Fatal("accepted a worker's inherited conductor context")
	}
}

func TestAgentArchiveStopProcessRequest(t *testing.T) {
	const id = "00000000-0000-4000-8000-000000000001"
	const workspace = "ws_example123"
	base := []string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id, "--archived", "true", "--previous-archive", "active", "--observation-token", "obs_example"}
	req, err := parseConversationRequest(append(append([]string{}, base...), "--stop-process", "proc_a11a:pt_1780000000000", "--stop-process", "proc_b22b:pt_2"))
	if err != nil {
		t.Fatal(err)
	}
	var body struct {
		StopProcesses []map[string]string `json:"stop_processes"`
	}
	if err := json.Unmarshal(req.body, &body); err != nil {
		t.Fatal(err)
	}
	if len(body.StopProcesses) != 2 || body.StopProcesses[0]["id"] != "proc_a11a" || body.StopProcesses[0]["process_token"] != "pt_1780000000000" || len(body.StopProcesses[0]) != 2 {
		t.Fatalf("stop_processes wire shape: %s", req.body)
	}
	for _, extra := range [][]string{
		{"--stop-process", "proc_a11a"},
		{"--stop-process", "proc_a11a:"},
		{"--stop-process", "PROC_A11A:pt_1"},
		{"--stop-process", "proc_a11a:pt_1", "--stop-process", "proc_a11a:pt_2"},
	} {
		if _, err := parseConversationRequest(append(append([]string{}, base...), extra...)); err == nil {
			t.Fatalf("accepted stop process arguments %q", extra)
		}
	}
	restore := []string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id, "--archived", "false", "--previous-archive", "archived", "--observation-token", "obs_example", "--stop-process", "proc_a11a:pt_1"}
	if _, err := parseConversationRequest(restore); err == nil {
		t.Fatal("accepted --stop-process on a restore")
	}
}

func TestAgentArchiveStopWorkerRequest(t *testing.T) {
	const id = "00000000-0000-4000-8000-000000000001"
	const workspace = "ws_example123"
	const run = "01m53wnktnxb4w2xgdd79a66de"
	base := []string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id, "--archived", "true", "--previous-archive", "active", "--observation-token", "obs_example"}
	req, err := parseConversationRequest(append(append([]string{}, base...), "--stop-worker", run+":2", "--skip-workers"))
	if err == nil {
		t.Fatalf("accepted --stop-worker with --skip-workers: %s", req.body)
	}
	req, err = parseConversationRequest(append(append([]string{}, base...), "--stop-worker", run+":2"))
	if err != nil {
		t.Fatal(err)
	}
	var body struct {
		StopWorkers []map[string]any `json:"stop_workers"`
	}
	if err := json.Unmarshal(req.body, &body); err != nil {
		t.Fatal(err)
	}
	if len(body.StopWorkers) != 1 || body.StopWorkers[0]["run_id"] != run || body.StopWorkers[0]["round"] != float64(2) || len(body.StopWorkers[0]) != 2 {
		t.Fatalf("stop_workers wire shape: %s", req.body)
	}
	req, err = parseConversationRequest(append(append([]string{}, base...), "--skip-workers"))
	if err != nil {
		t.Fatal(err)
	}
	var skip struct {
		SkipWorkers bool `json:"skip_workers"`
	}
	if json.Unmarshal(req.body, &skip) != nil || !skip.SkipWorkers {
		t.Fatalf("skip_workers wire shape: %s", req.body)
	}
	for _, extra := range [][]string{
		{"--stop-worker", run},
		{"--stop-worker", run + ":x"},
		{"--stop-worker", run + ":100001"},
		{"--stop-worker", run + ":1", "--stop-worker", run + ":2"},
		{"--stop-worker", "bad:1"},
	} {
		if _, err := parseConversationRequest(append(append([]string{}, base...), extra...)); err == nil {
			t.Fatalf("accepted stop worker arguments %q", extra)
		}
	}
	restore := []string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id, "--archived", "false", "--previous-archive", "archived", "--observation-token", "obs_example", "--stop-worker", run + ":0"}
	if _, err := parseConversationRequest(restore); err == nil {
		t.Fatal("accepted --stop-worker on a restore")
	}
	restore = append(restore[:len(restore)-2], "--skip-workers", "--observation-token", "obs_example", "--previous-archive", "archived")
	if _, err := parseConversationRequest(restore); err == nil {
		t.Fatal("accepted --skip-workers on a restore")
	}
}

func TestAgentArchiveEndSharingRequest(t *testing.T) {
	const id = "00000000-0000-4000-8000-000000000001"
	const workspace = "ws_example123"
	base := []string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id, "--archived", "true", "--previous-archive", "active", "--observation-token", "obs_example"}
	req, err := parseConversationRequest(append(append([]string{}, base...), "--end-sharing", "github:1001", "--end-sharing", "github:1002"))
	if err != nil {
		t.Fatal(err)
	}
	var body struct {
		EndSharing []string `json:"end_sharing"`
	}
	if err := json.Unmarshal(req.body, &body); err != nil {
		t.Fatal(err)
	}
	if len(body.EndSharing) != 2 || body.EndSharing[0] != "github:1001" || body.EndSharing[1] != "github:1002" {
		t.Fatalf("end_sharing wire shape: %s", req.body)
	}
	for _, extra := range [][]string{
		{"--end-sharing", "1001"},
		{"--end-sharing", "github:0"},
		{"--end-sharing", "github:1001", "--end-sharing", "github:1001"},
	} {
		if _, err := parseConversationRequest(append(append([]string{}, base...), extra...)); err == nil {
			t.Fatalf("accepted end sharing arguments %q", extra)
		}
	}
	restore := []string{"conversation", "update", "--workspace", workspace, "--conversation", "pi:" + id, "--archived", "false", "--previous-archive", "archived", "--observation-token", "obs_example", "--end-sharing", "github:1001"}
	if _, err := parseConversationRequest(restore); err == nil {
		t.Fatal("accepted --end-sharing on a restore")
	}
	withTitle := append(append([]string{}, base[:6]...), "--title", "Planning", "--end-sharing", "github:1001")
	if _, err := parseConversationRequest(withTitle); err == nil {
		t.Fatal("accepted --end-sharing with --title")
	}
}

func TestAgentArchiveRefusalCarriesDetails(t *testing.T) {
	const id = "00000000-0000-4000-8000-000000000001"
	body := []byte(`{"schema_version":1,"error":{"code":"archive_process_stop_failed","message":"synthetic","details":{"stopped_processes":[{"id":"proc_a11a","name":"preview","command_preview":"npm run dev","process_token":"pt_1","status":"running"}],"remaining_processes":[]}}}`)
	_, err := agentJSONReply("POST", daemon.AgentConversationsPath+"/"+id+"/archive", 409, "", body)
	var cli *cliError
	if !errors.As(err, &cli) || cli.code != "archive_process_stop_failed" || !strings.Contains(string(cli.details), `"preview"`) {
		t.Fatalf("archive refusal details: %#v", err)
	}
	body = []byte(`{"schema_version":1,"error":{"code":"worker_state_unknown","message":"synthetic"}}`)
	_, err = agentJSONReply("POST", daemon.AgentConversationsPath+"/"+id+"/archive", 409, "", body)
	if !errors.As(err, &cli) || cli.code != "worker_state_unknown" || !strings.Contains(cli.message, "--skip-workers") {
		t.Fatalf("worker refusal message: %#v", err)
	}
	body = []byte(`{"schema_version":1,"error":{"code":"sharing_end_required","message":"synthetic","details":{"participants":[{"subject":"github:1001","display_name":"Example Participant","state":"joined"}]}}}`)
	_, err = agentJSONReply("POST", daemon.AgentConversationsPath+"/"+id+"/archive", 409, "", body)
	if !errors.As(err, &cli) || cli.code != "sharing_end_required" || !strings.Contains(string(cli.details), `"github:1001"`) || !strings.Contains(cli.message, "--end-sharing") {
		t.Fatalf("sharing refusal: %#v", err)
	}
}

func TestAgentHandoffShowCurrent(t *testing.T) {
	t.Setenv("TASKFLEET_RUN_ID", "")
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "pi:00000000-0000-4000-8000-000000000001")
	t.Setenv("OPEN_HABITAT_WORKSPACE_ID", "ws_example123")
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "00000000-0000-4000-8000-000000000002")
	req, err := parseConversationRequest([]string{"handoff", "show", "--current"})
	if err != nil || req.method != "GET" || len(req.body) != 0 || !strings.HasPrefix(req.path, "/agent/v1/handoff?current=true&generation=") {
		t.Fatalf("current handoff read: %+v, %v", req, err)
	}
	for _, flags := range [][]string{nil, {"--current", "--title", "X"}, {"--current", "--current"}} {
		if _, err := parseConversationRequest(append([]string{"handoff", "show"}, flags...)); err == nil {
			t.Fatalf("accepted %q", flags)
		}
	}
}

func TestAgentHandoffCreateModel(t *testing.T) {
	t.Setenv("TASKFLEET_RUN_ID", "")
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "pi:00000000-0000-4000-8000-000000000001")
	t.Setenv("OPEN_HABITAT_WORKSPACE_ID", "ws_example123")
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "00000000-0000-4000-8000-000000000002")
	file := filepath.Join(t.TempDir(), "handoff.txt")
	if err := os.WriteFile(file, []byte("Read the draft."), 0600); err != nil {
		t.Fatal(err)
	}
	base := []string{"handoff", "create", "--current", "--title", "Review", "--preview", "Check the draft", "--text-file", file, "--idempotency-key", "00000000-0000-4000-8000-000000000003"}
	for _, tc := range []struct {
		flags []string
		want  string
	}{
		{},
		{[]string{"--provider", "anthropic", "--model", "example"}, `{"model":"example","provider":"anthropic"}`},
		{[]string{"--provider", "anthropic", "--model", "example", "--thinking", "high"}, `{"model":"example","provider":"anthropic","thinking":"high"}`},
	} {
		req, err := parseConversationRequest(append(base, tc.flags...))
		var body map[string]json.RawMessage
		if err != nil || json.Unmarshal(req.body, &body) != nil || string(body["model_choice"]) != tc.want {
			t.Fatalf("handoff model flags %q: %s (%v)", tc.flags, req.body, err)
		}
		if budget := agentRequestTimeout(req.path); budget < 20*time.Second {
			t.Fatalf("handoff request deadline %s cannot cover native catalog and provider checks", budget)
		}
	}
	for _, invalid := range [][]string{
		{"--model", "example"}, {"--provider", "anthropic"}, {"--thinking", "high"},
		{"--provider", "anthropic", "--model", "--thinking"},
		{"--provider", "unknown", "--model", "example"},
		{"--provider", "anthropic", "--model", "example", "--thinking", "turbo"},
	} {
		if _, err := parseConversationRequest(append(base, invalid...)); err == nil {
			t.Fatalf("accepted invalid handoff model flags %q", invalid)
		}
	}
}

func TestAgentTitleSetCurrent(t *testing.T) {
	const id = "00000000-0000-4000-8000-000000000001"
	const key = "00000000-0000-4000-8000-000000000003"
	args := []string{"title", "set", "--current", "--title", "Katsaus", "--idempotency-key", key}
	t.Setenv("TASKFLEET_RUN_ID", "")
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "")
	if _, err := parseConversationRequest(args); err == nil {
		t.Fatal("title set without native launch context")
	}
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "pi:"+id)
	t.Setenv("OPEN_HABITAT_WORKSPACE_ID", "ws_example123")
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "00000000-0000-4000-8000-000000000002")
	req, err := parseConversationRequest(args)
	if err != nil || req.method != "POST" || !strings.HasPrefix(req.path, "/agent/v1/title?current=true&generation=") || !strings.Contains(req.path, "id=pi%3A"+id) || !strings.Contains(req.path, "workspace_id=ws_example123") || string(req.body) != `{"idempotency_key":"`+key+`","title":"Katsaus"}` {
		t.Fatalf("current title request: %+v, %v", req, err)
	}
	if _, err := runConversationRequest(req, func(string, string, []byte) (json.RawMessage, error) {
		return json.RawMessage(`{"schema_version":1,"title":"Oma otsikko","outcome":"title_given","set_by":"person","idempotency_key":"` + key + `"}`), nil
	}); err != nil {
		t.Fatalf("title_given should succeed: %v", err)
	}
	for _, bad := range [][]string{
		append([]string{"title", "set"}, args[3:]...),
		append(append([]string{}, args...), "--conversation", "pi:"+id),
		{"title", "set", "--current", "--title", "Katsaus", "--idempotency-key", "wrong"},
		{"title", "set", "--current", "--title", strings.Repeat("ä", 81), "--idempotency-key", key},
	} {
		if _, err := parseConversationRequest(bad); err == nil {
			t.Fatalf("accepted %q", bad)
		}
	}
	t.Setenv("TASKFLEET_RUN_ID", "01h00000000000000000000000")
	if _, err := parseConversationRequest(args); err == nil {
		t.Fatal("worker was allowed to use its conductor's launch tuple")
	}
}

func TestAgentConversationNativeOperationFailure(t *testing.T) {
	for _, action := range []string{"recap", "name"} {
		path := "/agent/v1/conversations/00000000-0000-4000-8000-000000000001/" + action
		err := conversationOperationError(path, json.RawMessage(`{"schema_version":1,"state":"failed","reason":"model_unavailable"}`))
		ce, ok := err.(*cliError)
		if !ok || ce.exit != 2 || ce.code != "native_operation_failed" || !strings.Contains(ce.message, "model_unavailable") {
			t.Fatalf("%s: %v", action, err)
		}
		// Only a fixed reason code is repeated, never reply text.
		err = conversationOperationError(path, json.RawMessage(`{"schema_version":1,"state":"failed","reason":"Bearer secret"}`))
		if ce, ok := err.(*cliError); !ok || ce.code != "native_operation_failed" || strings.Contains(ce.message, "secret") {
			t.Fatalf("%s: %v", action, err)
		}
		if conversationOperationError(path, json.RawMessage(`{"schema_version":1,"state":"done"}`)) != nil {
			t.Fatal("completion refused")
		}
	}
}

func TestAgentMessageEncodedLimit(t *testing.T) {
	file := filepath.Join(t.TempDir(), "message")
	args := []string{"message", "create", "--conversation", "pi:00000000-0000-4000-8000-000000000001", "--idempotency-key", "00000000-0000-4000-8000-000000000002", "--text-file", file}
	for _, tc := range []struct {
		text  string
		valid bool
	}{
		{strings.Repeat("<>&", 20000), true},
		{"prefix" + strings.Repeat("\n", 40000), false},
		{strings.Repeat("a", 65536), true},
		{strings.Repeat("a", 65537), false},
	} {
		if err := os.WriteFile(file, []byte(tc.text), 0600); err != nil {
			t.Fatal(err)
		}
		req, err := parseConversationRequest(args)
		if (err == nil) != tc.valid {
			t.Fatalf("raw=%d encoded=%d valid=%v err=%v", len(tc.text), len(req.body), tc.valid, err)
		}
		if tc.valid {
			var input map[string]any
			if json.Unmarshal(req.body, &input) != nil || input["message"] != tc.text {
				t.Fatal("input changed during encoding")
			}
		}
	}
}

func TestAgentMessageCarriesLaunchContextAndQuote(t *testing.T) {
	file := filepath.Join(t.TempDir(), "message")
	if err := os.WriteFile(file, []byte("Päivitä kuvaaja 2."), 0600); err != nil {
		t.Fatal(err)
	}
	args := []string{"message", "create", "--conversation", "pi:00000000-0000-4000-8000-000000000001", "--idempotency-key", "00000000-0000-4000-8000-000000000002", "--text-file", file, "--delivery", "follow-up", "--quote", "00000000-0000-4000-8000-000000000003"}
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "pi:00000000-0000-4000-8000-000000000009")
	t.Setenv("OPEN_HABITAT_WORKSPACE_ID", "ws_example123")
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "00000000-0000-4000-8000-00000000000a")
	req, err := parseConversationRequest(args)
	if err != nil || !strings.HasSuffix(req.path, "/follow_up") {
		t.Fatalf("req=%+v err=%v", req, err)
	}
	var body struct {
		Quote string            `json:"quote"`
		From  map[string]string `json:"from"`
	}
	if json.Unmarshal(req.body, &body) != nil || body.Quote != "00000000-0000-4000-8000-000000000003" || body.From["agent_id"] != "pi:00000000-0000-4000-8000-000000000009" || body.From["workspace_id"] != "ws_example123" || body.From["generation"] != "00000000-0000-4000-8000-00000000000a" {
		t.Fatalf("body = %s", req.body)
	}
	// Outside a launch the CLI sends no sender; the daemon marks it as an
	// agent outside the person's conversations.
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "")
	req, err = parseConversationRequest(args)
	if err != nil || strings.Contains(string(req.body), `"from"`) {
		t.Fatalf("outside body = %s err=%v", req.body, err)
	}
	for _, bad := range []string{"m1", "00000000-0000-4000-8000-00000000000A"} {
		bad := append(append([]string{}, args[:len(args)-1]...), bad)
		if _, err := parseConversationRequest(bad); err == nil {
			t.Fatalf("quote %q accepted", bad[len(bad)-1])
		}
	}
}

// The message examples in the agent guide and the agent skill make the key
// first and parse as the CLI reads them, with the printed key filled in.
func TestAgentMessageWithdrawRequest(t *testing.T) {
	t.Setenv("TASKFLEET_RUN_ID", "")
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "pi:00000000-0000-4000-8000-000000000009")
	t.Setenv("OPEN_HABITAT_WORKSPACE_ID", "ws_example123")
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "00000000-0000-4000-8000-00000000000a")
	args := strings.Fields("message withdraw --conversation pi:00000000-0000-4000-8000-000000000001 --message-id 00000000-0000-4000-8000-000000000002")
	req, err := parseConversationRequest(args)
	if err != nil || !strings.HasSuffix(req.path, "/00000000-0000-4000-8000-000000000001/withdraw_message") || !strings.Contains(string(req.body), `"agent_id":"pi:00000000-0000-4000-8000-000000000009"`) {
		t.Fatalf("withdraw request: %+v %v", req, err)
	}
	t.Setenv("OPEN_HABITAT_LAUNCH_GENERATION", "")
	if _, err := parseConversationRequest(args); err == nil {
		t.Fatal("an incomplete launch tuple fell back to owner")
	}
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "")
	t.Setenv("OPEN_HABITAT_WORKSPACE_ID", "")
	if req, err := parseConversationRequest(args); err != nil || strings.Contains(string(req.body), `"from"`) {
		t.Fatalf("owner request: %+v %v", req, err)
	}
}

func TestAgentMessageGuideExamplesParse(t *testing.T) {
	const key = "00000000-0000-4000-8000-000000000002"
	stdin := filepath.Join(t.TempDir(), "stdin")
	for _, source := range []string{"../daemon/host-context.md", "agent/SKILL.md"} {
		raw, err := os.ReadFile(source)
		if err != nil {
			t.Fatal(err)
		}
		found := 0
		lines := strings.Split(string(raw), "\n")
		for i, line := range lines {
			at := strings.Index(line, "open-habitat agent message create")
			if at < 0 || !strings.Contains(line, "--idempotency-key") {
				continue
			}
			found++
			if i == 0 || !strings.Contains(lines[i-1], `KEY=$(cat /proc/sys/kernel/random/uuid); echo "key $KEY"`) {
				t.Errorf("%s: the key is not made right before the example", source)
			}
			fields := strings.Fields(line[at+len("open-habitat agent "):])
			args := []string{}
			for _, f := range fields {
				switch f {
				case `"$KEY"`:
					f = key
				case "pi:UUID":
					f = "pi:00000000-0000-4000-8000-000000000001"
				case "--json":
					continue
				}
				args = append(args, f)
			}
			if err := os.WriteFile(stdin, []byte("Message text\n"), 0600); err != nil {
				t.Fatal(err)
			}
			f, err := os.Open(stdin)
			if err != nil {
				t.Fatal(err)
			}
			saved := os.Stdin
			os.Stdin = f
			req, err := parseConversationRequest(args)
			os.Stdin = saved
			f.Close()
			var body struct {
				CommandID string `json:"command_id"`
				Message   string `json:"message"`
			}
			if err != nil || json.Unmarshal(req.body, &body) != nil || body.CommandID != key || body.Message != "Message text\n" || !strings.HasSuffix(req.path, "/follow_up") {
				t.Errorf("%s: %q: req=%+v err=%v", source, args, req, err)
			}
		}
		if source == "agent/SKILL.md" && found == 0 {
			t.Errorf("%s has no message example with a key", source)
		}
	}
}

// A refused message is told apart from an uncertain one: nothing was sent
// and the same key may be used again; a message's write warns that its key,
// not a new one, answers a lost reply.
func TestAgentMessageRefusalAndReplayGuidance(t *testing.T) {
	err := agentResponseError("POST", daemon.AgentConversationsPath+"/00000000-0000-4000-8000-000000000001/follow_up", 409, "message_not_admitted")
	var cli *cliError
	if !errors.As(err, &cli) || cli.code != "message_not_admitted" || !strings.Contains(cli.message, "nothing was sent") || !strings.Contains(cli.message, "same key and text") || strings.Contains(cli.message, "do not replay") {
		t.Fatalf("refusal = %#v", err)
	}
	// Each named refusal says that nothing was sent and what must change;
	// none reads as an uncertain write that must not be repeated.
	for code, names := range map[string]string{"undelivered_messages": "not delivered yet", "conversation_archived": "archived", "read_only_history": "no Pi that Habitat may start"} {
		for _, action := range []string{"send", "follow_up"} {
			err := agentResponseError("POST", daemon.AgentConversationsPath+"/00000000-0000-4000-8000-000000000001/"+action, 409, code)
			if !errors.As(err, &cli) || cli.code != code || !strings.Contains(cli.message, "nothing was sent") || !strings.Contains(cli.message, names) || strings.Contains(cli.message, "do not replay") {
				t.Fatalf("%s on %s = %#v", code, action, err)
			}
		}
	}
	// On delete the same code keeps its own wording.
	if err := agentResponseError("POST", daemon.AgentConversationsPath+"/00000000-0000-4000-8000-000000000001/close", 409, "undelivered_messages"); !errors.As(err, &cli) || !strings.Contains(cli.message, "nothing was deleted") {
		t.Fatalf("undelivered_messages on delete = %#v", err)
	}
	// A handed-over archived conversation names its open successor and the
	// command to send there, and keeps the structured details.
	successor := daemon.AgentConversationsPath + "/00000000-0000-4000-8000-000000000001/send"
	body := []byte(`{"schema_version":1,"error":{"code":"conversation_archived","message":"synthetic","details":{"successor":{"agent_id":"pi:00000000-0000-4000-8000-000000000002","title":"Seuraava vaihe"}}}}`)
	_, err = agentJSONReply("POST", successor, 409, "", body)
	if !errors.As(err, &cli) || cli.code != "conversation_archived" || !strings.Contains(cli.message, `"Seuraava vaihe"`) || !strings.Contains(cli.message, "pi:00000000-0000-4000-8000-000000000002") || !strings.Contains(cli.message, "message create --conversation pi:00000000-0000-4000-8000-000000000002") || !strings.Contains(cli.message, "nothing was sent") || strings.Contains(cli.message, "Restore it first") || !strings.Contains(string(cli.details), `"Seuraava vaihe"`) {
		t.Fatalf("handoff archived refusal = %#v", err)
	}
	// A quote that cannot be found says nothing was sent and how to send it.
	err = agentResponseError("POST", daemon.AgentConversationsPath+"/00000000-0000-4000-8000-000000000001/send", 400, "quote_not_found")
	if !errors.As(err, &cli) || cli.code != "quote_not_found" || !strings.Contains(cli.message, "nothing was sent") || !strings.Contains(cli.message, "sent or received") || !strings.Contains(cli.message, "filtered") || !strings.Contains(cli.message, "without --quote") || !strings.Contains(cli.message, "same key") || strings.Contains(cli.message, "do not replay") {
		t.Fatalf("quote refusal = %#v", err)
	}
	reply := json.RawMessage(`{"schema_version":1,"kind":"agent_message_sent","command_id":"00000000-0000-4000-8000-000000000002","outcome":"accepted"}`)
	out, err := runConversationRequest(conversationRequest{method: "POST", path: daemon.AgentConversationsPath + "/00000000-0000-4000-8000-000000000001/follow_up"}, func(string, string, []byte) (json.RawMessage, error) { return reply, nil })
	if err != nil {
		t.Fatal(err)
	}
	if warnings := fmt.Sprint(out.(map[string]any)["warnings"]); !strings.Contains(warnings, "same key and text") {
		t.Fatalf("warnings = %s", warnings)
	}
}
