# Result: workspace header in Sarake with Kehys model glyphs

Built as specified (round 1 Sarake, round 3 Kehys).

- `web/src/components/ModelGlyph.tsx` (+ `.css`): provider picture, tier polygon
  frame, thinking as frame weight; `ThinkingMark` for the level control's
  segments. Colours only from tokens (`--ah-source-1/2/3`, `--ah-glyph-6`,
  ink tokens); `mono` for the green button.
- Tier and provider come from existing data, no new table: tier is
  `familyTier` in `modelPresentation.ts` (new `modelGlyphSides`), provider is
  the route prefix, then the catalog entry's provider, then the id's name
  (`modelGlyphProvider`). A model whose family has no tier is a circle.
- Used by the Malli tile (48 px), the conversation chip and composer pill
  (16 px), the picker rows (22 px) with the level segments, and the New
  conversation button (16 px, mono, hidden on a phone).
- Header: `WorkspaceActions` page branch is a stack (New conversation,
  Moninpeli, New worktree) beside the icon column; Moninpeli is a slot
  (`multiplayer`) filled by the page with today's `StartMultiplayer`.
- `useWorkspaceModel` reads the workspace's model once for the tile and the
  button. The tile now shows the display name ("Opus 5.5") instead of the raw
  id, as in the round.
- Stories: `ModelGlyph.stories.tsx` (matrix, on-button, header with and
  without Moninpeli). Unit test: `modelGlyph.test.ts`.

Evidence (not in git): `/var/tmp/agent-keep/workspace-header-model-icons/`
(`matrix.png`, lab header captures at 1280 and 390, light/dark/contrast).

Checks: `test-focused.sh --area web` (biome, tsc, 2525 unit tests) green; lab
specs `lab-workspace-header-c2a`, `lab-workspace-page`, `lab-picker-declutter`
and ordinary `model-picker-one-list`, `multiplayer` green. Not run:
`browser-conversation.spec.ts` (chip attributes unchanged), Storybook build,
the narrow 480–760 px width and a header with Moninpeli on were not captured
(the lab has multiplayer off).
Review: UI-only, no state, route, or authority change; self-review of the diff,
no independent LLM review.

## Decisions for later review

- **Tier source**: derived from `familyTier` by model id, not a catalog field
  (the host catalog carries none). Alternative: a `tier` field in the host
  catalog. Chosen because the product already ranks tiers this way and a
  second source would drift.
- **Provider picture** for a bare id with no route: catalog entry, else id
  name (`claude-`, `gpt-`, `gemini-`, `deepseek-`), else unknown dashed circle.
- **Moninpeli in a hidden workspace stays absent** (as today), not disabled as
  in the round; the stack then has two buttons.
- **Moninpeli failure message** is shown under the header on desktop
  (absolutely placed) and as a full row on narrow widths, so the column's
  height never changes.
- **Composer pill** (non-compact `ModelChip`) gets the glyph in front and drops
  its separate thinking icon; the level is still written in words.
- **Malli tile** names the model by display name and has an accessible name
  `Malli: <model> · ajattelutaso <level>[, oma oletus]`; no tooltip title (the
  react-aria Button takes none).
- **Picker rows** show thinking only on the chosen row, others as "off",
  as in the round.
