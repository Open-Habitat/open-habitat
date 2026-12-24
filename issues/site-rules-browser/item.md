---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-browser
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-cloud']
lane: site-rules
---

# Control the managed browser and read_page independently for running agents

## Description

The signed-in server browser and the isolated page reader serve different needs. Add server_browser (full by default, nosave, off) and read_page (on by default). See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Check panel, stream and agent control paths. On mode change stop the managed instance and close streams; never erase the normal profile. Nosave uses a disposable profile per session, including after a crash. Off prevents restart.
- [ ] At runtime/core/page-reader-loader.mjs gate each registered read_page execution on current daemon policy before network or browser work, including recap and already-running agents. Return a localized tool refusal, not an empty page. Keep Brave independent.
- [ ] Test all combinations, live policy changes, retained normal login data, failed fact reads and recovery. Verify a denied call launches nothing and reopening nosave does not reuse a session.
