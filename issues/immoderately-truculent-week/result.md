# Result

Fixed the spec, not the product. `sendSettled()` now shares setup's accepted-send
and `turn_settled.state === "settled"` waits with the keyboard case. Before
Ei nyt, that case also waits for its rail mark to show a read reply, so a
settled host response alone cannot race a stale browser snapshot.

Reviewed every send and dismissal in `next-waiting-row.spec.ts`: this is the
only Ei nyt action. The other cases deliberately keep turns active or test
arrival while another conversation is running; their sends remain asynchronous.
The existing setup calls now use the shared helper without changing their waits.

## Evidence

Base: `9a0ad2551`. Tested spec SHA-256:
`cd92e7478656a9c7b1eb033a336dfeee6b7926d528e8d9a2e5b9628076817ef7`.
All commands used `umask 077` and bounded execution.

- Controlled reproduction: temporarily restored the old quiet send, held its
  POST before dispatch, clicked Ei nyt, and released the POST only after the row
  appeared in Quiet. After the reply was rendered, the original assertion
  failed with **3 Your turn rows, expected 2**. This forces the ordering rather
  than hoping a fixed delay reproduces it. The temporary route was removed.
- `timeout 600 env OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser
  --spec next-waiting-row.spec.ts`: **5/5 passed**.
- Repeated load check: `timeout 600 env OH_BROWSER_WORKERS=2
  OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=quiet-settled python3
  scripts/browser-suite-lock.py --label 'next-waiting-row repeated CPU-load
  verification' -- bash …`, running from `web/`:
  `npx playwright test tests/next-waiting-row.spec.ts --repeat-each 3`.
  The locked shell started four `timeout 480 yes > /dev/null` CPU hogs on an
  eight-CPU host and stopped/waited on their exact PIDs on exit.
  **15/15 passed**, including three keyboard traversals, in 1.7 minutes.
- `timeout 600 ./scripts/test-focused.sh --area web`: passed static checks and
  **283 test files / 2438 tests**.
- `git diff --check`, `issuectl doctor --json`, and
  `python3 scripts/validate-project-view.py`: passed.

Evidence is outside git at
`/var/tmp/agent-keep/immoderately-truculent-week/`: `old-controlled.log`,
`old-controlled-spec.ts`, `old-controlled-results/`, `browser-initial.log`,
`browser-load.log`, and `web-fast.log`.
These are synthetic same-UID host/browser checks, not live-server or kernel
isolation evidence. No product behavior changed; no deployment or live
verification was needed. The whole browser suite and clean gate were deliberately
not run; the integrated release owns those checks.

## Review

Focused self-review of the final diff: the response waiter is installed before
send and matches this conversation, settlement precedes dismissal, and the rail
mark establishes browser consumption of the reply without matching UI wording.
No fixed sleeps, increased existing timeouts, shared-fixture changes, product
session changes, contracts, daemon state, or authorization changes. Independent
model review was not warranted for this test-only synchronization fix.

## Decisions for later review

- Reuse setup's settlement logic instead of changing product dismissal semantics:
  the controlled reproduction confirms that a new reply correctly supersedes a
  dismissal made against no reply.
- Wait for the rail's existing `read` mark in addition to host settlement rather
  than only waiting for the Ei nyt button, which is also present on an empty
  conversation. The selected conversation sees its own reply as read.
- Keep the deliberately broken ordering experiment outside the permanent suite:
  it proves the diagnosis, while the existing keyboard journey retains the
  intended behavior assertions. No parent decision was needed.
