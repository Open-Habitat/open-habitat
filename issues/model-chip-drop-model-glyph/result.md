# Result

The composer and conversation-header chips, model picker rows, settings model field, workspace model tile, and New conversation button now show the provider logo without a second symbol. Models without a logo still use the existing fallback glyph. The thinking level remains available in the existing labels and tooltips, and the picker retains its thinking-level marks. The New conversation button still uses the logo in the button’s ink on desktop and hides it on phones.

## Verification

- `./scripts/test-focused.sh --area web`: lint, typecheck, and 2,724 tests passed on `0d2880e2b`.
- `npm run build-storybook --prefix web`: passed. Stories show provider logos at the three control sizes, the fallback glyph, and the separate thinking marks.
- Playwright under the repository browser-suite lock, with `--repeat-each 3`, two workers per suite, and 0–60 ms reply jitter: 66 ordinary cases passed (`settings-model-picker`, `ai-connections`, `model-picker-one-list`), and 15 lab cases passed (`lab-picker-declutter`, `lab-workspace-header-c2a`). These cover the chip and picker on desktop and phone, the settings field, workspace layout in Finnish and English, the start button’s monochrome logo, and the existing accessibility checks.

## Visual evidence

Before and after PNGs and offline HTML are in `/var/tmp/agent-keep/model-chip-drop-model-glyph/` (`before/` and `after/`, `chips-1366-{light,dark}` and `picker-1366-{light,dark}`). Captured at device scale factor 2 using the synthetic lab (`OH_VISUAL_CAPTURE=1` with `lab-picker-declutter.spec.ts`). In both themes the starburst remains and the extra shape disappears from the chip and model rows. The thinking controls still show their distinct marks.

No live host or provider was tested; Go, contracts, packaging, and the full clean gate were not run for this browser-only change.
