# Result

This was a test-isolation defect triggered by an installed runtime, not a worker-transfer defect or an ordering flake. The operator-selected Taskfleet guard correctly wins over a personal binary in production. In the daemon tests it also won over the synthetic Taskfleet in the fixture home. The installed command returned no workers for the synthetic source session (`worker selection: "" []`).

The daemon test binary now supplies no host runtime to agent command discovery. Production still reads the operator selector on each use, and the managed path tests exercise guard precedence using an explicit synthetic runtime. The handoff regression verifies that both workers move to the successor and the source stays active.

## Verification

Baseline: clean `7f8a3ca99`. Used `umask 077` throughout; the focused runner creates its own short `TMPDIR` and direct Go tests used `TMPDIR=/var/tmp`.

```sh
umask 077
timeout -k 15s 12m bash scripts/test-focused.sh --area go
export TMPDIR=/var/tmp
handoff='^TestHandoffMovesWorkersEvenIfSourceCannotArchive$'
timeout -k 10s 4m go test ./internal/daemon -v -timeout=90s -run "$handoff" -count=1
timeout -k 10s 4m go test ./internal/daemon -v -timeout=90s -run "$handoff" -count=20
timeout -k 10s 4m go test ./internal/daemon -v -timeout=90s -run "$handoff" -race -count=20
timeout -k 10s 3m go test ./internal/daemon -v -timeout=60s -run '^TestPiHistoryNativePagesChunksAndReopen$' -count=1
```

The all-Go focused runner reached its 12-minute outer timeout without a final result (exit 124). The handoff failed on baseline in 1/1, 20/20, and 20/20 repetitions respectively. It also failed alongside the rest of the daemon package: `go test -c -race -o "$scratch/daemon-baseline.test" ./internal/daemon`, then from `internal/daemon` with the pinned validator Python, `timeout -k 10s 6m "$scratch/daemon-baseline.test" -test.v -test.timeout=5m`. The package-wide deadline expired later during `TestHeldMessagesAcrossDaemonRestart`, which had only just started.

After the fix the same isolated handoff runs passed 1/1, 20/20, and 20/20. With the pinned validator Python, `timeout -k 10s 3m go test ./internal/daemon -race -v -timeout=90s -count=1 -run '^Test(Handoff|Taskfleet|AgentCommandPath|AgentPath|Spinoff|GroupAdoptableRuns|RunTakeover|ListParentRuns)'` passed. `bash scripts/check-generated.sh` also passed.

`TestPiHistoryNativePagesChunksAndReopen` passed in 0.69 s alone on baseline without `-race` and 10.43 s in the baseline race binary (`timeout -k 10s 75s "$scratch/daemon-baseline.test" -test.v -test.timeout=60s -test.run '^TestPiHistoryNativePagesChunksAndReopen$'`). It passed in 10.42 s with `-race` alongside the targeted post-fix checks. It was slower under race instrumentation; no hang was reproduced.

The post-fix package run (`GOFLAGS=-v timeout -k 15s 17m bash scripts/test-focused.sh --area go --go-package ./internal/daemon`) passed the handoff in 0.06 s and the history test in 10.92 s. Its outer deadline included time queued behind the baseline run and stopped the suite later during site-key fixture tests. No failures or race reports appeared before termination, but this was not a full package pass.
