---
created: 2026-12-13
updated: 2026-12-16
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: synthetic browser baseline check
source_ref: taskfleet:01m9q0pe3pny9zzewa8j75eyfn/browser-baseline:latest-action-expanded-output
originating_run: 01m9q0pe3pny9zzewa8j75eyfn
originating_run_kind: spinoff
closed: 2026-12-16
---

# Jump to latest is missing after expanding conversation tool output in the browser fixture

## Description

The browser case `latest action follows expanded output` timed out waiting for `jump-latest` both in a two-spec run and when run alone on `main` with the same reply jitter. It uses synthetic conversation output; no installation data was involved.

The case opens a conversation that produced a long tool result, reloads it, expands the Bash row and its output, and scrolls the conversation away from its latest reply. It expects the jump-to-latest action to appear. Playwright found no matching element for five seconds. If the behavior is in the UI rather than the test's scroll timing, the person loses the shortcut back to the latest reply while reading expanded output. Verify the scroll and follow state before deciding whether to fix the product or the fixture.

Focused reproduction:

```sh
OH_BROWSER_WORKERS=2 OH_REPLY_SEED=9ff048c90d483690 OH_REPLY_DELAY_MS=60 \
  ./scripts/test-focused.sh --area browser --spec browser-conversation.spec.ts \
  --tag 'latest action follows expanded output'
```

## Triage analysis

**Verdict: fixture precondition bug, already fixed; recommend closing. Severity: low (test reliability only).** A person who reloads before the reply has counted as read can reach the same unread state, but still has a downward shortcut: the conversation shows **Next unread** instead of **Jump to latest**. No loss of navigation was demonstrated.

**Affected area and cause.** The case in `web/tests/browser-conversation.spec.ts` reloaded as soon as the reply appeared. Appearing is not the same as being read: `web/src/app/useNewSinceAway.ts` requires the row end to remain in view briefly. After expansion and scrolling up, the unread reply was below the viewport. The timeline in `web/src/components/Conversation.tsx` gives the unread action precedence over the generic latest action, so waiting for `jump-latest` in that state tested the wrong control, not a failure to leave follow mode. The later change `ec0b97d07` limits that precedence to unread rows below the viewport; it is not needed to explain or fix this fixture failure.

**Reproduction.** With the reported seed and 60 ms maximum reply jitter, synthetic Chromium reproduced the timeout in all three repetitions at `c843170d6`, immediately before the fixture fix. All three failure snapshots showed one unread reply and the unread jump. Applying only the fixture wait from `0bd593382` to that revision made all three repetitions pass without changing the product code or scroll gesture. The current checkout also passed the focused run and all three repetitions.

**Minimum remedy.** Keep the existing wait from `0bd593382`: let the reply count as read at the end before expanding the output and scrolling away. Keep asserting `jump-latest` for that scenario; accepting either button would stop the case from checking ordinary return-to-latest behavior. No product change is needed for this report.
