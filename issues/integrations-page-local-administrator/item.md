---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: high
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majcavqqhhncdx5g4qazbkr9/trial-finding:integrations-page-local-administrator
originating_run: 01majcavqqhhncdx5g4qazbkr9
originating_run_kind: spinoff
---

# Integrations page never loads again after a passkey administrator saves

## Description

## Steps

1. On a server with local sign-in, sign in as an administrator with a passkey.
2. Settings › Server administration › Integrations: save Dropbox's app key and secret, or finish the Microsoft guide for one level.
3. Reload the page.

## Expected

The row shows what was saved, and the page loads.

## Observed

The save succeeds on the server, but the row says its state is uncertain. After a reload the whole page is only "Integration settings could not be loaded". Nothing on it can be seen, changed or removed in the browser again. The same app set by root on the command line loads.

## Cause

`contracts/v1/server-integrations.schema.json` admits only `root` or a numeric GitHub id as the actor of a change. The server returns `local:<id>` or `oidc:<hash>`, so the browser refuses the whole reply. `server-access.schema.json` has the same pattern for a listed team.

## Acceptance criteria

- [ ] Every subject form the product issues is accepted from one shared contract definition.
- [ ] What affected servers have already saved loads after the upgrade.
