---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01mammqw8p04rs04bnz74atjce/settings-width-test-leaves-rules
originating_run: 01mammqw8p04rs04bnz74atjce
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 012fc9c6b
  summary: 'test(web): measure the Rules page in the settings width sweep'
---

# The settings width test measures the Account page instead of Rules

## Description

The browser case "saannot: narrowing settings never moves a value back beside its label" in `web/tests/settings-width-sweep.spec.ts` sometimes fails because the Rules page is not there, and when it passes it has usually measured another page.

**Cause.** The Rules page belongs to the experiment `site-rules`, which is off for a fresh account. Once the account's preferences have been read, `Account.tsx` therefore replaces `/settings/rules` with `/settings`. The test never turns the experiment on. It passes only if it sees the page before the preferences arrive, and the sweep then measures the Account page.

**Reproduce.** Hold the reply to `GET /api/v1/account/preferences` until the page assertion has passed, then release it: the address becomes `/settings` before the sweep starts, and the case still passes. Wait for the reply before the assertion instead, and the case fails every time.

**Expected.** The test turns the experiment on through the settings page, as it does for Usage, and checks after the sweep that it is still on the page it set out to measure. The product behaves as intended.
