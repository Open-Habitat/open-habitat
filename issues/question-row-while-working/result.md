# A waiting question does not hold the row during the person's own turn

## What changed

- The snapshot now says, per open question, when it was opened before the person's own message that began the running turn (`open_questions[].before_turn`, computed in the daemon from the active native branch). The snapshot did not already carry the turn's start or origin for questions; only process waits had `before_turn`.
- `before_turn` is sent only when the snapshot request carries `X-Open-Habitat-Question-Before-Turn: 1`; both the daemon and gateway add `Vary: X-Open-Habitat-Question-Before-Turn`, and the gateway forwards the header only as `1`. A browser built against the v0.1.26 closed snapshot schema sends no header and keeps receiving the older shape. The current browser sends the header with its snapshot reads.
- `TestSnapshotQuestionBeforeTurnNeedsOptIn` failed before the opt-in gate (the legacy snapshot carried `before_turn: true`) and passes now: the legacy snapshot omits it and the opted-in snapshot carries it; the gateway test proves forwarding only for `= 1` and the `Vary` header.
- The branch scan records whether the active turn began with the person's own native user message, not another agent's or a scheduled run's block, another participant's message, a wake or a catch-up. A finished answer or stop clears it. Only while that personal turn is running does the snapshot mark the older questions.
- `railNow` lets a marked question stay open above the field and in `open_questions` without holding the row in Your turn; a question asked during the turn is not marked and raises the row at once. The row, phone list, workspace counts, hint and navigation badge all come from the same projection.
- An open question keeps its sound key while it is lowered in Running, and the attention sound keeps keys of Running rows too, so returning to Your turn when the turn ends does not replay a new sound.

- `railNow` trusts a newer conversation status that reports the turn ended: when the snapshot still carries `before_turn: true` but `turnStatus.run_active` is false, the waiting question holds the row in Your turn again instead of leaving it in Quiet. `Test railNow` case `returns a lowered question to Your turn when a newer status ended the turn` failed before the fix (Yours was empty) and passes now.

## Proof

- Web: `web/src/app/railNow.test.ts` covers the lowered question, return to Your turn with the same ready key, a newer status ending the turn, a new question during the turn, a wake/worker turn, Ei nyt, a blocking Pi question and a queued/refused message. `web/src/app/attentionSound.test.tsx` covers the retained key across the lowered interval. I saw the new railNow case fail before the filter (Yours was returned instead of Running) and the newer-status case fail before the runActive check (Yours was empty).
- Go: `TestBranchScanKnowsWhoseTurnIsRunning` and `TestOpenQuestionsOpenedBeforeThePersonsTurnAreMarked` cover the branch origins and snapshot condition; the full `./scripts/test-focused.sh --area go --go-package ./internal/daemon` package passed under `umask 077`.
- Focused checks: `./scripts/test-focused.sh --area web` (336 files, 2,979 tests on the final branch, biome and tsc) and `--area contracts` (146 schemas, 236 fixtures) passed under `umask 077`.

## Limits

- Browser specs were not run specifically for this change (no browser spec was touched); the phone list and sound are covered through the shared rail projection and unit tests. The status-mark browser specs were run for the second issue on the same branch.

## Decisions for later review

- **Per-question `before_turn` fact instead of an agent-level turn start timestamp.** Alternative: expose `turn_started_at` and compare in the browser. Why: matches `waiting_on[].before_turn`, keeps the "whose turn" branch-scan judgment in the daemon and survives a snapshot read without browser clock parsing; it is absent when the turn is not the person's or no longer running.
- **Keep the open-question ready key during the lowered interval.** Alternative: remember it in the sound hook or suppress all question sounds on return. Why: the key stays stable while the same questions remain, so a newly asked question still raises (and a new open-question key after closure can sound later) without a special case in the hook's history.
