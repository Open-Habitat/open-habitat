---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:withdrawn-share-still-public
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# A withdrawn version reads as not shared while its public link still shows it

## Description

## Steps

Share an output with a named person with updates on, make a public link to the same version, then press the button that returns the share to the earlier version.

## Observed

The card of the withdrawn version says it is not shared, with only a small globe icon. Anyone with the link still opens that version. That the link stays put is intended; that the card does not say so is not.

## Done when

- The card says that the public link still shows this version, and offers to withdraw the link or move it to the version others see.
