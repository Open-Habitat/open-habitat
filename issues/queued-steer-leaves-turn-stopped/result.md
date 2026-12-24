# Result

## Cause

On its way down Pi takes a queued steering message off its queue, writes it to
history after Habitat's `oh-restart-stop` mark, and saves the next reply as
aborted. The daemon's branch scan and the companion's both let any user
message end the mark's scope, so the aborted reply read as the person's stop.

## What changed

- The mark holds until the next Pi closes it. The next companion appends
  `oh-restart-end` when it finds an open mark; everything between the two was
  written by the stopped Pi. A user message in between no longer matters.
- The companion does not write the mark over a turn the person had already
  stopped: the abort signal was set before the daemon's stop.
- Both readers (`process_interrupted_linux.go`, `process-extension.mjs`)
  follow the same rule.

A turn an earlier release cut in this way continues too, because the decision
is made by the new daemon from what the old one wrote.

## Proof

- Pinned Pi, one and two steers and a steer with a follow-up, over three
  consecutive stops: the turn continued once per cut and the steer is in
  history once (`TestQueuedMessagesSurviveAPlannedStop`).
- The parent commit in the same setup: not continued with a steer (3 of 3
  cases), continued without one (3 of 3).
- The companion of v0.1.25 for the first stop: continued (6 of 6 cases).
- The person's Stop 0, 5 and 400 ms before the daemon's: not continued.
- Branch cases in `restart_linux_test.go` and `upgrade-notice.test.mjs`.

## Limits

- No installed host was upgraded with this; that trial remains.

## Decisions for later review

- **A closing entry in the branch** rather than comparing the user message
  with the queue: the same text can come back as the next Pi's prompt. Opening
  a conversation writes one invisible entry, only when a mark is open.
