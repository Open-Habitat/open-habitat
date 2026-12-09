# Slash menu: measurements and decisions

The composer warms the current catalog on entry, displays it while a refresh is pending, and joins the same read when resolving a short skill name at send. The command list no longer animates in from zero opacity. Missing native catalog replies do not close Pi or get consumed by a later prompt RPC.

## Measurements

Host-backed synthetic Chromium, production build, about 31 KB of catalog data with 120 added skills (40 user, 40 repository and 40 packaged), 12 prompt templates and the fixture Pi's commands. The timing starts at keydown and ends on the frame after the first populated layout was observed. It includes a frame of measurement overhead and is not a GPU presentation timestamp.

- Before: first opening **127 ms** with no injected delay (15 ms for the endpoint); **873 ms** with 750 ms of added command-response latency. Already-loaded reopenings took 43–68 ms. The command GET was issued on the keystroke.
- After moving the fetch earlier and removing the opening animation: **78, 87 and 159 ms** on the first opening directly after the preload response, and **49, 58 and 66 ms** on reopening with the refresh held. The first-opening samples include an early-key outlier above the target. The gated test verifies that the catalog paints before release, and the newly advertised skill appears without reloading the page.
- A separate run against the pinned Pi with 120 actual synthetic skill files and 12 templates: cold process start through first RPC reply **310–421 ms**; subsequent replies **0.5–3.3 ms**; native reply **44,661 bytes**. Startup and the response wait were the largest removable costs. Warm paint still includes the whole row set, layout and frame scheduling; no isolated browser font, script-chunk or rendering timing is claimed.

Raw logs: `/var/tmp/agent-keep/slash-menu-slow/`.

## Harvest verification

Focused web checks passed (2,473 tests), and the contract drift and validation checks passed. Both changed Playwright specs passed three runs with two workers (15 cases); 11 additional cases passed in the built-ins and skill invocation specs, including accessibility checks. Independent routine review plus a focused verifier checked the concurrent daemon reply path; candidate assessment found no landing blocker. The harvest logs and assessment are in `/var/tmp/agent-keep/slash-menu-slow/harvest/`.

The queued focused daemon race run passed after rebasing onto the updated source branch: 17 tests covering catalog timeout and late replies, native and synthetic Pi RPCs, and native skill discovery. The full daemon package was not rerun: the unfiltered invocation was stopped while waiting for the host Go lock so the focused checks could proceed.

Native skill inventory freshness remains out of scope and is tracked separately in `pi-running-skill-catalog-stale`.

## Decisions for later review

- Retain the mounted view's inventory for 30 seconds; revalidate on stale opening, return to the tab, or while the menu stays open. Do not poll a closed menu or introduce a filesystem watcher or persistent cache. A cold read has one prompt retry so a temporary refusal does not leave a blank list.
- Keep Pi's runnable inventory authoritative rather than merging filesystem guesses. A fresh list-only Pi sees new files. A pinned Pi process already holding an inventory did not see a newly added file on a second `get_commands` call; a new Pi process did. Browser refresh reflects the next inventory that Pi actually advertises; hot-reloading skill files in an already running Pi was not implemented.
- Retain full keyboard navigation, scroll and selection rather than virtualizing on this pass. The warm delayed-response numbers isolate the main user-visible gain; early first openings remain worth measuring separately.
- Keep eager warm reads on entry and tab return rather than moving the wait back to first open. Closed views can start a list-only helper, which competes for the daemon’s two helper slots; the review did not establish a slowdown or sustained starvation. Keep the existing fail-fast native interaction: a bounded wait would not let a prompt reach Pi during a native abort, and an unanswered catalog must not let a late response contaminate another RPC. If Pi never replies, subsequent catalog reads on that Pi fail until it changes; the native reproduction did not establish a real occurrence of a permanently missing reply.
