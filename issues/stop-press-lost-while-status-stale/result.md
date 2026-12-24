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

## Proof so far

- Browser: hold the status read after a send while Pi is starting. Before the
  fix, the visible Stop was disabled. The fixed path sends one cancellation;
  dropping its HTTP reply still returns the text once via the message receipt.
- Daemon: hold the process census after the wake acquires the owner fence and
  publish the send before letting the proof continue. Before the fix, the wake
  returned 409. With the fix, the wake answers successfully, taking the message
  back prevents delivery, and Pi stays idle.

## Decisions for later review

- **Keep the press while the view waits.** Disabling Stop for every short
  refresh would leave the person racing Pi for another chance. The intent stays
  in the mounted view, never in the offline outbox or across navigation.
- **Check the message IDs at the write.** Checking only the next status leaves
  another send free to overtake it. The same guard covers taking the held batch
  back and both parts of the ordinary Stop. No new endpoint or store.
- **Fix the typing wake in the daemon.** Serializing the browser’s requests
  would hold up the send and leave the same race between separate clients.
- **Keep the existing restart and lost-reply rules.** The new Stop still uses
  the existing write and receipts. No experiment flag or layout change.

## Limits

No installation was changed. Closing or leaving the view drops a press that
has not yet been dispatched; it is not replayed on return. A pressed Stop is
not a guarantee that a turn already handed to Pi can be undone.
