# Result

An answered question goes from the press itself. The browser derives the
pending answer from the message it is already sending (its direct send, queued
messages, held messages, outbox entry or native history reply target), shows
the existing answered state in the panel and removes the question from the
open count and the rail without waiting for a snapshot or history read. A
refused or withdrawn send drops that local answer, so the question returns
answerable with its text kept.

## Proof

- `web/tests/open-questions.spec.ts`: `@open-question-answer` holds the send
  POST and answers both an idle and a working conversation; it checks the
  pending answer and disabled choices before the request is released, then
  fulfills history and snapshot with stale pre-answer copies and checks the
  question stays answered. Both cases passed.
- `web/src/app/railNow.test.ts` covers the local answered keys lowering the
  row and question in an idle and a working conversation, and returning them
  when the answer is gone.
- TypeScript and the focused OpenQuestions and railNow unit tests passed.

## Limits

- The browser case does not cover a lost response (the uncertain send warning
  keeps its existing text-return path); refusal and queue restore are covered
  by the existing open-question browser cases and unit logic.

## Changelog

- Answering an open question changes the panel and its count at the press,
  instead of after the server and history read answer.

## Independent correction

The host's projected open questions supersede the earlier history heuristic
above. A stored reply can be a clarification even when the thread preview
omits it. The panel and rail use typed local commands to bridge a send, then
cede to the host; neither compares transcript text to the thread. The queue's
delivery-grace bubble is not proof of an answer: another tab may have taken
it back. An older routine reply does not raise Your turn in the frame that a
local answer lowers the question.

Browser coverage checks a clarification with its thread preview removed;
refusal and a 504 with unresolved receipts, for both conversation and worker
questions; Clear in a second tab while the sender leaves the conversation;
Stop before native delivery; routing a moved question's answer from the
source and taking it back in the successor; and Stop after the answer is
stored. For a worker, Taskfleet still listing the ask keeps it answerable.
For a conversation question, native delivery closes it even if Stop returns
the unanswered text. The conductor chose to leave that native behavior
unchanged here; its follow-up is @stop-reopens-unanswered-question. A tab leaving
before the host has observed the command can see the host's older open state;
no local marker is kept past the view's lifetime. Once the host knows the
answer is pending, leaving does not flash the row back under Your turn.

### Verification

The 35-case open-question spec and the focused shared-view and handoff cases
passed. Eleven ordering cases passed three repeats each at 2× CPU throttling
and 0–100 ms reply jitter. The clarification regression was also repeated
with the native message visibly loaded, alongside leaving before admission
(three repeats each at the same throttle and jitter). `scripts/test-web-fast.sh`
passed all 3,168 tests and checked the generated references; the separate
focused catalog checks passed 272 tests.

### Changelog

- An older clarification no longer hides a question that still needs an answer.
  A refused, uncertain or withdrawn send no longer keeps it marked answered.
