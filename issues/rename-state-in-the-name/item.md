---
created: 2026-12-22
updated: 2026-12-22
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@snappy-actions-research']
lane: rename-state-in-the-name
preparation: ready
---

# Rename at once and show its state in the name

_Source: chat_

## Description

Renaming a conversation keeps the name field locked until the server confirms (388–503 ms on a loaded server in `snappy-actions-research`). Jari chose direction 3 Nimessä of prototype round `design-system/prototypes/rounds/2026-12-21-nimi-heti-1/` (decision recorded on `snappy-actions-research`, 22.12.2026).

## Expected

Enter releases the field at once and the new name shows in the header and the sidebar row immediately, dimmed until confirmed; a clock mark if confirmation takes over 2 s; a rejected name stays visible with a dashed underline and a warning mark that opens the reason and lets the person retry or restore the old name. Undo is an icon in the same place. After Enter, focus moves to the message field on desktop, not on phone.

## Acceptance Criteria

- [x] Optimistic rename with the states above in header and sidebar row, Finnish and English.
- [x] Browser test at 1440 and 390 px: success, slow (>2 s), rejected, undo.
