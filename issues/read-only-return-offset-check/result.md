# Result

The read-only return test now controls the two animation frames that a retained
transcript uses before it mounts rows, instead of waiting for the restored
offset with only the default wall-clock timeout. It steps the first frame and
checks that rows are still deferred, steps the second frame, then verifies the
saved native place and the restored offset of 47. No product code was changed.

## Proof

Before the change, a controlled 1500 ms delay in `requestAnimationFrame`
reproduced the exact failure (`Expected 47, Received 0`) because the test's
`waitFor` expired before the deferred transcript committed. With the frame
steps, the same test passed 20 repeats with one Vitest worker pinned to one
core alongside eight CPU load processes. The saved position is still asserted
as `reply-1` at offset `-47`.

## Limits

The test verifies the unit-level opening logic with controlled frames, not a
real browser paint. The product still opens the transcript after two frames.
