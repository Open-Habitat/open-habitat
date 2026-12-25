---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: duplicate
priority: normal
provenance: other
source_ref: taskfleet:01map0jc52b4yy36yr2t8t1j5g/finding:build-round-novnc
originating_run: 01map0jc52b4yy36yr2t8t1j5g
originating_run_kind: spinoff
closed: 2026-12-25
---

# Prototype rounds that use the account shelf no longer build

## Description

`design-system/prototypes/build-round.mjs` fails for any round that imports `web/src/components/Account.tsx` (for example `AccountShelf`, the rail's foot):

- `Could not resolve "@novnc-keysyms"` (`web/src/app/browserKeysyms.ts`): the alias exists only in `web/vite.config.ts`.
- `Top-level await is currently not supported with the "iife" output format` (`@novnc/novnc/core/util/browser.js`).

Cause: since 270f70a70 `Account.tsx` imports `ServerBrowserSettingsNotice` from `app/ServerBrowser`, which pulls in the live browser viewer and noVNC. Rounds that built before, such as `rounds/2026-12-13-levea-otsake-3`, no longer build.

Reproduce: `npm ci --prefix web`, then `node design-system/prototypes/build-round.mjs rounds/2026-12-13-levea-otsake-3`.

Either the notice moves to a module without the viewer, which also keeps noVNC out of the account chunk, or the shared builder stubs `@novnc/*` and the alias.

## Resolution

### 2026-12-25T07:48:32Z · @issuectl

Same builder failure as particularly-abstracted-rifle; the fix is on the first-look round's branch.
