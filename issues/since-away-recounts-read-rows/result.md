# Keep reads across gaps and return to the end

Reading a row no longer depends on reading all the rows before it. If someone reads at the end and comes back later without new arrivals, they stay at the end. Earlier skipped rows are still unread, not silently acknowledged.

## Decisions for later review

- **Keep a compact checkpoint plus both native boundaries of each row seen beyond a gap.** A contiguous checkpoint alone recounted later rows, and saving every read forever would grow with the conversation. Fold the extra keys into the checkpoint as gaps close. A turn that grows or absorbs an orphan result can be unread again because the old row did not cover the new grouping. The existing fallback when the checkpoint is no longer in the loaded page is unchanged.
- **Remember the last reached end separately from reads.** Reaching the end need not acknowledge earlier rows. When a following view reopens, only unread rows added beyond that end can reposition it. A view left at an older reading place still restores that place. The divider and its batch stay fixed for the visit; dwell also records live arrivals without adding them to the current count.
- **Keep wake and schedule bookkeeping visible but out of the count.** Counting wake lines, schedule changes and scheduler launch lines/prompts made a single automated run look like several new messages. The resulting replies, notices, and view and file cards still count. Filtering all agent output from an automated run would hide results the person may want to read.

## Verification

The browser regression re-opened above the tail before the fix, and a row read after a skipped one was marked unread again. The focused web suite passed (2,573 tests), and the conversation-return and reply-view-file specs passed three repeats each with two Chromium workers (51 cases). The browser cases also cover hidden first load and typing without marking earlier rows read. After rebasing onto the reading-anchor fix, the two specs and the focused web suite passed again. The tall-reply regression passed all six cases after its assertion accepted either floating jump in a held view. Logs: `/var/tmp/agent-keep/since-away-recounts-read-rows/`.

## Review

Focused self-review and a targeted independent GPT‑6 Astra review covered native row versions, hidden/visible opening and separator anchoring. The review caught the risk of treating a regrouped turn as read from its final result alone and the missing reinitialization after a hidden first load; both are fixed and tested. A pre-existing paging case that can strand the divider was filed separately, without a lane. No session, wire contract, daemon state or authorization changed.
