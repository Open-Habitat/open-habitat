# ADR 0048: Keep a Microsoft folder locally with Graph delta

Proposed 2026-12-15 · Decision pending Jari Mustonen’s approval

## Decision

Let the person’s daemon reconcile **one selected folder per Microsoft
connection**, in either OneDrive for Business or a SharePoint document library.
Use Microsoft Graph for changes and transfers. Pinning makes real files in the
person’s home; it does not change sign-in or turn on whole-library sync.

The [Kortissa flow](../../design-system/prototypes/rounds/2026-12-15-kiinnitys-asetuksissa-ap9tpt/NOTES.md)
asks a question a directory comparison cannot answer: is this local file an
unchanged download, or someone’s work that has never been uploaded? The
answer changes both the space needed and what may replace a cloud version.
Stopping requires the same evidence: which exact bytes did Microsoft accept?

## Why not the existing sync client?

[Microsoft roots](../../internal/daemon/integrations/microsoft_files_linux.go)
already have rclone aliases, a refreshable account remote and supervised
[passes](../../internal/daemon/integrations/passes_linux.go) for older
connections. Reusing the pinned binary would save us transfer, retry and
listing code. But [bisync](https://rclone.org/bisync/) propagates deletions
and resolves divergent files according to pass-wide rules. A deletion limit
is not a decision about a particular file. Even one local unlink must not
become permission to delete in Microsoft. Two one-way copies avoid that
problem but still need our own common version, conditional writes and record
of outstanding uploads. Keep legacy sync unchanged and refuse a pin on a
drive already covered by it, including an interrupted first pass. Do not
start a second writer or assume a discovered alias is an active sync.

Polling [children](https://learn.microsoft.com/en-us/graph/api/driveitem-list-children?view=graph-rest-1.0)
is cheaper for browsing a small folder in a large drive. It can miss items
when the collection changes between pages. Use it for navigation, not as
proof of completeness. [Graph delta](https://learn.microsoft.com/en-us/graph/api/driveitem-delta?view=graph-rest-1.0)
costs more on first use: budget for **drive-root metadata**, not an assumed
subfolder feed. Only selected descendants get file transfers. This costs us a
reconciler and can make even a small pin slow to quote on a large library.
Bound the scan and report an incomplete estimate rather than admit a partial
folder. No webhook, new service, mounted drive or second login.

## Who can act

Use the [integration catalog](../../internal/daemon/integrations/catalog_linux.go)
start/stop lifecycle and `sync-at-boot` signal so work continues with the
browser closed. One supervised job at a time per connection, under the home
owner’s UID, with a home-local exclusive lock across daemon restarts. The
browser supplies the existing address/tenant selector and opaque choices,
never a filesystem path, token, Graph URL or arbitrary destination. Resolve
and recheck the selected drive, folder and writable grant server-side.

Extend the private [native adapter](../../runtime/profiles/integrations/microsoft-native.mjs)
with bounded Graph operations. Follow [Microsoft verification](../../internal/daemon/integrations/microsoft_linux.go):
serialize native access, [drain the MCP slot](../../internal/msmcp/mux_linux.go),
load the one pinned MSAL account, acquire silently with the existing grant and
persist rotation through its native store. Release the slot on all exits;
on success finish cache access and resume MCP **before** transferring files.
The adapter uses the access token in memory only, never returns it to Go,
and exits after the batch. No parallel cache writer, MCP server or rclone
credential import. Only Graph receives the bearer; validate paging origins
and keep preauthenticated transfer URLs out of logs, state and the browser.

Bind work to tenant, home account, tenant-local identity, drive and item IDs,
not a mail address or display path. Recheck the installed app, level and
binding for each batch; cancel and join old work before changing credentials.
Loss of access stops writes, never erases files or quietly rebinds them.
On removal invalidate the job and preserve any unconfirmed local work apart
from the credential stores. Reconnection cannot replay it as another user.

## What the person confirms

Enumerate `/drives/{drive-id}/root/delta` through every page. Keep the last
occurrence of each item ID, then resolve ancestry by parent ID.
Retain only the selected tree; resolve unknown parents on later passes and
enumerate incoming subtrees, since moving a folder need not list its children.
If membership is uncertain, rescan before acting. Revalidate membership before
writing by ID: a file may have moved outside the pin. On an expired cursor
(410) rebuild from scratch **against** the saved common versions, not from an
empty local history.

The [fetch instructions](../../internal/daemon/integrations/microsoft_linux.go)
allow alternate names under `~/cloud/microsoft-fetched/`; a path proves
neither identity nor freshness. Record a receipt at successful file fetch:
connection identity, drive/item, verified version, actual relative path and
content digest. Recheck the bytes and cloud version at confirmation. Move
unchanged, still-current files by same-filesystem rename without downloading
again. Refresh stale clean copies from Microsoft. Leave unprovable older
files alone and charge for a fresh download. For an edited fetch, default to
keeping it where it is and downloading the cloud version into the pin. Only
**Vie muokkaukseni pilveen** authorizes replacing the displayed version with
those exact edits. Move the edit into the pin after acceptance. A changed
version or changed local bytes invalidate the choice.

Show destination, count, total size, reusable bytes, additional space and
remaining room before confirmation. Recalculate for each choice. Count new
allocations including staged replacements, upload snapshots and metadata;
credit only verified moves, not anticipated deletes. Compare peak additional
bytes with both the UID’s kernel quota remaining and available home filesystem
space, using the smaller. Only explicit no-quota policy permits filesystem
space alone; do not use `kernelQuota`’s capacity fallback on a failed required
quota read. Unknown room or size blocks confirmation. Offer fitting subfolders
when short. Repeat at admission and before allocations; this is an estimate,
not a reservation. Pause safely on EDQUOT or ENOSPC, including journal writes.

Create a private, collision-free directory under `~/cloud/` on the verified
home mount. Anchor operations to directory descriptors, disallow mount and
symlink traversal, special files, hard-linked files and ambiguous names.
Never adopt a pre-existing directory. Stage privately on the same filesystem;
verify bytes and version before atomic publication. Journal moves so a crash
does not strand the only copy. Keep state outside the synchronized tree.

## When is it up to date?

Persist only what neither endpoint can reconstruct: pin identity and location,
last common item/version and local digest per path, private delta cursor, in-flight
intent and stop choice. Commit the cursor only with durable outcomes or
pending work for the whole page sequence. Periodically scan local files even
when delta is empty. Compare both sides with that common version, not clocks:

- Cloud-only additions and edits download; follow confirmed in-tree moves by
  ID if the local copy is clean and the destination is free. Never overwrite
  an edit racing publication; retain the displaced file until checked.
- Upload new local files under known parents with fail-on-conflict creation.
  For local-only edits upload a stable snapshot to the known item, conditional
  on its version. A later local edit stays pending. Use [upload sessions](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0)
  with `If-Match`; a check at session creation alone is **not** evidence of
  protection at commit. Prove commit-time conflict rejection on both services
  before enabling replacement; otherwise retain the edit and block that write.
- If both changed, or a write conflicts, keep both versions and offer the
  same keep-separate or push choice against the fresh cloud version. Never
  choose a winner by timestamp. Do not promise version history as recovery.
- A missing local path is not a cloud delete or rename instruction. Restore
  the cloud copy on a confirmed local unlink; treat a local rename as a new
  file, leaving the original in Microsoft. Explain this limit in the dialog.
  Cloud deletion still goes through the existing confirmed Microsoft tools.
  On confirmed cloud removal or move out, retire only a proven clean local
  copy; keep edits separately and show where. Never recreate the remote item
  automatically. Missing roots, denied access and partial listings are not
  evidence of deletion: pause and preserve the tree.

Show copying progress, then **Ajan tasalla** only after a complete catch-up
and local recheck with nothing pending. Show the last successful check and
pending count while offline. Use the shared Sana row from
`service-unavailable-uniform`, with the action at the right:
**Habitat hoitaa** for retryable reads (bounded backoff and Graph
[Retry-After](https://learn.microsoft.com/en-us/graph/throttling)), **Odottaa
sinua** for sign-in, space or conflict resolution, **Tulos epävarma** for a
lost write reply, **Tiedoksi** for a preserved separate copy. Reconcile an
unknown write by reading back identity and content before any retry. Neither
a timeout nor a restart clears it.

**Lopeta** records keep or remove, stops ordinary passes, drains pending
uploads and rechecks for late edits. Failure or ambiguity leaves the pin and
local files intact. After verified completion, detach from sync before any
local cleanup. Keep leaves an ordinary directory still charged to the home;
remove retires only verified managed files. Isolate the tree by rename and
recheck before removal; retain unexpected or still-writable files for recovery
rather than recursively deleting them. Neither route sends a cloud delete.

## First implementation cut and tests

1. Prove conditional replacement with two writers in disposable OneDrive and
   SharePoint folders, changing the target between session creation and final
   commit. Verify stale writes fail without changing the new bytes. Test
   create collisions, lost final replies and read-back. If the race cannot be
   excluded, return for a decision before shipping two-way sync.
2. Add the private adapter operations, fetch receipts, catalog lifecycle and
   pin journal. Exercise synthetic equal addresses in different tenants, two
   Unix users, cache rotation alongside MCP calls, removal during transfer,
   read-only grants and legacy roots. Assert no token exposure or second writer.
3. Implement recursive quote, copy, polling and both stop modes for one
   ordinary folder per connection. Test paged and repeated IDs, moved trees,
   410, concurrent edits, both fetch choices, absent receipts, hostile paths,
   real quota exhaustion, shared-disk mode, offline restart, throttling and
   crashes at each move/upload/stop boundary. Assert no cloud delete requests,
   no lost edits and no false success. Defer multiple pins and rename propagation.
4. Start the browser API in `contracts/v1/`, regenerate bindings and build
   Kortissa under the relevant account service row in Tiedot agenteille.
   Update the generated agent guidance to distinguish fetched, pinned and
   detached files. Replay add, too-large parent and fitting child, progress,
   two pending edits and both stop choices in Finnish and English, on phone
   and desktop with keyboard and focus checks. Close the browser, edit each
   side, restart the daemon and verify convergence before reopening settings.
