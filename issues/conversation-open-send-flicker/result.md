# Stop the conversation from jumping on open and send

On opening, the stream waits to show its history until it knows where to start. An explicit search hit wins, then a saved reading place. Otherwise it starts at the unread divider for a fresh batch that does not fit at the end, or at the end. Tail following, resize restores and the side-panel restorer do not position intermediate pages. An intentional scroll can cancel recovery of a saved place and hold the row the reader chose instead.

A direct send makes room for the work strip and the next-waiting dock when the optimistic bubble appears. The strips use their normal dimensions but do not expose controls or report work before the host confirms it. They replace those spaces as status and acknowledgement arrive; reply text can still grow normally.

## Verification

- Both final Chromium regressions failed on the unfixed production bundle. The opening trace sampled nine distinct positions in three seconds while a since-away conversation paged back to its saved place. The send trace sampled three positions with the native write and the POST acknowledgement deliberately separated. The send fixture holds before emitting reply text, so it measures the handoff rather than normal reply growth. These are synthetic reproductions, not a reconstruction of the original recording's exact event timing.
- Both regressions passed 20 repeats each with two Chromium workers, 4× CPU throttling and up to 250 ms of seeded API jitter.
- Focused web lint, type checking and 2,587 unit and component tests passed. The focused conversation return, next-waiting, tall reply, reply-to-card, lab conversation scroll, composer gaps and send trace specs passed (42 cases). No live installation was changed or tested. Synthetic logs are under `/var/tmp/agent-keep/conversation-open-send-flicker/`.
- Focused self-review and independent GPT-6 Astra and Claude Fable reviews covered opening ownership and send delivery. The fixes also preserve reader takeover during paging, keep a saved place across a stale history read, and distinguish the outgoing command from stale settlement. Unit cases exercise cancellation, an older settlement crossing a new send, a handled command that starts no turn, and queueing behind a send. No session, wire contract, daemon state or authorization changed.

## Decisions for later review

- Keep measuring older pages but do not paint them at interim tail positions. Showing a temporary tail was faster to first content but took the reader through positions they did not choose. Release this hold as soon as the real target is available, not on a fixed delay. An intentional scroll takes over the available page rather than triggering a different automatic jump.
- A slow view catalogue should not hide readable history. Show that history and place any deferred unread batch when offers can be counted. A saved reading place or reader gesture still takes priority.
- Use the existing strips to reserve space rather than show provisional work or open the dock before its acknowledgement. This keeps the layout independent of delivery order without changing what the controls promise.
