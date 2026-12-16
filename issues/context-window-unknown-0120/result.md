# Result

The browser got the saved reply’s model ID but not its provider, so without the earlier model-selection entry it could not choose a context window when two providers shared that ID.

Against the exact `v0.1.20` tag, the synthetic lab accepted the catalog, showed a percentage for a fresh conversation, and New Conversation started and answered with a non-default catalog model. The same catalog included `claude-opus-5-5` under both `claude-bridge` and `anthropic`, with deliberately different fixture windows. After restarting the synthetic daemon and reloading the existing conversation, the history response still reported 810,000 tokens but supplied only the bare model ID, and the ring showed “window unknown.” The same case failed on `v0.1.19`: the upgrade exposed the problem, but the reproduced defect was already present.

The daemon now includes the recorded provider in assistant reply history and live history entries. The browser matches the provider and model ID together; if there is genuinely no known window it still shows tokens. A compaction still invalidates the usage reading until Pi records a new reply.

Web lint, typecheck and fast tests passed, as did all 11 focused Chromium tests. They cover the meter and model selection at desktop and phone widths, reload after restart, conversation switching, and compaction. The full daemon race run found only the history wire golden needed updating for the new field; that test passed on rerun along with the focused history and title tests. The browser-host Go race tests passed, and the contract checks found no drift. A focused Astra review returned no findings; the assessment receipt is `2026-12-16-llm-review-context-window-0120`.

## What to try

After updating, reopen the affected existing conversation and reload the page without sending another message or changing the model. The context meter should show a percentage; on a phone, open the header facts to read it. Switch away and back to check that the percentage follows the conversation. No live installation was changed or tested.
