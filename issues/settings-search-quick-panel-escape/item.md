---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed while running focused browser checks during the usage, review and administrator page graduation
source_ref: taskfleet:01mav59hy68sqpczrwhxfcxb5y/observed:settings-search-quick-panel-escape
originating_run: 01mav59hy68sqpczrwhxfcxb5y
originating_run_kind: spinoff
---

# Escape in Settings search is swallowed by a closed quick-model dialog

## Description

## Steps

1. Sign in as an administrator and open Settings.
2. Type `malli` in Settings search, choose the second result (Tilannekatsaus › Malli), and press Enter to focus the row.
3. Press Escape once.

## Expected

The first Escape clears the search query and brings the section list back; a second Escape closes Settings.

## Observed

The first Escape leaves the search query and results list open. A closed `quick-model-panel` element with `role="dialog"` remains in the document outside the `[data-under-settings]` area, and Account's global Escape handler treats any `[role="dialog"]:not([hidden])` outside settings as an open overlay, so it returns before clearing the query.

The closed quick-model panel should either carry `hidden`/`inert` while closed or the settings Escape guard should ignore it.
