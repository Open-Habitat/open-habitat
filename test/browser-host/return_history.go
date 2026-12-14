//go:build linux

package main

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
)

// The newest window hits the native entry cap before the message cap. Its
// oldest entry is the return checkpoint; the matching calls are one page back.
func seedRegroupedReturn(path, cwd string, returned bool) error {
	f, err := os.OpenFile(path, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer f.Close()
	enc := json.NewEncoder(f)
	if err := enc.Encode(map[string]any{"type": "session", "version": 3, "id": "11111111-1111-4111-8111-111111111111", "cwd": cwd}); err != nil {
		return err
	}
	var parent any
	write := func(id string, row map[string]any) error {
		row["id"], row["parentId"] = id, parent
		err := enc.Encode(row)
		parent = id
		return err
	}
	call := func(id string) map[string]any {
		return map[string]any{"type": "toolCall", "id": id, "name": "bash", "arguments": map[string]any{"command": "echo synthetic"}}
	}
	result := func(id, text string) error {
		return write("result-"+id, message("toolResult", []any{map[string]any{"type": "text", "text": text}}, map[string]any{"toolCallId": id, "toolName": "bash"}))
	}
	for i := 0; i < 10; i++ {
		if err := write(fmt.Sprintf("older-%d", i), message("user", strings.Repeat("Older synthetic history. ", 40), nil)); err != nil {
			return err
		}
	}
	if err := write("return-call", message("assistant", []any{call("checkpoint"), call("first"), call("second")}, nil)); err != nil {
		return err
	}
	if err := result("checkpoint", "Synthetic checkpoint result"); err != nil || !returned {
		return err
	}
	if err := result("first", "First synthetic orphan"); err != nil {
		return err
	}
	if err := write("interleaved", message("user", "Unrelated synthetic message.\n\n"+strings.Repeat("A separate paragraph.\n\n", 48), nil)); err != nil {
		return err
	}
	if err := result("second", "Second synthetic orphan"); err != nil {
		return err
	}
	for i := 0; i < 497; i++ {
		id := fmt.Sprintf("filler-%d", i)
		if err := write(id, message("assistant", []any{call(id)}, nil)); err != nil {
			return err
		}
		if err := result(id, "Synthetic filler result"); err != nil {
			return err
		}
	}
	tail := "Synthetic tail reply.\n\n" + strings.Repeat("Another synthetic paragraph.\n\n", 24)
	if err := write("reply", message("assistant", []any{map[string]any{"type": "text", "text": tail}}, nil)); err != nil {
		return err
	}
	return write("last", message("user", "Synthetic last message.", nil))
}
