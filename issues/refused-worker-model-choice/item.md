---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: other
source_ref: taskfleet:01maksknk3pn8cq9f118qwxek4/lab-finding:7
originating_run: 01maksknk3pn8cq9f118qwxek4
originating_run_kind: spinoff
preparation: ready
---

# A refused background worker should offer a short, usable model choice

## Description

When a background worker is refused because of its model, its conversation card lists dozens of raw model IDs in alphabetical order and can omit recently used models. Choosing a model leaves all the buttons live, including after reload. A retry can also receive the old refusal when the agent reuses the original request key. Offer at most three recently used eligible models by display name, with the existing picker for other eligible choices and Settings guidance when none are eligible. Persist the choice on the card and guide the agent to retry with a fresh key.
