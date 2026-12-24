---
created: 2026-12-23
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: found while fixing the shared conversation's sign-in return
source_ref: taskfleet:01majcaxkyjkzk2q428p86re8r/oidc-sign-in-return
originating_run: 01majcaxkyjkzk2q428p86re8r
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-24
---

# Organisation sign-in from the new-workspace page is refused

## Description

**Steps.** On a server that signs people in through an organisation's OpenID Connect provider, open `/workspaces/new` signed out and press the organisation sign-in button.

**Expected.** Sign-in starts, and returns to a page the server accepts.

**Observed (read from the source, not tried in a browser).** `web/src/app/LocalSignIn.tsx` sends the current path as `return_to` unchanged, except for conversation links. `uiReturn` in the gateway does not accept `/workspaces/new`, so `/auth/oidc/start` answers HTTP 400 `invalid_request` as bare JSON. GitHub sign-in is not affected: `safeRoute` in `web/src/app/App.tsx` replaces an address the gateway does not accept with `/workspaces`.

**Suggestion.** Use the same `safeRoute` for the organisation sign-in.

## Acceptance Criteria

- [x] Organisation sign-in from `/workspaces/new` completes and returns to `/workspaces` without changing the gateway allowlist.
