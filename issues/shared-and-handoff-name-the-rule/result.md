# Result

The daemon now tells a site rule from a missing key. A new shared conversation, the owner's message, the owner's release of a waiting request and a participant's message are refused with `capability_off`, as in ordinary conversations. The refusal's details carry `shared`, because nothing can stand in for the site's own model. The browser then says that the rule paused the model of shared conversations, and to continue in an ordinary conversation or ask the administrator. A participant reads that a rule has paused the conversation and that their text is still in the field. The continuation card had received the rule all along and now shows it.

A message that was already taken before the rule changed is still answered as taken.

## Proof

- `TestSharedConversationNamesTheRuleThatStopsIt` failed before the fix; it covers a new conversation, an owner's and a participant's message, a repeated message and a missing key.
- `multiplayer.spec.ts` and `conversation-handoff.spec.ts` gained a case each; all 26 cases pass. These two were written after the fix and were not run against the old code.
- The whole daemon package passes.

## Limits

- Checked with the synthetic model holder, not a real site key.
- Waking a resting shared conversation without a message still answers 503.

## Decisions for later review

- The refusal names no other model. An ordinary conversation suggests one the person can use, but a shared one runs only on the site's key.
