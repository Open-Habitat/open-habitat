---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Synthetic Playwright repeat
source_ref: taskfleet:01mavv7y45e2xzdy52c1kdfg4w/browser:reader-scroll-jump-latest-repeat
originating_run: 01mavv7y45e2xzdy52c1kdfg4w
originating_run_kind: spinoff
---

# Reader-scroll browser case intermittently misses Jump to latest

## Description

The synthetic Chromium case “only reader scroll suspends following and returning to end resumes it” in `web/tests/browser-conversation.spec.ts` failed once in a three-repeat run against the new-shell integration. The previous two repeats passed. After the test moved the scroll container to the top with a synthetic upward wheel event, `jump-latest` never appeared within five seconds. The failure snapshot showed the expected saved user prompt and reply.

To investigate, repeat that case with reply jitter (`OH_REPLY_DELAY_MS=60`, observed failing seed `53120a0380f6cd85`) and compare with trusted pointer scrolling after the browser, not just the host status endpoint, shows the saved conversation. The case synchronizes against native history on the host before injecting its scroll fixture. We have not established whether the browser failed to leave follow mode or the synthetic wheel/scroll setup raced with mounting it. Keep the scroll and return assertions in either case.
