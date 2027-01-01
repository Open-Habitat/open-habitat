---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: testing
priority: normal
related: ['@integrations-unification']
provenance: agent
source_ref: connections-migration-20270101/caldav-calendar-command
lane: unlaned
preparation: ready
---

# A command for CalDAV calendars instead of hand-written requests

## Description

With a CalDAV connection every agent writes the calendar query and the event file by hand and sends them with curl. Reading works: on two real calendars it gave the same events as a purpose-made tool, recurring ones expanded (0.6.0, 2027-01-01). But each agent has to get time zones, recurrence, escaping and versions right again, and a write repeated after a lost reply can make a second event.

A command should list, show, create, change and delete events, with a trial run that writes nothing, a key that makes a repeat safe, and a version check so that a later change by somebody else is not overwritten. Approval rules for inviting other people stay as they are.

## Acceptance Criteria

- [x] An agent lists a period across the connected calendars, recurring events expanded in the person's time zone.
- [x] Creating the same event again with its key changes nothing.
- [x] Changing or deleting one occurrence or a whole series is an explicit choice, and an event changed meanwhile is not overwritten.
- [x] The agent's guide uses the command instead of raw requests.

Ready for testing with a disposable calendar; see [result.md](result.md).

## Comments

### 2027-01-01T21:23:22Z · @conductor

Tried on a real CalDAV account (Nextcloud), 2027-01-01: a two-week list gave the same occurrences as an independent tool, all calendars complete, in under two seconds. Create, replay with the same key, update, delete and the previews passed in a disposable calendar. Order: calendar-list-unordered.
