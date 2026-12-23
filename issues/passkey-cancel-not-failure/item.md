---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majcavqqhhncdx5g4qazbkr9/trial-finding:passkey-cancel-not-failure
originating_run: 01majcavqqhhncdx5g4qazbkr9
originating_run_kind: spinoff
closed: 2026-12-23
---

# Cancelling the passkey sheet is reported as a failed change

## Description

## Steps

1. On a server with local sign-in, with a sign-in older than ten minutes, remove a shared link.
2. In the sheet that asks for the passkey, choose Back.

## Expected

The change is dropped quietly: the person chose not to do it.

## Observed

The page reports a failure: "The address could not be removed. Try again."
