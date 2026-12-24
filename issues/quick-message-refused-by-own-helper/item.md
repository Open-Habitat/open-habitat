---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: high
provenance: other
provenance_detail: installed-product trial on a disposable test host
source_ref: taskfleet:01majs51zpwatcfp01ef3rdxh1/tester-finding:quick-message-refused
originating_run: 01majs51zpwatcfp01ef3rdxh1
originating_run_kind: spinoff
---

# A quick message to a resting conversation is refused

## Description

## What happens

A message sent within about a second of opening a resting conversation is refused: the agent does not start, and the notice says Habitat could not make sure the conversation is not being written elsewhere. The message is kept, and a retry or a later message goes through. It shows most after an upgrade, when every conversation rests.

## Steps

1. Click a resting conversation in the rail.
2. Type a short message and press Enter within about half a second.

Reproduced every time by hand on a disposable test host.

## Cause

Opening the conversation starts a short-lived Pi that only lists the slash commands. It runs in the same workspace and is not among the processes the daemon knows as its own, so the writer check sees an unidentified Pi in the workspace, answers "unknown", and the start is refused as unproven.

## Wanted

The daemon recognises its own helper processes with the same certainty it has for its own conversations' Pis. The check for a foreign writer is not weakened: a `pi` a person runs in a terminal in the same workspace or on the same session is still found. Other short-lived helpers of the daemon are covered too.
