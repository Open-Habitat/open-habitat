# What should the agent repeat?

Discussion draft. **Try a hint on the next ordinary message first.** Tell Pi
which recent reply endings appeared in the sending tab, not whether the
person understood them. Pair it with a writing rule that works even without
a hint. The choice is whether adapting *before the person next writes* is
worth sending reading activity from an otherwise silent browser.

## Four conversations to try

- **Three open questions.** The agent asks which date to use, then finishes
  two unrelated checks. Today each update can end with the same checklist.
  Ask once, report the checks, and bring back just the date when it blocks
  the next step. Seeing the question never supplies a date.
- **A redundant recap.** After reading the comparison, the person asks
  “What would the second option cost?” Lead with the price. Don't retell
  the comparison. If they ask for a recap, give it regardless of the hint.
- **Five replies after several hours away.** The person types “Can we go
  ahead?” without scrolling. Four updates concern successful checks; one
  says the sample was incomplete. Lead with the exception and its effect
  on the decision, not five summaries or “You missed five messages.”
- **Half a report.** The person reads the first screen while Pi finishes a
  long report. Its conclusion is below the fold. A useful next answer
  starts with that conclusion. No hint can change text already streaming,
  or identify the paragraph where the person stopped.

## What the browser knows

| Signal | What it can tell us |
| --- | --- |
| Rail (*Sinun vuorosi*) | The browser compares the latest finished reply per conversation with a first-look baseline and seen IDs shared across tabs for that identity. Showing the conversation can mark the latest seen. Five replies in one conversation are not five rail items. A question can still need an answer. |
| Saved reading position | An entry and offset let this tab restore a place on this device. Jumping there or to the bottom says nothing about skipped rows. |
| *Uutta, kun olit poissa* | On return, the divider counts a fixed batch of timeline rows, not just replies. The number below the viewport excludes gaps above it. New arrivals can be observed without joining the batch. Neither a cleared batch nor a missing divider means “all read.” |
| Row end | The away tracker marks a row version when its bottom stays in the visible feed for one second with the page visible. It keeps gaps, remembering later seen versions separately from the contiguous checkpoint. A changed end can make a grouped row new again. |

The last signal is useful **as evidence of display only**. Auto-follow can
show an ending to an empty chair; someone can read a notification or another
device without showing it here. The away checkpoint lives in session storage,
not on the host. A first visit or missing checkpoint starts at the current
tail without observing any of those endings. Never export that baseline as
positive evidence. See `web/src/app/{replySeen,conversationStore,useReadingPosition,useNewSinceAway}.ts`
and `HistoryView.tsx`.

For this proposal, count only **finished assistant replies with visible prose**,
once per reply, not tool results, notices, questions in separate controls or
streaming fragments. Reuse the dwell test on the final rendered reply version.
Keep the observed range distinct from the initial baseline. If a grouped row
cannot be matched to a finished reply, the branch changed, or history is
incomplete, omit the hint rather than infer zero. Never turn a later seen
reply into evidence for a skipped one.

