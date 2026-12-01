package main

import (
	"encoding/json"
	"time"
)

// seedScheduleCreatedHistory writes a conversation whose agent made a
// schedule with open-habitat agent schedule create: the person's request,
// the bash tool call and its printed result, and the agent's reply. The
// result names schedule id (and name and workspace), so a case can point it
// at a schedule the daemon really holds or at one that is gone.
func seedScheduleCreatedHistory(path, cwd, id, name, workspace string) error {
	start := time.Now().UTC().Add(-10 * time.Minute).Truncate(time.Second)
	stamp := func(minutes int) string { return start.Add(time.Duration(minutes) * time.Minute).Format(time.RFC3339) }
	rows := []map[string]any{{"type": "session", "version": 3, "id": "11111111-1111-4111-8111-111111111111", "cwd": cwd, "timestamp": stamp(0)}}
	var parent any
	add := func(rowID string, minutes int, message map[string]any) {
		message["timestamp"] = start.Add(time.Duration(minutes) * time.Minute).UnixMilli()
		rows = append(rows, map[string]any{"type": "message", "id": rowID, "parentId": parent, "timestamp": stamp(minutes), "message": message})
		parent = rowID
	}
	next := start.Add(48 * time.Hour).Format(time.RFC3339)
	result, _ := json.Marshal(map[string]any{"schema_version": 1, "warnings": []any{}, "data": map[string]any{"cli_version": "0.0.0-dev", "result": map[string]any{
		"schema_version": 1, "kind": "schedule_changed", "action": "created", "replayed": false,
		"schedule": map[string]any{"id": id, "name": name, "workspace_id": workspace, "prompt": "Tarkista README ja kuvat.", "every": "weekly", "on": []string{"mon"}, "time": "06:00", "zone": "Europe/Helsinki", "cadence_text": "every Monday at 06:00 Europe/Helsinki", "notify": "always", "state": "active", "next_run_at": next, "new": true, "run_count": 0, "created_by": map[string]any{"agent_id": "pi:11111111-1111-4111-8111-111111111111", "at": stamp(1), "what": "created"}},
	}}})
	add("sc-user", 0, map[string]any{"role": "user", "content": "Tarkista joka maanantaiaamu, vastaavatko README ja kuvat sovellusta."})
	add("sc-call", 1, map[string]any{"role": "assistant", "stopReason": "toolUse", "content": []any{map[string]any{"type": "toolCall", "id": "sc-tool", "name": "bash", "arguments": map[string]any{"command": "open-habitat agent schedule create --name " + name + " --prompt-file prompt.md --every weekly --days mon --time 06:00 --zone Europe/Helsinki --json"}}}})
	add("sc-tool-result", 1, map[string]any{"role": "toolResult", "toolCallId": "sc-tool", "toolName": "bash", "isError": false, "content": []any{map[string]any{"type": "text", "text": string(result)}}})
	add("sc-reply", 2, map[string]any{"role": "assistant", "stopReason": "stop", "content": []any{map[string]any{"type": "text", "text": "Loin ajastuksen " + name + ". Ensimmäinen ajo on maanantaina klo 6.00."}}})
	return writeRows(path, rows)
}
