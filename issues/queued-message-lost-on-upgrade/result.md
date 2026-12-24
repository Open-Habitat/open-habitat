# Result

## The rule

What a person has sent is never lost silently. The daemon records every
message before it answers the sender, and drops the record only when Pi's own
history has the message or the person has it back.

- **After a planned stop** (upgrade, service restart) the cut turn continues
  once and the waiting messages follow in their order, each once.
- **After a crash, or where history cannot prove non-delivery**, the text
  stands in the conversation as *not delivered*. Only a press sends it. It can
  also go back to the field or be removed. The conversation is raised in the
  rail.

## What lived only in memory

| The person's words | Now after a planned stop | After a crash |
| --- | --- | --- |
| Follow-up or steer in Pi's queue | goes on by itself, in order | not delivered, press to send |
| Message held while Pi starts, compacts, reloads or wakes, also the first one of a new conversation | goes on by itself; the conversation itself is restored too | not delivered |
| Prompt on its way to Pi | goes on by itself if history lacks it | not delivered, or delivery unknown |
| Quoted answer to an open question, a clarification | same as a message; the question stays open until it is delivered | not delivered |
| Text answer to a dialog whose tool was cut off | stands as an answer with its question; the agent that asked is gone | same |
| Message from another conversation | goes on by itself, never joined with the person's; the sender's key still answers | not delivered, named as another agent's |
| Participant's message in a shared conversation | goes on by itself | waits for the conversation's next start and starts no tools |
| Scheduled run's prompt | goes on by itself; the run stays running | not delivered |
| Scheduled wake being delivered | was already kept as pending; it now counts as fired only when history has it | fired again, once |
| Typed `!` command | kept as text, never run again | same |
| Yes/no and approval answers | not kept: the agent asks again | same |

## How

- `internal/daemon/unsent_linux.go` keeps the record in
  `~/pi-owners/<id>.unsent` (0600, directory 0700), beside the conversation's
  owner lock and browser origin. The file goes with its last message.
- **History decides delivery.** Pi appends a user message before it asks the
  model, so once Pi is reaped a message that history lacks never reached the
  agent. Each native write is named by a digest, the history's size before it
  and its time, so an equal earlier message does not pass for it. A user
  message no known write explains makes the outcome unknown, not a resend.
- The next daemon restores the records before it serves anyone. The existing
  minute check continues the cut turn first and then hands the messages to
  Pi's queue or sends them as prompts of their own.
- Status carries `undelivered`; `POST …/undelivered` sends or discards one.
  The daemon owns the text, so a second press finds nothing.

## Upgrading from 0.1.25

The old daemon does the stopping, and it keeps nothing. The new side continues
the cut turn, also one a steering message had left standing, and says in the
conversation that a queued message may be missing. A follow-up queued then is
lost; the changelog and the operator guide say what to do before that upgrade.

## Proof

- Pinned Pi 1.11.0 with the shipped companion and a synthetic provider
  (`unsent_native_linux_test.go`):
  - none, one and two messages of each kind and mixed, with the turn in a tool
    and in the middle of a streamed answer; stopped, stopped again before the
    check, and stopped again under the continued turn. Every message once and
    in order, the turn continued once per cut, the record gone.
  - the same after a crash and a second crash: all shown, nothing sent until
    pressed, a second press refused.
  - a stop and a crash at 60 moments 9 ms apart around enqueue, consumption
    and settlement (10 in the ordinary run).
  - a queued skill, an answered dialog and the person's own Stop just before.
- The same scenario on the parent commit: turns without a queue or with a
  follow-up continued and lost the follow-up; turns with a steer were not
  continued.
- The first daemon with the companion of v0.1.25 and no record: every cut turn
  continued once and carried the "may be missing" sentence.
- `unsent_linux_test.go`: first message before any history, another agent's
  message, order with a newer message, damaged record, unwritable record,
  shell command, taken-back message, Pi ending while the daemon lives.
- Browser: `web/tests/queued-upgrade.spec.ts`, page open and reloaded, at
  1280 and 390 px.

## Independent review

A finder (gpt-6-astra) and an independent verifier (claude-fable-5-2) were
asked whether a message could be lost or sent twice. The verifier confirmed
the rule that history decides against the pinned Pi's sources. Together they
found eleven defects, all fixed, among them: Stop could let restored messages
start new turns, Edit could lose a text with a lost reply, a held message Pi
refused was dropped, and a delivered agent message's key answered with a
conflict after a restart. The fixes made after the verifier's pass were
checked with focused tests, also under the race detector, not by a further
review. The browser spec found two more: the gateway did not admit the new
route, and a steer that met a settling turn was overtaken by the follow-up
behind it.

