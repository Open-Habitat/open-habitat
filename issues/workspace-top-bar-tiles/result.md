# The workspace page's tiles without cut texts

Direction 1 (*Laatat*) of `design-system/prototypes/rounds/2026-12-27-workspace-top-bar-1` is implemented in the workspace page's top bar. The tiles keep today's values and action column, but no text in the bar is cut.

## What changed

- The sound and model tiles show only the chosen value. The visible `· oletus` and `· oma oletus` suffixes are gone; their unused `defaultWord` texts were removed from Finnish, English and the Japanese, Simplified Chinese and Traditional Chinese catalogs and their source records. The sound picker still distinguishes its default row, and the model picker still says when the personal default applies and offers to clear a workspace choice.
- Text in the bar wraps instead of clipping: names, paths without spaces, labels, values and action labels wrap in every language, and tile heights grow with their content. A heading whose measured content does not fit beside the tiles takes its own row by the space available (`data-title-row`), not by a character count; the measurement watches resizes, text and actions.
- When the server does not configure multiplayer (`start_configured: false` / `gone`), neither its button nor its advance notice is shown. An administrator pause and a failed start are rendered on their own in-flow row after the strip and before the workspace description; a failed start keeps `role=alert`.
- Actions, their conditions and their press counts are unchanged. No experiment switch was added and no server data changed.
- Regenerated the shipped UI reference for `WorkspaceStrip` and the sound catalog.

## Checks

- `scripts/test-focused.sh --area web`: formatting, lint, typecheck, UI reference check and the whole unit suite (354 files, 3131 tests) passed.
- New `web/tests/workspace-top-bar.spec.ts`: both tests passed. They measure `scrollWidth <= clientWidth` of every text element in the bar across 360, 390, 760, 900 and 1280 px in `fi`, `en-GB`, `ja`, `zh-CN` and `zh-TW`, with long and spaceless workspace names, long paths, a long model name and the longest sound name; they also cover multiplayer missing, paused and a failed start.
- Ordinary browser specs that open the workspace page passed: 65 tests across `workspace-top-bar`, `attention-sound`, `workspace-model-dialog-overflow`, `model-picker-one-list`, `site-rules-sharing`, `paused-capabilities`, `archive-sharing`, `workspace-archive`, `workspace-count-rail` and `workspace-slice`; 88 passed (3 skipped) across `multiplayer`, `archive-uncertain-refusal`, `mutation-layer`, `next-waiting-row`, `rail-place-toggle`, `reconnect-recovery`, `conversation-rename-convergence`, `reply-view-file`, `design-system` and `workspace-slice-security`.
- Lab workspace specs `lab-workspace-header-c2a.spec.ts` and `lab-workspace-page.spec.ts`: 12 passed.
- Compared with prototype direction 1 by measured boxes and computed styles at 390, 760, 900 and 1280 px for ordinary, long-name, long-model, multiplayer-missing and multiplayer-paused, and at 360 px in Finnish (the longest-word language). Bar heights match at 760 and 1280 px (e.g. 231 px normal/long at 760, 120/224/130 px at 1280); at 900 px the product page is 532 px wide because of the rail while the prototype is 860 px, so the product uses its compact layout there. Evidence (50 screenshots and `measurements.json`) is outside git in `~/.local/state/oh-conductor/workspace-top-bar-tiles/`.

## Changelog

- **Workspace top bar:** The sound and model tiles show only the chosen value, long titles and names wrap without being cut, and multiplayer pause and start errors sit on their own row instead of covering the workspace description.
