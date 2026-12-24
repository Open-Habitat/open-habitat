---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: Observed during pre-release testing
source_ref: taskfleet:01makskhz65bc47dx0ckvmmavv/lab-finding:15
originating_run: 01makskhz65bc47dx0ckvmmavv
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-24
---

# Do not add a period to the previous recommendation label

## Description

After a recommendation changes, the previous choice label can end in a period already, such as Saturday 9 Jan. The question page adds another full stop. Preserve the label without appending punctuation in any language.
