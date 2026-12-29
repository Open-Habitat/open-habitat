---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: in-progress
priority: high
provenance: other
provenance_detail: Observed during synthetic browser fault testing
source_ref: taskfleet:01mb0s3vks6bv6z0a0569bpvk2/unsent-question-answer-locked
originating_run: 01mb0s3vks6bv6z0a0569bpvk2
originating_run_kind: spinoff
---

# A question answer stays locked when its send never reaches the host

## Description

On a question page, write an answer and send it while its POSTs cannot reach the host. Restore the link. The server still has an open question and no receipt; the draft remains visible, but Send Answer stays disabled after checking the conversation. Reproduced on the v0.4.0 synthetic browser host after both the original and a same-ID repeat missed the server. The conversation’s main field still accepts typing, but its Send button is disabled too. A complete outage and a lost reply after admission recovered in the same trial; the lock followed failures on the send route alone, after the automatic replays were spent. The same recovery must make the whole conversation usable whether the original send came from the question page or the main field.

Expected: show uncertainty until the host can be checked; reconcile an admitted reply without duplicating it, or return the unchanged answer and attachments to an actionable draft when the command never reached the host. Recheck and reconnect should use the same path.

If a second tab answers the last question while the first tab's own answer is on its way, the late answer is correctly refused. The first tab must still expose its unsent draft and attachments, including after reload, so it can be copied or moved to the message field. The question closing is not proof that this tab's answer was accepted.
