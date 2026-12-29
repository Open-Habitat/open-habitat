---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: in-progress
priority: low
provenance: test
source_ref: taskfleet:01mb0h4myk3g1bbcs17fv7a9vp/lab-composer-lost-status-send-mode
originating_run: 01mb0h4myk3g1bbcs17fv7a9vp
originating_run_kind: spinoff
---

# Composer status-loss test assumes the disabled button still steers

## Description

## Description

The lab case `typing across a turn end keeps focus, selection and text` fails before it checks that Enter makes no request or that typing resumes after recovery. It simulates a lost idle status reply and looks only for a disabled steering button. When the client has already seen the end of the turn, the button is the ordinary Send button instead. It is disabled and the draft and focus have been retained, but the steering-only locator cannot find it.

This happened twice in the focused browser run and twice from clean `main` at `18fab68d3`, with no reply jitter. It makes the lab gate report a regression where the stale state is already preventing sends.

## Reproduction

```sh
OH_BROWSER_WORKERS=1 OH_REPLY_DELAY_MS=0 scripts/test-focused.sh --area browser --spec lab-composer-area.spec.ts --tag 'typing across a turn end'
```

The failure is at the assertion on `[data-mode="steer"]` after the lost-status notice. The synthetic browser still shows the unchanged draft and a disabled Send button.

## Acceptance Criteria

- [ ] The test proves the stale connection prevents sending regardless of which turn mode the disabled Send control displays.
- [ ] It still checks that Enter makes no request, typing does not move focus or selection, and normal writing continues after recovery.
