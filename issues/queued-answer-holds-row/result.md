# A queued answer releases the question row

## What changed

- The snapshot now carries a per-question `answer_pending` fact when the request
  carries `X-Open-Habitat-Question-Answer-Pending: 1`. It is computed from the
  daemon's existing `pendingReplies` projection (held replies, handoffs and both
  queues), is available without the `open-question-pages` experiment, and carries
  no answer text. The gateway forwards that header only as exact `1`, and both
  responses add `Vary: X-Open-Habitat-Question-Answer-Pending`.
- The new header is separate from `X-Open-Habitat-Question-Before-Turn`: a page
  built against the earlier closed schema knows `before_turn` and
  `X-Open-Habitat-Wire-Additions`, but not this field, so it receives none of
  them.
- `railNow` lets an open question with `answer_pending: true` stay above the
  field without holding Your turn, whoever began the running turn. With several
  open questions the row stays in Your turn until each has an answer; a new
  unanswered question raises it at once. Withdrawing, refusing or losing the
  answer clears the fact and returns the row.
- Each open question now contributes its own readiness key, so a new question
  sounds once while a returned row (withdrawn answer or turn end) does not replay
  a question already heard. The phone list, bell, counts and sound all use the
  same `railNow` projection.
- A clarifying question to the agent about its question is not an answer:
  `pendingReplies` reads only reply blocks, and the snapshot marks only those
  keys.

## Proof

- Focused Go tests: `TestOpenQuestionsWithAnswersOnTheWayAreMarked`,
  `TestSnapshotQuestionAnswerPendingNeedsOptIn` (opt-in, no experiment,
  clarification ignored, two questions where one waits, withdrawal clears) and
  `TestSnapshotTwoMappedUnixListeners` (gateway forwarding only for `1` and the
  `Vary` header) passed with `-race`. The existing `pendingReplies` tests cover
  held, handed-over, queue-removal, refusal and settlement paths.
- Contracts: `./scripts/test-focused.sh --area contracts` passed (150 schemas,
  243 fixture files, 55 scenarios), including acceptance of `answer_pending: true`
  and rejection of false, string and null values.
- Web: `./scripts/test-focused.sh --area web` passed (354 files, 3,128 tests),
  including Biome, `tsc --noEmit` and the UI reference check. New rail cases
  cover single and multiple open questions, a new question during the turn, and
  answer withdrawal returning the same ready key; the sound hook covers a new
  question while its answered peers wait, withdrawal silence, and a removed
  peer not replaying.
- Lab browser spec: `./scripts/test-focused.sh --area browser --lab --spec
  lab-queued-answer.spec.ts` passed. While a held turn works, the spec answers
  both open questions, sees the row stay in Your turn after the first and move
  to Running after the second while both answers remain in Pi's steering queue,
  then withdraws them from the queue and sees the row return to Your turn.
- Independent review: GPT-6 Astra (`review-quality.py call --role finder`, call
  `81d8655420714b2a9f3bebb13c7916dd`) found one defect: a new question raising
  the row reused the constant `open-question` sound key, so it played no sound
  while lowered peers were retained. Fixed with per-question readiness keys and
  regression tests; the call is recorded with receipt
  `2026-12-27-llm-review-queued-answer-holds-row`.

## Limits

- The lab browser spec holds the turn with the synthetic Pi and covers steering
  answers and withdrawal; follow-up answers, refusal/loss and wake/worker-origin
  turns are covered by daemon `pendingReplies` tests and `railNow` projection
  tests rather than end-to-end browser cases.

## Changelog

- An open question whose answer is waiting in Pi's queue no longer keeps its
  conversation under Your turn; withdrawing, refusing or losing the answer
  returns it.
