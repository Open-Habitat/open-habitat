---
created: 2026-12-07
updated: 2026-12-07
type: feature
status: done
priority: normal
related: ['@multiplayer-own-conversation-kind']
provenance: maintainer
closed: 2026-12-07
closed_by: codex
---

# Show other multiplayer participants in left-aligned chat bubbles

## Description

Use the existing conversation bubble visual language for messages by other human participants. Place the bubble on the left with a small sender avatar or initials and a visible name, distinct from agent answers and the viewer’s own messages. Apply from both owner and participant perspectives, including history. Keep message attribution and behavior unchanged.

## Resolution

### 2026-12-07T13:13:24Z · @codex

Normal synthetic Chromium: all 4 multiplayer journeys passed, including existing approval and permission checks. The new bubble journey also passed 3/3 with reply jitter. It checks owner and joined participant views at 390 px and 1280 px as messages arrive and after reopening history, including sender names, initials, alignment, and distinct agent replies. Focused web checks passed (Biome, TypeScript, 2,466 unit/component tests). Screenshot behavior was not changed.
