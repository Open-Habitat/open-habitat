---
created: 2026-12-24
updated: 2026-12-26
type: feature
reporter: jari
status: testing
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-24/handoff-questions
lane: conversation-owns-what-runs
lane_seq: 40
preparation: ready
---

# A conversation handoff carries the agent's open questions along

## Description

An agent can leave questions for the person above the message field, and work goes on while they wait. When the conversation is handed over, the questions stay with the archived one. The successor starts with none, and the person sees the question only if the old agent wrote it into the opening and the new agent asks it again, in new words and without the discussion behind it.

Expected: unanswered questions move with the handoff, as workers and wakes do, with their text, options and entry key, so that an answer given just before or after the switch reaches the successor once. The old conversation shows that they moved. If the switch fails, they stay where they were.

ADR 0052 lists the question as belonging to the conversation, but its handoff table does not say what happens to it.

## Comments

### 2026-12-24T20:27:16Z · @conductor

Seen on a pilot installation (v0.1.25): one unanswered question kept the source conversation open after a successful handoff. Its workers had moved and its only wake was still in the future, which alone does not hold a source back; the archive step refuses whenever a question is open. The successor had already asked the same question again, so the person archived the source by hand, and that cancelled its wake instead of moving it. When questions move, this refusal should no longer be needed for them. Read from the saved state and the code; the refusal itself is not logged.

### 2026-12-26T19:43:56Z · @conductor

Seen again on a pilot installation (v0.1.26), 26.12.2026: three questions were open when the person continued the handoff, so the source stayed and moved to Quiet, and the successor asked the same three again. The person archived the source by hand. The move of questions is on main and not in v0.1.26; the trial before the release repeats exactly this case.
