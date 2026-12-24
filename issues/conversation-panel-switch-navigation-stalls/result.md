# Investigation

The release gate saw the first desktop switch from B to A stall at the URL assertion; it had not reached any panel-restoration assertion. The frozen failure does not include the click target or intermediate history writes.

## Classification and proof

**Fixture timing: a reproducible lost pointer activation during rail refresh.** B's seeded file proves that B has rendered in the main view, not that the rail has replaced B's provisional creation row. In a local Chromium replay at 1366 px, holding the fixture's snapshot refresh until pointer-down on A reproduced the gate's five-second URL failure. Pointer-down reached A's anchor with the correct href. When the held snapshot applied, A moved 187 px up; pointer-up hit the workspaces heading and the resulting click landed on the rail container, not on a link. No history write or commit to A occurred. That replay reproduced the symptom without a stale selection overwriting the route. The gate did not retain enough evidence to identify the original interaction with the same certainty.

`web/tests/agent-views.spec.ts` now waits for B's real rail row before switching. The `rail-not-now-conversation` action appears only on that confirmed row in this fixture, not on the provisional row. Both widths still exercise real navigation and all panel-restoration assertions; no navigation or panel code changed.

Before the change, the ordinary local focus run passed at 1366 and 390 px. The separate release-environment rerun also passed the 1366 px case 20/20 with four Chromium workers alongside the Go race suite. The rerun does not establish a CPU-pressure cause or invalidate the controlled click trace. Eight exploratory desktop attempts at 4× Chromium CPU throttling with up to 200 ms host reply jitter exhausted the 30 s whole-test limit at different steps, so they do not establish the reported failure. In those attempts with a complete first activation in the trace, A committed.

After rebasing, the focused Chromium run passed the checked-in panel-memory cases at 1366 and 390 px and a temporary 1366 px replay of the held snapshot. In the replay, releasing the same refresh and waiting for the real row before clicking kept A at the same position throughout the gesture. Pointer-down, pointer-up, and click all reached A's href; history pushed and committed A, and the panel assertions passed. The uninstrumented test selection is `scripts/test-focused.sh --area browser --spec agent-views.spec.ts --tag @panel-memory`.

## Decisions for later review

- Synchronize on the fixture's observed rail state, not a sleep, longer URL timeout, second click, or direct navigation. This preserves the click and panel assertions while separating test setup from the gesture.
- Leave the issue unlaned and in `testing` for the release-gate replay. The controlled replay establishes one causal path to the reported symptom, not the exact event ordering of the original gate run.
