# Result

Stop no longer leaves text it returned only in the browser tab. The daemon
keeps what Stop took back as not delivered messages, the page ties them to the
field it fills, and Stop clears the queue and stops the turn in one request.

## What changed

- `internal/daemon/conversation_linux.go`: `POST …/clear_queue` accepts an
  optional `stop: true` alongside `unanswered: true`. After Pi confirms the
  clear, the same request starts the turn abort under the same command ID and
  reports `stop: pending` or `rejected` in the reply. Returned person texts
  stay in the conversation's `.unsent` record as undelivered instead of being
  dropped, and the reply names them in an optional `returned` list (id and
  text). Texts that history already has are marked delivery unknown; queued
  texts history lacks are certain.
- `internal/daemon/held_linux.go` and `unsent_linux.go`: taking back waiting
  messages (`cancel_held`) leaves the person's texts as undelivered under their
  command IDs too. Closing an empty conversation still works when only taken
  texts remain, and drops their record with the conversation.
- `admitMessage` accepts an optional `replaces` list (`pi-message.schema.json`),
  the one optional contract field this adds. A send naming returned texts is
  refused with 409 `replaces_gone` and writes nothing if another tab has
  already sent or removed any of them; otherwise the new message is admitted
  and the old undelivered records leave the `.unsent` file in the same write.
- `web/src/app/ConversationActions.tsx` and `conversations.ts`: Stop sends one
  `clear_queue` request with `unanswered`, `stop` and `stop_target`, with
  `keepalive: true`, and starts it synchronously on the press when nothing is
  in flight. `cancel_held` also uses `keepalive`. A lost reply is recovered
  from the daemon's undelivered list. A refused Stop settles as rejected so
  Stop works again.
- `web/src/app/returnedMessages.ts` and its hooks: returned messages stay tied
  to the daemon's undelivered copies. The tab that got the reply shows them in
  the field and hides their cards while the field holds them; the same tab
  keeps the field across a reload, a new tab shows one undelivered card, and
  another tab's send or removal retracts an untouched field. Sending the
  field's text travels through the ordinary send path with `replaces` (so
  model choice, reply quote, queue mode and send drawing are unchanged).
  Text added around them keeps the daemon copy; returned words removed from
  the field or sent resolve it. An ordinary draft remains in `sessionStorage`.
- `CHANGELOG.md` and `docs/operations.md` describe the behaviour.

## Proof

- `internal/daemon/pi_unanswered_linux_test.go`:
  `TestStopRequestClearsAbortsAndKeepsReturnedTexts` drives one
  `clear_queue` request with `stop: true`, sees `stop: pending`, the abort
  written to Pi, the returned text kept as undelivered with its original ID,
  nothing sent by itself, and one send after the person's press (a second
  press 404s).
- `internal/daemon/unsent_linux_test.go`:
  `TestASendReplacesUndeliveredTextsAtomically` proves a replacing send drops
  the old record in one write and a gone target refuses without writing the
  new message; `TestReplacesIsValidatedFromTheDecodedBody` proves malformed,
  duplicate and agent-route lists are refused before admission; a taken-back
  message stays undelivered across a daemon restart without reaching Pi, then
  is discarded; a Stop clear keeps a restored waiting message as undelivered.
  Affected held, close and cancellation tests pass under the focused Go runner
  with the race detector.
- Browser (`web/tests/queued-send.spec.ts`, all cases pass; the new ones;
  the closed-tab case was run on `main` in a temporary worktree first and
  failed: status had 0 undelivered messages instead of 1):
  - Stop returned text survives a closed tab: same tab reload keeps the field
    once; a new tab shows one not-delivered copy; two open tabs see one copy,
    sending in one removes it from both and native history has it once; after
    reload it does not return.
  - Sending Stop returned text from the field replaces the daemon copy once:
    the editor clears, the other tab's card disappears, status has no
    undelivered message and native history has it once.
  - Removing a Stop returned message leaves it gone after reload, in the field
    and in native history.
  - Closing the tab at the Stop press stops the turn and leaves the returned
    text as the one undelivered message; nothing reached Pi.
- `web/src/app/returnedMessages.test.tsx` proves a send keeping the draft
  (an editor note) does not carry `replaces`, sending the field's text names
  the returned IDs and whether they are the whole text, an untouched field is
  retracted when another tab acts, an edited field is not, and a later message
  sent while a record is detached gets no stale IDs; the outbox test proves a
  queued message keeps its `replaces` fields.
