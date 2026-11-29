# Result: history-unavailable-retry-noop

## Cause

It is (a), the reread storm: the browser kept cancelling the read. The
conversation's history is readable, and the daemon answers every page of it
without error. A window that held nothing and had once failed a read had its
re-read cancelled at every reconciliation. The retry button began no read of
its own while one was already running, so it finished at once.

### Evidence

Read-only on the installation (v0.1.9), as the person's own user:

- **Every page reads.** `GET /agent/v1/history/<id>?messages=100` through
  the person's agent socket, paged as the browser pages it, returned 200
  twice. The tail page has 565 entries and is 0.79 MB (`next_before` set).
  The older page has 120 entries and is 0.29 MB (`older_complete: true`).
  Each took 120 ms and 30 ms with the host quiet. The page shapes are
  ordinary: assistant, tool, user, recap, model change, process
  notifications with taskfleet spinoff events, and Habitat notices.
- **Every page decodes.** The web client's `readHistory` (the `contracts/v1`
  schema check, UTF-8 and the size bound) accepted both pages in Node in
  under 60 ms, and both passed the pager's boundary checks: the tail has a
  cursor, and the older page contains the cursor and is complete. So it is
  not (b).
- **The daemon refused nothing.** The journal covers the report window. It
  has 637 completed history reads and 87 `client_canceled` ones, all with
  status 200, and no 4xx or 5xx on history or block routes. So it is not
  (c).
- **Snapshots outran reads.** In the 20 minutes around the report,
  `/api/v1/snapshot` ran 268 times. The median gap between snapshots was
  1.14 s and the 10th percentile 0.11 s. History reads slower than 250 ms
  (the only ones logged) took 457 ms at the median and 506 ms at p90. 93
  reads were `client_canceled` after 334 ms at the median (max 620 ms).

### Mechanism (web store)

1. Something leaves the window with no entries in `error`. One way is a
   journal recovery (`markAllStale`) while the first read is still under
   way. Any single refused read does the same.
2. While the person's other agents work, every write triggers an
   invalidation and a snapshot (about once a second), and each such snapshot
   calls `reconcileStale`. That function only let a read run on for a window
   in `loading`. For an `error` window it cancelled the read in flight
   (`pager.cancelAll`) and started a new `reconnect`.
3. A `reconnect` of a window that holds nothing read two pages one after the
   other (1.07 MB here) and then used only the first. On the loaded host the
   two server reads alone took about 0.9 s, plus the transfer. That is
   longer than the gap between snapshots, so nearly every read was cancelled
   before it landed, and the window stayed `error`.
4. The "Tarkista keskustelun tila" button calls `refresh(true, true)`, which
   reads the status and calls `store.reconnect`. That returns at once while a
   read is in flight, and the read in flight was the one being cancelled. So
   the check finished almost immediately with "still unavailable", and
   nothing it started could succeed.

The read-only terminal view (`HistoryView`) has no check button and no retry
timer. Under the same load it stayed unavailable for the same reason.

## Fix

Only the part of `conversation-switch-slow` fix 1 that this needed is done,
all of it in the web store. The daemon is unchanged.

- `reconcileStale` now also lets these reads run on: those of a window that
  shows nothing (`error` as well as `loading`) and those of the visible
  window (`setVisible`). Background windows that show entries are still
  cancelled and read again as before. A read that is let run on is followed
  by a tail read, which joins the window where it can and otherwise replaces
  it with the newest page.
- `reconnect` of a window that holds nothing reads one page, not two.
- `older()` uses the same `outdated` check, so a read that is let run on is
  not dropped.
- New `store.readNow(id)` waits for the read under way and reads again if the
  window is still stale or unreadable. The check button awaits it together
  with the status refresh, so "Tarkistetaan…" stays on until the read has
  ended, and the banner goes away when the history arrives.

Left to `conversation-switch-slow`: read background windows only when they
are opened, scope the daemon's Pi-event and snapshot-race invalidations to
the agent, image decoding cost, the agents' cgroup, and taskfleet enrichment.

## Regression tests

- `web/src/app/conversationStore.test.tsx`: an unreadable window's read
  survives five reconciliations and lands, reading one page. The visible
  window's catch-up survives reconciliations. `readNow` waits for the read
  under way and reads again when the window is still stale. All three fail
  on the previous store.
- `web/tests/history-unavailable-busy.spec.ts` (`@browser-conversation`)
  runs against the synthetic host, with a session in the reported shape:
  about 690 entries and 2.2 MB, two pages, and the same mix of entry kinds
  (fixture `history?mode=conductor`). Another session is appended four times
  a second (`mode=append-other`), which produces a snapshot about once a
  second. History reads are refused at first and later answered only after
  2.5 s:
  - Controlled conversation: the check shows "Tarkistetaan…" for as long as
    its read runs and the history appears. On the previous build the check
    ended at once.
  - Terminal conversation: the history appears without any action. On the
    previous build it stayed unavailable for the whole 30 s.

## How to confirm after the next release

The installation runs v0.1.9, so this takes effect only after an upgrade.
After the upgrade, open the affected conversation while other agents are
working. Its history should appear within a few seconds. If "Historiaa ei
saada" still shows, press "Tarkista keskustelun tila": the button should
show "Tarkistetaan…" until the history arrives, and the banner should go
away. In the daemon log, `client_canceled` history reads should not repeat
in bursts for the open conversation.
