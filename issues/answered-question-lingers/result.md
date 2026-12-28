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
