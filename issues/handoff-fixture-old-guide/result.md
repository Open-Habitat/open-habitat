# Result: browser handoff fixture follows the shipped guide

## What changed

- `test/browser-host/conversation_handoff.go` recognises the handoff guide part
  in the generated `host-context.mjs` by its own heading, `## Conversation
  handoff`, instead of the old literal command example. The heading is the
  part's structural marker; a guide rewrite no longer silently turns handoff
  off in the synthetic Pi.
- `internal/daemon/conversation_handoff_linux_test.go` checks the same heading
  instead of the `--help` sentence, so conditional launch coverage does not
  depend on guide prose.
- `web/tests/conversation-handoff.spec.ts` stops the active worker's Taskfleet
  wait from the worker row (`background-spinoffs` → `stop-wait`), because a
  wait with run ids belongs to its spinoff and is not listed under the process
  pill. Commit `d22df105a` corrected the synthetic bridge to report wait run
  ids, which exposed this stale assumption in the handoff spec.

## Proof

- With the old literal fixture check restored, `conversation-handoff.spec.ts`
  `@handoff names the chosen model and never substitutes after it becomes
  unavailable` failed: `getByTestId('handoff-start')` not found (rc 1).
- With the heading check, `scripts/test-focused.sh --area browser --spec
  conversation-handoff.spec.ts` ran all 24 cases and passed (1.1m).
- `scripts/test-focused.sh --area go --go-package ./internal/daemon` with
  `-run=^TestHandoffLaunchGuidance$` passed.

## Limits and decisions for later review

- The fixture still proves only that the real launch extension delivered the
  handoff guide part, not that a model acts on it. Choice: match the part's
  heading. Alternative: add a structured launch marker. Why: the heading is the
  part's own stable identity and needs no product change; a marker would be a
  second channel to maintain.

## Whole-suite verification on main 3418210be

Branch rebased onto `main` `3418210be`; suite commit
`1c0f36b6128313785fe83c5de4469bf54e153a20`.

- Go, `-race` (`scripts/test-focused.sh --area go`, `./internal/...`): 49
  tested packages passed, 11 no-test packages; root, `cmd/...`, `test/...`,
  `runtime/...`: 4 tested packages passed, 4 no-test packages. No race or
  failure.
- Web: 335 test files, 2953 tests passed.
- Contracts: generation clean, 146 schemas, 236 fixture files, 54 scenarios;
  all three locales had 0 untranslated/stale entries.
- Project view: valid, 25 pages.
- Ordinary browser suite: 1430 tests, 1416 passed, 13 skipped, 1 failed:
  `site-rules.spec.ts` `en-US · 1440px` `@site-tool-rules browser and page
  reader can be changed independently` waited for `browser-panel-start` after
  the rule reset. Repeats: 20/20 passed normally and 20/20 passed with CPU
  throttling and 250 ms reply jitter, so this is a load-only/transient failure
  without a reproduced product ordering. `conversation-handoff.spec.ts`:
  24/24 passed. `offline-outbox.spec.ts`: 5/5 passed.
- Lab browser suite: 412 tests, 410 passed, 2 skipped, 0 failed.

## Offline-outbox failure cause

The 16:20 ordinary-suite failure (`a message written offline is kept, then sent
once in order`, 2 of 3 user rows) was the live follow-up gap fixed by commit
`1c0f36b61`: the second offline message was sent as a follow-up while the first
turn was ending; Pi acknowledged it after settlement and left it in its queue
with no turn to take it. The daemon now takes a live follow-up out only while
Pi's queue still lists it and runs it before a later prompt; live steering stays
in the composer as undelivered and restored messages keep their existing path.
The browser test now passes 5/5 in the whole ordinary suite.

## Decisions for later review

- Match the handoff guide part by its heading `## Conversation handoff` rather
  than a prose command literal; a structured marker would add a second channel,
  while the heading is the part's own stable identity.
- Live follow-up recovery is deliberately narrower than steering: a live
  follow-up still listed in Pi's queue after settlement is drained and runs;
  live steering is still left for the composer's "did not reach the agent"
  state, while restored messages keep both kinds. This preserves
  `TestConversationStatusKeepsLateSteeringAfterSettlement` and the Stop
  returned-message contract on main `3418210be`.
- The ordinary suite's single `site-rules` failure did not reproduce in two
  20-repeat runs (normal and throttled); no product change was made for it.
