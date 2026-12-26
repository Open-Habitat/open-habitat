# ADR 0054: The person's own daemon keeps what they have read

Accepted 2026-12-26 · @read-position-across-devices

What a person has read is theirs and is the same in every window and on every
computer. Where a window stands stays the window's own and never moves by
itself. The person's own daemon keeps the shared fact; the browser decides
when something counts as read, and *Palauta lukemattomaksi* moves reading back
at once.

## What the daemon keeps

One small file in the person's own home,
`~/.config/open-habitat/read-positions.json` (0600), in the form of
`turn-marks.json`. For each conversation it stores what the browser read:

- `checkpoint`: the native history entry through which every entry is read.
- `seen`: up to 200 rows read after a gap, each the row's start and end entry
  keys, so a message left unread between read ones stays unread. When the
  browser would exceed 200, it folds the oldest gaps into `checkpoint` as read
  before sending.
- `reply_seen`: the newest finished reply the person has seen, for the rail's
  reply mark.
- `rev` and `put_back`: counters for merging and for an explicit move back.
- `at`: when this daemon last wrote the record, for eviction only.

It does not store a window's scroll place, unread counts, message content or
timestamps, which window is in use, another person's reading, or the agent's
own read state (`agent-knows-read-state`). Nothing is read out of history by
timing: the browser reports what it counted as read, and only from a window it
used within the last minute or at its next use.

A missing file or a conversation without a record reads as nothing chosen: no
checkpoint, no seen rows, no reply seen, `rev 0` and `put_back 0`. An absent
field means the same for that field. An older file that lacks newer fields
reads with those fields absent; an unsafe or malformed file is unavailable and
is never overwritten, so a write cannot erase what it could not read.

## Who sees it

The daemon runs as the person, so only they can read the file. The route is an
account route, `GET /api/v1/account/read-positions` and
`PUT /api/v1/account/read-positions/<conversation>`, which reaches the caller's
own daemon, never another person's. A conversation shared with other people
therefore keeps each reader's position in that reader's own daemon: the owner's
reading is in the owner's, a participant's in theirs, and neither the other
nor anyone else sees it. No participant state is put in the owner's daemon.

## Merging and moving back

Two windows that report at once must not undo each other. Reading only moves
forward, and merging reads is commutative; the daemon does not know message
order, so the browser merges. Every write carries the `rev` and `put_back` it
was based on. A write whose counters do not match the stored ones returns the
stored position with `applied: false` and changes nothing; the browser merges
in history order and tries again. A report that changes nothing writes
nothing.

Only an explicit *Palauta lukemattomaksi* moves reading back. That write sets
`reset: true`, which increments `put_back` with the new position. A report
based on an older `put_back` is refused the same way and its window drops its
unsent reading instead of merging it back, so a window that was open before
the put-back cannot restore what was put back. An already accepted write or a
rejected one publishes the new position as a `read.changed` event on the
person's existing update stream; a newly opened window reads the whole bounded
list.

## The baseline after the upgrade

On the first look with nothing chosen, the browser takes everything already in
the conversation's history as read: its baseline is the current history tail
as `checkpoint` and the current `last_reply` as `reply_seen`, matching today's
first-visit behaviour. It does not import an old per-device position as a
baseline that could make messages read on another device appear unread. Thus
nothing old appears unread on first start after the upgrade; genuinely new
messages after the baseline remain unread.

## Bounds and keeping

Like `turn-marks.json`, the file keeps at most 512 conversations and 128 KiB.
Under either bound the least recently written conversation gives way; a
conversation updated keeps its place. There is no time-based expiry, no
deletion on archive, and the file survives restarts and upgrades as ordinary
home configuration. The browser coalesces its reports to at most one every two
seconds per window and sends on hide; scrolling alone writes nothing.

## Decisions for later review

- **File and account route.** Chosen: `read-positions.json` beside preferences
  and `turn-marks.json`, reached by an account route naming the conversation.
  Alternative: keep the position on the conversation route in the owner's
  daemon. The account route puts a participant's reading in their own daemon
  and needs no new authority in the owner's.
- **Event through the existing stream.** Chosen: a `read.changed` event
  carrying the new position, plus a bounded list read on load. Alternative: a
  new field in the snapshot. An older browser bundle validates the snapshot
  against its own closed schema and rejects an unknown field; the new event
  and route leave it working.
- **Baseline rather than migration.** Chosen: missing record means nothing
  chosen, and the first look sets the current tail and last reply as read.
  Alternative: upload each device's old local progress. That can make one
  device's older position resurface as unread on another and preserves an
  unread state that was only ever local.
- **Merge in the browser with two counters.** Chosen: `rev` for optimistic
  concurrency and `put_back` so a late report cannot undo *Palauta
  lukemattomaksi*. Alternative: merge on the daemon. The daemon has no history
  order and would need to read Pi sessions to compare entries.
- **No server-side touch model.** Chosen: the browser reports only when a
  window used within the last minute or on next use has made something read;
  the daemon never guesses from wall time. Alternative: the daemon records the
  report time as read time, which would let an idle open window mark messages
  read on every computer.
