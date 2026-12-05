---
created: 2026-12-05
updated: 2026-12-05
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Maintainer live-use report
source_ref: maintainer:rail-settled-stays-running
---

# Settled conversation remains in Running without active work

## Description

The maintainer observed a finished conversation remain in the Running rail section. At inspection the conversation endpoint reported idle, run_active false and the native turn settled; Taskfleet listed no runs attributed to that conversation. The UI placement was user-reported, not independently observed. Determine whether stale section intent, other activity signals, or client reconciliation retained the row. Preserve explicit user placement and legitimate running work. Related prior fix: rail-running-shows-stopped-run; no failed worker was observed in this case.
