---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-personal
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-schedules']
lane: site-rules
---

# Explain paused capabilities in personal Settings and omit them from new choices

## Description

A missing account looks deleted, but offering an unusable connection wastes a sign-in. Complete the cross-feature personal experience from round 2 Toimijoittain using effective facts, not administrator metadata. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Use production personal settings cards with a concise site-limit summary, inline reason, allowed level changes and removal. Keep paused accounts, machine grant removal commands and schedules discoverable. Hide unavailable connect actions, onboarding offers, model choices and launch affordances.
- [ ] Explain capability_off in the conversation for tool-only operations and stale clients, with an allowed next action when possible. Distinguish missing setup, site limits and personal opt-out. Expose no names, counts or other people’s usage.
- [ ] Exercise live disable, reload, removal and restoration end to end with synthetic admin and ordinary sessions. Cover each class, partial ceilings and no options, both languages, narrow screens, keyboard and Explain mode.

## Comments

### 2026-12-24T03:20:31Z · @audit

c9ec8351d, 9dec28fe7 and 5b57f2fd2 show paused AI, mail and sharing. Coverage is not yet cross-feature. Complete personal explanations and filtered choices for remaining ceilings and launchers, including stale tool refusals. Verify disable, removal and restore without disclosing administrator data.
