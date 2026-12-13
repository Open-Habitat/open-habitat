---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: synthetic browser baseline check
source_ref: taskfleet:01m9q0pe3pny9zzewa8j75eyfn/browser-baseline:latest-action-expanded-output
originating_run: 01m9q0pe3pny9zzewa8j75eyfn
originating_run_kind: spinoff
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
