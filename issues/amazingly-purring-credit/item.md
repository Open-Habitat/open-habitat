---
created: 2026-12-11
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: found by a worker running the focused web check
source_ref: taskfleet:01m9jq0k2khpjsyvxp0qggm618/vitest-unhandled-auth-session
originating_run: 01m9jq0k2khpjsyvxp0qggm618
originating_run_kind: spinoff
closed: 2026-12-12
---

# Web unit tests exit 1 on main with unhandled fetch('/auth/session') rejections

## Description

`./scripts/test-focused.sh --area web` exits 1 on an unchanged `main` although every test passes: vitest reports 5 unhandled rejections and a non-zero exit.

Observed on `main` at 342060412 (and on a branch with unrelated changes): `Test Files 297–298 passed`, `Errors 5 errors`. Each error is `Serialized Error: { code: 'ERR_INVALID_URL', input: '/auth/session' }`, thrown by `fetch('/auth/session')` called from `accountSession` (`web/src/app/pi.ts`) via `load` in `web/src/app/App.tsx` in a jsdom test: a relative URL reaches Node's fetch, which needs an absolute one, and the rejection is not caught. A run sometimes also reports one failed test file on main.

Reproduce: `npm ci --prefix web && cd web && npx vitest run`.

Impact: the focused web check cannot be read as green or red by its exit status, so a real failure hides among the known errors.

## Resolution

### 2026-12-12T07:50:22Z · @issuectl

Fixed in run 01m9mk2ektq84dfmf173e89any: a rejected session read no longer leaks an unhandled rejection from the last-seen observer. The full focused web check is green.
