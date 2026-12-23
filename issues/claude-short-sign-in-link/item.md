---
created: 2026-12-23
updated: 2026-12-23
type: bug
reporter: pilot operator
status: testing
priority: high
provenance: github
source_ref: https://github.com/Open-Habitat/open-habitat/issues/8
originating_run: 01mahzpd1qdkyrgn887bj4phjg
originating_run_kind: spinoff
preparation: ready
---

# Claude subscription sign-in stalls with Claude Code 2.1.354

## Description

A pilot installation running v0.1.23 could not start a new Claude subscription sign-in. The browser stayed at “Preparing the sign-in” until the attempt expired, including when a previously saved sign-in had expired.

The packaged Claude Code 2.1.354 prints `https://claude.ai/oauth/authorize?<token>`; the daemon recognizes only the older full authorization URL and never relays the new link to the browser. The fix is in [PR #7](https://github.com/Open-Habitat/open-habitat/pull/7).

## Comments

### 2026-12-23T17:45:19Z · @habitat-worker

Verified against the packaged Claude Code 2.1.354 in an empty home. It printed the short authorization link and prompted for the pasted code. No link token was retained and no live account was signed in. `auth status --json` reported `loggedIn: false` and `authMethod: none`, which the daemon handles as signed out.

The daemon and browser contract now both admit the exact short link, without changing support for the legacy link. The focused Claude race tests, contract checks, and both Chromium sign-in-window tests passed. The native login fixture exercises ownership, code submission, and completion with synthetic credentials. A live subscription sign-in after upgrade is still to be verified.
