# Result

Conversation handoff, multiplayer conversations, open question pages, internal sharing within the server, and shares that follow new versions are ordinary features for everyone. Their catalog entries, Settings cards, search rows, translations and personal switch checks are gone; saved choices remain readable and ignored. No authority boundary, session or dependency changed.

## Decisions for later review

- The five features are no longer reached by the site rule `experiments`. Existing `site.json` declarations that still name one of them are accepted and the retired ID is dropped when rules are published, so an upgraded site still starts and reads its rules.
- Only `multiplayer` has a site rule of its own: `shared_conversations` (`full`, `talk`, `off`), together with the configured multiplayer key prerequisite. `internal-sharing` keeps the operator's `views.internal_sharing` prerequisite. `conversation-handoff`, `open-question-pages`, `internal-sharing` and `following-shares` have no site rule of their own.
- Named sharing follows the operator privilege and per-share state as before: a new named share follows its output, an existing frozen share stays frozen until its owner switches it, and public links never start following. The dead `rule_paused` sharing state and texts were removed.
- Snapshot fields that need a page opt-in remain behind their headers (`X-Open-Habitat-Question-Before-Turn`, `X-Open-Habitat-Question-Answer-Pending`) so previous-version pages stay valid. Old handoff `experiment_reset` reasons normalize to no current offer, and the removed switch-only wire reasons were deleted from the contract.
- Agent launch instructions and the `open_questions` tool now always include the handoff, multiplayer and question-page guidance/fields instead of reading experimental switches or `OPEN_HABITAT_QUESTION_PAGES`.

## Changelog

- Conversation handoff, other people in a conversation, open question pages, sharing within the server and shares that follow new versions are now ordinary features for everyone; their experimental switches and Settings cards are gone, saved choices are ignored, and the `experiments` site rule no longer reaches them. Multiplayer still requires the configured server key and `shared_conversations`; internal sharing still requires `views.internal_sharing`.

## Automated evidence

- Focused Go runs passed for the daemon feature suites (handoff, multiplayer/membership, questions/snapshot, experiment rules, launch context, shared conversations), the complete gateway package, site rules, host, CLI, contracts and experiment catalog.
- Contracts generation and validation passed: 151 schemas, 245 fixture files, 56 scenarios.
- The whole web suite passed: Biome check, TypeScript typecheck, Vitest 3,137 tests, and the UI reference generator check plus its script tests.
- Browser specs passed for handoff, open questions, multiplayer, view shares, following shares, Settings experiments/search, site-rules experiments/sharing, paused capabilities, archive sharing, workspace top bar, read-shares-without-ai and server release.
- Device tests for the question-pages tool and turn modes passed.

## Independent review

GPT-6 Astra reviewed the removed gates and the authorization checks beside them through the `review-quality.py` flow (finder `3c0a99f43b844e1cb79982bdb4152233`; continuation with the authoritative diff `697a0693630445d1a5456435b531e227`). It reported no concrete defects after inspecting the full diff; receipt `2026-12-27-llm-review-graduate-conversation-features`.

## Live trial after upgrading an existing installation

Not performed in this worktree. On the pilot, use an existing account that never turned these experiments on, reload after the upgrade, and check that the cards are gone and sharing/inviting, handoff and question pages behave as with the switches on before; a saved disabled choice must not hide them. A non-shared personal conversation still offers handoff, a shared conversation does not, and `shared_conversations: "off"` still pauses participants. An administrator can verify that a site declaration still naming a retired experiment applies cleanly.
