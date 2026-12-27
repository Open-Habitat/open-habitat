---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed while migrating a browser specification against the synthetic host
source_ref: taskfleet:01mavexc3dxrrharvy9czh313q/browser:archive-incomplete-empty-copy
originating_run: 01mavexc3dxrrharvy9czh313q
originating_run_kind: spinoff
---

# Workspaces says the archive is empty when its contents are unknown

## Description

When the Workspaces page cannot read all native conversation history and finds no archived rows in the readable part, it warns that older conversations may be missing, then immediately says the archive is empty. Someone looking for an archived conversation cannot tell whether there is nothing to restore or whether the archive needs another read.

Reproduced against the synthetic browser host by returning a Workspaces snapshot with no known agent rows and `pi_history` marked `unknown`. The page showed “Arkisto on tyhjä” alongside the archive-partial warning. The same empty-state condition is present in the v0.2.0 Workspaces page reached with New shell enabled.

When archive history or archive marks cannot be verified, keep the warning and retry action, show any known rows, and do not claim the archive is empty. Show the empty message only after both sources are confirmed.
