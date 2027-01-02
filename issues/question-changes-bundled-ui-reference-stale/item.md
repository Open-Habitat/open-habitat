---
created: 2026-12-24
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01maksknk3pn8cq9f118qwxek4/observed:open-question-ui-reference-drift
originating_run: 01maksknk3pn8cq9f118qwxek4
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: b070f3f8f
  summary: 'fix(web): say a helper round stopped and the helper stayed'
---

# Regenerate the bundled UI reference for open question changes

## Description

After updates to question headings and responder guidance, running `python3 scripts/generate-ui-reference.py --check` reports `components--OpenQuestions.tsx.md` and `text--openQuestions.ts.md` as stale. The checked-in agent reference no longer reflects the question card and its wording. Regenerate those outputs and verify the check from a clean checkout.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Fixed on main by b070f3f8f, whose regenerated UI reference includes the question heading and wording changes.
