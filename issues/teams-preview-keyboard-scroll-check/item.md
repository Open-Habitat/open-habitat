---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed while checking the Teams signature prototype against the existing browser spec
source_ref: taskfleet:01mb7wpmxgc58qkxnhe72dadgw/teams-preview-keyboard-scroll
originating_run: 01mb7wpmxgc58qkxnhe72dadgw
originating_run_kind: spinoff
---

# The Teams preview keyboard check sometimes stays at the start after Home then End

## Description

Run `OH_BROWSER_WORKERS=1 bash scripts/test-focused.sh --area browser --spec permission-question.spec.ts` with the Pi fixture installed. The zh-CN case failed at the last-line assertion on the second width (900 px). The synthetic trace shows the focused preview still at the beginning. Seven cases passed. No production code had changed. The risk is a flaky gate for keyboard review of the final sentence before approval.

The spec sends Home and End back to back on a scrolled preview. A sandbox exercise of the same production preview also intermittently stayed at the beginning. Waiting for the Home scroll to finish before pressing End made that exercise reach the last line. Check whether overlapping keyboard scrolls explain the product-spec failure; distinguish an input sequencing issue from an actual loss of keyboard scrolling. Keep the final sentence visibility and decision-button assertions and prove the check repeatedly under load without extending timeouts.

## Comments

### 2027-01-01T06:22:44Z · @agent

Repeated the focused spec with one worker, OH_CPU_THROTTLE=2 and OH_REPLY_DELAY_MS=45. OH_REPLY_SEED=2461 passed all eight cases; 2462 failed the same last-line assertion for zh-TW (seven passed). In the prototype sandbox waiting for scrollend at the top before pressing End reached the bottom in both themes at five widths across three variants. That is a lead, not proof of the cause in the product spec.
