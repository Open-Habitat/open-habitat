---
created: 2026-12-17
updated: 2026-12-21
type: improvement
status: done
priority: normal
provenance: chat
source_ref: taskfleet:01ma2165w8acwkk9h29bb85jwb/chrome-unattended-upgrades
originating_run: 01ma2165w8acwkk9h29bb85jwb
originating_run_kind: spinoff
closed: 2026-12-21
---

# Keep the server browser eligible for unattended Chrome updates

## Description

Open Habitat installs google-chrome-stable, but Ubuntu unattended-upgrades does not allow the Google repository by default. A host left to normal automatic maintenance can therefore keep running an outdated browser. Manage an Open Habitat-owned APT drop-in and report effective unattended-upgrade coverage without changing operator policy. The published Chrome stable Release says `Origin: Google LLC`, `Label: Google`, `Suite: stable`, and `Codename: stable`; the APT site is `dl.google.com`.
