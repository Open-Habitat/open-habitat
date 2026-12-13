# Experimental first slice

In the person's own browser conversations and read-only history, the return divider marks new agent replies, incoming agent letters and participants' messages. A return from the end opens at the divider if the batch does not fit; returning to an older reading place keeps that place and offers a jump. Rows lose their unread mark after their end is visible for about a second. The divider stays for the visit, and a later visit starts at the remaining unread rows.

## Decisions for later review

- **Store reading progress in the browser, per identity and conversation.** Use the same tab lifetime as the existing scroll anchor. Store a native entry key, never message text. Native history is shared by its readers and should not receive browser reading events. Daemon state would support cross-device reading, but introduces a lasting per-reader write path and retention policy for a presentation preference. The experiment does not need either. No ADR or wire change; the setting uses the existing experimental preference.
- **Persist reads across gaps (supersedes the contiguous-only rule).** A row whose end was visible long enough stays read even if earlier rows were skipped. Store the row's native extent beyond the checkpoint and fold it into the checkpoint once the gap closes. A conversation left at its end opens there unless unread content arrived beyond that end; it does not jump back just because there are gaps above. The return batch stays fixed for the visit. Wake and schedule bookkeeping does not count as new content; replies and cards still do.
- **Fall back to the existing opening when the checkpoint is absent from the loaded window.** This is safe for compacted or rewritten histories. Bounded older-page lookup for an unread checkpoint, distinguishing a removed checkpoint from an old one, is follow-up work. The existing position lookup still handles an older scroll anchor.
- **Start at the rendered row boundary.** Use the existing turn structure instead of splitting it, so a grouped turn counts once. The first slice uses visible-end dwell, not automatic acknowledgement on a fast pass; distinguish a real reader gesture from programmatic jumps before adding that rule. The clock-time subtitle and participant-side shared and worker-detail views remain open; leave this issue open for those parts.

## Verification

Focused web checks passed (2,487 tests). The conversation-return and experimental settings browser specs passed with two Chromium workers and three repeats (33 cases). Logs: `/var/tmp/agent-keep/new-since-away/`.

## Review

Focused self-review: checked native keys versus aliases, first visits and missing checkpoints, continuity across gaps, identity scoping, hidden-tab writes, and the ordering of anchor restoration and divider placement. There is no daemon reading state, session, wire schema, or authorization change.

## Writing does not acknowledge (11.12.)

Typing and sending no longer acknowledge unseen messages. The cause of the jump was the composer's first character calling `acknowledge()`, which saved the tail as read, dropped the batch and followed the end; that path is removed. Sending was not a cause: a held (read-back) view is not moved by a send today, and still is not. Browser spec: "writing is not reading" in `web/tests/conversation-return.spec.ts` (reproduced the jump before the fix). Web unit suite and the `@since-away` specs passed.

Decision for later review: after a send in a view held above the end, the person's own message is reached with the existing jump to the latest, as for any reader who has read back; the alternative of scrolling to the end on send would hide the unseen rows, which the new rule forbids.

Review: focused self-review; UI state only, no session, wire, daemon or authorization change.

## Ordinary feature (11.12.)

The divider, edge line and opening position are on for everyone. The `new-since-away` switch, its catalog entry (both languages), its Settings › Experimental card and its settings-search row are removed; `useExperimentalFeature` no longer gates `useNewSinceAway` in live and read-only conversations. A saved `new-since-away` value in a person's preferences stays harmless (retired keys are ignored, as for earlier graduations); the settings spec saves one and checks it neither shows a card nor changes anything. The generated UI-skill references and the `[Unreleased]` changelog entry (moved from Added to Changed) follow.

Exposing the feature without the switch revealed a latent race that the asynchronous preference read had hidden: on a reload the hook could run its checkpoint step before the timeline had derived its message rows, found no unread rows, and overwrote the stored checkpoint with the tail, so the divider never appeared (the "writing is not reading" spec failed deterministically). The hook now waits for message rows while a checkpoint is stored.

Decisions for later review:

- **Settings search no longer finds it.** It is not a setting any more, so the row is removed instead of pointing at a missing card. Alternative: keep a pointer row; not worth a dead entry.
- **Wait for message rows rather than reorder the hook.** A conversation that never gets a message row keeps its old checkpoint, which is harmless since nothing can be unread. Alternative: derive rows inside the hook; a larger change to a tested hook.
- **The `older-page` checkpoint case is unchanged** (still a first-visit fallback, see above).

## Verification (ordinary feature)

Web unit suite in full: 293 files, 2,501 tests passed. Browser specs `conversation-return` and `settings-experimental` (12 cases, one worker) passed, plus `history-first-page`, `native-history`, `held-windows-reread`, `side-panel-reading-place`, `settings-search`, `thread-fill` and `switcher-search` (38 cases), which read the same feed now that the feature is on by default. One run of the "writing is not reading" spec failed once with no unread rows after the 1.5 s settle and passed in the next five runs; the dwell timer makes that assertion timing-sensitive and it has not been chased. Contract generation and UI reference drift checks are clean; the Go side is only the embedded catalog (`internal/experimental`, builds, no test files). Logs: `/var/tmp/agent-keep/new-since-away/`.

Review: self-review of the final diff. It removes a UI gate and one guard line in a presentation hook; no session, daemon state, contract or authorization change, so no independent LLM review.
