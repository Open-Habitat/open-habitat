//go:build linux

package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// seedConductorHistory writes a native session shaped like a long conductor
// conversation: about 690 entries and 2.2 MB, 50 prompts, tool steps with
// thinking, bash and process results, Habitat notices, process
// notifications, recaps, and a few large reads and system prompts. Its
// newest 100 messages take a page of several hundred entries and most of a
// megabyte, and one older page holds the rest. All content is invented.
func seedConductorHistory(path, cwd string) error {
	start := time.Date(2026, 11, 20, 7, 0, 0, 0, time.UTC)
	header := map[string]any{"type": "session", "version": 3, "id": "11111111-1111-4111-8111-111111111111", "cwd": cwd, "timestamp": start.Format(time.RFC3339)}
	return writeRows(path, append([]map[string]any{header}, conductorRows(start, nil)...))
}

// appendConductorHistory appends the same shape to the session of a
// conversation the browser started, after its last entry, so the browser's
// own controlled view opens it. dir is the sessions root.
func appendConductorHistory(dir, uuid string) error {
	paths, err := filepath.Glob(filepath.Join(dir, "*", "*_"+uuid+".jsonl"))
	if err != nil || len(paths) != 1 {
		return fmt.Errorf("session not found")
	}
	data, err := os.ReadFile(paths[0])
	if err != nil {
		return err
	}
	var parent any
	for _, line := range strings.Split(strings.TrimSpace(string(data)), "\n") {
		var row struct {
			Type string `json:"type"`
			ID   string `json:"id"`
		}
		if json.Unmarshal([]byte(line), &row) == nil && row.Type != "session" && row.ID != "" {
			parent = row.ID
		}
	}
	f, err := os.OpenFile(paths[0], os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	enc := json.NewEncoder(f)
	for _, row := range conductorRows(time.Now().Add(-24*time.Hour), parent) {
		if err = enc.Encode(row); err != nil {
			break
		}
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	return err
}

func conductorRows(start time.Time, parent any) []map[string]any {
	var rows []map[string]any
	n := 0
	stamp := func() time.Time { return start.Add(time.Duration(n) * 20 * time.Second) }
	add := func(row map[string]any) {
		n++
		id := fmt.Sprintf("cd%05d", n)
		row["id"], row["parentId"], row["timestamp"] = id, parent, stamp().Format(time.RFC3339)
		rows = append(rows, row)
		parent = id
	}
	msg := func(role string, content any, extra map[string]any) {
		m := map[string]any{"role": role, "content": content, "timestamp": stamp().UnixMilli()}
		for k, v := range extra {
			m[k] = v
		}
		add(map[string]any{"type": "message", "message": m})
	}
	filler := func(seed, size int) string {
		words := []string{"synteettinen", "työvaihe", "tarkistus", "haara", "testi", "valmis", "worker", "merge", "lane", "issue", "build", "kuvaus"}
		var b strings.Builder
		for i := 0; b.Len() < size; i++ {
			b.WriteString(words[(seed+i*7)%len(words)])
			if i%13 == 12 {
				b.WriteString(".\n")
			} else {
				b.WriteByte(' ')
			}
		}
		return b.String()
	}
	text := func(t string) map[string]any { return map[string]any{"type": "text", "text": t} }
	call := 0
	bash := func() map[string]any {
		call++
		return map[string]any{"type": "toolCall", "id": fmt.Sprintf("call-%d", call), "name": "bash", "arguments": map[string]any{"command": fmt.Sprintf("taskfleet run show synthetic-%d --json", call)}}
	}
	result := func(block map[string]any, name string, size int) {
		msg("toolResult", []any{text(filler(call, size))}, map[string]any{"toolCallId": block["id"], "toolName": name, "isError": false})
	}
	add(map[string]any{"type": "model_change", "provider": "anthropic", "modelId": "claude-opus-5-5"})
	for turn := 0; turn < 50; turn++ {
		if turn%8 == 0 {
			msg("system", filler(turn, 56_000), nil)
		}
		msg("user", []any{text(fmt.Sprintf("Synteettinen pyyntö %d. ", turn) + filler(turn, 3_000))}, nil)
		for step := 0; step < 4; step++ {
			b := bash()
			content := []any{b}
			if step%2 == 0 {
				content = []any{map[string]any{"type": "thinking", "thinking": filler(turn+step, 3_500)}, b}
			}
			msg("assistant", content, map[string]any{"stopReason": "toolUse"})
			result(b, "bash", 1_400)
		}
		if turn%3 == 0 {
			b := map[string]any{"type": "toolCall", "id": fmt.Sprintf("proc-%d", turn), "name": "process", "arguments": map[string]any{"action": "start", "name": "worker"}}
			msg("assistant", []any{b}, map[string]any{"stopReason": "toolUse"})
			result(b, "process", 1_200)
		}
		if turn%8 == 4 {
			b := map[string]any{"type": "toolCall", "id": fmt.Sprintf("read-%d", turn), "name": "read", "arguments": map[string]any{"path": "docs/synthetic.md"}}
			msg("assistant", []any{b}, map[string]any{"stopReason": "toolUse"})
			result(b, "read", 100_000)
		}
		if turn%5 != 4 {
			add(map[string]any{"type": "custom_message", "customType": "ad-process:notification", "display": true, "content": fmt.Sprintf("<process_event type=\"lifecycle\" kind=\"success\" process_id=\"proc_%04d\" process_name=\"worker\" status=\"exited\">\n  <summary>Synteettinen työ %d valmistui</summary>\n  <command>taskfleet run wait</command>\n  <exit_code>0</exit_code>\n</process_event>", turn, turn), "details": map[string]any{"kind": "success", "processId": fmt.Sprintf("proc_%04d", turn), "processName": "worker", "command": "taskfleet run wait", "exitCode": 0, "timestamp": stamp().UnixMilli()}})
		}
		if turn%3 != 2 {
			add(map[string]any{"type": "custom", "customType": "oh-agent-notice", "data": map[string]any{"notice_id": fmt.Sprintf("22222222-2222-4222-8222-%012d", turn), "origin": "agent", "timestamp": stamp().Format(time.RFC3339), "text": fmt.Sprintf("Synteettinen ilmoitus %d", turn), "persistence": "persisted"}})
		}
		msg("assistant", []any{text(fmt.Sprintf("Synteettinen vastaus %d. ", turn) + filler(turn, 1_800))}, map[string]any{"stopReason": "stop"})
		if turn%6 == 5 {
			add(map[string]any{"type": "custom", "customType": "conversation-recap", "data": map[string]any{"recap": fmt.Sprintf("Synteettinen katsaus %d.", turn), "next": "Tarkista seuraava vaihe.", "through": parent, "generatedAt": stamp().UnixMilli(), "trigger": "automatic"}})
		}
	}
	msg("assistant", []any{text("Viimeisin synteettinen vastaus.")}, map[string]any{"stopReason": "stop"})
	return rows
}

// appendOtherSession appends one entry to a second session in the same
// directory, as another agent of the person writes its own history.
func appendOtherSession(dir, cwd string) error {
	path := filepath.Join(dir, "busy-other.jsonl")
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	info, err := f.Stat()
	if err == nil && info.Size() == 0 {
		err = json.NewEncoder(f).Encode(map[string]any{"type": "session", "version": 3, "id": "44444444-4444-4444-8444-444444444444", "cwd": cwd})
	}
	if err == nil {
		err = json.NewEncoder(f).Encode(map[string]any{"type": "message", "id": fmt.Sprintf("busy%d", time.Now().UnixNano()), "message": map[string]any{"role": "assistant", "content": []any{map[string]any{"type": "text", "text": "Synteettinen toisen agentin rivi"}}}})
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	return err
}
