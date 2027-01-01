---
created: 2026-12-24
updated: 2027-01-02
type: bug
status: open
priority: normal
provenance: test
source_ref: taskfleet:01mamdm9y8a91tfxbwmmxraan0/gate:browser-specs-stale-before-0126
originating_run: 01mamdm9y8a91tfxbwmmxraan0
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Browser specs expect behaviour that changed before 0.1.26

## Description

Four browser cases expect behaviour that commits after `8801e5d82` changed, or measure a state that no longer lasts long enough:

- `web/tests/next-waiting-row.spec.ts` `@settlement-frames wake` at 1440 and 390 px finds no frame with the wake chip.
- `web/tests/github-card.spec.ts` expects the GitHub repair on New workspace before the person has chosen to clone.
- `web/tests/view-links.spec.ts` expects the old sentence for a closed public link.
- `web/tests/browser-conversation.spec.ts` "a send whose acknowledgement a daemon restart lost" (reload) waits for a 404 receipt from a restarted daemon that now knows the message.

Establish for each whether the person lost something before changing the expectation.
