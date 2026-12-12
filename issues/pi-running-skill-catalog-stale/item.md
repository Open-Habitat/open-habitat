---
created: 2026-12-09
updated: 2026-12-12
type: bug
status: wontfix
priority: normal
provenance: synthetic-reproduction
source_ref: taskfleet:01m9e96tw6yp7njdy7rfke0bny/native-skill-catalog-freshness
originating_run: 01m9e96tw6yp7njdy7rfke0bny
originating_run_kind: spinoff
lane: unlaned
preparation: pending
closed: 2026-12-12
closed_by: conductor
---

# Skills added after Pi starts are missing from the conversation slash menu

## Description

A skill added while a conversation’s Pi process is running does not become available in that conversation’s slash menu. This makes installing or writing a skill mid-conversation confusing: refreshing the browser menu can only show the inventory the existing Pi process reports.

Observed with the pinned native Pi in a synthetic workspace: start Pi in RPC mode and request `get_commands`; add a valid skill file under a configured skill directory, then call `get_commands` again on the same process. The added skill was absent both times. A newly started Pi for the same workspace advertised the skill. The slash-menu prefetch work deliberately keeps that native inventory authoritative and does not change it.

Investigate how to make the new skill discoverable and usable without interrupting ongoing work. Verify both discovery and invocation against the same native process; merging a filesystem guess into the menu alone would not demonstrate that Pi can run the skill.

## Decisions

### 2026-12-12T09:12:00Z · @jari

(via conductor) 12.12.2026 triage: accepted for implementation: investigate, then fix.

## Resolution

### 2026-12-12T09:34:55Z · @conductor

Maintainer 12.12.2026: not pursued. Pi's own /reload covers it in a terminal session; no upstream request.
