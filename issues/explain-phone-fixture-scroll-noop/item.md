---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: release gate reproduction
source_ref: taskfleet:01mat6bnatmgrxptbnwxt3ht33/gate5:explain-phone-fixture-scroll-noop
originating_run: 01mat6bnatmgrxptbnwxt3ht33
originating_run_kind: spinoff
---

# Make the phone Explain test actually scroll to its message

## Description

The phone case in `web/tests/lab-explain-mode.spec.ts` assumes `readerScrollsTo` moves the transcript to the message before it taps to explain it. If the message is already visible, `scrollIntoViewIfNeeded` does nothing. The dispatched synthetic touch sequence does not move the feed either, so its scroll listener never records that the reader left the live tail. A later layout/anchor update can return the feed to the tail and dismiss the unpinned explanation while the test tries to tap its report button.

This stopped the v0.2.0 gate on `ca0045de90c3607f7bde855055da18c79eead3a1`. The exact spec reproduced on the same VM. With concurrent ordinary browser tests, geometry logging captured the synthetic gesture leaving the feed at 22 px, the K01 card opening, the feed jumping to its 329 px tail without another user action, and K01 closing only after its message had scrolled above the visible region. A diagnostic copy that changed only setup to require an actual non-tail scroll, keeping the same tap and feedback assertions, passed 16/16. Both v0.1.26 and the candidate intentionally close an unpinned card when the target is no longer visible. This failure occurs before opening a report; it is not the earlier pinned-report bug.

Repair the fixture to perform and observe an actual reader scroll before the phone tap. Keep the existing assertions about the first and second taps, reporting, and the pinned report surviving later scrolling. Repeat under ordinary-suite load rather than adding a timeout or relaxing the assertion.
