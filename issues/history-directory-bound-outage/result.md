# Result

Past a bound, discovery no longer fails. It reads the newest part of the tree
and logs what it left out. The live watcher, which had its own 515-directory
limit and stopped for good once a tree went past it, now watches the most
recently active directories instead.

## What changed

- `internal/daemon/history_bounds_linux.go` (new) walks
  `~/.pi/agent/sessions`. It lists the root first, then its subdirectories
  newest mtime first, up to 4096 directories. It keeps the 4096 newest
  session files by mtime and examines at most 65,536 directory entries in
  total. Memory stays bounded: one heap of pending directories (capped by the
  entry bound) and one heap of kept files. Directories are opened with
  `O_NOFOLLOW|O_DIRECTORY`, and symlink entries are skipped, as before.
- `nativeSessionsWith` (`history_linux.go`) reads headers for the kept files
  only, in the same order as before (the old `WalkDir` walk order). It
  refuses duplicate IDs as before. It also refuses a kept session when an
  omitted file's name (`<time>_<id>.jsonl`) carries the same ID, because the
  kept one can no longer be shown to be the only file with that ID. Without
  this, the continuation ownership proof could accept a duplicate.
- A subdirectory the person cannot read, or one that vanished or turned into
  a symlink, is skipped and counted. Other listing errors (descriptors, I/O)
  still fail discovery, so a partial read is never passed off as the whole
  tree. A root that cannot be read is still an error.
- Log: the `history_discovery` event, from the `daemon` component.
  - When a read becomes partial it logs `outcome: partial`, `reasons`
    (`directories`, `files`, `entries`, `unreadable`), the
    `omitted_directories`, `omitted_files` and `unreadable_directories`
    counts, the `limit_*` values, and `user`. There are no paths or names.
  - The line repeats only when the reasons change, or every 15 minutes while
    the condition lasts.
  - When the read is complete again it logs `outcome: complete` once.
  - The diagnostic convention (classified fields only, no errors) holds; the
    test checks that a record carries no path.
- Watcher (`history_watch_linux.go`):
  - It watches the root plus the 511 most recently active directories. A
    directory's activity is the later of its own mtime and its newest session
    file's mtime.
  - While the set is partial it ranks the directories again every minute, so
    a directory that becomes active gets its watch back. A ranking that fails
    keeps the current watches and tries again.
  - A directory that vanished between listing and watching no longer leaves
    the rest of the list unwatched.

## Decisions for later review

1. **Keep the newest, not fail.** Past a bound, discovery keeps the most
   recently changed directories and files and counts the rest as omitted.
   - Alternatives: fail as before, or read in name order.
   - Why: the person's recent work is what they need. Name order would keep
     old directories and drop new ones.
2. **The directory bound went from 512 to 4096**, the same as the file
   bound. This is based on a measurement.
   - Measured on a synthetic tree on the test host (warm cache), listing
     directories and lstat-ing every entry took about 12 ms for 512
     directories, 100 ms for 4096 and 450 ms for 16,384. Each directory held
     three files.
   - Why wider: a directory's mtime changes only when a file is created in
     it, not when a conversation is appended to. Ordering by directory mtime
     alone would hide a long-lived conversation in a directory that has had
     no new session for weeks, behind a few hundred new worker directories.
     So the bound covers listing all directories cheaply and choosing files
     by their own mtime.
   - Result: worst-case time is the same order as the 4096 header reads the
     old file bound already allowed. A real account with a few hundred to a
     few thousand worker directories now loses nothing.
   - Not done: counting only directories with recent sessions. Recency can't
     be known without listing them, which is what the bound limits.
3. **New entry bound of 65,536** on the total number of entries examined.
   This limits time on a huge flat root. Past it the listing stops in
   directory order (`reasons: entries`), and the newest-first choice no
   longer holds.
4. **Omission is visible in the daemon log only.** The browser contract, the
   rail and `agent conversation list` get no new field.
   - Alternative: an `omitted` count on snapshot and conversation list. That
     needs a contract change and UI text.
   - Why deferred: with the wider bounds, omission starts only past 4096
     sessions, and the outage itself is gone. Proposed as a follow-up.
5. **Residual identity gaps, accepted.** A duplicate ID is not detected in
   two cases: a directory past the directory bound, which is never listed,
   and a file past the entry bound. The old code failed discovery for the
   whole account in both cases. Both need more than 4096 directories or
   65,536 entries, and duplicates only arise from a person copying session
   files inside their own tree. This is within one account, not across users.
6. **Workspace deletion and trash conversation counts** may undercount past
   the bounds, since they use the same discovery. Accepted.
7. **The watch bound stays at 512 inotify watches** (root included), since
   watches are a per-user kernel resource. Ranking again every minute costs
   one listing, and only while the set is partial.

## The other two issues (for the conductor; not changed)

- `spinoff-pill-misses-waits`: likely the same failure on the pilot
  installation. The spinoffs endpoint (`serveSpinoffs`) is served inside the
  history handler after `nativeSessions`. When discovery failed, it answered
  503 `discovery_failed`, so the pill could not read its waits. That report
  came from the same pilot installation on the same day. Retest it there
  once this lands, before working on it separately.
- `archive-helper-dialog-without-helpers`: partly possible, but not the
  cause that was reported.
  - `HelperArchiveFlow` treats a failed spinoffs read as "incomplete", which
    shows the "helper status could not be read" dialog. A test installation
    past the bound would hit that.
  - But the report also mentions "could not read every Taskfleet record".
    That is `availability: partial` from Taskfleet's own `run list`
    warnings, a separate cause.
  - Defect 1 (a failed read turns a conversation with no helpers into a
    helper dialog) is independent of this fix in any case.

## Tests

- `history_bounds_linux_test.go`:
  - 600 directories (past the old bound) with a long-lived conversation in a
    stale directory: everything is found and nothing is logged.
  - More directories and more files than lowered bounds: the newest are
    kept, and one log record names the bounds and counts with no path. The
    record does not repeat, and a `complete` record follows once the read is
    back within the bounds.
  - Entry bound; an unreadable directory is skipped; the old walk order is
    kept.
  - A duplicate ID beyond the file bound is refused.
  - The watcher starts past its bound and a stale but active directory gets
    live updates.
  - A directory that becomes active later regains its watch after a fresh
    ranking. This test fails when the periodic ranking is disabled.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon`
  (`-race`) passes.

Review: `/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2) found
seven candidates. All were confirmed. Six were fixed in this change. F4 (the
entry-bound duplicate) was accepted as a residual (decision 5).
