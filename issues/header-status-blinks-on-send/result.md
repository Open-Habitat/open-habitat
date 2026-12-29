# Keep the conversation header steady through Send

The header keeps the last observed activity visible during the pending-command
reread. That copy is display-only: the process chip cannot open stale details,
and the existing write gates still require fresh status. A failed read or a
lost connection is not covered up. Pending admission is not agent activity;
a process wait, a scheduled wake, idle state or question stays visible until
a new observation actually changes it.

A status observed before the pending journal event cannot clear the write
fence. When another reader already covers a crossed pending event, the store
skips the redundant reread rather than invalidating that newer observation.
The wait chip names the process (or says it is waiting for a background
process); the command remains in the opened process details.

## Proof

- Store tests vary the order of pending, fresh idle, active and crossed older
  replies, and exercise the crossed-notification case found in the independent
  review. The first failed read revokes the display copy.
- Browser tests sample the header on animation frames during held reads for
  process wait, scheduled wake, idle and question states. They also cover an
  older read returning after work starts and a real failed read.
- The 12 focused browser cases passed three repeats each at 2× CPU throttling
  and 0–100 ms reply jitter. `scripts/test-web-fast.sh` passed 3,212 tests,
  the catalogs, and the generated reference check.
- The 12 focused browser cases also passed at ordinary speed. The headed
  synthetic lab showed just wait → working during pointer Send. The named
  chip and the working state were also checked visually there.

## Changelog

- Sending a message no longer flashes an unknown status during routine
  refreshes. The background-wait chip shows the process name instead of its
  command.
