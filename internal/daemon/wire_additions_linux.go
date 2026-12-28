//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"net/http"
)

// wireAdditionsHeader tells the daemon that the browser validates the current
// closed v1 schemas and accepts the additive fields added since v0.1.26. A
// browser left open across the upgrade sends no header and receives the older
// shape, so its closed schemas keep accepting history, events, rest and worker
// replies.
const wireAdditionsHeader = "X-Open-Habitat-Wire-Additions"

func wantsWireAdditions(r *http.Request) bool {
	return r.Header.Get(wireAdditionsHeader) == "1"
}

// legacyRemovedKeys are additive object members absent from the v0.1.26
// closed schemas. They are stripped only for a request without the opt-in.
var legacyRemovedKeys = []string{
	"ai_rule", "question_moved", "runs_moved", "wakes_itself", "old_waits",
	"predecessor_run_id", "successor_run_id", "landed_method", "handoff_message",
	"fallback_model", "fallback_reason", "fallback_thinking", "thinking",
	"open_ask",
}

// projectLegacyWire returns the same JSON with post-v0.1.26 additions removed
// or mapped to a value the v0.1.26 schemas know.
func projectLegacyWire(b []byte) []byte {
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.UseNumber()
	var value any
	if dec.Decode(&value) != nil {
		return b
	}
	legacyWireValue(value, "")
	out, err := json.Marshal(value)
	if err != nil {
		return b
	}
	return out
}

func legacyWireValue(v any, parent string) {
	switch x := v.(type) {
	case map[string]any:
		for _, key := range legacyRemovedKeys {
			delete(x, key)
		}
		if x["entry_type"] == "question_moved" {
			delete(x, "entry_type")
		}
		if _, hasRunID := x["run_id"]; hasRunID {
			_, hasSourceBranch := x["source_branch"]
			_, hasWorktree := x["worktree"]
			_, hasStatus := x["status"]
			switch {
			case hasSourceBranch || hasWorktree && !hasStatus:
				// A spinoffs row: the older schema knows neither the new
				// status word nor the handed-over state.
				delete(x, "status")
				if x["state"] == "handed_over" {
					x["state"] = "waiting_parent"
				}
			case parent == "spinoff" || hasStatus:
				// A process-event spinoff row.
				if x["status"] == "handed-over" {
					x["status"] = "done"
				}
				if x["state"] == "handed_over" {
					x["state"] = "waiting_parent"
				}
			default:
				// A rest report run.
				if x["state"] == "handed_over" {
					x["state"] = "awaiting"
				}
			}
		}
		for key, child := range x {
			legacyWireValue(child, key)
		}
	case []any:
		for _, child := range x {
			legacyWireValue(child, parent)
		}
	}
}
