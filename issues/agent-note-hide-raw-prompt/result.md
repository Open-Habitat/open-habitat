# Result

The ordinary onboarding/settings preferences step now shows a short localized explanation and explicit Start action, not the generated instruction. It discloses administrator guidance when included. The raw instruction is not copied into the ordinary composer. Administrator-only preview still shows the complete instruction.

## Decision

The parent explicitly approved Start sending the generated request as an **ordinary user message**, including disclosed site guidance, through the existing conversation send API. There is no hidden system/administrator instruction channel or new agent authority. The message remains visible in native conversation history. The unchanged instruction requires the agent to show the proposed preferences and obtain approval before writing them.

## Verification

- `./scripts/test-focused.sh --area web`: passed, 286 files / 2,465 tests.
- `./scripts/test-focused.sh --area browser --spec agent-instructions.spec.ts --spec local-sign-in.spec.ts --spec github-card.spec.ts --tag '@first-login|@agent-instructions'`: eight cases passed, repeated three times with focused reply jitter.
- Onboarding and settings tests verify no ordinary raw-prompt preview, sending the actual site-authored content on Start, an empty ordinary composer, and an unchanged preferences file. The Later path sends nothing. Existing accessibility checks pass.
- Explain cards cover the step and Start, and Explain mode blocks the lasting action. A lab-mode run of the focused explanation case passed; paired screenshot/HTML evidence was inspected in Finnish and US English at 1440 and 390 CSS pixels under `.cache/lab/note-first-login/` (outside git). UK uses the same relevant text.
- UI-reference generation and its check succeeded after regeneration. Only references affected by this change were retained; unrelated pre-existing generated drift was not included.

The delivery/consent boundary received independent defensive review together with the workspace start flow; assessment and fixes are recorded in `issues/agent-note-without-workspaces/result.md`. Tests establish that the frontend does not write preferences during Start, not that an arbitrary real agent can never disregard its instruction. No production deployment or real provider conversation was run.
