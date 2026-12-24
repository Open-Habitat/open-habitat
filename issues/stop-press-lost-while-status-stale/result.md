# Result

A Stop pressed while a waiting message’s status is being checked stays in that
conversation’s open view. After the read, it takes the waiting text back or, if
Pi already took it, uses the ordinary turn Stop. If the message or turn has
moved on, the conversation says the Stop did not work. The delayed request
cannot act on a different batch, prompt, or daemon incarnation.

The typing wake could take the native ownership fence, then lose the race to
install a conversation handle: a send can publish its held-start handle while
the wake is still proving ownership. The wake returned 409, leaving Pi marked
to start just for the send. Taking that message back then stopped Pi. The
wake now adopts the competing start before releasing the proof permit, as if
that start had already been there when the wake arrived.

Pi can also take the message, or the first of several separate prompts, after
the status was read and before the cancellation arrives. The cancellation’s
answer says what came back; a status read after it decides whether the rest is
a running turn to interrupt. The page no longer reports the Stop as done, or
as impossible, while that turn runs.

## Proof

- **The lost press.** Browser: hold the status read after a send while Pi is
  starting, then press. Before the fix, Stop was disabled. Now one
  cancellation goes out; dropping its HTTP reply still returns the text once,
  through the message receipt.
- **The typing wake.** Daemon: hold the process census after the wake acquires
  the owner fence and publish the send. Before the fix, the wake returned 409.
  The product was wrong, not the test.
- **Pi overtakes the cancellation.** Browser: hold `cancel_held` until Pi has
  the message; one message, one of two separate prompts, and leaving the view
  meanwhile. All three fail without the second read.
- **The target ends with its turn.** Daemon: a held turn that settles under a
  pending steer, and a held prompt that Pi refuses, each followed by a turn Pi
  starts itself. Without the guards, the delayed Stop reached that later turn.
- **A split batch.** Daemon: with one message at work and one held, the same
  target takes back the held one and interrupts the turn. An earlier browser
  case relied on a reply being kept apart from the next message; the daemon
  joins those two, so it passed only by timing. The second message is now a
  stub in that case, and the daemon case carries the real split.

Runs on the final web code: the two formerly flaky cases 40 times each with
four browser workers (80 passed), the seven other Stop cases five times each
(35 passed), then all of `queued-send`, `queued-upgrade` and `rail-now` once
(32 passed). Web static, unit and component checks and the whole daemon
package pass.

An independent reviewer read the final diff and then the follow-up. Its first
pass led to the second read, the refused-prompt guard and the notice on
leaving; its second found those closed.

## Decisions for later review

- **Keep the press while the view waits.** Disabling Stop for every short
  refresh would leave the person racing Pi for another chance. The intent stays
  in the mounted view, never in the offline outbox or across navigation.
- **Check the message IDs at the write.** Checking only the next status leaves
  another send free to overtake it. The same guard covers taking the held batch
  back and both parts of the ordinary Stop. No new endpoint or store.
- **Fix the typing wake in the daemon.** Serializing the browser’s requests
  would hold up the send and leave the same race between separate clients.
- **Decide the rest from a new status, not from the first one.** Sending the
  turn Stop straight after a refused cancellation would meet a prompt whose
  receipt is still pending and be refused as well.
- **A turn started by a finished extension command is not the waiting
  message’s turn.** The delayed Stop then says it did not work, and the
  ordinary Stop is at hand. The alternative could stop unrelated work.
- **Keep the existing restart and lost-reply rules.** The new Stop still uses
  the existing write and receipts. No experiment flag or layout change.

## Limits

No installation was changed, and the timing was exercised only with a synthetic
Pi. Between accepting a prompt and starting its run, Pi can briefly look idle;
the page waits there, but no test holds that moment open. What remains is to
press Stop during a real slow start. Closing or leaving the view drops a press that
has not yet been dispatched; it is not replayed on return. A pressed Stop is
not a guarantee that a turn already handed to Pi can be undone.
