---
created: 2026-12-10
updated: 2026-12-23
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/ws-header-actions
closed: 2026-12-23
preparation: pending
---

# Prototype: workspace header actions, Moninpeli as a low wide button and icon buttons in a column

## Description

Maintainer 10.12.2026, looking at the workspace front page header on the current build: the Moninpeli button is a tall tile at the right end, unlike the other actions. It should be a wide but low button like *Uusi keskustelu* and *Uusi worktree* (stacked with them), and the small icon buttons (GitHub, hide, delete) could go in a vertical column. Prototype it.

## Decisions

### 2026-12-10T18:57:39Z · @jari

(via conductor) Jari 10.12.2026, round 1: direction 1 Sarake is good; riff on it. Make the model (agent) tile work better: today it shows a meaningless small icon in the middle. Give the different agents an iconography: ideas for icons for OpenAI and Anthropic model tiers and thinking levels.

### 2026-12-10T19:22:48Z · @jari

(via conductor) Jari 10.12.2026, round 2 (model icons): go with the pictures of direction 2 Kuva (Anthropic its picture, OpenAI the star, Google the Gemini mark, etc.), but rework the system: the provider has its own icon; the model tier has its own icon level, e.g. from a triangle to polygons with more sides; and the thinking amount as a second level with line graphics, e.g. a thicker stroke or several thin concentric lines. Redo with this idea.

### 2026-12-11T06:53:11Z · @jari

(via conductor) Jari 11.12.2026, round 3 (model icons in layers): direction 1 Kehys is the best (tier polygon frames the provider picture, thinking as stroke weight). Together with round 1 Sarake this is ready to become the implementation spec.

## Comments

### 2026-12-11T09:16:35Z · @conductor

11.12.: implementation filed as @workspace-header-model-icons (Sarake + Kehys, per Jari 11.12.).

### 2026-12-21T21:18:39Z · @agent

No round 4 drawn: the question is decided and shipped. Recommend closing this issue; closing is left to Jari.

- **Choice:** round 1 direction 1 Sarake and round 3 direction 1 Kehys (Decisions above), which Jari called ready for the implementation spec.
- **Code:** `ad10fd4c7`, through @workspace-header-model-icons (status `testing`). `WorkspaceActions.tsx` stacks New conversation, Moninpeli and New worktree as low buttons, with GitHub, hide and delete in an icon column beside them. `WorkspaceHeader.css` carries the narrow and phone layouts.
- **Round 1 questions, as built:** Moninpeli sits under New conversation, and it stays absent in a hidden workspace.
- **Model icon, superseded since:** provider marks came with @provider-logos-in-model-icons (`fec0359a5`), and @model-chip-drop-model-glyph (`92b182279`, 21.12.) then removed the tier frame wherever a provider logo exists. The latter explicitly asked for no prototype round. The Kehys frame is therefore not to be restored from this issue.
- **Remaining check, not a design question:** the implementation result says a header with Moninpeli on, and the 480–760 px width, were not captured. That belongs to the live check of @workspace-header-model-icons.

This was checked from code, issues and git history; the header was not rendered again.

### 2026-12-23T19:14:30Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.
