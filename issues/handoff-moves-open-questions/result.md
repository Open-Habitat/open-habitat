# Result: open questions move with a handoff

## What changed

- **Questions follow the handoff.** After the successor's opening is proven, the source's open `oh-open-question` questions are written to the successor's native branch through the companion's native writer (`handoff_questions_open`, idempotent by `moved_from` + `handoff_id`). They keep their entry key, text, options, details, effects, recommendation, prepared answers and offer links. The source questions are then closed through the same native writer (`handoff_questions_close`) with `moved_to` and `reason: "moved"`; source history is never rewritten. Recovery without a live Pi appends the same native records directly only under the session's Pi ownership fence and an observed-writer check, with retries for both idempotent steps; close only the keys actually written. The active branch, not any off-branch line, decides idempotency.
- **The person sees them where they are.** The successor's snapshot projects the moved questions above its field. Parsers in Go and the Pi companion read the moved key from the record, so answers and quote links using the old key work in the successor; the old conversation's transcript shows a localized `question_moved` entry linking to the successor. Offer cards resolve against the conversation and its handoff ancestors, so a question about a prototype view or file keeps its link after the source is archived.
- **Opening tells the new agent.** The handoff dispatch sends the open-question summaries; `handoffOpeningMessage` names each question, its options and its key, says not to ask them again and how to close them. The agent guides (`handoff-context.md`, `internal/cli/agent/SKILL.md`) say an offering agent need not close or repeat its open questions first.
- **Answers around the switch arrive once.** Answers to a source question while a handoff attempt is claimed are held on the attempt and delivered to the successor after the questions move (or to the source if the start fails). Answers addressed to the old conversation after the question moved are forwarded to the successor by the same key, choosing a follow-up when the successor is still working. The successor's existing pending-answer fence settles duplicates once.
- **Archive refusal remains for a failed move.** The handoff archive still refuses while any source question remains open, so a failed question write leaves the source available with its questions in place. A successful move leaves none of the source's own, so the source archives.
- **Contract and generated files.** `history.schema.json` adds the `question_moved` entry type and fact; generated Go/TS contracts and UI references are regenerated. Finnish, US/UK English, Japanese, Simplified and Traditional Chinese texts are updated and locale source hashes recorded.

## Proof

- New Go tests: moved-key parser and history marker; end-to-end handoff moving questions and archiving the source (including details, recommendation, ready answers and offers); failed opening leaving questions on the source; crash recovery moving questions without a live Pi; answers given in either conversation around the switch reaching the successor once; and late-opening recovery.
- New companion Node test covers the two native writer operations, validation and both retries; opening-text test covers question keys and the no-repeat instruction.
- Web static/unit: `npm run check`, `npm run typecheck`, `npm test --prefix web` passed (331 files, 2898 tests).
- Contracts: `scripts/test-focused.sh --area contracts` passed; generated files clean.
- Browser: touched `conversation-handoff.spec.ts` cases passed — `confirmation timeout and later manual archive settle the successor` (now automatic archive), `moves open questions to the successor and archives the source` (including the source's moved markers) and `keeps an offer link on a moved question`.
- **Seen failing before the fix:** with `moveHandoffQuestions` disabled, the new handoff question and answer tests fail (source archives with questions still on it / successor has none), while the same tests pass with the move enabled.
- **Independent review (Claude Fable 5.2, per brief).** Finder call `4dc1323a54784714a407c3a9cb2fc0be` found the missing writer fence on recovery direct appends, pending-answer loss on a failed start, forwarded answers refused while the successor worked, partial move retry/key intersection, and the late-event race. The writer fence, active-branch idempotency, key intersection and retries, claimed-only buffering with start-failure flush/fallback/kind choice, and forwarded-answer kind change are fixed here; the late-event recheck is in `jatkumo-late-opening-keeps-source`.

## Limits and decisions for later review

- **Moving after native proof.** Choice: write successor opens and source closes only after the successor's opening is proven, then move workers/wakes and archive. Alternative: move at dispatch. Why: a failed opening leaves nothing moved, matching workers/wakes.
- **Native close with destination.** Choice: append a close record carrying `moved_to` and `reason`, plus a transcript `question_moved` row. Alternative: delete/replace the open record or only drop the question from projections. Why: source history is append-only; the old conversation shows where the question went.
- **Direct recovery append under the ownership fence.** Choice: when no live Pi companion exists, append the same native records under `acquirePiOwnership` and a `piWriter == not_observed` census. Alternative: refuse recovery without a live Pi. Why: crash recovery cannot start Pi just to append, while the fence keeps the daemon from fabricating entries over another writer.
- **Key override on moved opens.** Choice: moved open records carry the original key in data; both parsers use it when present, while ordinary tool opens still use their native entry id. Alternative: remap quote/answer keys. Why: preserves existing answer drafts, pending replies and quote links across the switch.
- **Answers held on the attempt.** Choice: answer requests to an open source question while the attempt is active are acknowledged pending and delivered to the successor after the move; on failure they go to the source. Alternative: refuse them during the switch. Why: an answer typed just before the switch still reaches the new agent once.
- **Offer links through handoff ancestry.** Choice: resolve a moved question's view/file offers against the current conversation and its handoff ancestry. Alternative: copy offer notices into the successor. Why: offers belong to their conversation and stay with it (ADR 0052).
- **No live installation trial in this run.** Behaviour is proven with the synthetic Pi bridge and browser host; left in testing for a live check.

## Decisions for later review

- Question move retries the idempotent steps up to three times and closes only the source keys actually written to the successor, so a transient failure keeps one owner and a later question is not closed without a successor copy.

- Questions move after opening proof and before source archive (alternative and why above).
- Source close record carries `moved_to` + `reason: "moved"`, and history shows a link to the successor.
- Moved opens reuse the original key through data; ordinary opens keep native entry-id keys.
- Source answers during an active attempt are buffered in the daemon attempt; old-conversation answers after the move are forwarded by key.
- Offer cards accept conversations in the handoff ancestors for moved questions.
