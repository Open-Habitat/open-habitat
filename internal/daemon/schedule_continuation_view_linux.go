//go:build linux

package daemon

const scheduleContinuationHeader = "X-Open-Habitat-Schedule-Continuation"

func scheduleMemoryView(m *scheduleMemoryResult) map[string]any {
	v := map[string]any{"state": m.State}
	if m.Reason != "" {
		v["reason"] = m.Reason
	}
	if m.ShortTail {
		v["short_tail"] = true
	}
	if m.Limit != nil {
		v["limit"] = m.Limit
	}
	if m.Remedy != "" {
		v["remedy"] = m.Remedy
	}
	return v
}

// The result maps are request-local. Keep the old vocabulary even when an
// older page (or a person who has since turned the experiment off) lists a
// store that already contains continued runs.
func scheduleContinuationView(reply map[string]any, on bool) map[string]any {
	if on || reply == nil {
		return reply
	}
	delete(reply, "conversation_mode")
	delete(reply, "continued")
	delete(reply, "start_entry_key")
	delete(reply, "memory")
	if reply["state"] == "waiting" {
		reply["state"] = "running"
	}
	switch reply["reason"] {
	case "conversation_busy", "schedule_paused", "continuation_paused":
		reply["reason"] = "missed"
	case scheduleContextTooLarge:
		reply["reason"] = "start_failed"
	}
	for _, key := range []string{"schedule", "run", "last_run", "attention_run"} {
		if entry, ok := reply[key].(map[string]any); ok {
			scheduleContinuationView(entry, false)
		}
	}
	for _, key := range []string{"schedules", "runs"} {
		if entries, ok := reply[key].([]map[string]any); ok {
			for _, entry := range entries {
				scheduleContinuationView(entry, false)
			}
		}
	}
	return reply
}
