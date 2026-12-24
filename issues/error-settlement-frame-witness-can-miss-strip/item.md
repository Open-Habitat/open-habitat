---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: low
provenance: test
source_ref: taskfleet:01makt7dsdk22zsgqr4e64cj2m/observed:error-settlement-frame-witness-can-miss-strip
originating_run: 01makt7dsdk22zsgqr4e64cj2m
originating_run_kind: spinoff
---

# The error settlement frame test can miss the extra work strip

## Description

## Observed

On unchanged production code, the synthetic Chromium tests `@settlement-frames error` failed at both 1440 × 900 and 390 × 844 during a single-worker focused run with `OH_REPLY_DELAY_MS=0`. The assertion that at least one sampled frame contains a work strip below the reply was false. The saved frame traces show the initial 24 px work strip above the streamed reply, then the finished reply without a strip. The final frames have 49 px of retained space; this failure does not establish a regression in the reading position.

## Reproduction

Run `OH_BROWSER_WORKERS=1 OH_REPLY_DELAY_MS=0 scripts/test-focused.sh --area browser --spec next-waiting-row.spec.ts --tag '@settlement-frames error'`. This assertion depends on observing the intermediate layout in a rendered frame; scheduling may vary across machines and runs.

## Expected

The fixture should keep the intermediate error layout visible until the probe has measured it, or use another deterministic witness of that layout, so the test still proves that the following settlement does not move the sent bubble.
