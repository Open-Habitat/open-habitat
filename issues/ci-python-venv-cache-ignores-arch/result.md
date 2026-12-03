# Result

The shared CI Python cache now keys on machine/platform, interpreter path,
implementation, version, cache tag, ABI/extension suffix and requirements bytes.
Every reuse imports all five pinned modules, including the native `rpds.rpds`.
A failed check builds and validates a fresh generation before atomically
publishing its symlink under a per-key lock. Callers receive physical generation
paths; old generations and other keys remain untouched.

## Verification

On base `32febda3b` with this change, under umask 077:

- `timeout 90 python3 scripts/test-ci-python.py`: five offline tests passed
  (identity invalidation, reuse/repair, failed publication, missing native
  submodule, concurrent repair). Added to the ordinary CI gate.
- `timeout 120 python3 scripts/test-test-focused.py`: 19 tests passed.
- `GOFLAGS='-run=^TestSiteSchemaDrift$' timeout 600 ./scripts/test-focused.sh --area go --go-package ./internal/host`: passed.
- `GOFLAGS='-run=^TestSnapshotListsWorktreePlaces$' timeout 600 ./scripts/test-focused.sh --area go --go-package ./internal/daemon`: passed, including snapshot schema validation.
- On main `ba5fb5614f23197a8a701cf289b2ec939dc8bd8b`, with the repaired
  interpreter explicitly exported as `PYTHON`, one focused run of
  `GOFLAGS='-run=^TestCloneRefusesReservedContainerBeforeWriting$' timeout 600 ./scripts/test-focused.sh --area go --go-package ./internal/daemon`
  passed. The reported workspace_busy/workspace_publish_running cascade did
  **not** reproduce in this single focused run; package-order effects were not tested.
- Shell syntax, `git diff --check`, `issuectl doctor --json` and
  `python3 scripts/validate-project-view.py`: passed.

No whole gate, browser suite, deployment or cross-architecture execution was
performed. Architecture invalidation is tested by changing interpreter facts;
the Go checks exercise the actual native pinned dependencies on this machine.

## Review

Focused self-review of key completeness, shell failure propagation, atomic
publication, concurrent repair and preservation of in-use paths. This is test
infrastructure only: no session, contract, daemon-state or authorization code
changed, so independent model review was not warranted. The regression suite
also checks that a failed fresh validation never replaces the cached pointer.

## Decisions for later review

- Use immutable generation directories with an atomically replaced symlink,
  rather than replacing/removing a nonempty venv directory. This preserves
  already-returned interpreter paths during repair; superseded generations are
  intentionally retained rather than guessing when another caller is finished.
- Version the cache identity format so old-format directory entries cannot
  collide with the new symlink layout. No legacy cache deletion is needed.
