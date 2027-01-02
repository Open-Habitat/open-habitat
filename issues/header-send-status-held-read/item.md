---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: untriaged
priority: normal
provenance: agent
source_ref: taskfleet:01mb9kqxdqnmhzd786j8nxqhnj/gate-test:header-send-status-held-read
originating_run: 01mb9kqxdqnmhzd786j8nxqhnj
originating_run_kind: spinoff
---

# Make the stale header-status test independent of send-read ordering

## Description

## Observed

The v0.8.0 clean gate at `c1be3966b` had one failure: Chromium `web/tests/header-send-status.spec.ts:250`, “a pre-send read that arrives after working cannot bring back the wait.” Its first assertion timed out at line 273, before the held response had been released: the header still showed “Sort the tiles,” even though the transcript already had Pi's interim reply. The original, unmodified test then passed 24/24 in isolation with the gate's reply seed `82719c76012a18f8`.

On the held gate VM, at the same commit and with the same seed, a focused probe logged browser request initiators, response states and header frames without adding a hold or changing the app. It reproduced the same first-assertion timeout under shared browser load. For example, repeat 4 (elapsed ms):

| ms | Observation |
|---:|---|
| 32 | Test has captured and is holding the first GET status response, `idle`, before it clicks Send |
| 221–272 | POST send succeeds; command notification starts an independent status lookup |
| 578 | The independent lookup reports `pending`, `run_active=true`, not accepted yet |
| 5357 | Same five-second header assertion times out, with the old process still shown |
| 5365–5376 | Probe releases the original idle response; the active view's queued GET starts 11 ms later |
| 5500 | New lookup reported `accepted` and active; the header is working |

The active view's refresh queues behind its own in-flight read (`useConversation.ts`, `pending`/`queuedRefresh`). The separate notification lookup can win the race or catch only admission pending; this header deliberately renders that pending acknowledgement as idle while preserving the previous wait. No post-send request consumed `times: 1`. The frame check still observed one transition, `process → working`, with no return to the wait. The original gate case timed out *before* testing whether a late old answer can undo working.

## Expected

Make the ordering deterministic in the test. Show that the browser has actually consumed a known accepted/active status while the pre-send response is still held (for example, control the separate post-send status route rather than relying on timing around admission). Then release and observe the old response, retaining the assertions for no return to the wait and no header or transcript movement. Do not mask the fixture's deadlock with a longer assertion timeout.
