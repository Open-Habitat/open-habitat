---
created: 2026-12-24
updated: 2026-12-25
type: bug
status: testing
priority: low
provenance: other
provenance_detail: trial of the installed product
source_ref: taskfleet:01mam2vmyztefnprd3y6zta4sr/trial-finding:participant-blamed-for-upgrade-cut
originating_run: 01mam8gm9a5jsmfm9t8yvt5w7q
originating_run_kind: spinoff
lane: participant-interrupt-reason
lane_seq: 10
---

# A participant's open page says they interrupted a turn that an upgrade cut

## Description

## Description

After an upgrade cut a turn in a shared conversation, a participant's open
page said that the participant had interrupted it. After a reload the same
page said that the server's restart had cut it.

## Steps

1. Share a conversation with a participant and keep the participant's page
   open.
2. Let the owner's agent work on a long command.
3. Upgrade Habitat so that the turn is cut.
4. Read the interrupted turn's line on the participant's page, then reload.

## Expected

The open page names the restart, as it does after a reload.

## Observed

The open page said "You interrupted" with the time; after a reload it said
that the server restart cut the turn. Seen once, on an upgrade from 0.1.25 to
an unreleased build, and not on the next upgrade between two unreleased
builds, so it may depend on the older version.
