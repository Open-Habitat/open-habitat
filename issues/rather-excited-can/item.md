---
created: 2026-12-17
updated: 2026-12-21
type: improvement
status: done
priority: normal
provenance: chat
source_ref: taskfleet:01ma204s8y1nx568nsasymv9pp/installation-guide-as-release-asset
originating_run: 01ma204s8y1nx568nsasymv9pp
originating_run_kind: spinoff
closed: 2026-12-21
---

# The installation guide should come from the release being installed

## Description

The installation instructions are currently downloaded from the development branch, even when installing a specific Open Habitat release. That can give an operator or installation agent instructions for a different version before the host is set up. Attach the matching operations.md to each release, and link to it from the install entry points so operators can choose the latest release or the exact version they intend to install.
