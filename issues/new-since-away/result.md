# Experimental first slice

In the person's own browser conversations and read-only history, the return divider marks new agent replies, incoming agent letters and participants' messages. A return from the end opens at the divider if the batch does not fit; returning to an older reading place keeps that place and offers a jump. Rows lose their unread mark after their end is visible for about a second. The divider stays for the visit (typing in the composer dismisses it), and a later visit starts at the remaining unread rows.

## Decisions for later review

- **Store reading progress in the browser, per identity and conversation.** Use the same tab lifetime as the existing scroll anchor. Store a native entry key, never message text. Native history is shared by its readers and should not receive browser reading events. Daemon state would support cross-device reading, but introduces a lasting per-reader write path and retention policy for a presentation preference. The experiment does not need either. No ADR or wire change; the setting uses the existing experimental preference.
- **Persist a contiguous checkpoint.** Keeping a set of every seen entry would preserve out-of-order reads across visits, but would grow with the conversation. Someone who skips an unread row can see a later row marked new again on the next visit. The batch is fixed on opening so fresh arrivals do not move the divider or change its denominator while someone reads.
- **Fall back to the existing opening when the checkpoint is absent from the loaded window.** This is safe for compacted or rewritten histories. Bounded older-page lookup for an unread checkpoint, distinguishing a removed checkpoint from an old one, is follow-up work. The existing position lookup still handles an older scroll anchor.
- **Start at the rendered row boundary.** Use the existing turn structure instead of splitting it, so a grouped turn counts once. The first slice uses visible-end dwell, not automatic acknowledgement on a fast pass; distinguish a real reader gesture from programmatic jumps before adding that rule. The clock-time subtitle and participant-side shared and worker-detail views remain open; leave this issue open for those parts.

## Verification

Focused web checks passed (2,487 tests). The conversation-return and experimental settings browser specs passed with two Chromium workers and three repeats (33 cases). Logs: `/var/tmp/agent-keep/new-since-away/`.

## Review

Focused self-review: checked native keys versus aliases, first visits and missing checkpoints, continuity across gaps, identity scoping, hidden-tab writes, and the ordering of anchor restoration and divider placement. There is no daemon reading state, session, wire schema, or authorization change.
