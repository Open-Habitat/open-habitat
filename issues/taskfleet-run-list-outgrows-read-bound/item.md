---
created: 2026-12-04
updated: 2026-12-10
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: found while fixing a helper archive report
source_ref: taskfleet:01m900cr7vtbrbryncxdv7bba1/finding:whole-home-run-list-bound
originating_run: 01m900cr7vtbrbryncxdv7bba1
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Whole-home Taskfleet run list outgrows the daemon's read bound on a long-used account

## Description

## Description

The daemon reads Taskfleet through `taskfleetRead`, which keeps at most 4 MiB
of a command's output. `taskfleet run list --output json` without a filter
lists every run the account has ever started, about 2 KB per run, so an
account past roughly 2,000 runs exceeds the bound and every whole-home read
fails as if Taskfleet were unavailable.

The per-conversation reads (helper list, worker facts, rest catch-up) now ask
for one conversation's runs with `--creator-session` and are not affected.
The remaining whole-home callers of `listTaskfleetRuns` still are: the
snapshot's `spinoffs_working`/`spinoffs_idle` counts and worker-failed
attention, the conversation list, scheduled-wake checks, Pi activity, the
run takeover route, workspace deletion checks and the Taskfleet worktree
filter in workspace discovery.

## Reproduce

Give a synthetic home a fake `taskfleet` whose `run list --output json`
prints more than 4 MiB of valid runs: every reader above reports Taskfleet
unavailable, and the rail loses its worker counts.

## Direction

Scope each reader to what it needs (`--status`, `--repo`, `--creator-session`)
or read the list as a stream with a per-run bound, rather than raising the
byte bound, which only moves the threshold.

## Decisions

### 2026-12-09T20:39:34Z · @jari

(via conductor) Jari 9.12.: start with research on fix options, plus a quick fix if the account is near the limit; it must not jam. Measured 9.12. on a long-used account: whole-home run list 4.66 MB for 2,213 runs, already over the 4 MiB bound, so the quick fix is needed now.
