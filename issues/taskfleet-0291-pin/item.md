---
created: 2026-12-18
updated: 2026-12-21
type: task
reporter: conductor
status: done
preparation: ready
priority: normal
closed: 2026-12-21
---

# Pin Taskfleet 0.29.1 with a per-home isolated transition at host upgrade

## Description


Taskfleet 0.29.1 (maintenance line, isolated schema-4 store; Taskfleet ADR 0006, `docs/UPGRADE-ADMISSION.md`) lets 0.28.x and 0.29.1 share a Taskfleet home without migration, but only after staged per-home activation. Open Habitat bundles Taskfleet as a runtime component, so the product's host upgrade must perform that activation for every bound person's home and advertise it.

Do: bump the runtime pin from 0.28.x to 0.29.1 (not 0.29.0; the unpushed local branch `taskfleet-0.29-pin` pinned 0.29.0 and is superseded); during host upgrade run Taskfleet's staged gate per home under that person's Unix user, keep the retained legacy executable and live launcher paths, select the router explicitly (no personal PATH), and treat a refused home as pending with a clear reason; and publish in the successor `release.json` the field `upgrade.taskfleet_cutover` (`contract_version`, `policy: isolated-4`, `owner_protocol: staged-per-home-v1`, predecessor and successor Taskfleet SHA-256 from the core closures), which the installation side's upgrade guard authenticates. Linux only; macOS keeps refusing as Taskfleet does.

Until 0.29.1 is published, develop against the `maintenance/0.29-state-stores` branch build and fixtures; the final pin uses the published digests.
