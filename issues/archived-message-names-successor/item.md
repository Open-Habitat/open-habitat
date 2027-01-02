---
created: 2027-01-02
updated: 2027-01-02
type: improvement
reporter: jari
status: testing
priority: normal
lane: unlaned
preparation: ready
---

# A message to a handed-over conversation is refused without naming where it went on

## Description

A conversation was handed over to a new one and archived. Another conversation's agent then sent it a message with `open-habitat agent message create --conversation <old>` and got `conversation_archived`, whose advice is to restore the old conversation. That is the wrong place: the work goes on in the successor. The sending agent had to guess the successor from the workspace and the latest activity. Seen on 0.8.0.

The link from a source to its successor is already stored. The refusal should use it.

## Acceptance Criteria

- [x] When an archived receiver was handed over, the refusal names the conversation where the work went on (its title and ID, the last one in a chain of handovers that is open) and gives the command that sends the message there. It does not advise restoring the old one.
- [x] Nothing is sent to the successor by itself: the sender sees that the receiver is another conversation and decides.
- [x] An archived conversation without a successor, or whose successor cannot be read or is archived too, keeps today's answer or says what is known.
- [x] `conversation show` of the old conversation tells the same.
