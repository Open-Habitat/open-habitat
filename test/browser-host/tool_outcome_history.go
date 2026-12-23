package main

import (
	"strconv"
	"time"

	"github.com/open-habitat/open-habitat/internal/tooloutcome"
)

func seedToolOutcomeHistory(path, cwd string) error {
	start := time.Date(2026, 11, 11, 9, 0, 0, 0, time.UTC)
	rows := []map[string]any{{"type": "session", "version": 3, "id": "11111111-1111-4111-8111-111111111111", "cwd": cwd, "timestamp": start.Format(time.RFC3339Nano)}}
	var parent any
	add := func(message map[string]any) {
		id := "fixture-" + strconv.Itoa(len(rows))
		at := start.Add(time.Duration(len(rows)) * time.Second)
		message["timestamp"] = at.UnixMilli()
		rows = append(rows, map[string]any{"type": "message", "id": id, "parentId": parent, "timestamp": at.Format(time.RFC3339Nano), "message": message})
		parent = id
	}
	add(map[string]any{"role": "user", "content": "Tarkista työkalujen tulokset."})
	for _, tool := range []struct{ name, outcome string }{
		{"mcp__ms_mail__send_mail", tooloutcome.MicrosoftWrite},
		{"mcp__ms_mail__list_mail_messages", tooloutcome.MicrosoftRead},
		{"mcp__ms_files__search_query", tooloutcome.MicrosoftStart},
		{"mcp__ms_calendar__get_schedule", tooloutcome.MicrosoftQueue},
		{"mcp__signal__send_message", tooloutcome.SignalDelivery},
		{"mcp__whatsapp__send_message", tooloutcome.WhatsAppDelivery},
		{"mcp__ms_protected__find_sites", tooloutcome.MicrosoftNotAllowed},
		{"mcp__ms_protected__recent_mail", tooloutcome.MicrosoftNotGranted},
		{"mcp__ms_protected__list_library", tooloutcome.MicrosoftSignInRequired},
		{"mcp__other__send_message", ""},
	} {
		id := tool.name
		add(map[string]any{"role": "assistant", "stopReason": "toolUse", "content": []any{
			map[string]any{"type": "toolCall", "id": id, "name": tool.name, "arguments": map[string]any{}},
		}})
		// Use the very same output for both tagged and old/ordinary errors.
		result := map[string]any{"role": "toolResult", "toolCallId": id, "toolName": tool.name, "isError": true,
			"content": []any{map[string]any{"type": "text", "text": `{"outcome":"delivery_unknown"}`}}}
		if tool.outcome != "" {
			result["details"] = map[string][]string{tooloutcome.Key: {tool.outcome}}
		}
		add(result)
	}
	add(map[string]any{"role": "assistant", "stopReason": "toolUse", "content": []any{
		map[string]any{"type": "toolCall", "id": "script", "name": "codemode", "arguments": map[string]any{}},
	}})
	add(map[string]any{"role": "toolResult", "toolName": "codemode", "toolCallId": "script", "isError": false,
		"content": []any{map[string]any{"type": "text", "text": "Script completed"}},
		"details": map[string][]string{tooloutcome.Key: {tooloutcome.MicrosoftWrite, tooloutcome.SignalDelivery}},
	})
	add(map[string]any{"role": "assistant", "stopReason": "stop", "content": []any{map[string]any{"type": "text", "text": "Tässä ovat tulokset."}}})
	return writeRows(path, rows)
}
