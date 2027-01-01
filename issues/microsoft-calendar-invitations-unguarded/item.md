---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: open
priority: normal
preparation: pending
lane: unlaned
---

# An agent can send Microsoft calendar invitations without asking

## Description

Found while planning the Zoom connection (2027-01-01, by reading the code). `Guarded` in `internal/msmcp/areas.go` names the Microsoft calls that need the person's approval and says that it holds those that reach another person at once. It has cancelling, forwarding and deleting a calendar event, but not `create-calendar-event` or `update-calendar-event`, which send invitations and notices when the event has attendees. Accepting and declining an invitation also answer the organiser. The agent's guide says that saving an event with attendees can send invitations, but nothing enforces it, and a worker without a person present can do it too.

ADR 0049 requires approval for these in the protected connection.

## Expected, proposed

Creating or changing an event that has other people in it asks the person, as sending mail does. An appointment of the person's own asks nothing. An event whose attendees cannot be known counts as having them.

## Acceptance Criteria

- [ ] Creating an event with attendees, or changing one that has or gets them, asks the person first, and is refused where nobody can be asked.
- [ ] Creating and changing the person's own appointment works without a question, also in a worker.
