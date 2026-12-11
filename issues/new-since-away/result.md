# Experimental first slice

In the person's own browser conversations and read-only history, the return divider marks new agent replies, incoming agent letters and participants' messages. A return from the end opens at the divider if the batch does not fit; returning to an older reading place keeps that place and offers a jump. Rows lose their unread mark after their end is visible for about a second. The divider stays for the visit, and a later visit starts at the remaining unread rows.

## Decisions for later review

- **Store reading progress in the browser, per identity and conversation.** Use the same tab lifetime as the existing scroll anchor. Store a native entry key, never message text. Native history is shared by its readers and should not receive browser reading events. Daemon state would support cross-device reading, but introduces a lasting per-reader write path and retention policy for a presentation preference. The experiment does not need either. No ADR or wire change; the setting uses the existing experimental preference.
- **Persist a contiguous checkpoint.** Keeping a set of every seen entry would preserve out-of-order reads across visits, but would grow with the conversation. Someone who skips an unread row can see a later row marked new again on the next visit. The batch is fixed on opening so fresh arrivals do not move the divider or change its denominator while someone reads.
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
