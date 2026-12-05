# Settled rail placement: source trace and synthetic checks

## Examined revisions

- Release `v0.1.13`: `015cdb4ab9207fafac65503024d9a117ef844e0a`.
- Main/worktree at investigation: `5f34dfaf0b418f0ccbc40394ef45016079edd7c6`.
- Prior fix: `3c104f15d452195ecc92634bc5c3a69538090012`, already an ancestor of that release. Its accompanying analysis is in commit `20f4397305a2d39264b227fb5fb6017ce4400f91`, under the historical `issues/rail-running-shows-stopped-run/result.md` path.

`git diff v0.1.13 main -- web/src/app web/src/components/agentPresentation.ts internal/daemon` shows only an unrelated initial-route guard in `App.tsx`. In particular the rail selector, presentation predicates, conversation-store reconciliation and daemon signal derivation examined here are identical. Execution below used the main revision, not a separately booted release binary. No live conversation, history, browser profile or native process inventory was read or changed.

## What can put this row in Running

`web/src/app/WorkspaceRailView.tsx:116–124` supplies `railNow` with the conversation store's agent metadata when available, plus the Redux snapshot and daemon sessions. The conversation endpoint alone is not the complete input.

In `web/src/app/railNow.ts:96–249`:

1. `heldStatus` supplies `run_active` and command state when applicable; otherwise the agent snapshot supplies activity. The native `turn_settled` flag is not an independent rail placement input.
2. A managed live Pi **with `run_active: false`, no waits and no working workers is not live work**. An open native process by itself therefore does not explain the reported row when its idle state reaches the client.
3. `spinoffs_working > 0` is separate work evidence. `spinoffs_idle` is not; an idle worker can claim Your turn instead. A failed worker alone likewise no longer belongs in Running.
4. A sleeping crashed parent, or a sleeping parent interrupted other than by the person's request, can remain in Running with a failure mark if no personal-turn condition wins. This is separate from worker failure and requires `rest`/`interrupted_turn` evidence, absent from this report.
5. Unknown turn state on a live process can also count as live. That does not apply once the rail receives the reported explicit false activity value without an overriding cached status.

The final grouping at `railNow.ts:386–401` sends `isQuiet` rows to Quiet, then the remaining rows to Your turn when `turn` is true, otherwise Running. A fresh/read reply normally claims Your turn even with background work, unless the agent's applicable section choice suppresses that claim.

### Section intent is conditional, not a sticky Running override

`railNow.ts:158–169` only lets `agent_section.section === "running"` hold a reply while observed activity is neither waiting nor closed, or a worker is actually counted working. A settled idle row with no work does **not** stay Running merely because this stored field still says running. The daemon keeps section choices in turn marks and projects them in `internal/daemon/snapshot_linux.go:546–549`; `agent_section_linux.go:78–112` clears older choices at a new-turn boundary. Persistence after settlement is not itself a defect.

The person's `turn_mark` is a different input: raising and reply-bound Not now affect personal-turn membership. Do not repair this report by deleting marks or indiscriminately clearing section choices.

### Other process activity is independent of Taskfleet runs

`agentPresentation.ts:20–26, 71–88` treats any `waiting_on` item as work when it is a `taskfleet_wait`, or a plain process not marked `before_turn`. `internal/daemon/processes_linux.go:281–296` derives those items from native processes whose status is running and `wakes_agent` is true. `markWaitsBeforeTurn` at lines 184–193 marks a known process start earlier than the latest turn start; missing timing does not get that flag. `snapshot_linux.go:483–491, 604–605` attaches these waits to an idle controller and classifies their timing from native history.

Thus an idle parent with zero attributed Taskfleet runs can legitimately have waiting process work. With a running section choice, that can hold its reply in Running. An older non-Taskfleet service marked `before_turn`, or a non-waking process, does not independently hold it there. No process inventory was supplied for the reported occurrence, so this is a demonstrated predicate, **not an identified cause**. Do not infer a stale wait from the absence of Taskfleet runs.

