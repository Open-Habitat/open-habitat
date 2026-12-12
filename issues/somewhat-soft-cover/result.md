# Result: a successful read could not repair a sparse live history

## What the recording establishes

On v0.1.15 the daemon returned 200 in 393 ms before the unavailable banner
and 200 in 279 ms after the reload. Neither read was reported cancelled.
That differs from the cancellation loop fixed by `0aa3191dd`. The earlier
live-gap banner concerned provisional stream overflow, not a rejected native
page join. The recording and daemon logs do not contain the browser's page
validation or join outcome. They also do not establish what requested the
reload.

## Reproduced cause

The history pager stops walking back after finding a shared entry key. That
key is a witness, not proof that the held rows join the page. A live window
can have rows on both sides of an entry it did not receive. For example,
the journal can substitute an invalidation for an entry it cannot carry;
other entries still arrive. The native page then contains a row between two
shared keys. The store rightly refuses to splice across that hole, but a
reconnect used to stop there, label the held window stale and discard the
valid page. The next check could fail the same way. The controlled view turns
that stale state into “Historiaa ei saada”.

The regression spec uses a real synthetic Pi run and its settled, bounded
page of more than 200 native entries, including tool work and persisted view
and file offers. It deliberately leaves one interior file offer out of the
browser's held range, then sends another real turn. The daemon answers with
a full 200 page that contains the offer. On the old build the final reply
was visible but the offer never appeared and the unavailable banner showed.
The unit test produces the same hole with live entries and delivers one more
entry while the read is in flight. Neither reproduction needs an invalid
JSON body, an oversized page, a refused entry kind, a cancelled read, or a
stale request ID. This is a demonstrated client failure matching the report,
not proof that the pilot browser took precisely this path.

## Fix

- If the reconnect cannot join, it takes the already validated newest page
  through the normal tail path rather than retrying the same impossible
  join. Entries appended during the read still overlay the page, and an
  update to an older key dropped by the replacement cannot reappear at its
  end. Schema, page-boundary and contradictory ordering checks remain in place.
- The status recheck itself reads status and history, not the bundle. There
  was a separate automatic reload: after a failed journal stream reopened,
  `App` checked the served bundle and reloaded an idle tab if it changed.
  Neither the ordinary error boundary nor the chunk-load boundary reloads
  without an explicit press. Reconnecting now offers the bundle reload in
  the same document. No evidence ties the old automatic path to this
  particular recording.
- While existing conversation status is pending after reload, the top bar
  uses the known title or a neutral conversation title. The new-conversation
  view still names itself as new.
- The since-away divider and unread checkpoint are preserved. The downward
  pill is hidden at the actual scroll end, including when a short unread
  batch already fits there.

## Decisions for later review

- Use a bounded native tail if continuity cannot be proven. Keeping more
  history on screen by guessing at a join risks displaying entries from the
  wrong range. Older history remains available through paging.
- Offer reload even in idle tabs. Deferring it only while a check is active
  would still race a check, scroll restoration or some other interaction
  that starts while the bundle read is in flight.
- Hide only the jump at the end; do not mark unseen entries read just because
  the scrollbar got there. Some may already be above the viewport.
- Treat the unnamed snapshot label as a placeholder while loading. After
  opening an unnamed conversation the product still uses its usual unnamed
  label; the title rule for rail entries and actual new conversations is
  unchanged.

## Checks

Baseline browser output and the relevant synthetic accessibility-tree excerpt
are in `/var/tmp/agent-keep/somewhat-soft-cover/`. The settlement, loading-title,
and end-of-scroll tests all failed on the old build for their respective symptoms.

- Focused web checks: Biome, TypeScript, and 2,564 unit/component tests passed.
- Focused Chromium: all 22 tests in `reply-view-file`, `server-version-reload`,
  `conversation-return`, `history-unavailable-busy`, and `native-live-join`
  passed. The four regression journeys also passed three repetitions with
  reply jitter (12 runs).
- The pilot installation was not changed or retested.

Focused self-review covered the page/stream ordering, the unload call sites,
and the checkpoint/scroll split. A targeted Claude Fable review found no
blocking defects. It identified a late update to a dropped key that could
appear at the wrong end of a replacement window; the store test now covers
that case together with a true concurrent append. The title test now keeps
its synthetic snapshot stable until the final assertion. No daemon, session
lifecycle, wire contract or authorization boundary changed.
