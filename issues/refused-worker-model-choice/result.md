## What changed

A chat-only worker refusal offers at most three eligible familiar models by display name. Successful native uses are newest first; configured workspace and account defaults can fill empty slots. The ordinary picker has the other eligible models, and the card directs the person to AI Settings if none are available. Sending the choice keeps the composer's draft. The card reads the choice from the follow-up queue or native user message, including across tabs and reloads. If the choice may be older than the loaded transcript, it reads the relevant earlier pages instead of reopening the card on a guess.

The reply asks for a new Pi launch with the chosen model and supplies a fresh, stable `--idempotency-key` for this card. The resolver's refusal also tells the agent not to reuse the original key. A blocked resident's report and session are unchanged; its choice asks for a replacement worker.

## Evidence and limits

- Before the fix, the new message test failed because replies omitted the fresh-key instruction. Native observation tests cover two providers using the same bare model ID. A unit test recovers a choice from an older native page and refuses to join it across a lost boundary.
- The focused Chromium spec passed: ranked buttons, the shared picker, Settings guidance when no model is eligible, the model and key in the sent message, an intact draft, and the chosen state in the original tab and a reloaded second tab. The refusal cards passed Axe. Explain mode was inspected at 1440 px in Finnish and 390 px in UK English. Japanese and both Chinese catalogs passed the targeted coverage and source checks.
- The web checks and focused daemon race tests passed. The pinned Taskfleet 0.34.0 fixture retained the original refusal and started a different run on the chosen pair using the card's new key; the fake Pi recorded the provider and model arguments. The full daemon package run did not finish within its time budget. The UI reference check reported only the unrelated open-question outputs (`@question-changes-bundled-ui-reference-stale`), not the outputs changed here.
- The synthetic browser and pinned runtime fixture do not call real models. Trial on a live installation remains: let an agent retry from a card and verify one Taskfleet launch on the selected provider/model.

## Decisions for later review

- Use the live, policy-filtered model catalog and native use times rather than expanding Taskfleet's static refusal list or keeping a new recency store. The catalog belongs to the account, and the launch resolver still makes the admission decision.
- Use the task-scoped user message as the receipt rather than browser storage or a separate write. It travels with the conversation and matches the exact refused attempt or round, independent of interface language.
- Supply a concrete new key rather than only asking the agent to invent one. It is stable for the card so replies from two windows do not require distinct launch requests. Taskfleet owns replay before the resolver runs; Habitat cannot reject a replay if the agent ignores the supplied key. A protocol fix belongs in Taskfleet: reject reuse when the request's effective model or other launch parameters changed; keep identical retries idempotent.
