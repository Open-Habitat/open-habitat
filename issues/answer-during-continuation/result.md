# Result: an answer during a continuation reaches the agent that continues

## What changed

- **Answers stay with the switch from the first click.** An answer to a source open question is held on the handoff attempt while the successor is still starting as well as after the claim, and is delivered to the successor once after the questions move (or back to the source if the switch is refused). Answers already held when the 45-second opening check ends late stay with the remembered late link and reach the successor when its opening arrives; if the late link is abandoned they fall back to the source.
- **Nothing is stopped before the last refusal.** The durable handoff claim is written before the agreed background processes are stopped. A refusal at the claim (a stale offer, disabled experiment, busy source or unavailable successor) leaves every process running. A stop refusal or failure rolls the claim back and reports it as before; the stopped-process detail is added to the claimed link after stopping, so a failed detail write does not refuse a continuation that already went on.
- **A new card starts clean.** `HandoffCard` clears the previous offer's refusal, stopped-process note, rule refusal and process question when the offer key changes, so a new continuation card shows working buttons without the old error.
- **A new conversation recovers its first read.** Opening a conversation whose first status read fails in transport (or returns a temporary unavailable HTTP reply) retries quietly with backoff instead of showing "the conversation's status could not be confirmed" and holding the field shut until a manual retry. Protocol, identity and not-found failures still settle as before.

## Proof

- Go tests, run with `scripts/test-focused.sh --area go --go-package ./internal/daemon` under `umask 077`:
  - `TestHandoffHoldsAnswerWhileSuccessorStarts`: answer sent while the new Pi is still starting is held, the continuation proceeds, and the successor's history contains the answer once while the source contains none. **Seen failing before the fix:** start returned 409 `handoff_stale` because the old agent had taken the answer and retired the offer.
  - `TestHandoffRefusalBeforeClaimStopsNoProcess`: with an agreed running process, disabling the experiment while the successor starts makes the claim refuse `handoff_unavailable`; the process is still running and no link remains. **Seen failing before the fix:** the response named `stopped_processes` and the background process had been stopped.
  - `TestHandoffLateOpeningCarriesHeldAnswerToSuccessor`: an answer held during a held opening check survives its 45-second deadline, and when the opening arrives late the successor receives it once after the questions move. **Seen failing before the fix:** the source took the answer at the deadline, retired the offer, and the late opening never finished the handoff.
  - Existing handoff, open-question and answer tests (`TestHandoff*`, `TestMovedQuestion*`, `TestOpenQuestion*`, `TestPendingHandoff*`, `TestDetachedHandoff*`, `TestProductionNativeHandoff*`, `TestRunTakeoverCannotRefillRetiringHandoffSource`) pass.
- Web tests, `npx vitest run src/app/ConversationHandoff.test.tsx src/app/conversationView.test.tsx`: 13 pass.
  - `clears a refused offer's message when a new offer shows working buttons`: **seen failing before the fix**, the stale text stayed beside the new offer's enabled buttons.
  - `recovers a cold status read interrupted in transport without a retry card`: **seen failing before the fix**, the retry card appeared immediately and no second status read occurred.
- `npm run typecheck --prefix web` and `npm run check --prefix web` pass.

## Limits and decisions for later review

