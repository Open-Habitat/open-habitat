# Daemon race suite headroom

The clean gate now runs `internal/daemon` under its own 40-minute package
watchdog. Other race packages retain 20 minutes, and `go-large-session` still
runs separately without the race detector. No daemon test, test deadline,
browser check, or release receipt requirement changed. The new
`go-daemon-race` step has its own JSONL; reaching its watchdog is still a
failed gate with unfinished-test evidence, not an orderly test failure.

## Why this budget

The earlier complete AMD64 gate spent 1,068.33 s in the daemon package. In
the later gate, the 558 comparable passing tests took 1,197.58 s versus
666.53 s (1.80×), before the 1,200.40 s package alarm. `TestGiveSiteKeyDecidesUnderTheLock`
was only the test running when the alarm fired. Multiplying the *completed*
run by the observed slowdown gives about 1,925 s (32 min); 40 min adds about
8 min to that planning estimate. This is not a measurement of how long the
aborted run would have taken. Seeding the section/mark fixture at its bound
(`3ff8a5675`, present in both local runs) already removed one avoidable cost;
even eliminating its entire old running time would not have recovered the
missing hundreds of tests on the slow VM.

The large attachment test reads and encodes 100 MiB, checks the full decoded
payload and writes the production RPC frame to the pinned Pi stdin reader;
most of its time was in the frame and bounded echoes. The continuous-append
history case deliberately makes 30 real page reads of a multi-MiB history;
the client-budget case seeds through the native SDK and re-reads through three
real endpoints while checking every chunk. The recorded-skill case reconstructs
a 5,000-line instruction through 1 KiB reads across two native message shapes.
Provider/model and editor tests
start pinned Node/Pi subprocesses repeatedly; clone/connect flows start real
Git processes against local fixtures. These costs accumulate in wall time:
slower per-core execution or time waiting to be scheduled affects the race
instrumentation and the native subprocesses, not just sleep-based deadlines.
The earlier CPU-pressure sample supports contention during that sample, not
an attribution of the whole slowdown to Chromium or packaging.

## Local measurements

AMD64 development host, Go 1.27.1, Node 22.23.2, `umask 077`, `GOMAXPROCS=4`,
`GOFLAGS='-json -p=2'`, `nice -n 8`. Ran one daemon package at a time through
`scripts/test-focused.sh --area go --go-package ./internal/daemon`, with
`-count=1`. The baseline (`ba0354f81`) had the focused runner's normal 20m
watchdog and a 23m outer `timeout`. To measure with the new watchdog without
running the gate or changing the focused runner, a disposable Go shim on
`PATH` changed only the exact focused daemon invocation to the gate's flags
(`-json -race -failfast=false -timeout 40m`, retaining `-count=1`); the outer
`timeout` was 43m. No Chromium or packaging was run for these measurements.

| Measurement | Before, `ba0354f81` | After, `73da0c6a6` |
| --- | ---: | ---: |
| Daemon package wall time | 928.69 s | 902.53 s |
| Focused wrapper wall time | 972.96 s | 904.92 s |
| Headroom to configured package watchdog | 271.31 s | 1,497.47 s |
| Top-level pass / fail / skip | 990 / 0 / 25 | 986 / 4 / 25 |

The full runs finished in order and reported the same test and subtest names,
with the same preexisting skips. The after run is **not a passing full run**:
four synthetic route checks received `503 host_maintenance` / `upgrade_closed`
from the installed maintenance fence. After the fence reopened, the same
40m invocation restricted to those four tests via `GOFLAGS=-run=...` passed
(3.78 s package time). No live markers were changed for the test. The ambient
dependency is tracked in @daemon-tests-read-live-upgrade-fence; it is unrelated
to the watchdog change. The elapsed difference does not establish a speedup.

| Test | Before (s) | After (s) |
| --- | ---: | ---: |
| `TestPromptAttachmentCombinedSize` | 45.01 | 48.28 |
| `TestRecordedSkillProjection` | 30.05 | 27.24 |
| `TestHistoryPageStaysReadableUnderContinuousAppends` | 23.63 | 23.60 |
| `TestTitleModelUsesPinnedPiRuntimeWithSyntheticProvider` | 23.20 | 23.24 |
| `TestGitLabConnectListCloneFetch` | 22.44 | 22.93 |
| `TestRegisteredKeyShapesAndNativeRoutes` | 19.37 | 19.14 |
| `TestPiModelsDoNotResolveStoredKeys` | 18.25 | 17.91 |
| `TestGiveSiteKeyReplacesOnlySiteCopies` | 17.77 | 11.69 |
| `TestEditorQuestionThroughPinnedPi` | 17.48 | 17.48 |
| `TestNativeHistoryBlockClientBudgets` | 17.07 | 16.48 |
| `TestGiveSiteKeyDecidesUnderTheLock` | 2.72 | 2.48 |
| `TestAgentSectionsNeverCrowdOutThePersonsMarks` | 1.46 | 1.59 |

Baseline wrapper wall time included dependency setup and the initial build.
Process-tree CPU was 820.72 s user + 155.97 s system over 972.96 s of wall
clock, about one CPU on average with bursty work. The ten longest top-level
cases used 234 s of the 929 s baseline package time (~25%). The attachment
fixture spent 34.68 s before and 37.95 s after on native framing and echoes.

## Gate checks and remaining evidence

`bash -n scripts/ci-local.sh`, `python3 scripts/test-gate-storage.py`,
`python3 scripts/test-gate-receipt.py`, and `git diff --check` passed. The
synthetic shell fixture checks both race invocations, including a non-daemon
failure followed by a daemon timeout with an unfinished test; both are
reported, the large-session step continues, and no passing receipt is
written. The offline storage suite's optional real rootless Podman case was
not enabled. Astra and Fable independently checked package selection and
receipt flow; no defect in the change was confirmed. Project View validation
passed. Pinned `issuectl doctor --json` was nonzero for unrelated existing
tracker records, including a dangling reference to a pruned issue; it did
not report a finding on this issue.

No full or cloud gate was started and no release receipt was produced. The
new order runs the daemon after the other race packages; the Go/contracts
phase can still overlap Chromium and packaging. Neither browser outcomes nor
end-to-end gate time were measured here. Keep this in testing until a clean
AMD64 gate on the integrated tree confirms it actually passes with headroom.
The same-tree normal-versus-isolated comparison in `item.md` is still needed
to assess contention, the end-to-end trade-off, and whether the suite can
reliably finish within the original 20-minute performance target.
