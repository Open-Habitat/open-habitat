# Result

An open Workspaces page and the workspace picker of an open new conversation now pick up terminal clones, renames and removals without reloading. The existing quick buttons stay in their chosen order; new entries are available in the complete picker. No UI was added.

The daemon watches the top of `~/src` and batches changes into the existing snapshot invalidation event. It briefly probes new destinations whose state is unclear and keeps checking clone-shaped destinations for checkout completion. The probes check just those paths; neither they nor an idle page reread the workspace list on a timer.

For an ordinary clone, the installed Git index means checkout is ready. A clone of an empty remote has no index: the configured upstream for its unborn branch and the absence of refs show it is ready. A plain directory remains a workspace. A destination left with only Git's unfinished clone state stays out of the picker; if checkout is later completed while it is under observation, it appears. Existing resolution by workspace ID keeps its previous checks. An empty `git init` with a remote can resemble an interrupted clone, and a deliberate `--no-checkout` can resemble an unfinished checkout. The picker waits for a checkout in those ambiguous cases. Unreadable configuration and reftable refs without an active index write fall back to ordinary discovery.

## Evidence

- The new Chromium regression failed before the fix: a real local clone never appeared on the quiet Workspaces page. With the fix, Workspaces and the already-open picker see the clone, rename and removal, with no document reload.
- Focused Go race tests exercise ten clones sharing a few invalidations, a real clone held while checking out a 16 MiB file, a destination created before its Git configuration, completion after daemon startup and source-directory creation, an interrupted-fetch state, an empty clone and a plain directory. Existing remote and forge tests also cover workspace visibility and the interrupted-clone actions.
- Astra reviewed the change. The review led to preserving existing indexless workspaces with user files and direct ID resolution, and to tracking clones already underway when the watch starts.

The watcher is a promptness aid, not a workspace registry. If observation fails or overflows, ordinary snapshot reads and unrelated refreshes still work. The watcher tracks at most 128 destinations and probes a clone-shaped one for at most an hour. A directory has no reliable clone identity until Git writes evidence of one; if initialization stalls longer than the short grace it may first look like a plain directory. The checks used disposable Linux homes and local Git, not an installed host or live forge. This does not choose or implement a direction from the prototype round.
