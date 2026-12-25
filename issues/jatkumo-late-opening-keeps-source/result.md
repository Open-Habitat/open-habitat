# Result: a late opening still finishes the handoff

## What changed

- **Late proof finishes the link.** When the opening is not proven within the 45-second `handoffProofTimeout`, the link is remembered as late and the normal deadline still ends active polling. When the successor's own Pi events later show persisted history (`message_end` for an assistant message or `agent_settled`), the existing recovery path runs again; the native-opening fence still requires the saved opening before any user/assistant message and the opening prompt is never replayed.
- **Same recovery, live source allowed safely.** `recoverHandoff` now finishes a link whose source Pi is still live only when it is idle, has no active handoff attempt, still holds the same offer key (so no new turn retired it), and has no live work or due wake. It moves workers/wakes, moves open questions through the same native path, and archives the idle source with `recoverHandoff`'s existing proof checks. `archiveInput` allows that recovery path for a live idle source with no new attempt; a source with a new turn, live work or an unanswered question that could not move stays active/continued.
- **Startup handles later proof too.** Startup recovery remembers unconfirmed unfinished links so a later history event can finish them after a daemon restart, not only within the original process.
- **No new timer or watcher.** The existing Pi RPC event stream and existing native-opening recovery check drive the late completion; the proof deadline remains the bound on polling. The finish defer also rechecks once after the attempt is cleared, covering an opening event that arrived around the deadline or before the attempt finished.
- **Live source guard.** Recovery refuses a source with an unknown turn retirement (`handoffTurnUnknown`), as `current()` does for active attempts.

## Proof

- `TestHandoffLateOpeningFinishesAfterProofDeadline`: held opening outlives a shortened 900 ms proof deadline, source stays kept with its questions and wake; releasing the hold lets the successor's events finish the move, archive the source, move questions and move the wake to the successor.
- Existing recovery tests (`TestHandoffRecoveryFinishesMoveAndArchive`, kept/refusal cases) and all handoff/question Go tests pass.
- Browser `confirmation timeout and later manual archive settle the successor` at 1440 and 390 px now passes without the manual archive: after the proof timeout the source reports `source_kept`, releasing the held opening makes it `archived` automatically, and the successor's opening and previous-conversation link remain.
- **Seen failing before the fix:** with the event-driven late recovery trigger disabled, `TestHandoffLateOpeningFinishesAfterProofDeadline` fails because the source is never archived after the opening arrives, and passes with it enabled.
- **Independent review (Claude, per brief).** Finder `claude-fable-5-2` call `4dc1323a54784714a407c3a9cb2fc0be` identified the missing late-event recheck after the deadline and the unlocked shutdown read; verifier `claude-opus-5-6` calls `d1eb8cb26d4e455a8b356319a7f8c7c1` and `a43178aba96b4ac499a4cb9981821f2d` confirmed the defer recheck and locked read hold. The other findings from those calls and their fixes are recorded in `handoff-moves-open-questions/result.md`. Corpus receipt: `2026-12-25-llm-review-handoff-questions-late-opening`.

## Limits and decisions for later review

- **Reuse the Pi event + recovery path.** Choice: remember the link and run `recoverHandoff` on the successor's assistant `message_end` / `agent_settled` event. Alternative: keep `finishHandoff` polling past 45 seconds or add a filesystem watcher. Why: the brief asks for the existing event; startup recovery already owns the move/archive conditions.
- **Live source validation.** Choice: require idle source, no live attempt, same stored offer key, no live work/due wake, and the native opening proof. Alternative: stop the source first. Why: automatic retirement must not archive a source the person has started using again.
- **Unsafe automatic retirement leaves source available.** A new turn retires the offer and invalidates the remembered link; live work or an unmoved question makes recovery skip or archive-refuse, leaving the source active or continued through the existing path.

## Decisions for later review

- Trigger late recovery from the successor's `message_end`/`agent_settled` Pi events, with no new timer or watcher.
- Allow `recoverHandoff`/`archiveInput` to finish a live source only when idle, no attempt, same offer key, no live work and native proof.
- Remember unconfirmed unfinished links at startup so proof arriving later still finishes them.
