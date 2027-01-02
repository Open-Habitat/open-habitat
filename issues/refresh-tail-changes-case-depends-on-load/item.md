---
created: 2026-12-30
updated: 2027-01-02
type: bug
status: fixed
priority: normal
preparation: ready
lane: unlaned
closed: 2027-01-02
commits:
- hash: be379d4bb
  summary: 'test(web): control the refresh tail opening budget'
---

# The refresh tail case depends on how fast replies arrive

## Description

`turn-changes.spec.ts`, "a refresh first shows the formatted tail with its Changes row", was the only red of 1,660 in a whole ordinary Chromium run at `2f29a88ad`: the first paint of the tail had `changes: false`. Focused: 16 of 16 passed without reply jitter, 15 of 16 with `OH_REPLY_DELAY_MS=60` and four workers.

The page waits for the Changes row only for a bounded time, so a late reply legitimately paints the tail first (see `late-changes-move-reload-tail`). The case holds its own replies for 10 to 15 ms but not the other reads, so load can push the row past that bound. Not yet confirmed from a trace.

## Acceptance Criteria

- [ ] The trace of a failing run shows which read was late, and whether the page kept to its bounded wait
- [ ] The case controls every read its assertion depends on, or a product fault is repaired; no longer timeout and no weaker assertion
- [ ] Sixteen repeats pass with 60 ms reply jitter

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by be379d4bb, which controls the refresh tail opening budget and renderer.
