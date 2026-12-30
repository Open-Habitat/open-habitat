---
created: 2026-12-30
updated: 2026-12-30
type: bug
reporter: jari
status: in-progress
priority: normal
preparation: ready
lane: unlaned
---

# An opened conversation can keep an empty gap above a reply

## Description

Opening a saved conversation can leave about 30 px of empty space between the work row and the reply under it, and the space stays. The reading anchor put it there (`--ah-reading-inline-space: 30.39px` on `.ah-turn-reply`): it compensates for the work row above shrinking while the page settles, although nobody had begun to read on the newly opened page.

`turn-work-row.spec.ts`, "direct replies have card spacing in live and saved turns", sees it on its second, freshly opened page (`withinTurn` 33.4 instead of 3). With `OH_REPLY_DELAY_MS=60`, six workers and twelve repeats per width it failed 3 of 24 at v0.4.0 (`15a8e6cf2`), 13 of 24 at `f8c74bff4` and 9 of 24 at `dc1553652`; in whole suites it is rare. The gap is unchanged after four seconds.

## Acceptance Criteria

- [ ] A newly opened conversation settles with ordinary spacing between the work row and its reply, whatever order the replies arrive in
- [ ] A person who is reading still keeps the reading place when work above collapses; space reserved for that goes away without a visible jump once it is not needed
- [ ] The existing case passes twelve repeats per width with reply jitter
