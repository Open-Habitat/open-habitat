---
created: 2026-12-13
updated: 2026-12-13
type: improvement
reporter: conductor
status: open
priority: normal
related: ['@tool-card-elapsed-time']
lane: unlaned
preparation: ready
---

# A live work line under the turn's status row

## Description

Implementation of the accepted output-line prototype (`tool-card-elapsed-time`, round 2 `design-system/prototypes/rounds/2026-12-13-tyokortin-tuloste-2`, direction **1 · Viimeisin**; the round's notes and `issues/tool-card-elapsed-time/result.md` are the specification). During a turn, one fixed-height line sits under the work section's status row, the same whether the work is hidden or shown: the freshest thing (the sentence of thinking being written, a starting call's `$ command`, or the latest output line of the call). Output lines are truncated from the start (as in direction 3) so a progress percentage or a test line's end stays visible; thinking is truncated from the end. After 5 s without output the right edge says "ei tulostetta 0:35". A new phase reaches the line only after 0.8 s, and the status row's "Ajaa bash" gets the same delay, so a fast call never flashes. The line leaves when the turn completes, at the same moment as the status row. Hidden thinking shows only "Ajattelee…". No new contract or daemon state.

## Decisions

### 2026-12-13T07:11:23Z · @jari

(via conductor) 13.12.2026: output-line round 2: direction 1 Viimeisin chosen, with the start-truncation of output from direction 3; the line disappears when the turn completes.