- **Answer held from attempt start.** Choice: hold answers to a source open question while `starting` is true as well as when `claimed`, and keep answers already held when the proof deadline passes with a remembered late link. Alternative: only hold after claim, or let the old agent take answers during the uncertain window. Why: the person answered before the switch was decided, and the promised outcome is that it reaches the successor once or falls back visibly if the switch does not go on. A hard crash or daemon stop still loses an in-memory held answer during the brief window, as noted in the earlier question-move result.
- **Late-link held answers live in memory only.** Choice: attach them to the existing in-memory late handoff entry and flush on late completion, save them to the source's unsent store on a graceful shutdown, and return them to the source when the successor's Pi exits without proof. Alternative: write them as undelivered to the successor at the deadline or add a timer. Why: no new stored data or timer; late proof normally arrives from the successor's own event. An answer arriving after the deadline while a late link is still waiting goes to the old agent as before; the person sees it there, rather than being held pending indefinitely.
- **Claim before stop.** Choice: write the durable claim before stopping processes, roll it back if stopping refuses or fails, then record the stopped list after it succeeded. Alternative: stop before claim as before. Why: the claim holds the last checks that can refuse a continuation, so a refused continuation stops nothing; a failed stopped-detail write is non-fatal because the claim already lets the opening go on.
- **Cold open retries.** Choice: retry transport failures with 1/2/4…30-second backoff indefinitely, and a temporary `unavailable` HTTP reply at most three attempts before showing the warning; other failures still show one retry card. Alternative: show the card immediately and rely on the person pressing Retry. Why: the connection owner already reports outages, and a new conversation must not keep the field shut after a momentary failed first read, while a lasting HTTP refusal must still be told.
- **Preferences lock across the stop.** Choice: keep `preferencesLock` from the claim through the process stop and dispatch, so disabling the experiment cannot race the claimed opening. Alternative: release it during the stop and re-check the switch before dispatch, which would either dispatch after a disable or refuse after stopping. Why: correctness over a bounded wait (the stop and dispatch each have their own timeouts); this is a latency trade-off, not a refusal before stop.

## Decisions for later review

- Hold answers on the handoff attempt from `starting`, including across a late opening proof.
- Attach held answers to the in-memory late handoff entry and flush them to the successor on late completion, or to the source if abandoned.
- Claim the handoff before stopping agreed processes, rolling the claim back on any stop refusal or failure.
- Keep stopped-process detail in a best-effort second link write after the claim.
- Clear the handoff card's refusal only when a different defined offer key replaces the old one.
- Retry a conversation's failed cold status read quietly on transport failures and briefly on temporary HTTP failures.

## Not reproduced directly

- The trial's "new conversation could not confirm its state" failure was not triggered live on a host here. The stuck state it describes (first status read fails, the retry card stays, sending is refused until **Yritä uudelleen**) was reproduced with a single interrupted transport read and is fixed by the quiet retry above. If the live failure came from a malformed status reply rather than a transport interruption, that path still shows the retry card.

## Review

- **Finder (Claude Fable 5.2), call `6d6fd01dd4fb473fb9f9c7815299218e`** found six candidates: the card reset also clearing a current refusal when a poll briefly hides the same offer; the stopped-detail write leaving the in-memory and stored links unequal; late-held answers lost on shutdown or held indefinitely without a successor event; rollback after a stop refusal using the spent request context; cold-open retries hiding persistent HTTP failures; and `preferencesLock` held across the stop. The first five were fixed; the lock latency was accepted and recorded above.
- **Verifier (Claude Opus 5.6), call `6e54d955e5ed4c6f975070551f4efaf5`** checked those fixes and found four gaps, all fixed: the new card response guard wrongly ignored a response when a poll hid the same offer behind `undefined` (now only a different defined offer supersedes it, with a test for a pending start across a hidden poll); a successor exit deleted a late link even when recovery was temporarily declined (now it tries recovery first and keeps the entry); answers could be parked after the successor had already died (now parking refuses a dead successor and falls back to the source); and repeating a parked late answer was routed to the old agent (now late pending answers answer repeats as pending or refuse a duplicate key).
- **Final finder (Claude Fable 5.2), call `b51588404743477bbd4d7c3da0a866cb`** found no must-fix and two should-fix candidates, both fixed: a failed stop-rollback attempt now retries the link removal in the background with a 10-minute cap (the dispatch-refusal path still keeps its deliberate claim on failure); and the source is rechecked for a native turn after the stop before the opening is dispatched, rolling back and reporting `handoff_stale` if the source moved on.
- Two review invocations were cancelled by the caller before completing and contributed no findings; they are recorded as failed calls in the model-performance receipt.
- Corpus receipt: `2026-12-25-llm-review-answer-during-continuation`.

## Checks not passed here

- A targeted browser run of `conversation-handoff.spec.ts` (`moves open questions to the successor`) was attempted three times and timed out waiting for the handoff card: the fixture's `GET /handoff` returned no offer in those runs, on a code path this change does not touch. The Go handoff/question tests and web unit tests above are the evidence recorded here; the browser spec remains for the whole-suite run on main.
