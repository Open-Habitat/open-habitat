---
created: 2026-12-02
updated: 2026-12-02
type: bug
reporter: jari
status: fixed
priority: normal
related: ['@agent-message-key-and-uncertain-follow-up']
preparation: ready
provenance: chat
lane: agent-messages-stopped
lane_seq: 1
closed: 2026-12-02
---

# agent message create to a stopped conversation fails with control_uncertain

## Description

Anonymized report from a production deployment (2.12.2026, v0.1.11), relayed by the maintainer from another agent's friction report.

Sending an agent message to another of the person's own conversations whose state is `stopped` fails every time with `{"error":{"code":"control_uncertain","message":"daemon refused personal operation; inspect input and native state; do not replay uncertain work"}}`, with both `--delivery follow-up` and `--delivery send`, each with a fresh key. The target conversation's history shows the message never arrived. A later attempt with another key got `message_not_admitted`, and so did a retry with that same key. Sending to the same conversation while it was `idle` worked.

Expected: per the agent guide, `follow-up` starts a turn when none runs (starting the stopped Pi as a wake does), or else the command gives a definite refusal that says the target is stopped. `control_uncertain` tells the caller not to retry although nothing was delivered, so the sender can neither tell whether it got through nor recover. Related: @agent-message-key-and-uncertain-follow-up (busy target, same uncertainty).

## Acceptance Criteria

- [x] A follow-up (and send) to a stopped conversation starts its Pi and delivers, or returns a definite, retryable refusal naming the reason; never `control_uncertain` for a message that was not admitted.
- [x] A same-key retry after an uncertain or refused attempt returns the original outcome.
- [x] Daemon test for a stopped target; the agent guide matches the behaviour.
