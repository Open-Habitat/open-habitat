---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: found while preparing a prototype round
source_ref: taskfleet:01map0hx7ka8j3khs91wn7e0f8/build-round
originating_run: 01map0hx7ka8j3khs91wn7e0f8
originating_run_kind: spinoff
closed: 2026-12-25
commits:
- hash: 0c7264ad4
  summary: build rounds that draw the account button
---

# Prototype builder fails for rounds that use the account shelf

## Description

`design-system/prototypes/build-round.mjs` fails for a round that imports `AccountShelf` (`web/src/components/Account.tsx`). `Account.tsx` imports `app/ServerBrowser`, which lazily imports `BrowserViewer`, and that needs the `@novnc-keysyms` alias, which only `web/vite.config.ts` defines, and noVNC's top-level await, which the builder's `iife` format refuses. Earlier rounds that draw the whole rail with the account shelf therefore no longer rebuild.

Expected: the shared builder resolves the alias and leaves the live viewer out of the page (a round has no VNC), so that a round can use the production rail as a whole.

## Quick Test

A round that imports `AccountShelf` builds with `build-round.mjs`.

## Resolution

### 2026-12-25T07:55:41Z · @issuectl

build-round.mjs leaves the live viewer out; the first-look round builds with the account button.
