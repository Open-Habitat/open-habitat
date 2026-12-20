# Result

The single-worker and bulk requests now ask the agent to check the work, salvage what belongs, clean up copies of work already landed or published, merge finished clean work into its source branch where appropriate, and continue unfinished work. The agent should ask only if unique, unlanded work needs a decision the person would care about. Finnish and both English variants keep their existing Taskfleet run markers. The worker view, tooltips, Explain cards and generated references now describe the same request.

## Verification

- Web lint, typecheck and full Vitest passed: 2,713 tests.
- `ended-worker-ask.spec.ts` passed all nine runs (three repeats, two Chromium workers), including a worker row leaving without a user reply while another remains available for a decision.
- Focused Explain coverage for worker and helper views passed at 390 and 1440 pixels. No manual visual pass or live agent Git actions were tested.
- Regenerated the four affected UI references; pre-existing drift in other references was left out.

Request tracking still infers that a row with work on disk is waiting for an answer after an agent reply; the conversation history does not say whether that reply asked a question. The change does not add a new protocol for detecting questions.
