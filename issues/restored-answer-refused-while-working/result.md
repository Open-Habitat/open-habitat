# Result

A restored answer no longer holds its question. Restoring the queue removes
the returned answer from the live pending-answer projection, so the question
card offers its choices again and the restored answer can be sent again while
the agent works.

## What changed

- `internal/daemon/open_questions_linux.go`: a clear that returns an answer
  to the person releases the question hold (`releaseQuestionHandoff`) for that
  exact text, including a not-yet-seen write for the same answer. The hold for
  another copy or another answer to the same question stays.
- `internal/daemon/pi_unanswered_linux.go`: `noteClear` drops clear-returned
  texts from the queue-taken list and releases their question hold. A stale
  `queue_update` removal that arrives after the clear reply no longer re-adds
  the hold. An answer Pi took off its queue without the clear returning it,
  and any delivery (`message_start`), keeps holding its question until native
  history or settlement decides, so a copy Pi may still deliver is not
  answered twice.
- `internal/daemon/open_questions_linux_test.go`: the existing handoff test
  follows the new rule (cleared answer released, taken answer kept), and
  `TestRestoredAnswerReleasesItsQuestionUntilDelivery` covers both event
  orders, the late delivery path and the stop-pending hold.
- `web/tests/open-questions.spec.ts`: the busy-answer cases check that a
  restore reopens both questions, and a new `@open-question-restore` case
  chooses one answer, restores it, checks the card no longer shows a pending
  answer, sends the restored answer with its quote while the agent works, and
  checks it reaches the queue and appears once in native history tied to the
  same question.
- `CHANGELOG.md`: records the fix under `[Unreleased]`.

## Proof

- Failure proof against the old daemon code: the new Go test
  `TestRestoredAnswerReleasesItsQuestionUntilDelivery` failed
  (`stale removal re-held the restored answer: map[q1:Keep both.]`), and the
  new browser case failed on `open-question-pending-answer` still showing one
  answer after restore.
- Focused Go (`scripts/test-focused.sh --area go --go-package ./internal/daemon`,
  `GOFLAGS=-run=^(TestOpenQuestion|TestRestoredAnswer|TestQuestionClarification)`):
  passed under `-race`.
- Focused browser (`scripts/test-focused.sh --area browser --spec
  open-questions.spec.ts`, `OH_BROWSER_WORKERS=2`): the new
  `@open-question-restore` case passed, and both 1440/390 px `busy answers are
  final` cases passed.

## Limits

- The clear reply can still race a pull-for-next-turn: if Pi delivers the old
  copy after the clear, the delivery event re-holds the question and native
  history records the answer. The hold is only released by what the clear
  actually returned.
- No installed host was changed; the live trial remains.

## Decisions for later review

- **Release only the clear-returned text.** Choice: remove the hold for texts
  the clear reply names, keeping holds for queue-taken or delivered copies.
  Alternative: keep every hold until settlement, or release everything on
  clear. Why: a returned answer is back in the person's field and must be
  sendable at once; a copy Pi already took may still deliver, so it keeps
  holding the question to avoid answering twice.
- **Release across both restore and Stop clears.** Choice: apply the same
  rule to `noteClear` for stop and non-stop clears. Alternative: only plain
  restores. Why: both return the named texts to the person; Stop's taken-only
  copies still keep their hold because the clear did not name them.
