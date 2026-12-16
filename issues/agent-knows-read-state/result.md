# Trial result

The writing guide is active with or without the experiment. With the experiment enabled, an ordinary text send in a private idle Pi conversation can carry a short display hint. The person's text is unchanged. The trial is ready for the four conversations in the design; the decision to keep the hint remains open.

## Verified

- The daemon binds the hint to the matching settled reply tip, and omits invalid, stale or ambiguous hints. The pinned Pi test checks that a synthetic provider gets the hint only for the eligible request and that the native history does not contain it.
- Browser tests cover the experiment off and on, scrolling without a send, the separate context seen by the synthetic model, and unchanged prompt recall. Web unit tests cover none shown, three of five, all shown, a hole, and the empty baseline on a fresh device. The focused contracts and web suites passed.
- Astra independently reviewed the send contract and Pi path. Its finding about the user-start event field was verified against the pinned SDK and fixed before the passing native-provider test.

## Decisions for later review

- The trial uses only completed, rendered prose endings after the current view's first native tail. It forgets display evidence when the view reloads or loses its branch baseline. It prefers no hint to estimating across gaps or importing another tab's checkpoint.
- Pi's first provider request gets a transient system-context line, not a new conversation message. The Claude subscription bridge requires the dispatched system prompt to match its captured prompt exactly, so that route gets only the writing guide. This avoids failing a person's send for an optional hint.
- No separate display event, queue support or device sync. Keep the experiment only if it improves the first sentence after a return without burying a blocker; this has not been tested with a live model.
