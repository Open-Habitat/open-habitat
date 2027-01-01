---
created: 2026-12-15
updated: 2027-01-01
type: bug
status: testing
priority: normal
provenance: chat
lane: conversation-switch-visible-flash
preparation: ready
---

# Visible flicker while switching conversations

## Description

A person reports a flash while switching conversations. The recording did not show the product. Inspect intermediate browser paints during switches, distinguishing history position, blank content, loading states, panel or composer remount and unrelated latency. No specific surface or mechanism confirmed yet.

## Comments

### 2026-12-24T03:20:31Z · @audit

cb95e8700 measured the loading interval and lower transcript spacing; conversationStore.ts still distinguishes cold opens. Identify which surface flashes on a cold versus retained return, correlate it with intermediate paints, then fix and regress that transition. The recording did not establish the cause.
