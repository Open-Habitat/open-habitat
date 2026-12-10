# Result

The host-wide Go lock was added in `f7f42c151` as a broad CPU/port-contention precaution, not to protect a specific Go fixture. It let a long package run block an unrelated package in another worktree. Ordinary Go tests use private fixture state: short per-run TMPDIRs, fixture homes, Unix sockets under private directories, and ephemeral TCP listeners. Fixed host paths and ports in container proofs are opt-in and must remain in their disposable namespaces. The shared pinned Python cache already locks its own initialization, and the Pi SDK install is checkout-local.

## Decisions for later review

- Drop the host lock for ordinary Go instead of using a per-package lock: fixture isolation does not depend on package name. Keep the checkout lock for shared output and dependency paths. Route only the opt-in Go selections that start real Chrome through the existing browser lock, rather than funding an independent queue for the same Chromium CPU budget. Keep writable Chrome copies private to the run.
- Keep whole-package coverage unchanged instead of splitting the daemon or making a test filter the default. Workers can select the affected package instead of the broad `./internal/...` run.
- Report holder and remaining wait budget on changes and about every 30 seconds; do not guess an ETA from the package or promise FIFO ordering. The budget and lock lifetime are unchanged.

No parent decisions or timed-out decision defaults.

## Verification

- At `324f6252e`, real focused race runs for `./internal/gateway` and `./internal/transport` in separate worktrees both passed. Their Go command intervals overlapped by 7.07 seconds. Two real `./internal/transport` runs in one checkout both passed; the second reported the first holder's package, PID and start time, and launched only after the first ended.
- The first same-checkout trial used a long gateway run and too little wait/outer time. It showed the wait heartbeat and expiry but did not prove eventual acquisition; the two transport runs did. Process logs are under `/var/tmp/agent-keep/go-test-lock-starves-workers/`.
- `test-test-focused.py` (20 tests) and `test-ui-reference.py` (3 tests) passed. The former covers the native Chrome lock path with synthetic commands and real flocks, including expiry without launching the command. Shell syntax, project-view validation and `git diff --check` passed.
- Focused self-review covered lock selection and order, holder diagnostics, and unchanged signal and scratch lifetimes. No product sessions, contracts, daemon state or authorization boundaries changed, so no independent product-boundary review was required. No browser specs, real native Chrome, clean gate or live installation checks were run; this is test-runner evidence.
