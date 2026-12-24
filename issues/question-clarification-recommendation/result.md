A clarification of an open question with choices must include the current `recommended` index or `null`. A missing value is a retryable tool error and does not publish the reply. An explicit `null` removes the mark on the choices.

The extension regression replayed the missing field observed from a real model and failed before the change. It now checks refusal, a changed index, and explicit clearing. The native-history regression also checks the projected change and the previous index. No new live trial was run.

## Decisions for later review

Require the recommendation to be restated rather than infer it from prose. Distinguish an explicit null from the absent field in older native records, which meant leave the recommendation unchanged. Do not require a recommendation on a withdrawal or a reply to a closed question.
