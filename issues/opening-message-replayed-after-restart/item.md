---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Reported during a release trial
source_ref: taskfleet:01matg9nnk8sa6ydfch33hmwq1/opening-message-replayed-after-restart
originating_run: 01matg9nnk8sa6ydfch33hmwq1
originating_run_kind: spinoff
---

# A daemon restart can retry an opening prompt Pi already received

During a new conversation’s opening turn, Pi can receive the prompt before native history can prove it. A planned daemon stop can put the prompt back in the automatic queue; a hard kill can mislabel it as certainly undelivered. A timed-out stop can also settle a prompt from a Pi it has not proven is gone. These daemon cases need only one HTTP request. The trial that prompted the investigation recorded two requests because its own interception harness sent the second one.

## Acceptance criteria

- [x] A held prompt not yet written to Pi can go on after a planned stop.
- [x] A prompt that may have reached Pi without a definitive native record waits for the person, with its text intact.
- [x] A prompt saved by Pi during shutdown is recognized after Pi is gone; a timed-out stop leaves the write for recovery.
- [x] An independent review checks the daemon behavior.
- [ ] A live trial confirms the daemon behavior.
