# Result

The opening unread batch now follows its native results when an older page folds them into a turn. Paging does not acknowledge the batch. The divider counts the same opening items, while the jump counts current unread row ends below the viewport. Seeing the merged turn for the usual dwell acknowledges both results without clearing an unrelated message between them in native history.

The Chromium regression uses the synthetic host's real native pager. It saves the checkpoint by opening the conversation, returns across the 1,000-entry boundary, and loads the calls' page. With the old code the replacement turn lacked its unread mark. With the fix, the divider stays at 5/5, the downward jump counts four visible-timeline targets below the viewport, and dwell on the replacement turn reduces the divider to 3/5. The unrelated native gap remains unread and the seen turn is recorded beyond it. Unit coverage also checks that later live entries do not join the opening batch and that a live refresh can omit a trailing result without moving the divider to the next message.

This is host-backed synthetic evidence, not a live-host, cross-engine or full-gate run.
