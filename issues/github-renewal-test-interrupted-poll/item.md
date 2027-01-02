---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: untriaged
priority: normal
provenance: agent
source_ref: taskfleet:01mb9kqxdqnmhzd786j8nxqhnj/gate-test:nativegh-poll-eintr
originating_run: 01mb9kqxdqnmhzd786j8nxqhnj
originating_run_kind: spinoff
---

# Retry an interrupted process-exit check in the GitHub renewal test

## Description

## Observed

The v0.8.0 clean gate at `d112f8ab3` failed `internal/nativegh TestRenewalDaemonStartupCleansInterruptedAttempt` with “device process survived the daemon's death” at 0.11 s. The assertion calls `unix.Poll` on the child pidfd once and gives the same error for every syscall error and for a genuine three-second timeout. The `nativegh` source is unchanged from v0.7.0.

In an isolated test run with an interruption of the poll, the original one-shot assertion failed 12/12 with `n=-1`, `EINTR`, and no descriptor event. Retrying `EINTR` within the original time limit gave `n=1`, `POLLIN` and passed 25/25 under the race detector. Each repetition still checked that the staged attempt was found and cleaned and that the original credential stayed unchanged. Without an injected interruption, the retried version passed 25/25.

## Expected

In the test harness, treat `EINTR` as an interrupted observation, not as evidence that the process survived. Retry within the original deadline, require the pidfd's exit event, and report a genuine timeout or other error distinctly. Keep the staging and credential assertions. No production renewal change is needed for this finding.