## Limits

- No installed host was upgraded with this. That trial is what remains.
- If a running Pi refuses a message sent straight to it, the text goes back to
  the field of the page that sent it, as before. A page closed in between does
  not get it. A message that was held is shown as not delivered instead.
- If Pi cannot write its history (full disk), it is stopped, and a message it
  had only in memory may have reached the model although history lacks it.
- When tools run in parallel, one that succeeds settles a dialog answer whose
  own tool failed.
- A steering message that a person's own Pi extension rewrites is shown as
  *delivery unknown* when that Pi stops, because history shows other words.
- A record that cannot be written (full disk) refuses the message; its text
  stays in the field.

## Decisions for later review

- **Record beside the owner lock, not in the Pi branch.** The branch does not
  exist before the first message, only a running Pi can write it, and text
  taken back would stay in it for good.
- **After a crash nothing is sent by itself**, although history proves the
  same as after a planned stop. A crash wakes nothing today, and a message
  may be old when the daemon returns. Same after 24 hours of downtime.
- **Queued messages stay separate** after a restart; messages held for a
  starting Pi are still joined, as without a restart.
- **A queue that outlived the person's Stop** is shown as not delivered. A
  restart is not the person's next message.
- **No experiment switch.** This repairs a promise the product already makes.
- **Undelivered raises the conversation** to the person's turn. The
  alternative was to show it only inside the conversation.
- **A held message Pi refuses becomes a card, also with the page open.**
  Before, its text went back to the field with a note about large attachments.
  The daemon had already taken the message, and it cannot know that a page is
  still there. A message sent straight to a running Pi keeps the old way.

## Checks on the merged tree

The whole `internal/daemon` and `internal/gateway` packages passed before the
last rebase, and the affected daemon tests, the fast web checks and the
contracts after it. `queued-upgrade`, `large-send`, `rail-now`, `rest-card`
and `rail-interrupted-turn` passed after it. Two cases of `queued-send.spec.ts`
fail now and then; the same two do on main without this change
(@stop-press-lost-while-status-stale).

## Release gate findings after landing

Two checks failed on the first clean gate with this change.

- **A lost acknowledgement, then a reload.** The product was right: a daemon
  stopped before it had settled the message now keeps the outcome, so the
  receipt says `accepted` where the browser case waited for a 404. The
  expectation was corrected under `browser-specs-stale-before-0126`. That left
  the 404 path without a case, so `forgotten` restarts twice: the second
  restart drops the outcome, and the page settles from history after the
  reload. The message shows once, with no notices, and one send.
- **A record that stayed after its messages.** A waiting steer or follow-up
  can reach Pi just after its turn settled. Pi then keeps it in its queue, and
  the daemon takes it out with `clear_queue` and sends it as a prompt.
  - The gate failure itself was the synthetic Pi: it acknowledged such a
    message and threw it away. It now queues as Pi does.
  - Repeating the native test under load showed a product fault beside it. A
    follow-up written *behind* restored messages was not marked as Habitat's
    own delivery, so it was not taken out. The person saw it waiting in the
    queue with no turn running, and their next message went ahead of it. It
    was neither lost nor sent twice: a planned stop sends it on, and after a
    crash it stands as not delivered. `feedQueue` now marks everything it
    writes. Such a message that Pi refuses is now also shown as not delivered;
    before, its record was dropped.
  - `TestAWaitingFollowUpThatMissesItsTurnKeepsItsPlace` forces the order and
    failed every time before each of the two fixes.
    `TestARestoredSteerStrandedAtSettlementStillGoesFirst` runs on the pinned
    Pi, now for both kinds: 3 failures in 60 repeats before, none in 60 after.

`TestGuestDeliveryReservesOrdersAndDoesNotWaitForAnAlreadyDeliveredItem` also
failed now and then, because a message's record was written while the test's
home was being removed. The fixture now closes its controller first.

An independent review of the fix (claude-fable-5-2) found no fault in it, and
one beside it that local checks confirmed: the status named the latest
command's outcome as `held`, which the page's parser refuses. A press on an
undelivered message whose Pi had to start showed the conversation as
disconnected until it went out. The status now says `pending`
(`TestAPiThatEndsLeavesItsMessageInTheConversation`, failed before). Its
second remark, that the order test could not see a delivery through Pi's
queue, is answered by checking history too.

One small gap stays: a send that lands between a turn's end and the daemon
taking a stranded message back reaches Pi first, and the stranded message goes
right after it. It is a hand-off between two goroutines, not a waiting state.
