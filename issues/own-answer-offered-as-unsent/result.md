# Result

A sent own answer is a conversation send from the press. The question disappears without waiting for Pi, the receipt, the snapshot, or the transcript. The panel keeps a safety copy tied to that command, not a second draft the person can move or send. A known refusal gives back the draft once, including attachments. With several questions, the next answer can be pressed while the previous send is still on its way; waiting answers never enter the offline outbox.

The card's *Own answer* row is the same editor as on the details page. Both read the same draft. The card starts at one line with no explanatory copy, then exposes the editor's tools and grows on focus. The details fields have lost the redundant hints too; the warning for a question-shaped answer and real refusal messages remain.

## Evidence

The idle regression failed before the repair with the answer already in native history and both the POST reply and receipt/status confirmation held back. The closed projection still left this tab an unsent-draft notice. The first fix passed all 20 targeted recovery cases at 2× Chromium CPU throttling and up to 100 ms of reply jitter.

Astra independently found the corresponding ownership gap on a lost cold-start reply and a refusal that was invisible from the inline field. The command now conveys its outcome before its local held copy is removed, and the card shows the refusal. Follow-up review found the eight-marker cap and a stale empty refusal masking a later real one; both were fixed. The verification receipts are `2027-01-02-llm-review-own-answer-offered-as-unsent` and `2027-01-02-llm-review-own-answer-follow-up`.

The ordering matrix also exposed a different flash: if the receipt arrived first, an older snapshot could briefly offer the same still-open question after its safety copy was already retired. The receipt now keeps the answer out of projections behind its journal position. Newer projections still decide, including an answer taken back with Stop or queue restore.

`scripts/test-web-fast.sh` passed all 3,336 tests on the rebased branch. The generated UI reference and Project View checks passed.

The daemon admits a stopped conversation's answer to its held queue before launching Pi. Native confirmation then waits for the resumed process and its readiness exchange. The browser does not need that confirmation to move on. Typing in an own answer uses the ordinary pre-wake behavior for resting conversations; it does not start every stopped agent whose card is opened. No live startup timings were measured in this run.

Synthetic screenshots: `~/.local/state/oh-conductor/day-0102/own-answer/` (390, 900 and 1280 px; light and dark; rest, focus, long text and just after Send). The phone checks use a shortened Chromium viewport to represent the keyboard; they do not prove a physical iOS or Android keyboard.

## Changelog

- Write and send an answer on the open question itself. The question leaves at Send, and a delivered answer no longer comes back as an unsent draft.