### Client reconciliation is another unproven possibility

`conversationStore.ts:164–174` returns a non-invalidated cached status directly. An invalidated status is held only when its journal cursor is at least the snapshot cursor in the same daemon instance; a newer snapshot wins otherwise. `applySnapshot` replaces agent metadata and cursor (`:587–591`). `routeEvent` invalidates non-selected statuses for settlement and related events (`:1314–1340`); `reseed` also invalidates non-selected statuses (`:1521–1523`). Selected-conversation status refresh has its own consumers.

Consequently a server-side idle read does not prove that the rendered rail had an idle status, a newer snapshot, or the same activity inputs. A cached active status can keep the row working while it remains authoritative. The existing ordering tests exercise settlement/status delivery in both orders and newer-snapshot fallback. They pass here; no persistent reconciliation failure was reproduced. There is no captured client cursor/event sequence for the occurrence from which to blame event loss, a stale cache, or delivery order.

## Functional reproduction attempts

All execution used synthetic test hosts and fake Pi, not a provider or an installation. No product or permanent test edits were made.

1. `umask 077; OH_BROWSER_WORKERS=1 ./scripts/test-focused.sh --area browser --spec rail-running-after-done.spec.ts`: **1 passed** (35.1 seconds). The existing browser journey creates a conversation, sends a slow turn, sees Running while working, then sees the row leave after settlement; adding a file notice, refreshing, switching away and starting another turn do not strand it. Initial setup refused the missing Pi SDK fixture; after `npm ci --prefix internal/daemon/pi-device-test --ignore-scripts --no-audit --no-fund`, the complete retry passed. Web dependencies were installed with `npm ci --prefix web --no-audit --no-fund`.
2. A temporary `web/tests/rail-settled-triage.spec.ts`, run through the same focused wrapper: **1 passed** (20.1 seconds). Starting from the `ready` scenario after `/fixture/conversations-reset`, sign in as the synthetic person, open the ordinary workspace and create a conversation. Send a slow synthetic turn. While Stop is visible, call the existing `/fixture/agent-section?id=<synthetic-id>&section=running` seam and require HTTP 204. Require the row in Running during work. After Stop disappears, require Your turn and absence from Running, then verify the same after snapshot refresh and a full page reload. This directly tested a persisted running intent on an ordinarily settled conversation with no spawned workers. The temporary spec was removed after testing; it is not shipped.
3. `cd web && npm test -- src/app/railNow.test.ts src/components/agentPresentation.test.ts src/app/conversationStore.test.tsx`: **3 files, 118 tests passed**. Relevant cases include held-status invalidation ordering (`railNow.test.ts:175–355`), agent running choice with and without work (`:1025–1138`), working/idle/failed workers, parent interruption, and earlier-turn services.

Analysis-artifact checks: `python3 scripts/validate-project-view.py` passed (15 pages), and `git diff --check` passed. Issue frontmatter was not changed.

These are successful negative reproduction attempts, not proof that the reported occurrence did not happen. The release executable, arbitrary scheduling orders and real-provider behavior were not tested. No full gate or whole browser suite was needed for this analysis-only change.

## Next evidence and fix boundary

The report provides idle/false/settled and no attributed runs, but not the complete row inputs at the instant of placement. If it recurs, use an invented conversation to compare the rendered section before and after refresh/reload with the same snapshot's `waiting_on`, `spinoffs_working`, `spinoffs_idle`, `agent_section`, `rest`, `interrupted_turn`, `last_reply` and `turn_mark`, and the cached status's activity/cursor/staleness and snapshot cursor. Record only synthetic facts, not an installation dump.

If a stale process wait survives actual process exit, repair its inventory-to-snapshot lifecycle; if a newer settled snapshot is masked by a wrongly current cached status, repair status invalidation/cursor reconciliation. Add the precise synthetic transition at that boundary. If the remaining signal is real waking work or an interrupted parent, preserve it and clarify the observed case rather than forcing every idle conversation into Quiet. No unconditional section reset or idle-only grouping change is justified by the present evidence.
