---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: normal
provenance: other
source_ref: taskfleet:01majx3vbfcava6czfhmb5v72j/finding:site-rules-spec-title-race
originating_run: 01majx3vbfcava6czfhmb5v72j
originating_run_kind: spinoff
preparation: ready
---

# The AI services rule test fails when the conversation title arrives early

## Description

## Steps

Run the whole `site-rules.spec.ts` a few times with two browser workers.

## Observed

The case "AI services: a paused subscription stays, its next turn is refused, and lifting the rule resumes it" sometimes fails with a strict mode violation on `getByText("First question", { exact: true })`. The conversation takes its title from the first message, so the same words soon stand in the rail and the header too. The assertion passes only when it looks before the title arrives. It failed in one of three whole runs of the spec.

## Done when

- The case looks for the message in the conversation itself, for example inside `user-content`, and passes repeated runs of the whole spec.
