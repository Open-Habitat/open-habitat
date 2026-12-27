---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01mawbq55mr98ytkkvkx9rgd09/gate:stale-cases-before-0.3.0
originating_run: 01mawbq55mr98ytkkvkx9rgd09
originating_run_kind: spinoff
---

# Gate cases expect behaviour retired before 0.3.0

## Description

## Description

The ordinary browser suite and focused daemon tests carried expectations from before tonight's product changes on release candidate `d5ab34acd`:

- `web/tests/browser-conversation.spec.ts` "@model-controls empty choice stays in this conversation" (390 and 1280 px) expected the conversation model picker to close after a thinking-level choice and return focus to the trigger. Since `684e5c417` the picker deliberately stays open after a thinking-level choice (`closeOnLevelChange={false}`). The case now expects it to remain open, closes it with Escape, and keeps the focus return and every other assertion.
- `web/tests/dictation-bar.spec.ts` "@dictation-bar the row's aids show no hover help over the text and keep their names, also as icons" expected no hover help at all. Pointer explanations are an ordinary feature now: the aid names itself after 250 ms and grows into its explanation at 1100 ms. The case now proves that neither the name nor the note covers the message field at 1280 px and at 390 px while the agent works, while keeping the accessible names and the absence of a native `title`.
- `internal/daemon/rail_people_linux_test.go` `TestRailPeopleNeedTheFeature` expected the old personal `multiplayer` experiment off to hide the owner's rail people. Other people in a conversation is an ordinary feature since `graduate-conversation-features`; the test now proves that an absent retired choice hides nothing.
- `internal/daemon/turn_modes_linux_test.go` `TestOwnerReleaseIsHeldAndDeliveredAsALine` ended with the same retired expectation. It now proves an absent retired choice leaves the owner's release working.

## Enforcement checks

`shared_conversations` and its prerequisite are now covered where they are enforced: the daemon's site-rule tests cover the rule itself, and new tests prove the host rejects a declared `shared_conversations` rule without the configured `multiplayer` key and the gateway marks that rule unavailable and refuses its edit without the key. The daemon's missing-key refusal was already covered in `multiplayer_inference_linux_test.go` and `ai_rules_linux_test.go`, shown without the retired choice.
