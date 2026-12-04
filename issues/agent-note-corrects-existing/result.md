# Note conversation: the agent may correct the existing note

`instruction.frame` in `web/src/text/agentNote.ts` now uses the maintainer-approved wording in Finnish and US English, word for word. The rest of the frame (ask one thing at a time, show the whole note, write only after acceptance) is unchanged. There is no UK override for the frame, and there is no Swedish catalog (catalogs are `catalog(fi, en, uk?)`), so there is no Swedish text to change. The comment at the top of `AgentInstructionsSettings.tsx` described the old "only add" behaviour and now says the same thing as the new wording.

The UI-skill reference for this file (`internal/daemon/ui-skill/references/text--agentNote.ts.md`) was regenerated with `scripts/generate-ui-reference.py`. It was already behind the catalog from an earlier round, so its diff also brings in that older drift. The generator found ten other stale references that have nothing to do with this change. They were restored and left for whoever owns them, as the brief asked.

No test or snapshot contained the old sentence: by `TESTING.md`, wording is not tested, and the browser spec compares the instruction it was shown with the instruction it was sent, not the words themselves.

## Verification

- `./scripts/test-focused.sh --area web`: 283 files / 2441 tests passed. This includes catalog parity and `catalog-review`.
- `./scripts/test-focused.sh --area browser --spec agent-instructions.spec.ts`: 4/4 passed. This covers onboarding and Settings opening the instruction unsent.
- The new Finnish sentence is visible in the 390 px capture of the note conversation, `/var/tmp/agent-keep/agent-instructions-card-padding/settings-with-agent-390-light.png`.

Review: a focused self-review, which fits a copy change.

## Decisions for later review

None.
