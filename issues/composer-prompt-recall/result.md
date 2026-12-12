# Result: recall earlier prompts

At the start of an empty message field, Up shows the newest loaded message you wrote. Further Up presses go back; Down goes forward and restores the unsent draft after the newest message. Editing a recalled message makes it the new draft. Outside the recall edge, the arrows keep their normal behavior, and an open composer menu takes precedence.

## Verification

- `./scripts/test-focused.sh --area web`: lint, typecheck, and 2,563 unit and component tests passed. The new tests cover caret and selection boundaries, edit and draft preservation, menu priority, and filtering the loaded history.
- `./scripts/test-focused.sh --area browser --spec composer-prompt-recall.spec.ts --spec multiplayer.spec.ts`: all eight Chromium cases passed with two workers. The three changed cases also passed in three focused runs. They cover recall, returning to and resending from the field, draft persistence on reload, a touch-only phone flow, and recall in a shared conversation for both the owner and a guest. This is synthetic host-backed evidence, not a live deployment or physical-phone test.
- Focused diff self-review checked draft ownership, menu and caret precedence, and use of existing author facts in the loaded history. The change is browser-only; no session, wire contract, daemon state, or authorization boundary changed.

## Decisions for later review

- Both recall arrows use the collapsed caret at offset zero, rather than a whole first or last line, to leave all movement elsewhere in multiline or wrapped text native.
- Recall is a temporary view over the draft, not a saved draft change. Browsing or reloading therefore cannot overwrite unsent text or accessories. An actual edit or send uses the ordinary composer path.
- Recall uses the text already loaded, without fetching older pages or expanding incomplete previews. Historical attachments and reply targets are not recreated; the draft's existing accessories remain visible and intact. For a guest, only messages attributed to their own participant identity are candidates.
