---
created: 2026-12-22
updated: 2026-12-22
type: bug
reporter: jari
status: testing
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

- [x] Cause of the 409 narrowed to a specific request and reproduced check; the pilot log's limits are recorded below.
- [x] Archiving a handed-off source works when the attempt has settled; a stale observation refreshes the list and explains how to retry.
- [x] Browser regression: continue a handoff, archive the source by hand, no error, source archived.

## Comments

### 2026-12-22T17:38:54Z · @worker

On a pilot installation the 409 coincided with the browser's `conversation_archive` action on `POST /api/v1/workspaces`, about 34 seconds after Continue returned. The durable claim names a successor but the source has no archive annotation. Pi had saved the matching opening, preceded by a 132 KB provider system record. In v0.1.23 that pushes the opening beyond the 128 KiB proof window, leaving the attempt pending for up to 45 seconds. With a valid archive observation the daemon reproduces the refusal at the manual-archive check for a still-starting handoff (`writer_conflict` in v0.1.23), not at the observation check. The pilot log records only the route and status, not the response code, so that last distinction comes from the state, timing and focused reproduction rather than the log alone.

Main already reads past that provider record. The source is then archived automatically if eligible; if it is deliberately kept open, it can be archived by hand after the handoff settles. The archive fence stays in place while the handoff may still move scheduled wakes. The browser now distinguishes that temporary hold from a stale observation; on stale state it refreshes and lets the person retry explicitly, without replaying the write. No pilot conversation was changed.
