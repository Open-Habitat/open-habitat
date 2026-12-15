---
created: 2026-12-15
updated: 2026-12-15
type: bug
status: fixed
priority: high
provenance: chat
lane: file-picker-preview-moves-rows
preparation: ready
closed: 2026-12-15
---

# File picker moves and resizes as its preview changes

## Description

A person reports that preview changes move and resize the file picker, making selection difficult. The recording did not show the product. Identify the affected surface by measuring picker and row geometry under a stationary pointer. Start with the composer workspace-file list, including loading, short, long and failed previews. Do not assume the surface or cause without reproducing it.

## Acceptance Criteria

- [x] Loading, short, long, and failed previews leave picker and row geometry unchanged under a stationary pointer in the synthetic product browser.
