---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:rules-preview-fresh-sign-in
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# Previewing a rule asks for a fresh sign-in

## Description

## Steps

Open the Rules page with a session whose sign-in is no longer fresh and choose another value for a rule.

## Observed

A dialog asks to sign in again and says the change is made after signing in, though this step only previews it.

## Done when

- A preview, which changes nothing and shows only what the page already shows, needs no fresh sign-in. Saving still does.
