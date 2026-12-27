# Selected text visible by day and night

The CodeMirror editor now draws selection one way in every theme. Day and Night
define `--ah-editor-selection` and `--ah-editor-selection-ink` beside High
contrast's existing pair, using the accent/on-accent tokens. The selected-text
mark paints the fill above active-line and merge-line backgrounds, its ink
overrides syntax colours, and the active line keeps only its left-edge marker.
The High contrast-only compartment and its observer are gone.

Read-only source and file previews use the same token pair for `::selection`,
so they no longer fall back to the browser's blue highlight.

## Measured contrast

| Theme | Fill on surface | Fill on merge fills | Selection ink |
|---|---|---|---|
| Day | 6.16:1 | 5.41–5.57:1 | 6.16:1 |
| Night | 11.15:1 | 10.10–10.12:1 | 11.47:1 |
| High contrast | 16.97:1 | 13.40–14.38:1 | 16.97:1 |

High contrast keeps its accent/on-accent pair and contrast. Because the shared
rule now overrides CodeMirror's base-theme fill, its focused primary range also
uses that token instead of CodeMirror's opaque pale default around the text.

The editor mounts neither `@codemirror/search` nor `bracketMatching`, so it has
no search-match or bracket-match decoration to confuse with the selection; the
active-line and merge-line cues are unchanged and distinct.

The workspace editor (code-server) uses its own bundled VS Code themes and does
not read the Habitat tokens. Its default themes do have the same low-contrast
selection symptom (2026 Light `#0069CC40` is 1.46:1 on white, 2026 Dark
`#276782dd` is 2.53:1 on `#121314`, inactive fills 1.16–1.40:1). Changing it
would require fixed per-theme colour customisations or a shipped theme that
overrides each person's theme, so it is left unchanged and reported here.

## Verification

- `./scripts/test-focused.sh --area web`: static checks, TypeScript and
  352 files / 3,123 tests passed, including the new token-contrast cases.
- `python3 scripts/browser-focused.py --lab --spec lab-editor-syntax.spec.ts`:
  11 passed. Selection in Day, Night and High contrast at 1440 and 390 px,
  two ranges, focused and unfocused, asserts fill >= 3:1, ink >= 4.5:1
  (7:1 contrast), active-line edge >= 3:1 (4.5:1 contrast), and the selected
  active-line fill >= 3:1 against the unselected active-line paint.
- Synthetic screenshots in both themes of a Markdown file were reviewed for
  one word, half a line, five lines, the cursor's line, an incoming-merge line
  fill, lost focus and the Markdown preview. They are outside the repository
  at `/var/tmp/agent-keep/editor-selection-day-night/shots/`.
- `python3 scripts/generate-ui-reference.py` refreshed the bundled UI
  reference.

No full clean gate, release, deployment or real code-server UI check was run.

## Changelog

- Text selection in the browser editor, read-only viewer and file previews now follows every theme and stays readable on the active line and merged lines.
