# Result

`workspace-header-c2a` is gone from the experimental catalog, so
`open-habitat agent experimental list`, Settings › Experimental features and the
agent's guide no longer name it as a switch. Its cards, texts and translations
in Finnish, English, Japanese, Simplified Chinese and Traditional Chinese are
removed, along with the `standardExperiment` special cases in `internal/siterules`.

The workspace header was already default for everyone. It remains unchanged,
including for an account whose stored preference says `workspace-header-c2a: false`.

## Retired name

The ID is recorded as retired in `internal/experimental`. A saved preference or
site rule naming it is accepted and ignored. A site rule declaration naming it
is accepted and dropped from the effective experiment list, like other retired
experiment IDs.

## Verification

- Go tests passed under `-race`: `internal/experimental` (no test files) and
  `internal/siterules`; focused `internal/daemon` preferences, agent
  experimental and experiment-rule tests.
- Web checks passed: Biome, TypeScript and the whole Vitest suite (354 files,
  3139 tests). UI reference generation reports the pre-existing stale
  `text--newShell.ts.md` from main, filed unlaned as `outright-wet-trains` and
  not changed here; the experimental catalog reference is current.
- Browser specs `settings-experimental.spec.ts` (6 passed) and
  `lab-workspace-header-c2a.spec.ts` (6 passed) passed, including a saved
  `workspace-header-c2a: false` choice leaving the standard header in place.

## Changelog

- The workspace header is no longer listed as an experimental feature.
