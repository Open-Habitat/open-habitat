---
created: 2026-12-27
updated: 2026-12-27
type: improvement
status: untriaged
priority: normal
provenance: operator
source_ref: taskfleet:01matvdmg9veb23dk8211rxvst/observed:router-qualification-manifest
originating_run: 01matvdmg9veb23dk8211rxvst
originating_run_kind: spinoff
---

# Publish qualified Taskfleet router replacements in runtime manifests

## Description

A runtime-only installation cannot distinguish a qualified same-format Taskfleet router replacement from one merely reporting the same state schema. Emit versioned, directional qualification for exact platform-specific executable pins only after the native continuity matrix passes. Include the evidence in the digest-pinned release manifest without authorizing rollback.
