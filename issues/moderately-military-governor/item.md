---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed in focused synthetic Playwright checks and reproduced on main
source_ref: taskfleet:01m9q407h0km1hyes6psagfpb7/test-observation:malformed-status-problem-banner
originating_run: 01m9q407h0km1hyes6psagfpb7
originating_run_kind: spinoff
---

# Malformed-status browser case times out waiting for the problem banner

## Description

The synthetic browser case `malformed host status fails closed without rendering HTML` times out waiting for the `conversation-problem` banner. It failed with the same assertion during a header check and when run alone on unchanged `main` (`3219f7a43`). A red assertion here obscures regressions in the ordinary browser checks. The failure shows only a missing banner in this fixture run; it does not establish a product security defect.

## Reproduction

```sh
OH_BROWSER_WORKERS=1 OH_REPLY_SEED=c9804fdc30ed1e39 OH_REPLY_DELAY_MS=60 \
  ./scripts/test-focused.sh --area browser --spec browser-conversation.spec.ts \
  --tag 'malformed host status'
```

Determine whether the fixture observes the intended refresh and whether the test is asserting the right error surface, then keep the defensive behavior covered by a deterministic browser case.
