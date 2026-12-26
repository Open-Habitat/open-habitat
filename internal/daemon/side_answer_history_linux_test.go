//go:build linux

package daemon

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func sideJSON(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}

func sideTextBlocks(text string) []map[string]any {
	if text == "" {
		return nil
	}
	return []map[string]any{{"type": "text", "text": text}}
}

func sideUserLine(id, parent, text string) string {
	return sideJSON(map[string]any{
		"type": "message", "id": id, "parentId": parent,
		"message": map[string]any{"role": "user", "content": sideTextBlocks(text)},
	})
}

func sideAssistantLine(id, parent, text, thinking string, calls ...string) string {
	blocks := []map[string]any{}
	if thinking != "" {
		blocks = append(blocks, map[string]any{"type": "thinking", "thinking": thinking})
	}
	for _, call := range calls {
		blocks = append(blocks, map[string]any{"type": "toolCall", "id": call, "name": "read", "arguments": map[string]any{"path": "file.txt"}})
	}
	if text != "" {
		blocks = append(blocks, map[string]any{"type": "text", "text": text})
	}
	stop := "stop"
	if len(calls) > 0 {
		stop = "toolUse"
	}
	return sideJSON(map[string]any{
		"type": "message", "id": id, "parentId": parent,
		"message": map[string]any{
			"role": "assistant", "content": blocks, "stopReason": stop,
			"provider": "fixture", "model": "fake", "api": "openai-completions",
			"usage": map[string]any{"input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0, "totalTokens": 0, "cost": map[string]any{"input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0, "total": 0}},
		},
	})
}

func sideToolResultLine(id, parent, callID, text string) string {
	return sideJSON(map[string]any{
		"type": "message", "id": id, "parentId": parent,
		"message": map[string]any{"role": "toolResult", "toolCallId": callID, "toolName": "read", "content": sideTextBlocks(text)},
	})
}

