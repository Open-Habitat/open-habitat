---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:shared-and-handoff-name-the-rule
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# Shared conversations and handoffs do not say that a site rule stopped them

## Description

## Steps

Leave the provider behind the site's shared conversations out of the allowed AI services. Write in a shared conversation, start a new one, and accept a handoff to a model on the excluded provider.

## Observed

The message reads as though its delivery were unknown, the new conversation says only that it could not be started, and the handoff only that it could not be confirmed. Ordinary conversations name the rule and the next step.

## Done when

- All three say that the administrator's rule stopped it and what to do next, and a refused message reads as not sent.
