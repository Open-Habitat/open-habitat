---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: testing
priority: normal
provenance: test
source_ref: taskfleet:01mawbq55mr98ytkkvkx9rgd09/gate:stale-cases-before-0.3.0
originating_run: 01mawbq55mr98ytkkvkx9rgd09
originating_run_kind: spinoff
---

# Gate cases expect behaviour retired before 0.3.0

## Description

The release candidate `d5ab34acd` carried stale and load-sensitive gate cases from before tonight's product changes:

- `web/tests/browser-conversation.spec.ts` "@model-controls empty choice stays in this conversation" (390 and 1280 px) expected focus on the trigger immediately after a thinking-level choice. The conversation picker now deliberately stays open (`closeOnLevelChange={false}`), so the case expects it open, closes it with Escape, and keeps the focus return and every other assertion.
- `web/tests/browser-conversation.spec.ts` "a momentary history refusal is read again without a card" now gives the retried reply the 8 s the case already allows for `history-unavailable`.
- `web/tests/dictation-bar.spec.ts` expects ordinary explanations for the four composer aids not to cover the message field at 1280 px or 390 px while the agent works, with accessible names unchanged, no native `title`, and keyboard focus covered too. It also checks that an aid read twice keeps only its name.
- `web/tests/own-machines.spec.ts` holds the synthetic turn with `pi-visual-hold` until the live header mark has been seen, then releases it before checking the saved tool row.
- `web/tests/turn-changes.spec.ts` controls its delayed Markdown and Changes reads with short route delays so the bounded opening wait is not raced under load.
- `web/tests/view-shares.spec.ts` waits for `openedConversation` before sending the transient offer.
- `web/tests/lab-all-switches.spec.ts` closes the thinking-level picker with Escape before sending.
- `web/tests/lab-quick-model-choice.spec.ts` "the panel fits the window on every surface" failed at 900x360 only: the schedule's page-standing model panel was 252 px high with bottom at 361.03 px, 1.03 px past the viewport and 0.03125 px past the 1 px tolerance. `.qm-scroll` had client height 110 and scroll height 209 with `overflow-y: auto`, and the page could scroll further, so every choice remained reachable. A 4 px scroll margin on the panel repairs it.
- `internal/daemon/rail_people_linux_test.go` and `internal/daemon/turn_modes_linux_test.go` expected the retired personal `multiplayer` choice to hide shared-conversation people and owner releases. Both now prove an absent retired choice changes nothing.
- Missing server-key enforcement is now tested where it applies: the host rejects a declared `shared_conversations` rule without the configured multiplayer key, and the gateway marks that rule unavailable and refuses its edit without the key. The daemon's rule and missing-key behaviour were already covered by `shared_rule_linux_test.go`, `multiplayer_inference_linux_test.go` and `ai_rules_linux_test.go`.

## Result

Two product faults found by the cases were repaired tonight:

- Composer aid explanations covered the message field at both widths: at 1280 px the field was x=491 y=805 w=730 h=44 while notes sat at y=726 h=116.69 and several names at y=811; at 390 px the field was x=15 y=745 w=360 h=44 while names sat at y=749 and notes at y=664 h=116.69. The box now stands above the composer stack and grows upward, clear of the field, in `d8f2f815e`.
- Rail archive help covered its own row: the help began at x=373 while the row ended at x=423. It now opens beside the whole rail row and finds a clear vertical spot there, in the same commit.

Caused-By recorded: the explanation placement fix names `01c63c761` (rail) and `b02a5a6b7` (composer becoming ordinary); the schedule scroll margin names `b81dc1021`.

## Verification

- Changed browser cases with `--repeat-each 10`: 10 each of the four dictation-bar, own-machines, turn-changes, rail-archive and lab-quick-model-choice panel cases; 20 each of both browser-conversation cases, both view-shares widths and both lab-all-switches widths; all passed.
- Explanation specs once: ordinary dictation-bar, rail-* and schedules specs 69 passed; lab explain-*, ordinary-*, rail-* and dictation-hour specs 89 passed and 2 skipped.
- Web unit suite: 354 files, 3143 tests passed; Biome check on 2694 files and TypeScript typecheck passed; bundled UI reference regenerated and check passed; project view valid for 28 pages.
- Focused Go race tests for the changed daemon, host and gateway cases passed.
