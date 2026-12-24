A clarification call with only a withdrawal reason now closes the open question and publishes the reason as the response. A clarification arriving after the question closed still posts only to the conversation.

The extension regression replayed the reason-only argument shape observed from a real model. It failed before the change and passed after it. This is a replay, not a new live model run.

## Decisions for later review

Keep the existing native record and derive its reply from the reason when omitted, rather than introduce a new native event. The existing history and page readers can display the reason without a format change.
