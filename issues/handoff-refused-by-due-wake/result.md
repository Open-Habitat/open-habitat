# Result: a due wake no longer refuses a handoff

Reproduced on main before the change: a pending wake whose time had passed
(and also one that had only waited for a busy turn) made `wakesCanFollow`
refuse the press with 409 `handoff_wake_pending`. On main the refusal text
already survives a hidden offer poll or a re-observation (that was fixed after
v0.1.26); what was still true is that the due wake blocked the switch and no
browser spec proved the refusal stays readable at desktop and phone width.

## What changed

- A wake is moved to the successor when its delivery never reached Pi: a
  future wake, a due unattempted wake, and a wake that only waited for a busy
  turn (`Attempts == 0`). An attempted wake stays at the source for Pi's
  native ID deduplication.
- `fireWake` records the attempt (`Attempts++`, `LastAttempt`) before the
  companion can receive the wake. Busy and not-active outcomes undo that
  attempt, so a busy wake still waits without spending retries and can move;
  a crash after the marker leaves an ambiguous wake at its source.
- A handoff holds pending unattempted wakes while starting, and a move clears
  only a busy retry delay from the source while keeping the attempt marker.
  Rescheduling and archive undo keep an attempt above zero, so an ambiguous
  wake cannot become movable again.
- The refusal card carries a stable `handoff-problem` hook, the wake refusal
  text names a delivery already begun in every shipped language, and the
  generated UI reference is refreshed.
- The browser-host fixture gained `/fixture/wake-attempted` for the refusal
  spec.

## Why it had not fired

On main a wake that comes due while the conversation is still in a turn is
recorded as a busy attempt and waits `wakeRetryEvery` (one minute); a wake
that becomes due while a handoff is starting is held until the attempt ends.
The scheduler delivers a due wake of an idle conversation. The pre-send
attempt marker now distinguishes a real attempt from a busy wait, and a
handoff can move the latter (or an unattempted due wake) to the successor.

## Tests run

- `go test -race ./internal/daemon` focused on the new and changed wake and
  handoff tests:
  `TestHandoffMovesADueUnattemptedWakeAndDeliversItOnceAtTheSuccessor`
  (never attempted and waited-for-busy), `TestHandoffDoublePressWithDueWakeMovesAndDeliversOnce`,
  `TestHandoffRecoveryFinishesMoveAndArchive` (restart), `TestWakeDeliveryIsMarkedAttemptedBeforeTheCompanionSeesIt`,
  `TestReschedulingOrRestoreKeepsAnAttemptedWakeFromMoving`,
  `TestHandoffWakeTransferKeepsOneOwnerAndOriginalTime`, existing wake tests:
  all passed. A broader focused run matching `TestWake|TestScheduledWake|TestArchiveCancelsWakes|TestHandoff|TestRestoreWakes`
  also passed.
- The full `./internal/daemon` package run with `-race` did not finish within
  800s; it stopped in the unrelated `TestSnapshotGitFactsFollowNativeInputs`.
- `npm run test --prefix web -- src/app/ConversationHandoff.test.tsx src/i18n/catalogs.test.ts`
  passed (261 tests); `npm run typecheck --prefix web`, `biome check` on the
  changed web files, and `python3 scripts/generate-ui-reference.py --check`
  passed.
- `scripts/test-focused.sh --area browser --spec conversation-handoff.spec.ts --tag "wake refusal stays readable"`
  passed at 1440 and 390 px; the existing `holds a due wake` browser case also
  passed.
- One independent Astra review through `review-quality.py` (`finder`,
  call `b0ba7e84a07d45b89d1a0bc7529817f4`). It found that archive undo and
  rescheduling erased the attempt evidence; fixed with
  `resetWakeRetry` and the regression above. Its second finding was an
  artifact of diffing against a newer main; the rebased branch deletes no
  issue files. Logged as receipt `2026-12-27-llm-review-due-wake-handoff`.

## Changelog

A conversation handoff now moves a due wake that never reached the previous agent to the new conversation, and a refused handoff card keeps its reason visible until the person acts.
