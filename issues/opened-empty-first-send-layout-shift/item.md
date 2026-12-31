---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: testing
priority: normal
provenance: browser-test
source_ref: taskfleet:01mb54ndymf6kp8ra63gwyjx92/browser-finding:opened-empty-first-send-layout-shift
originating_run: 01mb54ndymf6kp8ra63gwyjx92
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# First send in an already opened empty conversation can shift the layout

## Description

On a narrow screen, the first send in an already opened but empty conversation can shift the reading area and the composer stack. This is the ready-conversation send path, not the draft-to-new-conversation handoff. The first message still arrives only once.

## Reproduction

Run `lab-first-message-flicker.spec.ts` with `--grep '390 opened'` repeatedly in Chromium, using `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250` and normal assertion limits. Inspect `measurement.json` even if the later screenshot reaches the case timeout. The pre-change synthetic build at `ae32d210a` recorded a total shift of 0.143 against the existing 0.05 budget (seed `24e901c986eb3d47`), with the composer stack briefly moving 142 CSS px. Other runs can pass. On another run at ordinary jitter, the same case recorded 0.718 total shift and the stack moved 41 CSS px as the conversation appeared. The matching workspace-picker draft cases are separate.

## Expected

Sending in an already opened conversation leaves the input controls anchored and the reading area does not flash to a different position. Keep the existing layout-shift budget while identifying why late layout changes reach this path.
