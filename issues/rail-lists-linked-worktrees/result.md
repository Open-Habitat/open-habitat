# Result

Implemented in `7bde4735f4399ba5aa21a4ebaf15cac617ea9a5d`.

Registered linked checkouts directly under `~/src` are repository worktree
places, not separate workspaces. Discovery and conversation routing use the
same bidirectional Git registry evidence, including checkout inode identity.
The existing repository worktree list includes both sibling and `__worktrees`
layouts. Submodules, separate-git-dir repositories, broken pointers and
unsupported/orphan checkouts are not silently hidden.

Existing browser conversations remain visible and resumable. Their former
workspace ID is accepted only with their recorded origin, the matching
registered sibling checkout, and the unchanged ownership/history/cwd proofs.
Ordinary workspace operations do not accept that ID as an alias. After full
continuation admission, the held origin marker and conversation handle adopt
the current place ID. Read-only checks never rewrite the marker. Failed writes
and launches preserve or recover marker/handle agreement where storage permits;
unrecoverable storage errors refuse admission.

## Verification

All final checks passed under `umask 077`:

- `./scripts/test-focused.sh --area go --go-package ./internal/daemon`
  — complete daemon package with race detector, 859 seconds on the final code.
- Targeted discovery, snapshot, worktree, deletion and continuation checks
  through the same runner, using `GOFLAGS=-run=...`, while developing.
- `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec lab-worktree-containers.spec.ts`
  — one host-backed case passed. The same final spec passed three repetitions
  through `scripts/browser-suite-lock.py`, with two workers and 0–60 ms reply
  jitter. It checks rail/home exclusion, snapshot association and visibility
  in the repository's worktree list.
- `./scripts/test-focused.sh --area web` — static checks and 2,438 tests in
  283 files passed.
- `./scripts/test-focused.sh --area contracts` — generated contracts clean;
  116 schemas, 193 fixtures and 45 scenarios validated.
- `issuectl doctor --json`, `python3 scripts/validate-project-view.py` and
  `git diff --check`.

Native Git fixtures cover plain repositories, absolute and relative sibling
pointers, conventional containers, separate Git directories, submodule
pointers, broken pointers, bare-owner worktrees, copied pointers and unrepaired
moves. Admission regressions cover unrelated checkout/subject identities,
native-history cwd mismatch, lock contention, metadata identities, read-only
origin stability, successful continuation, failed launch/retry with an existing
handle, post-write error readback and torn-marker restoration.

Earlier runs exposed assertions for the retired separate-workspace behavior;
those were replaced with place association and cleanup expectations. Main
repository branch/index isolation remains tested; linked state is covered by
the existing worktree tests. Real last-workspace deletion protection remains
covered separately. Initial missing browser dependencies and a spec formatting
failure were corrected before the final passes.

Evidence and review assessments are retained outside git under
`/var/tmp/agent-keep/rail-lists-linked-worktrees/`. This is synthetic same-UID
host/browser and native Git evidence, not live-installation, distinct-UID or
power-loss verification. No whole browser suite or clean gate was run.

## Review

Focused self-review plus an independent discovery review used
`claude-fable-5-2`, with `gpt-6-astra` verifying surviving findings. The
session-admission extension received a separate critical review with the same
finder/verifier pairing and a persisted `/assess-findings` assessment.

Confirmed defects were repaired: missing sibling places, over-broad hiding,
other-gitfile mutation promotion, former-origin identity mismatch, descriptor
re-resolution and marker-write failure handling. One speculative broad-error
fallback allegation was refuted: fallback independently rechecks the exact
registered checkout and origin, and retains admission and native-history
proofs. No actionable finding remains. The final error-handling repair was
self-reviewed and regression-tested after the verifier, not sent for another
model round.

## Decisions for later review

The parent explicitly approved all three decisions; none used a timeout default:

1. Hide only a checkout represented by a discovered repository's verified
   place. Hiding every syntactic pointer was rejected because unsupported
   owners or stale backpointers would make work disappear.
2. Preserve existing browser-origin continuation through narrow origin-aware
   resolution. Broad workspace-ID aliases were rejected because workspace
   mutation authority must not expand.
3. Normalize the verified origin and handle after continuation admission,
   under the existing ownership fence. Retaining the former handle ID was
   rejected because subsequent archiving would compare incompatible IDs.
