//go:build linux

package main

import (
	"encoding/json"
	"os"
	"strings"
)

// Imitate a correction only for the seeded lab note. Pinned-Pi tests cover
// the real companion and checkpoint; this lets a person use the production
// UI and daemon routes end to end without a subscription or a model call.
func (b *fakeBridge) reviseScheduleNote(base string, change map[string]any) map[string]any {
	reply := func(state string) map[string]any { return map[string]any{"state": state} }
	if !b.idle() {
		return reply("busy")
	}
	s := b.s
	s.appendMu.Lock()
	defer s.appendMu.Unlock()
	raw, err := os.ReadFile(s.path)
	if err != nil {
		return reply("writer_unavailable")
	}
	var last map[string]any
	for _, line := range strings.Split(string(raw), "\n") {
		var node map[string]any
		if json.Unmarshal([]byte(line), &node) == nil && node["type"] == "compaction" {
			last = node
		}
	}
	if last["id"] != base || last["summary"] != "Synthetic schedule note." {
		return reply("stale_checkpoint")
	}
	details, ok := last["details"].(map[string]any)
	if !ok {
		return reply("invalid_revision")
	}
	prior, ok := details["rows"].([]any)
	revision, revisionOK := details["revision"].(float64)
	if !ok || !revisionOK {
		return reply("invalid_revision")
	}
	rows := []any{}
	replaced := false
	for _, item := range prior {
		row, ok := item.(map[string]any)
		if !ok {
			return reply("invalid_revision")
		}
		if row["id"] == change["id"] {
			replaced = true
			if change["text"] == nil {
				continue
			}
			row["text"], row["origin"] = change["text"], "owner"
		}
		rows = append(rows, row)
	}
	if !replaced {
		return reply("invalid_revision")
	}
	details["rows"], details["revision"] = rows, revision+1
	delete(last, "id")
	s.write(last)
	return map[string]any{"state": "revised", "checkpoint": s.parent}
}
