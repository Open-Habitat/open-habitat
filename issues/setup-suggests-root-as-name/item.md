---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:setup-suggests-root-as-name
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# First setup suggests root as the person's display name

## Description

## Steps

Run the first setup from root's one-time link and accept the suggested name.

## Observed

The display name is filled in from the operating account, so other people see that `root` shared something with them.

## Done when

- The suggestion is never `root`; without a usable name the field starts empty.
