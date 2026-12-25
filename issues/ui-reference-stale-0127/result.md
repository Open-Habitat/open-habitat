# Result: bundled UI reference refreshed and checked by focused web runs

## What changed

- Regenerated `internal/daemon/ui-skill/references/` with
  `python3 scripts/generate-ui-reference.py`: the stale `ViewHost`,
  `BrowserEditor`, `FileViewer`, `Navigation`, `ServerBrowser`, `index` and
  `text--processArchive` references now match `web/src`.
- `scripts/test-web-fast.sh` now runs
  `python3 scripts/generate-ui-reference.py --check` before biome, tsc and
  vitest, so `scripts/test-focused.sh --area web` fails on a stale reference
  instead of letting a worker carry drift into a direct Go build.
- `scripts/test-ui-reference.py` now expects both `test-web-fast.sh` and
  `scripts/test-focused.sh --area web` to fail when a source file changes
  without regenerating the reference. `TESTING.md` and `web/AGENTS.md` state
  the new rule.

## Proof

- Before regeneration, `python3 scripts/generate-ui-reference.py --check`
  exited 1 and listed the seven stale files above.
- After regeneration, `python3 scripts/generate-ui-reference.py --check`
  exits 0.
- `python3 scripts/test-ui-reference.py`: 3 tests passed, including the new
  stale-reference failure for both web entry points.
- `scripts/test-focused.sh --area web`: passed after the rebase and after the
  final dialog text split (biome, tsc, UI reference check, 333 files / 2936
  tests).

## Limits and decisions for later review

- **Check moved into `test-web-fast.sh`, not the contracts check.** Choice:
  web checks read `web/src` and already run for browser changes; the generator
  is standard-library Python and adds no dependency or measurable time. The
  alternative was only checking in the contracts area, which browser workers
  do not run. Why: it closes the drift window at the point where the source
  changes.
