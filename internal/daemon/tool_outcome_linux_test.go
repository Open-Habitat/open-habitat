//go:build linux

package daemon

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/tooloutcome"
)

func TestNativeTypedToolOutcomeSurvivesPiAndHistory(t *testing.T) {
	home, cwd := toolOrderHome(t)
	dir := t.TempDir()
	server := filepath.Join(dir, "mcp.mjs")
	if err := os.WriteFile(server, []byte(`import { createInterface } from 'node:readline';
for await (const line of createInterface({input: process.stdin})) {
  const {id, method, params} = JSON.parse(line);
  if (id === undefined) continue;
  let result = {};
  if (method === 'initialize') result = {protocolVersion: '2025-06-18', capabilities: {tools: {}}, serverInfo: {name: 'fixture', version: '1'}};
  if (method === 'tools/list') result = {tools: ['list-mail-messages', 'send_message', 'find_sites'].map(name => ({name, inputSchema: {type: 'object'}}))};
  if (method === 'tools/call') {
    const outcome = {send_message: 'signal_delivery_unknown', find_sites: 'microsoft_not_allowed'}[params.name] ?? 'microsoft_read_failed';
    const content = [{type: 'text', text: 'synthetic original error'}];
    result = {isError: true, content, structuredContent: {'open-habitat/tool-outcome': outcome}};
  }
  console.log(JSON.stringify({jsonrpc:'2.0', id, result}));
}
`), 0600); err != nil {
		t.Fatal(err)
	}
	fixture := filepath.Join(dir, "open-habitat")
	if err := os.WriteFile(fixture, []byte("#!/bin/sh\nexec \""+nativeNodePath(t)+"\" \""+server+"\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	config := map[string]any{"mcpServers": map[string]any{
		"ms-mail": map[string]any{"command": fixture, "args": []string{"mcp-relay", "microsoft", "--account", "synthetic", "--area", "mail"}},
		"signal":  map[string]any{"command": fixture, "exposure": "direct", "args": []string{"mcp-relay", "messaging", "--app", "signal"}},
		// The person's setting refused it, as the entry this daemon writes answers.
		"ms-protected": map[string]any{"command": fixture, "exposure": "direct", "args": []string{"mcp-relay", "microsoft-protected"}},
		"other":        map[string]any{"command": nativeNodePath(t), "exposure": "direct", "args": []string{server}},
	}}
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "mcp.json"), []byte(toolOrderJSON(config)), 0600); err != nil {
		t.Fatal(err)
	}
	ext, err := installToolOutcomeExtension(dir)
	if err != nil {
		t.Fatal(err)
	}
	results := runToolOrderTurn(t, home, cwd, []string{ext}, []toolOrderCall{
		{"script", "codemode", toolOrderJSON(map[string]string{"code": `
try {
  await tools.mcp__ms_mail__list_mail_messages({});
  text('unexpected resolution');
} catch (error) {
  text('read rejected: ' + error.message);
}
const result = await tools.mcp__signal__send_message({});
text(result.isError ? 'send returned its error result' : 'unexpected send result');
`})},
		{"send", "mcp__signal__send_message", "{}"},
		{"other", "mcp__other__send_message", "{}"},
		{"refused", "mcp__ms_protected__find_sites", "{}"},
		{"spoofed", "mcp__other__find_sites", "{}"},
	})
	want := map[string][]string{
		"script":  {tooloutcome.MicrosoftRead, tooloutcome.SignalDelivery},
		"send":    {tooloutcome.SignalDelivery},
		"other":   nil,
		"refused": {tooloutcome.MicrosoftNotAllowed},
		"spoofed": nil,
	}
	for id, outcomes := range want {
		if result := results[id]; !slices.Equal(result.outcomes, outcomes) {
			t.Fatalf("live %s: %+v, want %q", id, result, outcomes)
		}
	}
	if script := results["script"]; script.isError || !strings.Contains(script.text, "read rejected: synthetic original error") || !strings.Contains(script.text, "send returned its error result") {
		t.Fatalf("the script should handle the two errors as before: %+v", script)
	}
	paths, err := filepath.Glob(filepath.Join(home, ".pi", "agent", "sessions", "*", "*.jsonl"))
	if err != nil || len(paths) != 1 {
		t.Fatalf("want one native session, got %v, %v", paths, err)
	}
	page := readNativeWindowSettled(paths[0], os.Geteuid(), "", 100, "")
	seen := 0
	for _, entry := range page.entries {
		if entry.Kind != "tool" {
			continue
		}
		outcomes, ok := want[entry.ToolCallID]
		if !ok || !slices.Equal(entry.ToolOutcomes, outcomes) {
			t.Fatalf("saved %s: %q, want %q", entry.ToolCallID, entry.ToolOutcomes, outcomes)
		}
		seen++
	}
	if seen != len(want) {
		t.Fatalf("saved %d of %d results", seen, len(want))
	}
}

func TestLiveToolOutcomesAreScopedToTheFinishedCall(t *testing.T) {
	journal := newEventJournal()
	c := &ConversationController{journal: journal}
	agent := "pi:11111111-1111-4111-8111-111111111111"
	c.publishDelta(agent, json.RawMessage(`{"type":"tool_execution_end","toolCallId":"script","toolName":"codemode","isError":false,"result":{"details":{"open-habitat/tool-outcome":["microsoft_write_unknown","junk","microsoft_write_unknown"],"private":"not-for-the-browser"}}}`))
	_, _, _, tails := journal.turnView()
	frames := tails[agent].frames
	if len(frames) != 1 || strings.Contains(string(frames[0]), "not-for-the-browser") || strings.Contains(string(frames[0]), "junk") {
		t.Fatalf("unexpected live frames: %s", frames)
	}
	var frame struct {
		Kind    string `json:"kind"`
		Payload struct {
			Call     string   `json:"tool_call_id"`
			State    string   `json:"state"`
			Outcomes []string `json:"tool_outcomes"`
		} `json:"payload"`
	}
	if err := json.Unmarshal(frames[0], &frame); err != nil || frame.Kind != "tool.finished" || frame.Payload.Call != "script" ||
		frame.Payload.State != "succeeded" || !slices.Equal(frame.Payload.Outcomes, []string{tooloutcome.MicrosoftWrite}) {
		t.Fatalf("missing live outcome or wrong scope: %s, %v", frames[0], err)
	}
}

func TestToolOutputProseIsNotOutcomeEvidence(t *testing.T) {
	name := "mcp__ms_mail__send_mail"
	raw := json.RawMessage(`{"content":[{"type":"text","text":"microsoft_write_unknown"}],"structuredContent":{"open-habitat/tool-outcome":"microsoft_write_unknown"}}`)
	if got := projectedToolOutcomes(raw, name, true); len(got) > 0 {
		t.Fatalf("unwitnessed outcome: %q", got)
	}
	marked := json.RawMessage(`{"details":{"open-habitat/tool-outcome":["microsoft_write_unknown"]}}`)
	if len(projectedToolOutcomes(marked, name, false)) > 0 || len(projectedToolOutcomes(marked, "bash", true)) > 0 {
		t.Fatal("an unrelated or successful tool yielded an outcome")
	}
}
