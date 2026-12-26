# Result

Three of the findings were reproduced and fixed on their own commits. The remaining findings are listed at the end and are not changed here.

## 1. A new conversation's first message over a closed tab

While a creation is in flight, the tab now mirrors its creation draft and held messages into local storage and remembers the sessions that were already in that workspace. A new page that opens while the marker exists adopts the words into the single new conversation in that workspace and opens it, so the ordinary held-message path sends them once (or leaves them in the field as a draft). The creating tab itself skips its own active marker, so a background snapshot cannot steal the draft before the create reply arrives. A definite refusal and sign-out clear the marker and local copies.

Limits: if more than one new conversation appears in that workspace, recovery does not guess and leaves the marker for a later look; reopening a second time after recovery has moved a message into per-conversation tab storage before it was posted is still the existing tab-storage behaviour. Existing command-ID deduplication makes the send idempotent.

Proof: `web/tests/first-message-close.spec.ts` creates a conversation whose reply is lost when the tab closes, reopens the app, and checks the message is sent once or in the field once, never both. It failed before the fix (the reopened app did not reach the created conversation) and passes after it.

## 2. Phone Back from an open view

A phone's right-hand panel now has one same-URL history entry for both the server browser and the right-hand slot. Back closes that panel and stays in the conversation; a programmatic close removes the entry again. The server browser keeps its failed give-back retry. Back closes the covering move away, and a conversation's panel selection is still recalled from panel memory when returning to it. The phone `@panel-memory` browser flow was updated to close the panel through Back before using the drawer to switch conversations.

Proof: `web/tests/phone-view-back.spec.ts` opens a view at 390 px, presses Back, and asserts the view closes while the conversation URL remains. It failed before the fix (Back left the conversation) and passes after it. Existing `server-browser-rail-phone.spec.ts`, `agent-views.spec.ts` `@panel-memory`/`@editor-slot` at both widths, and the generated ViewHost UI reference pass.

## 3. An open page after an upgrade

The snapshot's `interrupted_turn` is now passed to the rest card, so a report that has not been read cannot make the card say no work was cut under a turn the snapshot already marks cut by the restart. An unread or incomplete rest report is retried quietly with the existing read backoff, so a transient refusal after an upgrade corrects itself (including a waited-for worker's wake promise) without a reload.

Limits: the browser fixture has a waited Taskfleet run but cannot put the wait process in the fake Pi's native branch, so the browser case proves the cut-turn sentence immediately, the second report read and the cleared unread state; the awaited-worker wake sentence follows from the same re-read and is covered by the card's existing wake logic.

Proof: `web/tests/rest-card.spec.ts` `@rest-card-upgrade` restarts the daemon under an open conversation with a cut slow turn, refuses the first report read, and asserts the card already says the turn was cut and then recovers after another read. It failed before the fix (the card did not appear) and passes after it. `RestartNotice.test.tsx` covers the snapshot fallback directly.

## Checks

- Focused browser runs after rebasing onto main: `first-message-close.spec.ts`, `phone-view-back.spec.ts`, `server-browser-rail-phone.spec.ts` (5 passed); `agent-views.spec.ts` filtered to `@panel-memory|@editor-slot` (4 passed); `rest-card.spec.ts` filtered to `@rest-card-upgrade` (1 passed), all with small `OH_BROWSER_WORKERS`.
- Focused unit/component tests: 52 passed across `useConversationDraft`, `goalStart`, `conversationView`, `RestartNotice`, `rest`, `readRetry`; typecheck and Biome checks on the touched files passed.
- Full `scripts/test-focused.sh --area web`: Biome and TypeScript passed; Vitest had 339 of 340 files pass, with `HistoryView.test.tsx` timing out in its `beforeAll` under load. A standalone rerun of `HistoryView.test.tsx` passed all 50 tests. The full web run was therefore not clean in one pass.
- No Go or contract files changed, so Go/contract suites were not run; the full browser suite was not run.

## Decisions for later review

- **First message: local-storage marker plus session-set matching, not a new contract.** Choice: keep the creation draft/held record in local storage and match it to the one session in the workspace not already known when creation began. Alternative: add a client attempt ID to the create contract, or only restore a workspace draft without finding the conversation. Why: no wire change was wanted and the user's sent message should stay with the conversation the host created.
- **Recovered conversation opens itself.** Choice: when recovery adopts a unique conversation on a page at home or that workspace, the page replaces the address with that conversation. Alternative: leave the person on the list and let them open it. Why: after closing the tab the message is found immediately, and the same path covers a restored `?conversation=new` address.
- **Phone Back uses the existing panel memory for view/file selection.** Choice: Back closes the panel now but keeps the remembered view/file selection so returning to the conversation restores it as panel memory always did. Alternative: treat Back like the close button and forget the selection. Why: preserves the existing per-conversation panel memory contract and the existing phone `@panel-memory` expectations without changing desktop.
- **Upgrade notice: browser fallback plus quiet retry rather than a daemon restart protocol.** Choice: use the snapshot's already-known `interrupted_turn` for the immediate sentence and retry the rest report until it is readable and available. Alternative: change the rest endpoint to carry a cached cut-turn fact even when the branch scan fails. Why: the browser already has the fact from the snapshot and the existing read backoff recovers the full report, with no contract or daemon change.
- **Remaining findings not changed here:** the post-handoff late answer in the old conversation; the slow-handoff held-answer wording; a row's list time jumping; recap Markdown backticks; Stop-returned answers leaving questions open; keyboard focus lost when a row moves to Your turn; small-model schedule pause wording; reminder time-zone question. Each needs its own reproduction and decision.
- **Review level:** self-review only across the final diff. No external review was commissioned; the independent review is the conductor's landed-change review. Points a reviewer should look at first: the local-storage creation marker/matching and clearing paths; the unified phone panel history entry around browser/view transitions; the rest-card retry loop and its `availability` handling.

## 4. Phone Back after switching panel kinds (review finding 8)

The phone panel history entry can stay open while the panel changes from a
view/file slot to the server browser (or back). Pop now chooses the Back action
from the panel covering the page at that moment instead of the kind stored when
the entry was pushed, preserving the browser's give-back retry when it fails.

Proof: `web/src/app/ViewHost.test.tsx`'s new phone Back case opens a view, lets
it give way to the browser while the same history entry remains, pops the entry
and expects both panels to be gone and the conversation left behind. It failed
before the fix (the browser stayed open) and passes after it. The full focused
web run passed (350 files, 3059 tests).

Limits: the browser flow `phone-view-back.spec.ts` was not changed; the panel
history is covered directly in the component environment.

Decision for later review: Back acts on the panel displayed at pop time instead
of rewriting the history entry's kind when the panel switches. Alternative:
replace the history entry whenever the panel kind changes. Why: the one
same-URL entry keeps working in both directions (slot to browser and browser to
slot) without history churn, and the browser's failed give-back re-push remains
intact.

Review this first: `ViewHost.tsx`'s `popstate` handler and its use of
`phonePanel.current` versus the stored entry, especially the browser give-back
failure path.
