# Result: ADR 0046, background helpers

A chat-only route no longer generates titles or recaps on another account. The plain title stays in place, and the recap card explains the omission without marking the chat as failed. An eligible model explicitly chosen for recaps can still make them. An icon suggestion has no conversation route to inherit: it considers only eligible models, and if none can answer it leaves the existing icon alone.

## Decisions for later review

- **Selection and restore:** Use the latest recorded selection or physical reply, not just the model set when Pi started. A chat-only live startup or recorded route blocks automatic lookup even if Pi restored onto an eligible model. The alternative, treating a restore fallback as a separate user choice, could charge another account without consent.
- **Separate recap choice:** If the chat is restricted, use the exact eligible recap choice or omit the recap. Do not rank automatic alternatives if that choice loses its credentials or fails. Keep existing fallback behavior for eligible chats with no policy refusal.
- **Report at the helper:** Reuse the schedule refusal code and route rule. Record the pair and localized reason in the helper diagnostic, and show a localized explanation only in the recap card or manual title response. There is no new persisted eligibility state or failed chat event. Resting recovery may still start local Pi before the recap extension refuses; it sends no model request.

## Verification

- The race-enabled daemon package passed. The new Go cases run the embedded helpers against synthetic registries and cover a restricted conversation, an explicit eligible recap, a missing or failing recap choice without fallback, Pi restore and newer reply evidence, and icon selection with and without eligible routes.
- The 15 focused Node tests passed. Contract generation and validation passed (126 schemas, 217 fixtures, 46 scenarios). Web static, unit and component checks passed (2,589 tests).
- Focused browser cases passed: the recap refusal in `lab-conversation.spec.ts` three times, title replies in `browser-conversation.spec.ts`, and icon suggestions in `lab-workspace-icon-suggestions.spec.ts`. No live provider or deployment was needed to verify the boundary.

## Independent review

Focused self-review and independent billing review (Claude Fable 5.2, verified by GPT-6 Astra). Fixed the two confirmed issues: a restricted live restore could be overwritten by an older eligible selection, and a newer physical reply could be ignored in favor of a stale model-change entry. The final review found no other cross-account model fallback in scope. Review and assessment: `/var/tmp/agent-keep/chat-only-background-helpers/review/`.
