---
created: 2026-11-22
updated: 2026-12-01
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: habitat:pi-current/2026-11-22-workspace-page-header-round
lane: workspace-header
lane_seq: 1
preparation: ready
closed: 2026-12-01
---

# Workspace page header C2a (experimental)

## Description

Jari (22.11.2026, screenshot of the workspace page): prototype the whole workspace landing header — the title and path, the action icons (copy, GitHub, hide, delete, new worktree, new conversation) and the Kuvake / Nimi / Ääni tiles added in the workspace-strip rounds — as one composed area.

## Decisions

### 2026-11-23T04:20:14Z · @jari

Jari 23.11.2026: direction C (Laatat) chosen. Next action: one more prototype round riffing on C (variations of C only).

### 2026-11-23T05:46:07Z · @jari

Jari 23.11.2026, round 2: riff on C2 (Toiminnot sivulla, the actions beside the tiles). Make the three other functions buttons too, perhaps smaller and without text (icon buttons). Also explore placing the buttons on the other side, and how such small buttons are treated in general (size, label/tooltip, grouping).

### 2026-11-23T07:08:12Z · @jari

Jari 23.11.2026, round 3: C2a (small icon buttons right of the tiles) chosen; the round's small-button rules apply. He asked how people learn about the worktree-agent action once it is icon-only: Explain mode already has its card (T07 'Uusi worktree-agentti'); the icon button also gets a tooltip and accessible name naming it. Next action: implement C2a as an experimental feature.

### 2026-12-01T05:58:03Z · @jari

(via conductor) Jari 1.12.2026: promote the C2a workspace header from experimental to the standard header; multiplayer builds on it.
