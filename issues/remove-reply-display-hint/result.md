# Result: remove the reply display hint

## Changelog

- **Removed:** The reply display hint experiment is gone: messages no longer measure or send which reply endings were visible, and its settings card, catalog entry, search row, texts and agent guidance are removed.

## What changed

- The browser no longer measures visible reply endings, sends no `reply_display_hint`, and drops the experiment card, settings search row, texts and locale translations. Saved switches stay accepted as retired preferences and show no card.
- The send contract no longer carries `reply_display_hint`. The daemon still decodes the old field as an ignored value, so a page of the previous version can send its message. Old histories with a persisted system hint line remain omitted from conversation rendering and block reads.
- The companion no longer stages or injects the reply display line, and the launch guide drops its paragraph about the line. The agent-show prompt lease it shared stays in place for the launch offer.

## Verification

- `./scripts/test-focused.sh --area contracts`: generation clean and host contracts valid.
- Focused Go checks in `internal/daemon` and `internal/cli` passed, including a previous-version send with `reply_display_hint` reaching Pi without the field, an old history with the hint system line staying hidden, launch guidance, `agent-show` and the native Pi synthetic provider. Node tests for `agent-show` and the process extension passed.
- `./scripts/test-focused.sh --area web`: Biome, TypeScript, UI reference drift check and the whole unit suite (354 files, 3130 tests) passed.
- Browser specs covering experimental settings, conversation sends, prompt recall, queued sends, agent-show and lab conversations passed (133 ordinary and 16 lab tests).
- Independent Astra review: call `17ba6fca181e49e89cb822318b5ec455`, receipt `2026-12-27-llm-review-remove-reply-display-hint`; no defects found in the previous-page compatibility boundary.

## Decision note

- The brief says the general writing guide that came with `@agent-knows-read-state` stays. On current main that general wording is already absent after the later agent-guide rewrite, so this removal did not touch or restore it; only the reply-display-specific paragraph remained in the launch guide and was removed.
