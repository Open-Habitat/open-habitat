# Result

Product fix. A conversation's first message keeps its place, and the worker
view shows its brief as a card again.

## What was wrong

1. **Worker brief.** `SpinoffConversation` made the timeline's first item
   the brief card only when that item was the person's message; a day
   separator is now first. It looks past a leading separator.
2. **The 23 px jump** had two causes, and the second was hidden behind the
   first.
   - A message being sent has no saved time, so it had no separator; one
     was inserted above it when the saved entry arrived. The person's
     unsaved messages (sent, held, kept) now stand under today's separator
     from the start, exactly when the saved entry will bring one: the
     timeline builder reports the day of the last saved entry drawn
     (`savedTimeline(...).lastDay`) and `unsavedDayItem` compares it with
     today. Nothing is reserved before the history is known.
   - With that in place the message still dropped out from under its
     separator for about 100 ms at the end of the turn. An entry streamed
     over the event stream carried no saved time, and a streamed entry
     replaces the page-read one, so the message's time and the separator
     disappeared until the next history read brought them back. The
     `history.entry` event now carries the entry's own saved `timestamp`,
     the same value the history page gives. It is an optional field within
     contract v1; the generated packages are regenerated.

The separator design is unchanged: one separator where each day begins,
the first day included.

## Decisions for later review

- **Reserve the separator instead of omitting it for a first message.**
  Alternatives: no separator above the first message of a conversation that
  starts today, or a fixed empty slot. Omitting it would make a
  conversation's first day the only unlabelled one and change when it
  appears as the conversation ages; a message being sent is today's by
  definition, so showing "today" with it guesses nothing.
- **Carry the saved time on the streamed entry** instead of keeping the
  earlier page's time in the browser when a streamed entry replaces it.
  The browser-only merge cannot cover an entry that arrives by stream
  before any page has it, which is the usual order in a live turn, and
  would leave live messages without a time until a re-read. This adds an
  optional wire field; no authority moves and the value is one the same
  reader already receives from the history page.
- The reservation uses the browser's clock for "today" and the saved entry
  uses native history's timestamp; a message sent within the moment around
  midnight, or with a badly wrong client clock, can still gain or lose its
  separator when saved.
- A person now sees "Tänään" above a message while it is still being sent.
  No test-server note was written for it: it is part of the day
  separators the graduated feature already put up for testing.

## Review

The wire changed, so one independent review (`llm-review`, finder
gpt-6-astra, one call) read the product commit with the identity,
reading-anchor and event-consumption code: no findings. No verifier call:
the finder was clean and the field crosses no authorization or session
boundary. Nothing to assess, so `assess-findings` had no input. Raw output:
`/var/tmp/agent-keep/v0111-gate-fixes-2/review-finder.txt`. The
model-performance entry was not logged because it pushes.

## Verification

Evidence: `/var/tmp/agent-keep/v0111-gate-fixes-2/` (outside git).

- `lab-first-message-flicker.spec.ts` 4/4 (1440 and 390, creating and
  opened), `worker-view.spec.ts` 2/2, `conversation-times.spec.ts` 4/4, in
  one focused run with the other touched specs: 23 ordinary and 4 lab cases
  passed.
- Unit: the reserved separator matches what the saved entry brings in four
  histories (empty, older day, today, untimed); the worker fixture's brief
  now has a saved time; the event reducer and the daemon payload carry the
  timestamp. Focused web checks: 278 files, 2,382 tests passed. Contract
  generation clean, 115 schemas valid.
- Daemon package under the race detector: three runs, all `ok`.
- Whole browser suite on the final tree, default workers
  (`browser-suite-1.log`, `browser-suite-lab-1.log`): ordinary 842 passed,
  1 failed, 11 skipped of 854; lab 353 passed of 353. The one failure,
  `scheduled-runs.spec.ts:79`, passed three focused runs afterwards and is
  filed as `scheduled-runs-new-mark-flake`. The three cases the gate saw
  flake (`archive-uncertain-refusal:14`, `next-waiting-row:344`, now line 362,
  `lab-explain-mode:580`) passed in this run.

The clean gate, packaging and deployment were not run.
