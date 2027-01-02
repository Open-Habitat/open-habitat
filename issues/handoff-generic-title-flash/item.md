---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: in-progress
priority: normal
provenance: agent
source_ref: taskfleet:01mbarpgp9s3k4e3dvcnjkq8r6/generic-title-flash
originating_run: 01mbarpgp9s3k4e3dvcnjkq8r6
originating_run_kind: spinoff
---

# A fast continuation flashes the generic title before the offer's

## Description

Continuing in a new conversation can still show the generic title "Keskustelu" for a moment when the start is fast. The opening message is already on the page at that time, and the new conversation is not yet in the list, so nothing in the list is selected either.

Seen in the synthetic browser host at 1280 px with an ordinary, unheld start: 242 ms after the press the page had the opening and the title "Keskustelu", and at 335 ms the offer's title and the selected row came. One run of four showed it (1280 and 390 px, fast and held starts, one run each), so it is a race between the start reply and the list.

Expected: the offer's title from the first frame, as `handoff-opening-intermediate-states` says. The start reply already carries it (`opening.title`), but in `web/src/app/BrowserConversation.tsx` the header takes `title ?? handoff.opening?.title`, so a generic `title` would win; that is a reading of the code, not a trace.
