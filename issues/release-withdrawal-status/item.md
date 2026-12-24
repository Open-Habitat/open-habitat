---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: obsolete
priority: normal
provenance: chat
source_ref: taskfleet:01ma2173nz03ygmm9275qzjdp2/release-withdrawal-status
originating_run: 01ma2173nz03ygmm9275qzjdp2
originating_run_kind: technical-decision
lane: release-runtime
preparation: pending
closed: 2026-12-24
---

# Tell operators which published releases must no longer be installed

## Description

A published package can still verify after a serious regression is found. Sites need a warning that takes effect before a fix exists, including when a mirror still serves the package.

First part of @upgrade-chain (ADR 0051). Define and verify the release-status snapshot and trusted offline handoff. Coordinate the publication and withdrawal operations with release maintainers. Exercise withdrawal without a successor, missing entries, forged mirror data, stale or conflicting history and loss of connectivity. Keep existing installations identifiable for repair. Document what older tools cannot enforce.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).

## Comments

### 2026-12-21T21:23:03Z · @conductor

Implementation is complete and verified offline but held back from main: it makes the published install and upgrade guide require the official release-status snapshot, which does not exist yet, so landing it now would block every installation. Before landing: maintainer approves the first snapshot's seed (already-verified official releases incl. the current predecessor) and the designated publisher identity; rehearse the publisher in a disposable repository; bootstrap the protected status branch and verify update vs. deletion/force-push protection; then land the held implementation.

### 2026-12-23T19:14:38Z · @conductor

Jari 23.12.2026: sounds odd; the starting point is that the newest version is installed. Asked how other software handles withdrawing a release. Conductor proposed a lighter yank-style design (see conversation); held branch stays held until he decides.

## Resolution

### 2026-12-24T04:34:02Z · @issuectl

ADR 0053 (@newest-release-and-doctor) replaces the route and withdrawal mechanism with direct installation and repair of observed state.