func writeSideHistory(t *testing.T, home string, lines []string) string {
	t.Helper()
	cwd := filepath.Join(home, "src", "proj")
	if err := os.MkdirAll(cwd, 0700); err != nil {
		t.Fatal(err)
	}
	id := "11111111-1111-4111-8111-111111111111"
	path := filepath.Join(t.TempDir(), id+".jsonl")
	header := sideJSON(map[string]any{"type": "session", "version": 3, "id": id, "timestamp": "2026-01-01T00:00:00Z", "cwd": cwd})
	if err := os.WriteFile(path, []byte(header+"\n"+strings.Join(lines, "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	return path
}

type sideCopyRow struct {
	id, role, type_ string
	raw             string
	message         map[string]any
}

func readSideCopy(t *testing.T, path string) ([]sideCopyRow, string) {
	t.Helper()
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var rows []sideCopyRow
	lines := strings.Split(strings.TrimSpace(string(raw)), "\n")
	for i, line := range lines {
		var obj struct {
			ID      string         `json:"id"`
			Type    string         `json:"type"`
			Message map[string]any `json:"message"`
		}
		if err := json.Unmarshal([]byte(line), &obj); err != nil {
			t.Fatalf("copy line %d: %v", i, err)
		}
		if i == 0 {
			if obj.Type != "session" {
				t.Fatalf("missing header: %s", line)
			}
			continue
		}
		role := ""
		if obj.Message != nil {
			role, _ = obj.Message["role"].(string)
		}
		rows = append(rows, sideCopyRow{id: obj.ID, role: role, type_: obj.Type, raw: line, message: obj.Message})
	}
	return rows, string(raw)
}

func sideCopyContentChars(t *testing.T, row sideCopyRow) int {
	t.Helper()
	if row.message == nil {
		return 0
	}
	if row.role == "assistant" {
		chars := 0
		blocks, _ := row.message["content"].([]any)
		for _, item := range blocks {
			block, _ := item.(map[string]any)
			switch block["type"] {
			case "text":
				text, _ := block["text"].(string)
				chars += len(text)
			case "thinking":
				thinking, _ := block["thinking"].(string)
				chars += len(thinking)
			case "toolCall":
				chars += len(string(sideJSON(block)))
			}
		}
		return chars
	}
	chars := 0
	switch content := row.message["content"].(type) {
	case string:
		chars = len(content)
	case []any:
		for _, item := range content {
			block, _ := item.(map[string]any)
			if text, ok := block["text"].(string); ok {
				chars += len(text)
			}
		}
	}
	return chars
}

func TestSideAnswerHistoryDropsOldThinkingAndToolOutputFirst(t *testing.T) {
	home := t.TempDir()
	lines := []string{
		sideJSON(map[string]any{"type": "message", "id": "sys", "parentId": nil, "message": map[string]any{"role": "system", "content": "PRIVATE PROJECT INSTRUCTIONS " + strings.Repeat("instruction ", 4000)}}),
	}
	parent := "sys"
	const turns = 10
	for i := 0; i < turns; i++ {
		u := "u" + string(rune('a'+i))
		call := "call" + string(rune('a'+i))
		mid := "m" + string(rune('a'+i))
		res := "r" + string(rune('a'+i))
		a := "a" + string(rune('a'+i))
		letter := string(rune('a' + i))
		lines = append(lines,
			sideUserLine(u, parent, "Question marker-"+letter+" "+strings.Repeat("q", 400)),
			sideAssistantLine(mid, u, "Working text-"+letter, "OLD-THINKING-"+letter+" "+strings.Repeat("thinking ", 1200), call),
			sideToolResultLine(res, mid, call, "TOOL-OUTPUT-"+letter+" "+strings.Repeat("output ", 10000)),
			sideAssistantLine(a, res, "Answer marker-"+letter+" "+strings.Repeat("answer ", 200), ""),
		)
		parent = a
	}
	src := writeSideHistory(t, home, lines)
	dest := filepath.Join(t.TempDir(), "copy.jsonl")
	meta, err := writeSideAnswerCopy(src, dest, "22222222-2222-4222-8222-222222222222", filepath.Join(home, "src", "proj"), os.Geteuid())
	if err != nil {
		t.Fatal(err)
	}
	if !meta.limited {
		t.Fatal("trimmed history was not marked limited")
	}
	rows, raw := readSideCopy(t, dest)
	if strings.Contains(raw, "PRIVATE PROJECT INSTRUCTIONS") || strings.Contains(raw, "instruction instruction") {
		t.Fatal("stored project instructions were copied")
	}
	if len(rows) == 0 || rows[0].role != "user" {
		t.Fatalf("copy does not begin with a turn: %+v", rows)
	}
	// Every turn's person message and finished answer survives, because old
	// tool output and thinking go first.
	for i := 0; i < turns; i++ {
		letter := string(rune('a' + i))
		if !strings.Contains(raw, "Question marker-"+letter) || !strings.Contains(raw, "Answer marker-"+letter) {
			t.Fatalf("turn %s lost its question or answer", letter)
		}
	}
	if strings.Contains(raw, "TOOL-OUTPUT-a ") || strings.Contains(raw, "OLD-THINKING-a ") {
		t.Fatal("old tool output or thinking was kept before older turns were dropped")
	}
	if !strings.Contains(raw, "TOOL-OUTPUT-j ") {
		t.Fatal("newest turn's tool output was dropped although the budget had room")
	}
	// Tool call/result pairs are complete and no result is orphaned.
	calls, results := map[string]bool{}, map[string]bool{}
	for _, row := range rows {
		if row.role == "assistant" {
			blocks, _ := row.message["content"].([]any)
			for _, item := range blocks {
				block, _ := item.(map[string]any)
				if block["type"] == "toolCall" {
					calls[block["id"].(string)] = true
				}
			}
		}
		if row.role == "toolResult" {
			results[row.message["toolCallId"].(string)] = true
		}
	}
	for id := range calls {
		if !results[id] {
			t.Fatalf("tool call %s has no result", id)
		}
	}
	for id := range results {
		if !calls[id] {
			t.Fatalf("tool result %s has no call", id)
		}
	}
	chars := 0
	for _, row := range rows {
		chars += sideCopyContentChars(t, row)
	}
	if tokens := sideCharsTokens(chars); tokens > sideAnswerHistoryTokens {
		t.Fatalf("copied context estimates %d tokens, over %d", tokens, sideAnswerHistoryTokens)
	}
}

func TestSideAnswerHistoryDropsOlderWholeTurnsWithoutPartialTurn(t *testing.T) {
	home := t.TempDir()
	var lines []string
	parent := ""
	const turns = 10
	for i := 0; i < turns; i++ {
		letter := string(rune('a' + i))
		u, a := "u"+letter, "a"+letter
		lines = append(lines,
			sideUserLine(u, parent, "OLD-TURN-"+letter+" "+strings.Repeat("u", 10000)),
			sideAssistantLine(a, u, "OLD-ANSWER-"+letter+" "+strings.Repeat("a", 10000), ""),
		)
		parent = a
	}
	src := writeSideHistory(t, home, lines)
	dest := filepath.Join(t.TempDir(), "copy.jsonl")
	meta, err := writeSideAnswerCopy(src, dest, "22222222-2222-4222-8222-222222222222", filepath.Join(home, "src", "proj"), os.Geteuid())
	if err != nil {
		t.Fatal(err)
	}
	if !meta.limited {
		t.Fatal("dropped turns were not marked limited")
	}
	rows, raw := readSideCopy(t, dest)
	if len(rows) < 2 || rows[0].role != "user" {
		t.Fatalf("copy starts inside a turn: %+v", rows)
	}
	if strings.Contains(raw, "OLD-TURN-a ") || strings.Contains(raw, "OLD-ANSWER-a ") {
		t.Fatal("oldest turn was not dropped")
	}
	if !strings.Contains(raw, "OLD-TURN-j ") || !strings.Contains(raw, "OLD-ANSWER-j ") {
		t.Fatal("newest turn was dropped")
	}
	chars := 0
	for _, row := range rows {
		chars += sideCopyContentChars(t, row)
	}
	if tokens := sideCharsTokens(chars); tokens > sideAnswerHistoryTokens {
		t.Fatalf("copied context estimates %d tokens, over %d", tokens, sideAnswerHistoryTokens)
	}
	// Each assistant row has a user message before it in the copy.
	seenUser := false
	for _, row := range rows {
		if row.role == "user" {
			seenUser = true
			continue
		}
		if !seenUser {
			t.Fatalf("assistant row %s has no turn beginning", row.id)
		}
	}
}

func TestSideAnswerHistoryKeepsLatestCompactionSummaryOnly(t *testing.T) {
	home := t.TempDir()
	lines := []string{
		sideUserLine("u1", "", "PRE-COMPACTION-OMITTED "+strings.Repeat("x", 200)),
		sideAssistantLine("a1", "u1", "pre answer", ""),
		sideUserLine("u2", "a1", "RETAINED-AFTER-COMPACTION"),
		sideAssistantLine("a2", "u2", "retained answer", ""),
		sideJSON(map[string]any{
			"type": "compaction", "id": "comp1", "parentId": "a2", "timestamp": "2026-01-01T00:01:00Z",
			"summary": "LATEST COMPACTION SUMMARY", "firstKeptEntryId": "u2", "tokensBefore": 500000,
			"systemMessage": map[string]any{"role": "system", "content": "OLD COMPACTION SYSTEM PROMPT"},
			"details":       map[string]any{"private": strings.Repeat("detail ", 100)},
		}),
		sideUserLine("u3", "comp1", "AFTER-COMPACTION"),
		sideAssistantLine("a3", "u3", "after answer", ""),
	}
	src := writeSideHistory(t, home, lines)
	dest := filepath.Join(t.TempDir(), "copy.jsonl")
	meta, err := writeSideAnswerCopy(src, dest, "22222222-2222-4222-8222-222222222222", filepath.Join(home, "src", "proj"), os.Geteuid())
	if err != nil {
		t.Fatal(err)
	}
	rows, raw := readSideCopy(t, dest)
	if strings.Contains(raw, "PRE-COMPACTION-OMITTED") {
		t.Fatal("entry before the compaction's first kept entry was copied")
	}
	if strings.Contains(raw, "OLD COMPACTION SYSTEM PROMPT") || strings.Contains(raw, "details") {
		t.Fatal("compaction's old system prompt or details were copied")
	}
	if !strings.Contains(raw, "LATEST COMPACTION SUMMARY") || !strings.Contains(raw, "RETAINED-AFTER-COMPACTION") || !strings.Contains(raw, "AFTER-COMPACTION") {
		t.Fatal("latest compaction summary or retained entries are missing")
	}
	if len(rows) < 2 || rows[0].type_ != "compaction" || rows[1].role != "user" {
		t.Fatalf("compaction is not the root before retained turns: %+v", rows)
	}
	if meta.limited {
		t.Fatal("a post-compaction context within the bound should not be marked limited")
	}
}

func TestSideAnswerCopyDropsDanglingToolCall(t *testing.T) {
	home := t.TempDir()
	lines := []string{
		sideUserLine("u1", "", "Use a tool"),
		sideAssistantLine("m1", "u1", "Trying without result", "thinking text", "missing-call"),
		sideAssistantLine("a1", "m1", "Final answer", ""),
	}
	src := writeSideHistory(t, home, lines)
	dest := filepath.Join(t.TempDir(), "copy.jsonl")
	meta, err := writeSideAnswerCopy(src, dest, "22222222-2222-4222-8222-222222222222", filepath.Join(home, "src", "proj"), os.Geteuid())
	if err != nil {
		t.Fatal(err)
	}
	_, raw := readSideCopy(t, dest)
	if strings.Contains(raw, "missing-call") {
		t.Fatal("dangling tool call was copied without its result")
	}
	if !strings.Contains(raw, "Trying without result") || !strings.Contains(raw, "Final answer") {
		t.Fatal("assistant text was lost while removing the dangling call")
	}
	if !meta.limited {
		t.Fatal("sanitizing a dangling call was not marked limited")
	}
}

func TestSideAnswerCopyKeepsContextEditsForKeptTargets(t *testing.T) {
	home := t.TempDir()
	lines := []string{
		sideUserLine("u1", "", "First question"),
		sideAssistantLine("a1", "u1", "First answer", ""),
		sideUserLine("u2", "a1", "Second question"),
		sideJSON(map[string]any{"type": "message", "id": "fail", "parentId": "u2", "message": map[string]any{
			"role": "assistant", "content": []map[string]any{{"type": "text", "text": "failed retry attempt"}}, "stopReason": "error", "provider": "fixture", "model": "fake",
		}}),
		sideJSON(map[string]any{"type": "context_edit", "id": "edit", "parentId": "fail", "targetId": "fail", "replacement": nil}),
		sideAssistantLine("a2", "edit", "Second answer", ""),
	}
	src := writeSideHistory(t, home, lines)
	dest := filepath.Join(t.TempDir(), "copy.jsonl")
	if _, err := writeSideAnswerCopy(src, dest, "22222222-2222-4222-8222-222222222222", filepath.Join(home, "src", "proj"), os.Geteuid()); err != nil {
		t.Fatal(err)
	}
	rows, raw := readSideCopy(t, dest)
	if !strings.Contains(raw, `"type":"context_edit"`) || !strings.Contains(raw, `"targetId":"fail"`) {
		t.Fatal("context edit on a kept entry was dropped")
	}
	if len(rows) < 2 || rows[0].role != "user" || rows[len(rows)-1].type_ != "context_edit" {
		t.Fatalf("context edit is not preserved after kept entries: %+v", rows)
	}
}

func TestSideAnswerPromptTellsRunWhenHistoryWasLeftOut(t *testing.T) {
	short := sideAnswerPrompt("What happened?", false)
	if strings.Contains(short, sideAnswerOmittedNote) {
		t.Fatal("short conversation prompt claims history was left out")
	}
	limited := sideAnswerPrompt("What happened?", true)
	if !strings.Contains(limited, sideAnswerOmittedNote) || !strings.HasSuffix(limited, "What happened?") {
		t.Fatalf("limited prompt does not tell the run and keep the question: %q", limited)
	}
}
