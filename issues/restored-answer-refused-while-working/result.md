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
- `internal/daemon/pi_unanswered_linux.go` and
  `internal/daemon/open_questions_linux.go`: `noteClear` drops clear-returned
  texts from the queue-taken list and releases their question hold. A stale
  `queue_update` removal that arrives after the clear reply no longer re-adds
  the hold. A clear that lands after `turn_end` and before the next assistant
  `message_start` defers its release, because Pi's loop may already have
  drained that copy into the turn it is preparing; the next assistant activity
  without that delivery or settlement releases it, while a matching user
  delivery keeps the hold as an answer. An answer Pi took off its queue
  without the clear returning it, and any delivery, keeps holding its question
  until native history or settlement decides, so a copy Pi may still deliver
  is not answered twice. A late user `message_start` for a message the clear
  already returned consumes that clearance from `queueCleared` even though
  `noteClear` removed the text from `queueTaken`; it does not become
  unanswered again or stay marked returned.
- `internal/daemon/open_questions_linux_test.go`: the existing handoff test
  follows the new rule (cleared answer released, taken answer kept),
  `TestRestoredAnswerReleasesItsQuestionUntilDelivery` covers both event
  orders, the late delivery path and the stop-pending hold, and
  `TestRestoredAnswerWaitsForPiAcrossATurnBoundary` covers the deferred
  between-turns release and delivery.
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
- Later whole-daemon race run failure proof: `TestClearAndLateDeliveryInEitherOrder`
  failed in the clear-before-late-delivery order
  (`delivery first=false: returned [], left [] cleared [x]`) on 20 of 20 solo
  runs. After the fix it passed 20 of 20 solo runs, and the focused queue,
  Stop and open-question tests passed under `-race`.
- Focused Go (`scripts/test-focused.sh --area go --go-package ./internal/daemon`,
  `GOFLAGS=-run=^(TestOpenQuestion|TestRestoredAnswer|TestQuestionClarification)`):
  passed under `-race`.
- Focused browser (`scripts/test-focused.sh --area browser --spec
  open-questions.spec.ts`, `OH_BROWSER_WORKERS=2`): the new
  `@open-question-restore` case passed, and both 1440/390 px `busy answers are
  final` cases passed.

## Limits

- A clear between `turn_end` and the next assistant activity keeps the
  question held until that activity or settlement, so a person restoring in
  that narrow window may see the pending answer for a moment rather than
  immediately. If Pi delivers the old copy, the hold stays and native history
  records the answer.
- No installed host was changed; the live trial remains.

## Review

- External review (Claude Opus 5.6, finder call
  `8b2cf1768fbc4d9b9229a36de6ad423b`) found that a clear reply between
  `turn_end` and the next `message_start` could still let Pi deliver the old
  copy after the hold was released. Fixed by deferring that release until the
  next assistant activity or settlement, keeping the hold when the old copy is
  delivered, with the new Go test above. The review found no other defect in
  this change. Corpus receipt `2026-12-26-llm-review-three-browser-defects`.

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
- **Consume a clear on late delivery by text.** Choice: a user `message_start`
  absent from `queueTaken` still removes a matching text from `queueCleared`.
  Alternative: keep clear-returned texts in `queueTaken` until delivery, or
  ignore the late delivery. Why: the clear already gave that copy back, so
  its late arrival must neither add it to unanswered nor leave it marked
  returned for a later clear.
