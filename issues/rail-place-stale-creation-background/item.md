---
created: 2026-12-20
updated: 2026-12-20
type: bug
status: testing
priority: high
provenance: other
source_ref: taskfleet:01maa23tqyfr31rrj8d94gpq6g/observed:rail-place-stale-creation-background
originating_run: 01maa23tqyfr31rrj8d94gpq6g
originating_run_kind: spinoff
preparation: ready
lane: rail-place-stale-creation-background
---

# Opening Resources during conversation creation can lose the return to the conversation

## Description

Start a conversation and open Resources before the browser finishes rendering the new-conversation route. If the POST finishes while Resources is open, it must stay open and closing it must return to the new conversation. The clean Chromium gate hit the ordering defect. On the same VM an instrumented synthetic replay with browser CPU throttling and response jitter failed in 3 of 5 runs: the address bar already had `?conversation=new` before the Resources click, but the history entry for Resources saved the preceding workspace route with an empty search. The overlay remained open, the conversation appeared in the rail, and its status request did not start underneath the overlay. In both passing runs the history entry saved `?conversation=new` and the status request started. Four normal-speed focused replays also passed. `usePlaceNavigation` takes the background from the last rendered location; it can be stale during a navigation transition. Preserve the active navigation when opening the overlay without discarding history state for existing nested visits; prove the order without simply waiting for the render before opening Resources.
