---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: testing
priority: high
provenance: other
provenance_detail: nightly whole browser lab suite red case on ed4c258ef
source_ref: taskfleet:01mazkbkqhty3enz0xa7rhvmw8/observed:lab-idle-pi-slots-delete-notice
originating_run: 01mazkbkqhty3enz0xa7rhvmw8
originating_run_kind: spinoff
---

# Deleting a workspace reports an unrelated exiting taskfleet process as uncheckable

## Description

In the whole lab browser suite on `ed4c258ef`, `web/tests/lab-idle-pi-slots.spec.ts:66` failed: after pressing `Poista työtila…` and `Siirrä roskakoriin`, `archive-notice` never appeared within 5 s. The deletion dialog stayed open with *Työtilaa muistiinpanot ei voi poistaa nyt* ("The workspace cannot be deleted right now") and one blocker: `taskfleet` PID 3500089 could not be checked, and the person was told the unknown process prevents deletion and to check again in a moment (*Tarkista uudelleen*). Nothing was moved; the workspace and its five idle conversations remained.

## Observed cause

The deletion check scans every same-UID `/proc/<pid>`. A process that is exiting (or in an exec/exit transition with no address space) briefly appears with state R, empty `cmdline`, and `/proc/<pid>/fd` owned by root so reading it fails. `inspectWorkspaceProcess` treats non-`ENOENT` errors, including `ESRCH` from a passed process, as unreadable, so `settledProcessScan` reports an unknown blocker. Its 100 ms retry rescans all of `/proc`, so another short-lived process from other work on the host (the observed `taskfleet` PID) can be caught again and block deletion. The retry therefore failed twice on unrelated exiting processes rather than on anything using the workspace.

## Expected

A process that is exiting or gone cannot hold files inside the workspace. Looking again at the same pinned process after settling must clear it when it disappears, even if another unrelated process is starting or exiting meanwhile. A genuinely persistent unreadable process still blocks with the existing truthful blocker and *Tarkista uudelleen*.

## Acceptance Criteria

- [x] `settledProcessScan` re-inspects the same pinned unreadable processes after the settling wait instead of starting a fresh full scan.
- [x] Process field reads treat `ESRCH`/`ENOENT` on the pinned descriptor as gone, so a reaped process does not remain unknown.
- [x] Go regression tests show an unreadable process disappearing while a second one appears, and a real pinned exited process returning gone.
- [x] The focused `lab-idle-pi-slots` spec passes under repeats with process churn and under `OH_CPU_THROTTLE`/reply jitter.