Two useful precedents: gasm's [attention queue](https://github.com/raine/gasm/blob/06dc1ae0eb6ced1954a42eae3cbce490a3d3b3c0/docs/src/content/docs/workspace.md#attention-queue)
puts the oldest requests for input before recent unread completions. Orca's
[experimental inbox](https://github.com/stablyai/orca/blob/d180d54f36d094ae313bb8ac016ce145299d31d9/docs/site/content/docs/activity.mdx#experimental-activity-inbox)
syncs read marks across paired devices but won't clear items that still need
input. These are ways to help the reader triage work, not evidence that the
model needs a receipt for each reply. Keep the distinction between attention
and decisions without introducing device sync.

## Where a hint could travel

The composer routes a message through `BrowserConversation.tsx` to an ordinary
send, a held send if Pi hasn't started, or a queue command while working.
Enter normally steers between tool calls; Alt+Enter selects the other mode,
usually follow-up after the turn. The daemon can combine held messages into
one prompt. Pi's queues contain text; taking messages back restores only
confirmed removals. A browser steer that races the end of a turn can even
start a prompt (`admitMessage` in `internal/daemon/conversation_linux.go`;
[conversation controls](../../docs/product.md#conversation-and-steering-the-work)).
**An automatic steer is not a silent notification.** Neither queue is a safe
way to deliver a read event.

For both designs, make sharing opt-in and explain that the hint reaches the
model provider. Use only this conversation and the sending tab, never the
furthest mark across devices. Disable in multiplayer, including for the
owner: even an unnamed hint could reveal another participant's activity.
The daemon checks eligibility, not a browser-supplied identity. Accept only
bounded counts and known states, render fixed text, and keep it separate
from the person's words, history, recall, logs and take-back. No timestamps,
scroll offsets, device IDs or quoted excerpts. No change to rail or question
state. Both designs need a way to add transient model context; an extra JSON
field alone does not make Pi see it.

### A. Snapshot when the person sends (recommended)

Example context immediately before “Can we go ahead?”:

> Habitat · At send time in this tab, the last 5 completed reply endings had not been shown for one second.

After reading three in order:

> Habitat · At send time in this tab, 3 of the last 5 reply endings were shown; the newest 2 were not.

After all five:

> Habitat · At send time in this tab, all 5 recent reply endings were shown.

Use a window of at most five consecutive tracked replies ending at the
current tip. Report the actual window size. Omit mixed patterns with holes
in this version. No message means no traffic, wake or model call. The cost
is one line on an existing request. The snapshot can age while queued and
cannot help a running agent whose reader stays silent.

**Guide for Pi:** “Write updates for someone who may read them together.
Ask once; repeat only a changed or blocking question. Use the send-time hint
to lead with relevant results that may be new. Don't announce read status,
assume approval or suppress an important warning. The person's words win.”

**Work: medium.** Web computes the window before sending or jumping to the
end. Add optional window size and trailing unseen count to the v1 send
contract. Daemon binds them to the command and matching history tip, drops
stale or ambiguous hints and supplies context only for that prompt. First
prove Pi can consume it without changing native message text. Later queue
support needs the same snapshot per original message, not a fresh reading
at dequeue; discard on take-back, and omit on ambiguous joined prompts.

### B. Update a running agent without steering it

Example at the next model request already needed for the ongoing work:

> Habitat · Since this turn began, this tab has shown the endings of the two replies immediately before this turn.

When idle, send nothing until the person's next message, then use A. While
running, only the initiating tab reports a changed, contiguous observation.
Coalesce to the latest state. Consume once at an existing request boundary;
if the turn ends first, discard it. Never interrupt a tool, schedule a
continuation, or wake Pi. A single long generation gets no live benefit.
Unlike A, the host learns about reading even when the person says nothing.

**Guide for Pi:** “This is display context, not a new request. Continue the
task. Skip unchanged background in your next update, but keep unresolved
blockers explicit. Never reply to the hint or treat it as consent.”

**Work: large.** In addition to A, web needs a turn-scoped reporting channel
and a stop condition on disconnect, opt-out or sharing. The v1 contract needs
a bounded progress update tied to the initiating session and turn. The daemon
must reject late updates, hold only the latest in memory and clear it on
turn end. This needs a Pi integration that can amend an already planned
request without causing one. If unavailable, fall back to A, not steer.

## Smallest trial and decision

Try A in one private conversation, only on ordinary text sends to an already
idle Pi. Skip held, queued, automated and shared messages. Start with a
known baseline in the same tab. Compare the guide alone against the guide
plus the hint using the four examples above. For the five-reply case, send
before scrolling, then repeat with three and all five endings shown. Also
skip the middle reply and try a fresh device: neither should claim a clean
read history. Check that the original prompt survives recall unchanged and
that reading alone creates no request to Pi.

Choose A if it improves the first sentence after a return without hiding a
blocker. If the guide alone works just as well, keep only the guide. Consider
B only if repeated updates **before the next send** remain the main problem
and sharing silent reading activity is acceptable.
