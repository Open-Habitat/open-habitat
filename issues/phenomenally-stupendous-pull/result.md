# Return divider counts cards

The divider used a message-only list: assistant text, incoming agent letters and participant messages. View and file offers are saved as native notices (`kind: unknown`) and were missing from that list. An offer has a creation time, its notice has a posting time, and the native entry has a write time. The last-seen mark is a native entry key, not a time. The fix compares native branch positions, so an offer written after the mark counts even if its payload time is older.

The divider now starts at the first unread rendered history row. This also covers plain notices, messages in either direction, saved process notifications and wake lines. Transient notices and the live worker/helper and wake controls are outside the saved timeline.

## Decisions for later review

- Keep grouped turns as one marked row rather than split them around a checkpoint. Include later saved tool results in the turn's extent. Place the divider in display order, but persist progress in native order so a rearranged row cannot skip an unread gap.
- Exclude view offers on installations that cannot render them rather than mark an empty row. Wait for view availability when an offer could be part of the return batch.

## Verification

The host-backed view offer appeared without a divider before the fix. Focused web checks passed (2,558 tests). Browser specs `reply-view-file` and `conversation-return` passed in three runs with two workers (36 cases total). Evidence: `/var/tmp/agent-keep/phenomenally-stupendous-pull/`. No live deployment was performed by this worker.

Focused self-review checked row identity, native versus rendered order, contiguous acknowledgement, and delayed view availability. This changes browser presentation and reading progress only, with no session, wire contract, daemon state, or authorization change.
