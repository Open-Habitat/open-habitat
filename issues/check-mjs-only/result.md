# Result

Fixed in `design-system/prototypes/rounds/2026-11-23-etusivu-v1/check.mjs`.

## What changed

`check.mjs` now classifies Chromium's `Failed to load resource:
net::ERR_FILE_NOT_FOUND` console failure by the failed URL. In a `--only`
build, a failure whose URL is under `assets/<other-block>/` is collected and
reported in one `note:` line instead of being added to the failures. Assets of
the checked block, shared assets such as `assets/fonts/`, and every other
console error or page error still fail the check as before. Whole-page checks
do not take this path (`only` is null).

I chose the check-side direction rather than copying other blocks' assets into
`--only` builds. The one-block build is meant to hold one block's assets, and
keeping those files out avoids shipping unrelated media, running or requiring
other blocks' asset generators, and budgeting files outside the checked block.
It also leaves a real missing file in the checked block failing.

The underlying page is unchanged: the sidebar `<template>`s rendered from a
day model still name other glimpses' screens and their assets, so those
requests still fail in a `--only` page. The check now reports them for what
they are rather than treating them as failures of the block under check.

## Checks run

Scratch output was built under a fresh `mktemp -d` directory in
`/var/tmp/agent-scratch`, outside the repository, with `PROTO_WEB` pointing at
a checkout with `node_modules`. All browser invocations were bounded with
`timeout`.

Before the change, building only `alice-04-market-video` and running its
check reproduced the bug: exit 1 with six
`FAIL desktop console: Failed to load resource: net::ERR_FILE_NOT_FOUND`
failures. The failed requests were
`assets/alice-03-october-receipts/r01.webp` through `r06.webp`, loaded while
the check opened the first sidebar row; they are another block's assets, not
the checked block's.

After the change, on a fresh scratch directory:

1. **One block with all its own files:** built
   `--only alice-04-market-video` and ran
   `node check.mjs --only alice-04-market-video <out> <shots>`.
   Exit 0, `ok: 1 blocks`, with one note naming the six ignored
   `alice-03-october-receipts/r01..r06.webp` requests.
2. **Same block with one of its own files missing:** temporarily moved
   `assets/alice-04-market-video/market-30s.webp` out of the scratch output
   and ran the same check. Exit 1 with three failures (desktop, phone and
   no-JavaScript console), plus the same note about the other block's assets.
   The file was then moved back.
3. **Whole page:** built the full page (31 blocks, 1.49 MB `index.html`) and
   ran `node check.mjs <out> <shots>` with no `--only`. Exit 0,
   `ok: 31 blocks`.

The repository's full browser test suites were not run.

## Limits

A missing asset of the checked block still produces Chromium's generic
`Failed to load resource` failure without the filename, as it did before this
change; the check distinguishes it by not being under another block's asset
directory.
