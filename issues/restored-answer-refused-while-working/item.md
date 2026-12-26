---
created: 2026-12-25
updated: 2026-12-26
type: bug
status: testing
priority: high
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01maqby1h5npwy81z7ckgeqb4t/restored-answer-refused-while-working
---

# An answer restored from the queue cannot be sent again while the agent works

Third trial of the v0.1.27 candidate, 25.12.2026 (`0f32409a4`). Not from its last fixes: by reading, the check is unchanged since v0.1.26.

A question is open and the agent works. The person chooses an answer, takes it back with the queue's *Restore to the field*, and presses Enter. The send is refused with 409 `reply_target_gone` and the text says that the message answered is no longer in the conversation, although the question is there and its card still shows the answer as given. 7 of 7, also 25 s later. The text stays in the field; Stop, or removing the quote, lets it go. Two restored answers work, since they carry their questions as text.

Likely cause: the restored answer still counts as pending for its question until Pi settles.

## Next action

An answer that was taken back no longer holds its question: the card offers the choices again, and the same or another answer can be sent. An answer that Pi may still deliver keeps holding it, so that nothing is answered twice.

## Acceptance Criteria

- [x] Choose, restore, send again while the agent works: the answer goes to the queue and arrives once.
- [x] After a restore the question's card does not say that it was answered.
