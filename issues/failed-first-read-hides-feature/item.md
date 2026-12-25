---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: high
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01maq25f7ajys87p9q0c9w91mt/failed-first-read-hides-feature
---

# A failed first read leaves a feature off until reload

Second trial of the v0.1.27 candidate, 25.12.2026 (`1a552a543`).

With about 130 conversations under Your turn, a page load makes about 156 reads, and 1–25 of them answer 503 `daemon_unavailable` (gateway: `daemon_exchange_failed`), in 10 of 11 loads on an idle server. With 69 conversations none failed. Most are recaps and harmless, but the page treats two of them as final:

- `/api/v1/views`: the tab believes that the installation has no views (`web/src/app/ViewHost.tsx`), so an agent's offered view shows no card until the page is reloaded. 5 of 11 loads.
- `/api/v1/pi/models` failing twice in a row: *New conversation* stays disabled without an explanation, still so after several minutes.

A short outage while a page loads can do the same.

## Next action

First make the page recover: a failed read is not an answer, so it is tried again quietly until there is one. Then find what refuses the reads, and whether the page can ask for fewer at once (the recaps of rows that are not in sight). Leave the second part if it is large, and say what it would take.

## Acceptance Criteria

- [ ] After a failed first read of the views or the models, both work in the same tab without a reload.
- [ ] The cause of the refused reads is known.
