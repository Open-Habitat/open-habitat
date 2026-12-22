---
created: 2026-12-09
updated: 2026-12-22
type: improvement
reporter: jari
status: testing
priority: normal
provenance: maintainer
source_ref: chat:2026-12-09/archive-slow
lane: unlaned
preparation: pending
---

# Archiving and other rail actions are not snappy; research a consistent fast-response approach

## Description

Maintainer report (9.12.2026, a pilot installation): archiving the previous conversation was slow, "not snappy at all; it should be." The person clicked archive and waited before the interface reacted.

The maintainer asks for a research step: how could actions like this be made snappy across the whole interface, not only archiving? Survey where Habitat waits for the host (or for Pi) before showing the result of a person's action: archive, restore, rename, hide workspace, section moves (Nosta / Ei nyt), stopping a turn, opening a conversation, and similar. For each, say what the person sees and when, what the request actually waits on (daemon, native Pi session files, Taskfleet, Git), and measure where possible.

Then recommend a consistent approach: which actions can be applied optimistically with a rollback on refusal, which need a host-side speed fix, and what the shared mechanism should be (one client-side pending-action model, an acknowledgement contract in the API, or similar). Take earlier work into account: `archived-row-flashes-back` (an optimistic removal racing a stale read) and `quite-dead-stocking` (restore not holding under load) show the risks of optimism without a versioned truth.

## Quick Test

Archive a conversation from its row on a pilot installation with several conversations and a busy host: the row leaves immediately (under ~100 ms) and never comes back unless the host refuses, in which case it returns with a plain explanation.

## Resolution

Research is in [research.md](research.md). Immediate archive has landed. Immediate conversation rename has a [prototype round](../../design-system/prototypes/rounds/2026-12-21-nimi-heti-1/NOTES.md) awaiting Jari's choice; the host workspace cursor race and client restore delay are separate follow-up candidates. See [result.md](result.md) for trial notes. Follow-up selection is pending.

## Decisions

### 2026-12-21T20:23:14Z · @jari

Jari 21.12.2026: finish the research.

### 2026-12-22T12:44:35Z · @conductor

Jari 22.12.2026 on round nimi-heti-1: direction 3 Nimessä. Enter releases the name field at once; the new name stays in place, dimmed until confirmed, a clock mark if confirmation takes over 2 s, and a rejected name stays visible with a dashed underline and warning mark that opens the reason. Conductor defaults for later review: Undo as an icon in the same place; focus moves to the message field after Enter on desktop, not on phone. Next action: implement in production.
