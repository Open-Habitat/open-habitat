# Result: a lazy language connection failure stays a connection notice

## Cause

`bundleKey` counted every `link[rel=modulepreload]`. While the i18n module
evaluated in `ja`, `zh-CN` or `zh-TW`, `show(wanted)` started loading the
language chunk and Vite's preload helper appended that chunk's modulepreload
links before `bundleRelease.ts` captured `ownKey`. The served `index.html`
has no language-chunk preloads, so the keys differed and every failed snapshot
was reported as a newer bundle (`connection-version-changed`) instead of
`connection-interrupted`.

## Fix

`bundleKey` now compares only entry module scripts and stylesheets. Module
preloads are hints, not loaded bundle identity: a changed module hash changes
its importer's hash up to the entry script, and a lazily loaded chunk may add
preloads before this module runs.

## Verification

- `web/src/app/bundleRelease.test.tsx`: a language-chunk modulepreload added
  before the module imports still compares as `current`; a stylesheet hash
  change still reports `newer`.
- `web/tests/lab-lazy-language-notice.spec.ts` runs `ja`, `zh-CN` and `zh-TW`
  on fresh hosts with the event stream down and a failed snapshot. Before the
  fix all three showed `connection-version-changed`; after it all three show
  `connection-interrupted` and no newer-bundle banner. Review pictures are in
  `~/.local/state/oh-conductor/day-0102/narrow/{before,after}/lazy-*` in both
  themes.
- Focused `npx vitest run src/app/bundleRelease.test.tsx` passed.

Caused-By: 56ef666a448b03d75753d98694158839ad3c9a8c
