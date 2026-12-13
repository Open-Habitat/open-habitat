---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: observed while verifying release browser-gate fixes
source_ref: taskfleet:01m9q3mqwskqhmftz25294bpap/observed:snapshot-transport-retry-pending
originating_run: 01m9q3mqwskqhmftz25294bpap
originating_run_kind: spinoff
---

# Snapshot transport retry case can wait on a pending retry button until timeout

## Description

`browser-conversation.spec.ts` › `@browser-conversation snapshot transport failure leaves editor mounted and retry works` fails intermittently on main (aa22e1166), with no local changes: 1 of 10 runs (`--repeat-each 10 --workers 2`, `OH_REPLY_DELAY_MS=60`). In a 140-case focused run with two workers it failed once as well.

Failure: after the test unroutes the failing `/api/v1/events*` and `/api/v1/snapshot` handlers, `getByTestId('connection-retry')` stays `aria-disabled="true"` / `data-pending="true"` until the 30 s test timeout. The element is then detached and re-rendered, and the click never lands. The retry control apparently stays pending on an in-flight attempt that began while the routes still failed, so the retry this case covers is not offered to the person within the timeout.

Not yet diagnosed whether the product (a pending retry that never settles after a transport failure) or the test (it clicks before the in-flight attempt has settled) is at fault. A full gate can fail on it at random.

Reproduce: `OH_REPLY_DELAY_MS=60 npx playwright test tests/browser-conversation.spec.ts --grep 'snapshot transport failure leaves editor mounted' --repeat-each 10 --workers 2` under `scripts/browser-suite-lock.py`.