- `web/tests/browser-conversation.spec.ts` late-steering restore and refused or
  unknown Stop, and `web/tests/lab-composer-area.spec.ts` Esc Stop and
  `lab-composer-stack-gaps.spec.ts` restore-queue cases pass. Web typecheck,
  Biome, fast web tests and contract generation/validation pass.

## Independent review

An independent Claude review of the first final diff found seven page-side
defects and several minor daemon points: a send keeping the draft discarded
the daemon copy, the copy was discarded before the replacing send, the exact
send shortcut bypassed ordinary send semantics and could silently fail, a
refused Stop left Stop pending, multi-message sends lacked send-once
protection, programmatic edits discarded the copy, and an unanswered returned
message was marked certain. They were fixed with the `replaces` replacement,
the ordinary send path, keep-draft handling, `replaces_gone` handling and
edit retention described above; the reviewer's note about `Settled` keeping
text was removed and the retention consequences are recorded under Limits.

A second Claude check of the amended diff found the `replaces` validation was
computed before decoding, an edited field was still retracted when another
tab resolved the card, `replaces_gone` was silent on mixed drafts, and kept
or outbox sends still discarded the copy before sending. Validation now runs
on the decoded body, edited fields are kept, a gone replacement gives mixed
text back with the ordinary refusal notice, and kept/outbox messages carry
`replaces` and `replaces_only` with their detached record until sent or
discarded.

A third Claude check found the detached record still handed its IDs to later
messages, a second restore could discard a detached owner's copies, and a
declined send or reattached refusal could keep the record detached or
replaced. Detached records now refuse to hand out IDs again unless the text
still contains their words, a second restore leaves a detached owner's copies
alone, declined sends reattach their record, and reattaching clears the
replaced mark so a later other-tab send retracts an untouched field. A fourth
Claude check found no material finding; its two minor hardening notes (an
edited field on reattach, and matching outbox cancel IDs to the detached
record) were also closed.

## Limits

- No installed host was changed; the trial on a real installation remains.
- If the browser loses the Stop reply and the daemon was upgraded or restarted
  between the request and the recovery read, the next page shows the kept text
  as an undelivered card rather than restoring it straight to the field; the
  text is still not lost.
- A returned message stays in the bounded `.unsent` file until the person
  sends or removes it or closes the conversation. Like other undelivered
  messages, it pins the conversation record (the daemon keeps at most 129
  records) and marks the conversation as not delivered in the rail while the
  daemon copy exists, even in the tab that holds the text in its field.
- The page's per-tab tie to returned IDs is in `sessionStorage`; if the tab
  closes after editing around the returned text, the edited wording is an
  ordinary draft and may be lost, while the sent words remain as the daemon's
  not-delivered card.

## Decisions for later review

- **Reuse the undelivered record rather than add a browser-persistent draft.**
  Alternative: move the draft to `localStorage` or another stored record. The
  daemon already owns multi-tab truth, crash/upgrade retention and send-once
  semantics, and reusing it needs no new stored record and only the optional
  `replaces` contract field. A browser store would need its own cross-tab claim
  and could show two sendable copies.
- **One Stop request carrying clear and abort.** Alternative: send both
  requests from the page. Awaiting the clear left the abort unsent when the tab
  closed, and firing both exposed the daemon's mutually exclusive clear/abort
  guards; combining them makes the press one durable write with `keepalive`.
- **Keep the field view in the tab that pressed Stop and the not-delivered
  card elsewhere.** Alternative: always show the not-delivered card after Stop.
  Keeping the returned text in the field preserves the existing Stop
  behaviour; the daemon copy is the durable fallback and the single owner
  across tabs.
- **Send through the ordinary send path with `replaces`.** Alternative: send
  through the existing undelivered send action. That action sends the stored
  text without the draft's model choice, reply quote or queue kind; the
  optional `replaces` field keeps the ordinary send semantics and still makes
  replacement one daemon write. A gone target clears the field and does not
  resend.
- **Keep returned words when the field changes around them, drop them when
  the words themselves are removed.** Alternative: discard the daemon copy on
  any field change, or never discard it. Dropping only words no longer in the
  field keeps programmatic appends (rewind, notes, dictation) from losing sent
  text without bringing back text the person deleted. An in-place edit inside
  the returned words counts as removing them; the daemon copy is discarded.
- **A replacing send names the old records rather than trusting a prior
  discard.** Alternative: discard the old rows before sending, or send through
  the undelivered send action. Naming them in `replaces` makes admission and
  removal one write, refuses when another tab already acted, and keeps
  ordinary send fields (model choice, reply quote, queue kind). A kept or
  outbox message carries the same IDs while its record stays detached.
