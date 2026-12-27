---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed while running host-backed browser checks with reply jitter
source_ref: taskfleet:01matnhj2fp6691z6eerp4rbg2/browser-check:first-message-lost-reply-restart-duplicate
originating_run: 01matnhj2fp6691z6eerp4rbg2
originating_run_kind: spinoff
closed: 2026-12-27
closed_by: conductor
---

# The first message can appear twice in the lost-reply restart test

## Description

If the host admitted a conversation's first message but the browser never received the reply, reopening the conversation after a restart should show that message once. A synthetic browser run found two native history rows with the same first message despite observing just one send request.

To exercise the path in the synthetic browser host:

```sh
OH_BROWSER_WORKERS=1 OH_REPLY_DELAY_MS=60 OH_REPLY_SEED=c90063c63a6e3a40 \
  ./scripts/test-focused.sh --area browser --spec first-message-close.spec.ts \
  --tag 'not duplicated after tab close'
```

The case holds the admitted send reply, closes the tab, restarts the daemon twice, and reopens the conversation. Observed outcomes with this seed: one run found two rows where one was expected (`historyCount`); two other runs stopped before reopening because a receipt still answered 200 where the test expected 404. One of those two reproduced on the bundle without the composer input-capture fix. The complete spec passed without reply jitter.

Follow the send and receipt across restarts to establish which results reflect the fixture and whether the duplicate reaches an ordinary installation. No duplicate has been observed on an installation in this investigation.

## Resolution

### 2026-12-27T03:06:17Z · @conductor

The second send was the fixture's: it answered the route with a request of its own and left the page's keepalive request paused, which closing the tab let go. The case now holds only the reply; three seeded runs and the whole spec pass.
