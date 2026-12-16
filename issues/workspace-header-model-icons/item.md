---
created: 2026-12-11
updated: 2026-12-16
type: feature
reporter: jari
status: testing
priority: normal
lane: workspace-header
lane_seq: 1
preparation: ready
---

# Workspace header in the Sarake layout with layered model icons (Kehys)

Build the workspace header actions and the model icons Jari chose in `proto-workspace-header-actions`: round 1 direction **1 Sarake** (actions as a column of icon buttons, Moninpeli as a low wide button) and round 3 direction **1 Kehys** (model icon in three layers: provider picture from round 2 Kuva, model tier as the polygon frame, thinking level as the frame's stroke weight). Round sources: `design-system/prototypes/rounds/2026-12-10-tyotilan-toiminnot-1/`, `-2/`, `-3/`; directions, recommendation and later-review decisions in `issues/proto-workspace-header-actions/result.md`.

## Done criteria
- The workspace header uses the Sarake layout in the production components at desktop, narrow and phone widths as in the round.
- The model tile, the conversation's model chip, the model picker rows and the New conversation button show the Kehys icon for every model in the catalog, with the tier polygon and thinking stroke derived from catalog data (no per-model hand table where the catalog can say it); a model without a tier gets the round's circle. Icons are original glyphs, not provider logos; colours from tokens.
- The Moninpeli button is placed as in Sarake; until `multiplayer-own-conversation-kind` lands it does what today's multiplayer entry does (or is hidden where multiplayer is off).
- Storybook stories for the icon matrix and the header; touched browser specs green; full web unit suite green.

## Comments

### 2026-12-16T06:16:04Z · @agent-4gb1nn

Jari's request to use the providers' real logos (provider-logos-in-model-icons) revisits this issue's done criterion 'original glyphs, not provider logos'. The tier frame and thinking stroke are not affected in the recommended direction (Rinnalla). The provider picture is what would change, and the providers' brand terms require permission first.

### 2026-12-16T06:53:12Z · @agent

Superseding decision: the criterion “original glyphs, not provider logos” no longer applies. Jari chose to use the provider marks without waiting for permission; the follow-up implements direction 2 Rinnalla, with the mark beside the retained tier and thinking indicators.
