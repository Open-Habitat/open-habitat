# Result

The stated cause (presence published before the stream is dropped) did not
match the code: `changeMember` and `endMemberships` already end the person's
streams (`endGuestStreamsLocked`) before `dropPresence`. The real window is in
`eventJournal.serve`: the loop checks the request context at its top, then
reads the next frame. A stream ended between that check and the read, with
the removal's presence frame published in between, wrote that frame.

Fix: `serve` checks the context again after reading a frame and before
writing it. Because the cancel precedes the publish, any frame read that was
published after the end sees the cancelled context.

Test: `TestGuestStreamCarriesNothingAfterItsEnd` (failed before, passes after).
Checks: `test-focused.sh --area go --go-package ./internal/daemon` green;
`multiplayer.spec.ts` 6/6 green.

## Decisions for later review

- Fixed in the shared stream loop rather than reordering calls: the order
  was already correct, so a reorder would change nothing. Alternative:
  per-stream write lock in the guest path; heavier, same guarantee.
- Review: no independent reviewer was run; the diff is one added early return
  in the stream loop that can only end a stream sooner.
