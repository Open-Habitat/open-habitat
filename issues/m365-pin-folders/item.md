---
created: 2026-11-14
updated: 2026-12-24
type: feature
status: testing
priority: normal
preparation: ready
lane: m365-connect
lane_seq: 2
---

# Pin Microsoft folders as local copies (separate feature, prototype first)

## Idea (Jari 14.11.2026)

With Microsoft files reached on demand (`m365-agent-file-search`) and the
connect dialog no longer choosing folders (`m365-connect-without-folder-choice`),
a person may still want some folders kept locally, not only in the cloud:
"pin" a folder so it stays as a local two-way copy (e.g. to work on it
offline-fast or with tools that need real files). A separate feature, to be
prototyped and thought through on its own: where pinning happens, what it
costs against the home quota (size shown at the moment of pinning), how
unpinning works, and how it relates to fetched files.

## Decisions

### 2026-12-15T08:17:00Z · @maintainer

Use Asetukset from 2026-12-15-kansion-kiinnitys-3mv2f3 as the base. Next prototype round: riff on placement and interaction inside the actual Tiedot agenteille settings screen with the existing Microsoft connection. Do not revisit the file-browser or conversation entry points. No production change.

### 2026-12-15T09:08:30Z · @maintainer

Selected the common placement of Kortissa (ap9tpt) and Palvelurivillä (wjfaay): inside the existing Microsoft account card at the relevant service row on Tiedot agenteille. Use Kortissa as the reference for add/stop dialogs. This selects the placement, not a new sync or deletion policy.

### 2026-12-15T15:24:36Z · @jari

15.12.2026 (via conductor): Kortissa confirmed (Jari). Build the feature. Because the product has no local-copy sync for Microsoft folders yet, first an ADR on the sync mechanism (Graph delta vs. a pinned sync tool, where it runs and under which UID, quota check before pinning, conflict rule 'keep separate or push to cloud', stop = push pending changes then remove local copy, never delete in the cloud), then implementation with the Kortissa UI. The prototype's flows are the behaviour spec; no other new consent or deletion rule.

## Comments

### 2026-12-24T03:20:31Z · @audit

03f3a6ef7, 66620d035 and db142b635 deliver account-card pinning, stop and recovery; 01e4ca131 retires the design. Run the restricted copy, conflict and stop trial in m365-pin-folder-sync. Existing-file replacement and empty-file creation remain gated on separate live commit proof.
