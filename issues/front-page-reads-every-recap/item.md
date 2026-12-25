---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: open
priority: normal
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01maq9a5qqkrqgvvm751pphzq6/follow-up
---

# The front page reads every conversation's recap at once

Follow-up to `failed-first-read-hides-feature`, whose `result.md` has the code references.

The daemon closes connections beyond 64 at a time, and the front page reads the recap of every conversation at once when it opens. With about 130 conversations under Your turn 1–25 reads of a page load are refused with 503. The page now recovers by itself for views and models, but it still asks for far more than the person can see, and other reads can be among the refused.

## Next action

Read recaps for the cards in sight, a few at a time. Leave the daemon's limit as it is unless that does not suffice.

## Acceptance Criteria

- [ ] Opening the front page with 150 conversations refuses no read.
- [ ] A card scrolled into view gets its recap without a visible delay in ordinary use.
