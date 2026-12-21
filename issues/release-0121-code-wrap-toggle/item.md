---
created: 2026-12-17
updated: 2026-12-21
type: bug
status: cannot-reproduce
priority: normal
provenance: other
provenance_detail: Clean release Chromium observation
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/code-wrap-toggle
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
closed: 2026-12-21
---

# A second code-block wrap click can leave wrapping enabled

## Description

In the clean Chromium suite the second press of a reply code block's wrap control did not turn wrapping off. `web/tests/code-block-wrap.spec.ts:119`, desktop light, failed at line 108: the second code block's button stayed `aria-pressed=true` for five seconds after `toggle.click()`, where the assertion expects `false`. The preceding full gate did not report this failure. Identify whether the control swallowed a real click or the test's timing/pointer interaction differs from a person's. Keep the two-click state and overflow assertions.

## Next step

No implementation is ready. If this recurs, retain the trace and capture the second press's event targets and geometry (see [investigation](result.md)). The conductor's triage question is whether recurrence warrants adding targeted capture to the gate; the existing failure log cannot distinguish a lost product press from an automation interaction.

## Comments

### 2026-12-21T20:40:44Z · @jari

Reopen on a second missed wrap toggle; capture click targets and geometry.
