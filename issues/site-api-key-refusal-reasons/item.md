---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majcavqqhhncdx5g4qazbkr9/trial-finding:site-api-key-refusal-reasons
originating_run: 01majcavqqhhncdx5g4qazbkr9
originating_run_kind: spinoff
---

# Site API key form gives one message for every refusal

## Description

## Steps

1. With the Site API keys experiment on, add a key whose prefix is `Basic`, a key the service answers with 401, or a check path the service does not have.

## Expected

The form names what to correct.

## Observed

Every case gives the same "Check the fields and try again".
