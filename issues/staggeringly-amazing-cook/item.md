---
created: 2026-12-01
updated: 2026-12-04
type: bug
status: cannot-reproduce
priority: normal
provenance: other
provenance_detail: v0.1.10 clean gate failure
source_ref: taskfleet:01m8r8a6dq2crj03bgqdznt3fp/gate-finding:next-waiting-row-344
originating_run: 01m8r8a6dq2crj03bgqdznt3fp
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 15
preparation: ready
closed: 2026-12-04
---

# next-waiting-row: a released turn still shows Stop 30 s later under a loaded gate

## Description

# next-waiting-row: a turn released from its hold is still shown working 30 s later

`web/tests/next-waiting-row.spec.ts`, case "@next-waiting-row question, failed
send and archive close the window", failed once in a full clean gate (ordinary
suite with six workers, lab suite alongside, `OH_REPLY_DELAY_MS=0`):

```
await page.request.get("/fixture/scenario?value=ready");
await expect(page.getByTestId("composer-stop")).toHaveCount(0, { timeout: 30000 });
-> Received: 1 (63 polls over 30 s)
```

At that point the conversation's turn is held in the fake Pi's
`pi-visual-hold` loop with one accepted steer ("queued") waiting and one
refused steer ("fails", 409 from a route). Switching the scenario to `ready`
should end the hold within 50 ms; the fake Pi then runs the queued steer as a
200 ms turn and emits `agent_settled`, and the page should drop Stop.

## Why it is not fixed

It does not reproduce. The same case ran 30 times green on a developer host:
12 repeats with four workers and no reply jitter, 18 repeats with six workers
and 250 ms reply jitter. The gate kept only the Playwright JSON for the
failure; its `error-context.md` (page snapshot) and the synthetic host's logs
stayed on the gate VM, so nothing shows whether the host never settled the
turn or the page missed the settlement.

Candidate windows, none shown:

- the page missed `agent_settled` on the event stream while loaded (the
  status route the spec rewrote earlier was unrouted just before), and no
  later event or read corrected the working state; that would be a product
  defect, since a missed settlement must not leave Stop on screen forever;
- the "fails" send's steer request left the page after `unrouteAll`, so it
  was accepted instead of refused and extended the turn (a test ordering
  defect; `send()` does not wait for the request).

## What would settle it

Keep the failing case's `error-context.md` and the worker host log in the gate
evidence, or run `scripts/browser-stress.sh @next-waiting-row` until it
reproduces. If the page missed the settlement, the fix is in the product's
reconciliation; if the steer overtook `unrouteAll`, the spec should wait for
the refused steer response before unrouting.

## Comments

### 2026-12-01T21:55:11Z · @agent

v0.1.11 release gate on e1593f85e (run 01m8sq9jf84hsdf3n3xbtht778): a different test in the same spec failed, next-waiting-row.spec.ts:217 '@rail-keyboard composer shortcuts traverse all visible sections and Shift cycles waiting conversations'. Full suite: quiet row agent-item-… never appeared in rail-quiet within 30 s (line 242). On the idle held VM it is flaky in isolation too: 1/3 single runs, 2/6 with --repeat-each=6 --workers=1 (failure: rail-yours had 3 agent-links, expected 2, line 251), and still 1/6 with b7d2d2ff6 (outage notices) reverted, so it is not that change. The spec assumes a fixed section membership while earlier conversations in the same test are still settling between sections; the expectation races the rail's section moves. Needs the same test-side fix family as :344 (wait on the conversation's state before counting rows).

## Decisions

### 2026-12-04T07:50:32Z · @jari

(via conductor) Maintainer 4.12.2026: closed as cannot-reproduce. Earlier investigations did not reproduce it (result.md). Reopen when a release gate fails on it again with a log.
