---
created: 2026-12-24
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: test
source_ref: taskfleet:01mamdm9y8a91tfxbwmmxraan0/gate:browser-specs-stale-before-0126
originating_run: 01mamdm9y8a91tfxbwmmxraan0
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: f1a32d3c8
  summary: 'test(web): measure the wake chip before its delivery reaches the page'
- hash: 64ecfa5a7
  summary: 'test(web): find the GitHub repair where cloning is chosen'
- hash: 1fc0ea2ca
  summary: 'test(web): check a closed public link by what it withholds'
- hash: 485586ea7
  summary: 'test(web): a planned restart answers for a message Pi had'
---

# Browser specs expect behaviour that changed before 0.1.26

## Description

Four browser cases expect behaviour that commits after `8801e5d82` changed, or measure a state that no longer lasts long enough:

- `web/tests/next-waiting-row.spec.ts` `@settlement-frames wake` at 1440 and 390 px finds no frame with the wake chip.
- `web/tests/github-card.spec.ts` expects the GitHub repair on New workspace before the person has chosen to clone.
- `web/tests/view-links.spec.ts` expects the old sentence for a closed public link.
- `web/tests/browser-conversation.spec.ts` "a send whose acknowledgement a daemon restart lost" (reload) waits for a 404 receipt from a restarted daemon that now knows the message.

Establish for each whether the person lost something before changing the expectation.

## Resolution

### 2027-01-02T00:06:16Z · @issuectl

Already fixed on main by the four browser-spec commits recorded here; no product loss was found and the expectations now match the delivered behaviour.
