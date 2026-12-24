---
created: 2026-12-13
updated: 2026-12-24
type: chore
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-1213/agent-set-title-3
originating_run: 01m9q21bnwe4pf8j3ew29xwdyg
originating_run_kind: technical-decision
lane: agent-titles
lane_seq: 3
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Remove the generated-title helper and the new-title button

## Description

Implements ADR 0047 (docs/decisions/adr-0047-agent-sets-own-title.md), part 3: remove the generated-title path. Depends on the command existing.

Remove the "Luo uusi otsikko"/"Make a new title" header action (`retitle` in Navigation, texts, Explain cards, stories, generated UI reference), gateway and daemon routes `regenerate_title` and `history_title`, CLI `title create`, `generateTitle` and `title-helper.mjs`, `startAutomaticTitle` with its retry, refinement and owed-title state, and the helper's tests. Keep the person's own rename. Rail and header keep showing the first words of the first message for an unnamed conversation. In ADR 0046's text "Titles, recaps and icons", titles no longer use the background selector; adjust the model-route check code and text accordingly (recaps and icons keep it). Update contracts and run the generated-code check.

## Decisions

### 2026-12-14T09:22:17Z · @maintainer

Implement ADR 0047 as a per-person, default-off experiment. When on, agent naming replaces the generator and button. When off, retain existing behaviour. Defer permanent removal until graduation; never overwrite a personal title.

## Comments

### 2026-12-14T09:49:36Z · @implementation

The experiment now blocks both legacy generation routes, cancels and fences in-flight jobs through off/on/off, and leaves the first-message fallback and personal rename intact. The browser test checked the per-account switch and persistence; the header shortcut was already absent after the header redesign. Disabled accounts retain legacy generation. Permanent helper, retry, legacy CLI/route and model-rule removal waits for a separate graduation decision; this is not that cutover.

## Resolution

### 2026-12-24T03:20:30Z · @audit

f0f82d4fa removed title-helper.mjs, the generation routes, CLI action, model and browser affordances. The history_title census label is not a generation route.
