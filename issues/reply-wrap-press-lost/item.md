---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Observed browser suite failure
source_ref: taskfleet:01mba6dcq5kd527rk4hhsx2n6f/observed:reply-wrap-press-lost
originating_run: 01mba6dcq5kd527rk4hhsx2n6f
originating_run_kind: spinoff
---

# The browser check sometimes loses a press on a reply’s Wrap button

## Description

The desktop Chromium check in `web/tests/code-block-wrap.spec.ts` scrolled the fourth code block into view and clicked Wrap. The button took focus, but it stayed unpressed until the assertion timed out. The conversation returned to the latest position during the click. Investigate whether the test is leaving the conversation in following mode or a person could lose the same press.
