---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majcavqqhhncdx5g4qazbkr9/trial-finding:withdrawn-link-local-sign-in
originating_run: 01majcavqqhhncdx5g4qazbkr9
originating_run_kind: spinoff
closed: 2026-12-23
---

# A withdrawn public link offers GitHub sign-in on a passkey server

## Description

## Steps

1. On a server with local sign-in, share a view with a public link and then stop sharing it.
2. Open the old link signed out.

## Expected

The page offers the sign-in this server has, or none when no sign-in helps.

## Observed

The page says to sign in to open the view and offers "Sign in with GitHub". That sign-in does not exist on the server and the button ends in an error.
