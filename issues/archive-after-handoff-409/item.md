---
created: 2026-12-22
updated: 2026-12-22
type: bug
reporter: jari
status: open
priority: high
related: ['@handoff-continue-left-workers-and-source']
lane: handoff-continue-left-workers-and-source
preparation: ready
---

# Archiving a handed-off conversation by hand fails with an error

_Source: chat_

## Description

On a pilot installation (v0.1.23), after the person continued a Jatkumo handoff, the source conversation was not archived (expected on v0.1.23: the large-opening proof fix from `handoff-continue-left-workers-and-source` is not installed there yet). The person then archived the source by hand from the browser and got an error message. The daemon log shows `POST /api/v1/workspaces` answering 409 at that moment, followed by two 200 responses within a minute; afterwards the conversation is still live and not archived.

What the error said, and whether the 409 is the archive request refusing a stale observation of the conversation after the handoff, is not yet known.

## Expected

A handed-off source conversation can be archived by hand without an error. If an observation has gone stale, the browser refreshes it and retries, or tells the person in plain words what to do; it never leaves them with an unexplained error and an unarchived conversation.

## Acceptance Criteria

- [ ] Cause of the 409 established (which request, which check refused) and recorded.
- [ ] Archiving a handed-off source works first time, or recovers on its own from a stale observation.
- [ ] Browser regression: continue a handoff, archive the source by hand, no error, source archived.
