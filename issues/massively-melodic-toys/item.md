---
created: 2026-12-01
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: ai-review
source_ref: taskfleet:01m8r6f3h0s3ed2h3nxq5e5h6k/review-finding:sha1:512ea2fc74aba3c368fd5b388c266506f73fde52
review_source: ai-review
originating_run: 01m8r6f3h0s3ed2h3nxq5e5h6k
originating_run_kind: spinoff
review_target: b853f7103..b0f29d937
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_severity: should-fix
review_confidence: high
labels:
- ai-review-model:gpt-6-astra
- ai-review-model:claude-fable-5-2
lane: schedule-change-line
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Scheduled runs: Habitat's change line should not depend on the agent's printed command output

## Description

## Problem

Habitat's line under an agent's reply that made, changed, paused, resumed or deleted a scheduled run ("Agentti loi ajastuksen …" with *Avaa ajastus*, *Keskeytä*, *Poista…*) is projected only from the agent's bash tool result: `scheduleChangeResult` in `internal/daemon/schedule_history_linux.go` recognises the printed JSON envelope of `open-habitat agent schedule create|update|delete --json`. The schedule mutations themselves write nothing into the conversation's history.

## When it happens

An agent runs the command with its output redirected or reshaped, for example `open-habitat agent schedule create … --json > /dev/null`, `| jq .data.result.schedule.id`, or into a shell variable. The schedule is created, but the making conversation shows no Habitat line and no controls; a deletion likewise leaves no line.

## Impact

The scheduled-runs design relies on this line as Habitat's own visibility of agent-made schedules, which the agent cannot word away. Today an innocent pipe removes it. The Ajastukset place's *Uusi* mark and count still show a new schedule, so the schedule is not invisible, but the in-conversation record and its one-press pause/delete are lost.

## Evidence

Found in the independent review of the scheduled-runs implementation (finder and verifier both confirmed against the code): the only caller of `scheduleChangeResult` is the history projection in `history_blocks_linux.go`; `createSchedule`, `updateSchedule` and `deleteSchedule` in `schedule_runs_linux.go` only return their reply.

## Direction

Have the daemon record the change in the making conversation itself when the mutation succeeds, for example a companion-written custom message as scheduled wakes use (`oh-scheduled-wake`), and project the line from that record instead of from stdout. This adds a daemon write into the conversation's native branch and a history contract change, so it needs its own design.

## Acceptance Criteria

- [x] Successful conversation-scoped schedule mutations produce native change lines independently of printed output; replayed creates do not duplicate them.
- [x] Daemon, companion, web, contract and repeated focused browser checks cover the change; the agent guide and result describe persistence uncertainty.
