//go:build linux

package daemon

import (
	"encoding/json"
	"time"

	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// scheduledRunFact is history.schema.json#/$defs/scheduledRun: the first
// message of a scheduled run's conversation, from the block the daemon
// wrote. The view draws Habitat's line (which schedule, which run, late or
// not, the previous run) and the prompt as the Ajastin's message.
type scheduledRunFact struct {
	ScheduleID string                `json:"schedule_id"`
	Name       string                `json:"name"`
	Run        int                   `json:"run"`
	DueAt      string                `json:"due_at"`
	StartedAt  string                `json:"started_at"`
	Trigger    string                `json:"trigger"`
	Previous   *scheduledRunPrevious `json:"previous,omitempty"`
}

type scheduledRunPrevious struct {
	AgentID string `json:"agent_id"`
	State   string `json:"state"`
	DueAt   string `json:"due_at"`
}

// receivedScheduledRun recognises a person-role message that begins with
// the scheduled-run block.
func receivedScheduledRun(message json.RawMessage) (*scheduledRunFact, bool) {
	var m struct {
		Role    string          `json:"role"`
		Content json.RawMessage `json:"content"`
	}
	if json.Unmarshal(message, &m) != nil || m.Role != "user" {
		return nil, false
	}
	var text string
	if json.Unmarshal(m.Content, &text) != nil {
		var blocks []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		}
		if json.Unmarshal(m.Content, &blocks) != nil || len(blocks) == 0 || blocks[0].Type != "text" {
			return nil, false
		}
		text = blocks[0].Text
	}
	run, _, ok := scheduleblock.Parse(text)
	if !ok {
		return nil, false
	}
	fact := &scheduledRunFact{ScheduleID: run.ScheduleID, Name: run.Name, Run: run.N, DueAt: run.DueAt.UTC().Format(time.RFC3339), StartedAt: run.StartedAt.UTC().Format(time.RFC3339), Trigger: run.Trigger}
	if p := run.Previous; p != nil {
		fact.Previous = &scheduledRunPrevious{AgentID: p.AgentID, State: p.State, DueAt: p.DueAt.UTC().Format(time.RFC3339)}
	}
	return fact, true
}

// scheduleChangeFact is history.schema.json#/$defs/scheduleChange: a
// schedule this conversation's agent created, changed, paused, resumed or
// deleted with `open-habitat agent schedule …`, read from the daemon's
// native conversation entry. The view draws Habitat's line under the agent's reply,
// which the agent cannot word away, with the schedule's current controls.
type scheduleChangeFact struct {
	Action      string   `json:"action"`
	ScheduleID  string   `json:"schedule_id"`
	Name        string   `json:"name"`
	WorkspaceID string   `json:"workspace_id"`
	Every       string   `json:"every"`
	On          []string `json:"on,omitempty"`
	Day         int      `json:"day,omitempty"`
	Time        string   `json:"time"`
	Zone        string   `json:"zone"`
	NextRunAt   string   `json:"next_run_at,omitempty"`
}
