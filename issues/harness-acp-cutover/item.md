---
created: 2026-12-20
updated: 2026-12-20
type: task
reporter: conductor
status: open
priority: normal
related: ['@antigravity-conversations']
preparation: ready
lane: harness-adapters
lane_seq: 3
---

# Harness conversations: move Antigravity to Taskfleet's ACP adapter

## Description

Habitat side of Taskfleet ADR 0007, item 3. Move the experimental Antigravity (ACP) conversations to Taskfleet's `conversation-acp` adapter: fence the old route, drain and prove its writer gone, import the existing conversation → native session association into a Taskfleet run, verify `session/load`, then switch. Native history stays in place; never run both writers. Retire Habitat's own ACP writer after cutover.

Keep it light: the experiment has few users, so the import only needs to keep their sessions, not a general migration framework.

Waits for Taskfleet's `conversation-acp`. Related: `antigravity-conversations`, `antigravity-sign-in-settings`.

## Acceptance Criteria

- [ ] Cutover idempotent by key; uncertain cutover leaves the binding unavailable, not duplicated.
- [ ] Signed-in replay, permissions, interruption and restart qualify before the old writer is removed.
