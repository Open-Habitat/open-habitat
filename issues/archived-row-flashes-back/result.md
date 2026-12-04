# An archived conversation flashes back into the rail: result

## Cause

The daemon's snapshot read the person's state files (`user-state.json` with
archive and workspace visibility, turn marks and agent sections, wakes)
early in its construction, but took its journal cursor (`event_cursor`) at
the end. An archive written while a snapshot was being built (the archive
handler writes the file, then publishes its journal event) therefore ended
up in a snapshot whose cursor already covered the archive's event, while the
image still showed the conversation active.

The browser trusts the cursor: once a snapshot's cursor has passed a
confirmed change, the change is dropped from its patch log
(`web/src/app/store.ts`, `covers`). So the row came back with that
snapshot. The daemon noticed that the read had raced a write and published
a resnapshot notice, and the next read removed the row again. That was the
flash. A live host takes seconds to build a snapshot and reads one on every
invalidation, so one was usually under way when the person archived, above
all when archiving several conversations in a row.

## What changed

- `internal/daemon/snapshot_linux.go`: the state files are read only after
  the journal cursor has been taken. Every writer of them writes the file
  before publishing its event, so a cursor that covers the event also sees
  the write; a write after the cursor may show early, and its own later
  event leads to another read. Workspace visibility and its
  `blocked_unknown` now come from that same late read too. This also fixes
  the same race for hiding a workspace and for raise, lower and Ei nyt.
- The reads retry up to twice (`settledRead`). The stat-checked reader
  refuses a file whose name moved to a new inode during the read, and
  `saveVisibility` renames over the file. Without a retry, a snapshot taken
  during a rapid run of archives could show every conversation's archive
  as `unknown`, which the rail shows as not archived. That was the same
  symptom through a different path, found in review.
- A refusal is unchanged: a refused archive never updates the file, so the
  next snapshot still shows the conversation active, and the client puts the
  row back with its notice as before (`rail-archive.spec.ts` covers this).
- Test seam: `ConversationController.FixtureSetSnapshotGate` /
  `FixtureSnapshotNotice` (synthetic host only, gated by `c.fixture`) and
  the browser host's `/fixture/snapshot-hold`. They hold one snapshot read
  between its first observations and its cursor.

## Tests run

All under umask 077.

- New `web/tests/archive-row-leaves-once.spec.ts`: it holds the page's
  snapshot read open mid-construction, archives two conversations from
  their rail rows and then the open conversation from its own archive
  action. Archive requests are delayed 150 ms, as over a slow route. A
  MutationObserver samples the rail across all of it, and every row must
  go present → gone exactly once.
  - On the unfixed daemon (only the hold added) it **fails**: all three
    rows go `[true, false, true, false]`.
  - With the fix it passes, also `--repeat-each 3` with
    `OH_REPLY_DELAY_MS=250` and 2 workers.
- `./scripts/test-focused.sh --area browser` with `rail-archive`,
  `archive-quick-succession`, `archive-uncertain-refusal`,
  `workspace-archive`, `helper-archive`, `archive-damaged-history` and the
  new spec: 15/15 passed.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon`
  (race): ok.
- `go vet` for `internal/daemon` and `test/browser-host`, gofmt, biome, and
  `tsc --noEmit` for `web`: clean.

## Review

Concurrency surface, so `/llm-review` at routine rigor: finder
gpt-6-astra reported no findings. A focused false-negative question to
claude-fable-5-2 confirmed that no wrong snapshot is kept, and found the
rename-during-read failure and an early visibility read still deciding
`mutation_state`. Both are fixed here. Two transient, self-healing
inconsistencies were accepted: a workspace's first rename landing during a
read, and `orphanArchive` comparing late visibility with early sessions.

## Live check

Not checked on an installation. The test server's kokeiltavaa list has the
steps.

## Decisions for later review

- Fixed in the daemon, not the browser. A browser-side guard (keep its own
  archive until a snapshot shows it) cannot tell a stale snapshot from a
  later restore by another tab, and it would hide the general race for
  other annotations. The snapshot's cursor claim is now true instead.
- The state files are read after the controller lock is released, not
  under it, so a snapshot holds the lock no longer than before. The
  ordering argument needs only "after the cursor".
- Retrying a failed state read twice is the bound. A persistently
  unreadable file still reports unknown as before, now after three
  attempts.
