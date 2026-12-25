# Result

When the field cannot carry every returned answer's tie as its one composer
quote, each returned answer now carries its question as a Markdown quote above
it, in the order returned, so both the person and the agent see which question
each answer answers. A single returned answer in an empty field stays plain
with the composer quote and `reply_to` as before.

## What changed

- `web/src/app/returnedMessages.ts`: `restoreReturned` now builds the field
  text itself through its `merge(draft, returned)` callbacks. When the field
  has one quote that covers every returned item (an empty field and every
  returned item naming the same reply target), the texts stay plain and the
  composer quote is restored. Otherwise each item with a `reply_to` excerpt is
  written as `> question` above its text, in returned order; plain messages
  keep their text and an existing draft keeps its place. The tab's returned
  record marks that inline form (`inline`, in session storage only) so editing
  one returned answer away cannot attach the composer quote to the remaining
  answer, and so a reload does not restore the wrong tie. When an edited
  single answer gains a second returned answer, the carried question is quoted
  above the existing edited answer before the new item is merged.
- `web/src/app/ConversationActions.tsx` and `web/src/app/heldMessages.ts`:
  pass the returned text through the merge callback, so Stop's field restore
  uses the same formatting. Sending still replaces the daemon's returned
  copies through the existing `replaces` IDs, and a mixed inline field counts
  as replacing only those copies.
- `web/src/app/BrowserConversation.tsx` and
  `web/src/components/composer/Composer.tsx` (with its CSS and generated UI
  reference): a queued answer's row in the composer queue card shows its open
  question above the answer when the snapshot's `pending_answer` names one
  uniquely, the queued text appears once, and native history does not already
  hold an answer to that question. No wire or daemon record changed.
- `CHANGELOG.md`: records the behaviour under `[Unreleased]`.

## Proof

- Failure proof against the old `returnedMessages.ts`: the new unit tests
  failed with the old file put back — `does not tie a mixed returned set to one
  question` got `undefined` instead of `> Which colour?\n\nMusta\n\nja muuta`;
  `quotes each returned answer above it when one quote cannot carry both` got
  `undefined` instead of the two quoted answers; `quotes a returned answer
  beside a draft` got `My own note\n\nundefined`. The edit/reload regression
  tests added after review exercise the inline record and carried-answer
  conversion.
- Web unit/component suite (`scripts/test-focused.sh --area web`): Biome,
  typecheck and 2959 tests passed, including the new formatting, edit, reload
  and queue-label cases.
- Browser (`scripts/test-focused.sh --area browser --spec
  open-questions.spec.ts --tag "@open-question-stop|busy answers are final"`,
  `OH_BROWSER_WORKERS=2`): 4 cases passed. The new
  `@open-question-stop Stop returns several open answers with their questions`
  case answers two open questions while the agent works, presses Stop, checks
  the field holds the two quoted answers in order (`> May I delete the old
  backups?` above `Keep the backups`, `> Should I check the new backup?` above
  `Check the backup`), reloads with the same text, sends it, and checks the
  native history user entry the agent receives has that exact quoted text and
  no `reply_to`; it also checks no composer quote is shown. The updated busy-answer cases check the queue card names both
  questions while the answers wait and that restoring the queue returns the
  quoted text.
- The single-answer browser case still passes with plain text, the composer
  quote and its `reply_to`, and the existing replaces tests keep one send.
- Independent review (Claude Opus 5.6, one call, role `finder`, call ID
  `906971c1260d411dae640ccd1a3f8ef2`; assessment receipt
  `2026-12-25-llm-review-returned-answers-ties`) found two real editing
  defects: dropping one inline answer restored a composer quote for the other
  remaining answer, and an edited plain answer lost its tie when a second
  answer was returned. It also found the queue label could use a stale
  `pending_answer` after delivery and that the single-answer unit test's merge
  callback ignored the returned text. All four were fixed and covered by
  tests; the review did not run the repository suites itself.

## Limits

- Answers held before Pi starts (`cancel_held`) still have no reply target on
  their wire (`HeldMessage` is only command ID and text), so a held answer
  beside a draft still comes back without its question. Carrying it would need
  a contract field the issue rules out; left for a separate change.
- An inline quote is the existing excerpt (first sentence, at most 160
  characters). Two questions whose opening sentences are identical look the
  same inline; the entry key stays only in `reply_to` when the field can
  still use its one quote.
- The queue row only names open questions present in the snapshot when the
  open-question feature is on, whose `pending_answer` matches, and whose text
  is unique in the queue; ordinary replies to agent messages have no question
  text without a wire change. Very long pending answers beyond the snapshot's
  preview bound also stay unnamed.
- No installed host was changed; the live trial remains.

## Decisions for later review

- **Quote inline only when one composer quote cannot carry all ties.**
  Alternative: quote every returned answer above it. Leaving a single answer
  plain keeps the accepted single-answer behaviour (composer quote plus
  `reply_to`) and its editing path unchanged.
- **Format the field in the browser from the existing `reply_to` wire.**
  Alternative: have the daemon return pre-quoted text or a new field. Only the
  browser knows the draft and whether its one quote is available, and the
  issue asks for no protocol or stored-data change.
- **Remember the inline form in the tab's returned record.**
  Alternative: infer it from the field text and remaining items. After an edit
  drops one item the remaining text alone looks like a plain single answer and
  would wrongly attach its question to the whole field. This flag stays in the
  browser's session record, not the daemon's.
- **Read the queue row's question from the snapshot's `pending_answer`.**
  Alternative: add the question to the queue wire. The snapshot already
  projects pending open-question answers, so the label costs no protocol
  change; it is skipped when ambiguous or already answered in history.
- **Leave held-before-start answers untied.** Alternative: add `reply_to` to
  `cancel_held`. That widens the contract for a stage the issue did not name,
  against the no-contract-change rule.
