# Stale schedule list after a write: fixed

## Root cause

A product defect in the browser store, present since v0.1.11, not a spec
problem. `refreshSchedules()` in `web/src/app/schedules.ts` let every caller
join the read already in flight. Opening a new schedule fires the
`useSchedules` mount read and the page's "seen" POST in the same commit. When
the daemon answered that read before it applied the write (it applies the
write synchronously) and the read was still on its way when the POST
returned, the refresh `scheduleAction` issues after the write joined it and
published the list from before the write. The "new" mark and the rail count
then stayed until the next poll (20–60 s), longer than the spec's 15 s wait.
Pause, resume, delete and run now took the same path.

## Fix

The store counts finished writes. A read records the count it began under,
and a refresh joins an in-flight read only if no write finished since it
began; otherwise it starts a fresh read, and the existing generation check
drops the older read's answer whenever it arrives. The count goes up after
every action whatever its outcome, since a refused or uncertain write may
still have changed the list. A small guard also stops a read whose `fetch`
throws synchronously from being kept as "in flight" forever.

## Verification

- `web/src/app/schedules.test.ts` (new): for `seen`, `pause`, `resume` and
  `delete`, holds the earlier read open across the write and releases it with
  the pre-write list after the write's refresh; the store must show the
  post-write list. All four cases fail on the previous `schedules.ts` and
  pass with the fix; a fifth case checks that concurrent callers with no
  write between them still share one read.
- `./scripts/test-focused.sh --area web`: passed (static, TypeScript, unit
  and component checks).
- `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec
  scheduled-runs.spec.ts`: one run plus 12 consecutive repeats, all 4 cases
  passing each time (48/48). Six CPU-burning loops ran alongside, bounded by
  a 420 s `timeout`, so roughly the first nine repeats ran under load (their
  durations rose from about 9 s to 15–27 s) and the last three without.
- Targeted static review of the diff by one external model: no findings.

Logs: `/var/tmp/agent-keep/scheduled-runs-new-mark-flake/` (`web.log`,
`b1.log`, `r1.log`–`r12.log`).

## Decisions for later review

- Supersede rather than queue: a refresh after a write starts a new read at
  once instead of waiting for the older read and reading again (the shape
  `cloneJobs.ts` uses). Alternative was chaining. Superseding shows the
  result sooner and the generation check already discards the older answer.
- Counting a write after a refused or uncertain outcome too: a few extra
  reads in rare cases, against the risk of a stale list after a write that
  did land.
