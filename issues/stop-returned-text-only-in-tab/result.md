# Result

Stop no longer leaves text it returned only in the browser tab. The daemon
keeps what Stop took back as not delivered messages, the page ties them to the
field it fills, and Stop clears the queue and stops the turn in one request.

## What changed

- `internal/daemon/conversation_linux.go`: `POST …/clear_queue` accepts an
  optional `stop: true` alongside `unanswered: true`. After Pi confirms the
  clear, the same request starts the turn abort under the same command ID.
  Returned person texts stay in the conversation's `.unsent` record as
  undelivered (`taken`, certain) instead of being dropped, and the reply names
  them in an optional `returned` list (id and text). The existing `abort`
  endpoint and explicit queue restore stay as they were.
- `internal/daemon/held_linux.go` and `unsent_linux.go`: taking back waiting
  messages (`cancel_held`) now leaves the person's texts as undelivered under
  their command IDs too; a sent or removed message clears the record through
  the existing `POST …/undelivered` send/discard endpoint. Closing an empty
  conversation still works when only returned (taken) texts remain, and drops
  their record with the conversation.
- `web/src/app/ConversationActions.tsx` and `conversations.ts`: Stop sends one
  `clear_queue` request with `unanswered`, `stop` and `stop_target`, with
  `keepalive: true`, and starts it synchronously on the press when nothing is
  in flight. `cancel_held` also uses `keepalive`. A lost reply is recovered
  from the daemon's undelivered list.
- `web/src/app/returnedMessages.ts` and its hooks: a returned message owns one
  daemon copy. The tab that got the reply shows it in the field and hides its
  card while untouched; after a reload the same tab keeps the field once; a new
  tab shows the one undelivered card. Sending an untouched single message uses
  the daemon's `undelivered` send action (one send even from two tabs), editing
  or deleting resolves the daemon copy, and another tab's send or removal
  retracts an untouched field. Ordinary drafts remain in `sessionStorage` as
  before.
- `CHANGELOG.md` and `docs/operations.md` describe the behaviour.

## Proof

- `internal/daemon/pi_unanswered_linux_test.go`:
  `TestStopRequestClearsAbortsAndKeepsReturnedTexts` drives one
  `clear_queue` request with `stop: true`, sees the abort written to Pi, the
  returned text kept as undelivered with its original ID, nothing sent by
  itself, and one send after the person's press (a second press 404s).
- `internal/daemon/unsent_linux_test.go`: a taken-back message stays
  undelivered across a daemon restart without reaching Pi, then is discarded
  and its file removed; a Stop clear keeps a restored waiting message as
  undelivered. The existing held, close and cancellation tests pass.
- Browser (`web/tests/queued-send.spec.ts`, all 25 cases pass, the three new
  ones prove the issue):
  - Stop returned text survives a closed tab: same tab reload keeps the field
    once; a new tab shows one not-delivered copy; two open tabs see one copy,
    sending in one removes it from both and native history has it once; after
    reload it does not return.
  - Removing a Stop returned message leaves it gone after reload, in the field
    and in native history.
  - Closing the tab at the Stop press stops the turn and leaves the returned
    text as the one undelivered message; nothing reached Pi.
- `web/tests/browser-conversation.spec.ts` late-steering restore and refused or
  unknown Stop, and `web/tests/lab-composer-area.spec.ts` Esc Stop and
  `lab-composer-stack-gaps.spec.ts` restore-queue cases pass.
- Focused Go tests over the affected daemon tests pass; web typecheck, Biome
  and the fast web suite were run.

## Limits

- No installed host was changed; the trial on a real installation remains.
- If the browser loses the Stop reply and the daemon was upgraded or restarted
  between the request and the recovery read, the next page shows the kept text
  as an undelivered card rather than restoring it straight to the field; the
  text is still not lost.
- The daemon keeps returned texts in the same bounded `.unsent` file; a very
  old returned message stays until the person sends or removes it or closes the
  conversation.

## Decisions for later review

- **Reuse the undelivered record rather than add a browser-persistent draft.**
  Alternative: move the draft to `localStorage` or another stored record. The
  daemon already owns multi-tab truth, crash/upgrade retention and send-once
  semantics, and reusing it needs no new stored record and no contract change
  beyond an optional response field. A browser store would need its own
  cross-tab claim and could show two sendable copies.
- **One Stop request carrying clear and abort.** Alternative: send both
  requests from the page. Awaiting the clear left the abort unsent when the tab
  closed, and firing both exposed the daemon's mutually exclusive clear/abort
  guards; combining them makes the press one durable write with `keepalive`.
- **Keep the field view in the tab that pressed Stop and the not-delivered
  card elsewhere.** Alternative: always show the not-delivered card after Stop.
  Keeping the returned text in the field preserves the existing Stop
  behaviour; the daemon copy is the durable fallback and the single owner
  across tabs.
- **Editing or deleting the field resolves the daemon copy.** Alternative:
  keep the original text as undelivered after an edit. Discarding it means the
  original sent text does not return after the person has changed or deleted
  it; an edited draft then behaves like any ordinary draft in the tab.
