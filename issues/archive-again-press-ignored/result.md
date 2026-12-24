# Archiving again right after a restore: result

## What changed

- Removed the per-direction `archiveInFlight` guard in `web/src/app/App.tsx`.
  `changeArchive` now compares the requested direction with the newest pending
  value in MutationLayer (or the host state when none is pending), so a
  repeated press in the same direction shares the pending write while the
  inverse still queues.
- Added `queue: "all"` to `MutationSpec` in `web/src/app/mutations.ts` and used
  it for `conversation.archive`. Alternating archive and restore commands now
  reach the host in press order instead of an older queued command being
  replaced by a newer one whose `previous_archive` fence would disagree with
  the host state.
- A late reply to an older command still applies its host fact, while
  MutationLayer's overlay keeps presenting the newest queued direction, so the
  older reply cannot move the row or notice past a newer press.
- Added `web/tests/archive-last-press.spec.ts` with the held-reply regression
  and a repeated-press case, and a MutationLayer ordered-queue unit test in
  `web/src/app/mutations.test.ts`.

## Proof

- The browser regression was observed to fail before this change: after
  Archive, Restore and Archive while the first reply was held, the row stayed
  visible (`web/tests/archive-last-press.spec.ts:113`, old code dropped the
  third press). With the change it passes: the three directions are sent in
  order (`archived: true`, `archived: false` with wakes, `archived: true`), the
  row leaves, the notice stays with Restore enabled, no error appears, and the
  host snapshot reports `archived`.
- The repeated-press browser case sends one archive request when the row's
  button is clicked twice before the held reply, and the existing
  `MutationLayer` latest-queue test still covers the default replacement mode.
- Focused checks: `./scripts/test-focused.sh --area web` passed (biome check,
  typecheck, 329 Vitest files / 2864 tests). Browser specs
  `archive-last-press`, `archive-immediate`, `archive-uncertain-refusal`,
  `archive-quick-succession` and `rail-archive` passed (17 tests, 2 workers).

## Limits

- If a middle restore request fails before writing while a newer archive is
  queued, the newer archive can receive one `archive_stale` refusal because the
  host is already archived. The existing refresh/settlement shows the host's
  archived state, but the refusal notice can appear briefly or omit the undo
  offer. A stale observation refusal that finds the host still active keeps
  its error as before.
- The host's idle-Pi stop race after the first archive (a live, idle
  daemon-managed Pi being marked stopping while the restore and second archive
  arrive) can refuse the second archive with `writer_conflict`. This is the
  existing host stop behavior, not changed here; the browser tests use quiet
  synthetic histories.

## Decisions for later review

- **Send every changed direction in order instead of coalescing a net-zero
  Archive-Restore-Archive triple to the first archive.** Alternative: drop the
  unsent inverse when a press returns to the in-flight target. Why: the daemon
  fences each write with `previous_archive`, so each alternating transition
  must match the previous reply; sending the sequence also preserves the
  restore's wakes flag and every changed press. Trade-off: the rare failed
  middle write described under Limits.
- **Keep `archive_stale` as a refusal rather than auto-converting it to
  success after refresh.** Alternative: treat a refreshed host state equal to
  the wanted archive as a settled success. Why: the same code also carries a
  genuinely stale observation where the host stayed active, which must keep
  its retry error.

## Review

Independent finder review by Claude Fable 5.2 (`claude-fable-5-2`, finder call
`8df9f9d239fd4843a7d954a90dd9de3d`, recorded as
`2026-12-24-llm-review-archive-last-press`). No must-fix findings. Four
should-fix candidates were checked locally: the missing repeated-press test was
added; the failed-middle-write notice and cancelled-return duplicate history
entry are recorded under Limits/Decisions; the live-Pi host stop race remains
unproven exposure.
