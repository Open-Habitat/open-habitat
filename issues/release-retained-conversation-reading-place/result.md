# Keep the saved row when the transcript shrinks

Already fixed on main by `17f26eb5f`. This was a real loss, not a bad comparison in the lab spec. The release-driver trace captured the right native row at −184.03 px, then a smaller transcript clamped the viewport up to its new exact end. The scroll event cleared the stored row before the reader switched away. Returning at the new end was then correct for the lost state, but wrong for the reader.

The writable conversation now distinguishes a clamp at or above the recorded reading scroll offset from movement down to the latest message. The clamp doesn't clear the saved row. A genuine downward return still clears it, including a scrollbar drag whose pointer intent has expired.

## Proof and limits

`useReadingPosition.test.tsx` passed ten focused runs. Its two deterministic clamp cases deliver scroll before the resize observer, unmount immediately, and verify the restored row and offset. They exercise both fresh and expired input intent and then verify a deliberate return can clear the anchor. Reverting the follow-ordering change only in a disposable copy made both cases fail at the saved-row assertion: the row was gone before unmount. No test threshold, timeout or product code changed in this closure. This is not a new clean-gate run.

## Decisions for later review

Keep the writable fix and the deterministic ordering test already on main. Waiting for the viewport to quiet down before changing routes would hide a real way to lose one's place; requiring fresh input intent at the end would break slow scrollbar drags.
