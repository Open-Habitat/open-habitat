---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01mavbrh4c6n1mqpk16efsg97b/browser-phone-drawer
originating_run: 01mavbrh4c6n1mqpk16efsg97b
originating_run_kind: spinoff
---

# Opening Own Browser on a phone leaves navigation over the viewer

## Description

On a phone, opening *Oma selain* from the navigation drawer can leave the drawer and its scrim over the browser. The browser has connected, but the person has to close navigation separately before using it.

Reproduced at 390 px with both `v0.2.0` and the shell-graduation branch. With the new shell enabled, open an existing conversation's direct Context link, open navigation, and press *Oma selain*. The viewer connects in look-only mode, but navigation stays open. This is separate from restoring the conversation's browser panel when coming back to it, which worked in the same browser scenario.
