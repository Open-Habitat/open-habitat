---
created: 2026-12-05
updated: 2026-12-09
type: bug
status: cannot-reproduce
priority: normal
provenance: other
provenance_detail: Maintainer live-use report
source_ref: maintainer:rail-settled-stays-running
closed: 2026-12-09
---

# Settled conversation remains in Running without active work

## Description

The maintainer observed a finished conversation remain in the Running rail section. At inspection the conversation endpoint reported idle, run_active false and the native turn settled; Taskfleet listed no runs attributed to that conversation. The UI placement was user-reported, not independently observed. Determine whether stale section intent, other activity signals, or client reconciliation retained the row. Preserve explicit user placement and legitimate running work. Related prior fix: rail-running-shows-stopped-run; no failed worker was observed in this case.

## Triage analysis

- **Verdict:** not reproduced; the reported occurrence remains unconfirmed, not disproved. A stored running section choice alone is not sufficient to strand an otherwise idle conversation. Do not treat this as another instance of the stopped-worker bug without additional evidence.
- **Severity:** provisional medium / normal priority: misleading work status and reduced trust in the rail, with no demonstrated loss of work or security impact. No metadata or scheduling change made.
- **Affected area:** browser rail grouping (`railNow`, `agentPresentation`), conversation status/snapshot reconciliation, and the daemon's independent process/worker/rest signals.
- **Reproduction and revisions:** on main `5f34dfaf0b418f0ccbc40394ef45016079edd7c6`, the ordinary settled-conversation browser journey passed, as did a synthetic slow turn with an explicit running section choice, settlement, refresh and reload. The row left Running. Three focused unit files passed all 118 tests. Release `v0.1.13` (`015cdb4ab9207fafac65503024d9a117ef844e0a`) has identical examined rail/store/daemon logic and already contains prior fix `3c104f15d452195ecc92634bc5c3a69538090012`; the release binary was not independently executed.
- **Evidence distinction:** idle/false/settled on the conversation endpoint and no attributed Taskfleet runs do not exclude an independent waking process in `waiting_on`, a crash/interrupted-parent marker, or a cached active client status. None of those was observed in this occurrence. The input snapshot and client cursor/staleness evidence needed to select among them are absent. Tests do show that running intent yields when work ends and that invalidated status yields to a newer snapshot.
- **Fix sketch:** do not change grouping speculatively. Reproduce with synthetic complete row inputs and delivery order; fix a stale process observation at its lifecycle boundary, or a stale cached status at its reconciliation boundary, only if established. Preserve personal marks, legitimate background work and interrupted-parent visibility. A blanket clearing of running intent or treating every idle endpoint as Quiet would be incorrect.

Exact commands, source predicates, prior-fix comparison, test scope and remaining evidence are in [analysis.md](analysis.md). Analysis only: no product changes, live conversation changes, status changes or lane assignment.
