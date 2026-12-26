---
created: 2026-12-25
updated: 2026-12-27
type: bug
status: testing
priority: normal
lane: unlaned
preparation: pending
provenance: lab-test
source_ref: taskfleet:01maq25f7ajys87p9q0c9w91mt/small
---

# Small findings of the second trial of v0.1.27

Second trial of the v0.1.27 candidate, 25.12.2026 (`1a552a543`). None was caused by the candidate's last fixes.

- A new conversation's first message is lost when the tab closes while the conversation is still opening: 400 ms round trip, sent within half a second, closed within 0.2 s; 4 of 4. An empty conversation stays in the list.
- After an upgrade an open page first says that no work was cut under a turn marked as cut by the restart. Two corrected themselves within a minute; one that waited for a worker kept saying it, with the invitation to write, until a reload.
- An answer given in the old conversation after the 45-second check of a handoff goes to the old agent only.
- During a slow handoff the held answer reads as if it were not known whether the agent got it, although Habitat holds and delivers it.
- On a phone, Back from an open view leaves the conversation instead of closing the view. 2 of 2.
- A row's time in the list jumps to *now* some minutes after the last reply with nothing new in it. Cause not found.
- The recap shows Markdown backticks as such.
- After several answers are returned by Stop and sent as one text, the agent acts on them but often leaves the questions open (16 of 24), since the text has the question but not its key.
- A keyboard focus on a conversation's row is lost when its reply arrives and the row moves to Your turn, because the row is made anew there (seen in a browser test's trace).
- A small model told an English and a Japanese speaker to pause a schedule from the shell, and for a Finnish one paused it itself without asking. A larger model named the page's buttons each time.
- Asked for a reminder at a clock time, one model asked for the time zone in 2 of 4 although the server's zone was the person's.

## Next action

Each on its own: reproduce, then fix or drop. Start with the lost first message, the notice after an upgrade, and Back on a phone.
