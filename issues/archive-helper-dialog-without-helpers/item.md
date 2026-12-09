---
created: 2026-12-04
updated: 2026-12-09
type: bug
reporter: jari
status: fixed
priority: normal
provenance: maintainer
lane: helper-archive
lane_seq: 1
preparation: ready
closed: 2026-12-09
---

# Archiving a conversation without helpers shows a confusing helper dialog when helper status cannot be read

## Description

## Description

Maintainer report (4.12.2026, test installation): archiving an ordinary conversation that has never had a helper opens the helper archive dialog with only

> Avustajien tilaa ei voitu lukea. Arkistointi ei yhdistä niiden työtä.
>
> Arkistointi ei yhdistä mitään. Kun palautat keskustelun, avustajat palaavat sen mukana käynnistämättä.

and Peruuta / Arkistoi. He did not understand what it was about. The conversation has no Taskfleet runs (`taskfleet run list --creator-session <id>` is empty), so there are no helpers to talk about. `web/src/text/helperArchive.ts` (`unavailable`, `rule`), `web/src/app/HelperArchiveFlow.tsx`, `web/src/components/HelperArchive.tsx`.

Two defects:
1. A failed helper-status read turns a plain archive into a helper dialog. A conversation with no helpers should archive the ordinary way; the read failing is the product's problem, not a question for the person. Find why the read failed (the same moment Habitat also reported it "could not read every Taskfleet record"), and fix that too if it is a product cause.
2. When the read genuinely fails for a conversation that may have helpers, the two sentences say the same thing twice in words a person cannot act on.

## Quick Test

Archive a conversation that has never had a helper, also while the helper-status read fails: it archives like any conversation, without the helper dialog.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
