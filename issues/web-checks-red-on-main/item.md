---
created: 2026-12-18
updated: 2026-12-21
type: bug
reporter: conductor
status: fixed
preparation: ready
priority: normal
related: ['@m365-setup-guide-defects']
commits:
- hash: 70a342b46
  summary: restore checks after OIDC sign-in changes
closed: 2026-12-21
---

# Web checks red on main: import order in two files and 15 Vitest failures

## Description

Reproduced on unchanged `main` at `a77d7fdab` by the `m365-setup-guide-defects` run (see its `result.md`, Evidence): the full web check reports import-order (Biome) failures in `web/src/components/AdminConfirmation.tsx` and `web/src/components/OfferOpenPage.tsx` (paths per the check output), and the full Vitest run reports 15 failures in account, server-access and settings catalog tests. The v0.1.21 gate passed on `5bcc30a2e`, so these likely arrived after it or are outside the gate's web steps; find out which.

Expected: the full web check and full Vitest pass on main. Fix the cause in the product or the stale test, one by one, without weakening assertions; say per failure which it was and which commit introduced it.

