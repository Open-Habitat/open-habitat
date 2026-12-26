---
created: 2026-12-26
updated: 2026-12-27
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: taskfleet spinoff worker brief
source_ref: taskfleet:01mat4dj8p13011fh1aazm9pnr/task
originating_run: 01mat4dj8p13011fh1aazm9pnr
originating_run_kind: spinoff
---

# Three web unit tests time out under load

## Description

# Three web unit tests that time out under load

The release gate runs the whole web unit suite. On a loaded machine,
each of three test cases has timed out in a full run while passing alone:

- `web/src/app/SpinoffConversation.test.tsx`: "worker view: the brief and
  terminal before history, the conversation once it arrives, never a
  composer" (5 s timeout).
- `web/src/app/HistoryView.test.tsx`: the `beforeAll` hook.
- `web/src/components/FileViewer.test.tsx`: the Markdown heading case.

Find for each what is loaded or waited for, and whether fake timers leave
a promise unresolved. Repair the cause rather than merely raising
timeouts. Raising a timeout is acceptable only where the time is module
loading that the test needs, and then in one place.
