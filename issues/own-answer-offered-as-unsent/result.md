# Result

A sent own answer is a conversation send from the press. The question disappears without waiting for Pi, the receipt, the snapshot, or the transcript. The panel keeps a safety copy tied to that command, not a second draft the person can move or send. A known refusal gives back the draft once, including attachments. With several questions, the next answer can be pressed while the previous send is still on its way; waiting answers never enter the offline outbox.

The card's *Own answer* row is the same editor as on the details page. Both read the same draft. The card starts at one line with no explanatory copy, then exposes the editor's tools and grows on focus. The details fields have lost the redundant hints too; the warning for a question-shaped answer and real refusal messages remain.

## Evidence

The idle regression failed before the repair with the answer already in native history and both the POST reply and receipt/status confirmation held back. The closed projection still left this tab an unsent-draft notice. The first fix passed all 20 targeted recovery cases at 2× Chromium CPU throttling and up to 100 ms of reply jitter.

Astra independently found the corresponding ownership gap on a lost cold-start reply and a refusal that was invisible from the inline field. The command now conveys its outcome before its local held copy is removed, and the card shows the refusal. Follow-up review found the eight-marker cap and a stale empty refusal masking a later real one; both were fixed. The verification receipts are `2027-01-02-llm-review-own-answer-offered-as-unsent` and `2027-01-02-llm-review-own-answer-follow-up`.

The ordering matrix also exposed a different flash: if the receipt arrived first, an older snapshot could briefly offer the same still-open question after its safety copy was already retired. The receipt now keeps the answer out of projections behind its journal position. Newer projections still decide, including an answer taken back with Stop or queue restore.

The first full focused browser pass had 90 green and four red cases. It exposed a handoff where the next answer could miss its ownership marker. The marker is now bound when the command takes the answer, and a repeated input value does not remove it. The original failing desktop journey passed three repeats after the fix.

The grey choices in the first screenshots were a real delay: at 2× Chromium CPU throttling and up to 150 ms reply jitter they took 1,083–1,450 ms to enable after appearing. With the previous ordinary POST reply deliberately held, the old build kept the choices disabled; the repaired card accepted the choice, dismissed the question, and delivered the choice once. All 24 focused browser checks passed on the repaired build, including the four cases that failed in the first full focused pass. The screenshot fixture still showed a transient 783–1,050 ms delay under the same test stress; the retaken rest pictures show enabled choices.

The next full focused run passed 93 of 95. The slow detail-page journey ran out of time after the retained draft had appeared; it no longer does a redundant initial reload. The phone journey caught a real failure: a snapshot taken during a Pi append had no question list, then the next snapshot showed the remaining question. The panel had already closed. The daemon now emits an empty list for a completed scan with no questions; an omitted list keeps the last complete live projection and its cursor, without reopening the answer on its way.

On the rebased branch all 96 question and panel cases passed at 2× CPU throttling and up to 150 ms of reply jitter. Twenty higher-jitter cases passed: two runs of the six observation orders, cold-start and cold-Stop cases, the incomplete snapshot and the held ordinary reply. The handoff, read-only and Lab queue checks passed too.

The dictation checks exposed competing keyboard listeners when the message and answer composers were both visible. The shortcut now follows the focused composer or its open disclosure; a secondary editor cannot take a page-wide shortcut. All 13 dictation browser cases passed, as did six more card and details runs at up to 250 ms of reply jitter. `scripts/test-web-fast.sh` passed 3,338 tests, and the 103 focused composer and question tests passed with the disclosure correction. The focused daemon question tests, generated contracts and UI reference, and Project View checks passed. After rebasing onto the handoff change, all 15 focused browser checks passed again: carried predecessor questions stayed read-only, moved questions could be answered in the successor, and dictation and the send-order cases still worked.

The daemon admits a stopped conversation's answer to its held queue before launching Pi. Native confirmation then waits for the resumed process and its readiness exchange. The browser does not need that confirmation to move on. Typing in an own answer uses the ordinary pre-wake behavior for resting conversations; it does not start every stopped agent whose card is opened. No live startup timings were measured in this run.

Synthetic screenshots: `~/.local/state/oh-conductor/day-0102/own-answer/` (390, 900 and 1280 px; light and dark; rest, focus, long text and just after Send). The phone checks use a shortened Chromium viewport to represent the keyboard; they do not prove a physical iOS or Android keyboard.

## Changelog

- Write and send an answer on the open question itself. The question leaves at Send, and a delivered answer no longer comes back as an unsent draft.
