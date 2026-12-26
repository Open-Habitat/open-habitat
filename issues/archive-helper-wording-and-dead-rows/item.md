---
created: 2026-12-25
updated: 2026-12-26
type: bug
status: testing
priority: normal
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01mapcpxwx8e24w7cz52whw9h0/archive-helper
---

# Archiving: a waiting helper is called working, and some ended shares stay listed

Left over from `archived-share-stays-with-others` (trial of the v0.1.27 candidate, 25.12.2026).

- The archive question says that a helper is in the middle of a round (*keskellä kierrosta*) when it only waits and a worker it started is running. The helper is in fact left alone. Seen twice with the same helper.
- A background process that a helper started itself keeps running after the archive, and nothing mentions it. Seen once.
- Archiving through `open-habitat agent conversation update` and moving a workspace to the Trash end the memberships but leave the row in the others' lists, because only the gateway keeps those lists. A row that was dead before the upgrade stays as well.

## Next action

Fix the wording first. For the dead rows find the smallest way in which a list drops a conversation whose owner's record no longer has the person, instead of adding a cleanup for each way of archiving.

## Acceptance Criteria

- [x] The question is true of a waiting helper.
- [x] A share that has ended leaves the others' lists however it ended.
