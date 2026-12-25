# Result

Stop now returns an answer with the question it answers, an ordinary or
queued send on its way survives the tab closing where the browser's keepalive
allows, and a Stop pressed while a message is being written still stops the
turn instead of being refused with 409.

## What changed

- `internal/daemon/unsent_linux.go`: a returned text carries an optional
  `reply_to` (`entry_key`, `excerpt`, `question`) parsed from the `<reply-to>`
  block already stored in its text; no new stored field. The question flag is
  carried when a delivered answer moves to `Settled`, so an answer Stop takes
  back after Pi delivered it still names its question. `undeliveredView` puts
  the question excerpt on a returned open-question answer as well as on native
  Pi answers, so another tab's not-delivered card shows it. Offer replies keep
  their stored block for another tab's Send but come back from Stop as bare
  text, as before, since their block is not a message excerpt.
- `internal/daemon/conversation_linux.go`: clear_queue with `stop` waits (up to
  16 s) for a message write (`send`, `steer` or `follow_up`) that is still
  pending, then clears and stops instead of refusing with `control_uncertain`.
  The wait covers Stop arriving from the same page, another tab, or a closing
  tab; `pendingKind` is in-memory only.
- `web/src/app/conversations.ts`: `send` and `queueMessage` mark their request
  `keepalive` while the serialized body fits within the browser's 64 KiB
  shared keepalive budget minus 4 KiB headroom for a Stop or queue request (up
  to 60 KiB). A larger message uses an ordinary request; the clear reply's
  optional `reply_to` is validated against the daemon's bounds.
- `web/src/app/ConversationActions.tsx`: a Stop still waiting for this tab's
  send sends its keepalive clear-and-stop on `pagehide`, so closing the tab
  does not drop it.
- `web/src/app/returnedMessages.ts` and `BrowserConversation.tsx`: a returned
  answer's reply target is kept in the existing returned-text record, shown as
  the composer quote and sent as `reply_to`. The quote is restored only when
  every returned item names the same reply and the field held no earlier
  draft; a pure edit does not reassert it, while removing the returned words
  still leaves the daemon copy resolved and keeps the quote the person still
  sees. No new stored record was added.
- `CHANGELOG.md` and `docs/operations.md` describe the behaviour and its
  60 KiB keepalive boundary.

## Proof

- `internal/daemon/unsent_linux_test.go`:
  `TestReturnedAnswerKeepsItsQuestion` drives both the waiting and delivered
  (`applyDeliveriesLocked` -> `Settled`) paths, checks the returned `reply_to`,
  the stored block for another tab, the `question` shown on the not-delivered
  view, and that an offer block is not returned as a message excerpt.
- `internal/daemon/pi_unanswered_linux_test.go`:
  `TestStopWaitsForAQueuedMessageOnItsWay` sends a steer whose Pi answer is
  delayed, sends Stop while the write is pending, and sees it wait, clear,
  return the text, report `stop: pending` and abort. `TestStopRequestClearsAbortsAndKeepsReturnedTexts`
  still passes.
- Web unit checks (`conversations.test.tsx`, `returnedMessages.test.tsx`):
  keepalive is set for small send and queue bodies and absent above the
  boundary; a clear reply carrying `reply_to` is accepted and a malformed one
  refused; the quote is restored and persisted across reload, not reasserted
  on a pure edit, kept when an edit drops the daemon copy, dropped when the
  copy resolves, and not applied to a mixed returned set.
- Browser: `web/tests/open-questions.spec.ts`
  `@open-question-stop` picks an open-question answer while the agent works,
  presses Stop, sees the composer quote, reloads with the quote, sends again
  and checks the native history entry carries `reply_to` with the question
  excerpt. `web/tests/queued-send.spec.ts` proves Stop pressed while a queued
  send's reply is held stops the turn after the tab closes and keeps the text
  once as undelivered. The final focused browser run also re-passed the four
  existing Stop-returned cases (closed tab, field resend, removal and Stop at
  close): 6 cases passed.
- Failure proof: the new Go tests failed against the old daemon code
  (Stop got 409 `control_uncertain`; returned `reply_to` was nil), the new web
  unit tests failed (no keepalive flag; no reply target), and the two browser
  cases failed on old code (no composer quote; turn stayed `accepted` after
  the closing tab's Stop). The browser route-interception case for an ordinary
  send was not kept because Playwright itself kept the old non-keepalive
  request alive; keepalive is proven by the unit test of the fetch options.
- Focused web suite (`scripts/test-focused.sh --area web`): Biome, typecheck
  and 2952 tests passed. Focused Go daemon clear/stop/held/unsent/returned
  tests passed under `-race`. Contract generation/validation passed.
- Independent Claude reviews (three calls, after OpenAI was unavailable):
  the first found settled answers losing the tie, edits clearing the quote,
  mixed returned items sharing a tie, offer lines as quotes, Stop missing
  pending `send`, and shared keepalive quota headroom; all were fixed. The
  second found the quote reasserting on every keystroke and offer blocks
  coming back degraded; both were fixed and the final check found no material
  findings.

## Limits

- No installed host was changed; the live trial remains.
- Above the 60 KiB serialized-body boundary an ordinary send or queued message
  uses an ordinary request, as the browser's shared 64 KiB keepalive quota
  requires the remainder for a Stop; if the tab closes while that larger
  request is in flight, its text can still be lost as before.
- A Stop flushed on `pagehide` is sent after the earlier send request, but the
  network could theoretically deliver it first; then the later message may be
  refused during the abort or start after it. The normal ordering is tested.
- If a pending message write does not settle within the 16 s daemon wait, Stop
  still gets 409 and can be pressed again.
- The field has one quote slot. A returned set from Stop that contains
  different reply targets, a plain message beside an answer, or an existing
  draft before Stop is merged without restoring a single question quote.
- Editing another tab's not-delivered card puts its bare text in the field and
  loses the tie; sending from that card keeps it. Keeping the tie on Edit
  needs the entry key on the undelivered wire, a contract change left for
  later.

## Decisions for later review

- **Keepalive below 60 KiB with 4 KiB reserved.** Alternative: use the full
  64 KiB per request. The browser's keepalive limit is shared by in-flight
  requests, so a near-limit send would make the Stop sent at tab close fail;
  the headroom keeps Stop inside the quota. Larger messages stay ordinary
  sends rather than entering a persisted browser store.
- **Daemon waits for a pending message write before clearing.** Alternative:
  retry the Stop from the page. A page retry dies with the closed tab; an
  in-memory `pendingKind` and bounded wait make the Stop request itself wait,
  with no new stored data. A write that never settles still ends in 409.
- **Read the reply target from the existing reply block.** Alternative: store
  reply fields on the unsent record. The block is already in the text and is
  what another tab's Send uses; parsing it at return time adds one optional
  reply field on a reply, not a stored field. Offer replies are left untied
  rather than showing their host-written offer line as a message quote.
- **Restore a quote only when unambiguous; leave mixed returned sets plain.**
  Alternative: keep tied answers as not-delivered cards instead of merging
  them into the field. That changes the Stop field flow for multiple messages
  and is left as a UX decision; the current rule never applies one question to
  another question's or an unrelated message's text.
- **Leave Edit on another tab's card untied.** Alternative: add the entry key
  to the undelivered contract so Edit can restore the quote. That widens the
  public wire for a secondary path; Send already keeps the link.
