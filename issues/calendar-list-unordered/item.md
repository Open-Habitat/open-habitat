---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# Calendar events are listed in no order

## Description

Tried on a real account on 2027-01-01: `agent calendar list` gave the same occurrences as an independent tool, but in the order the server and its calendars happened to return them. An agent asked what is next has to sort them itself, and a long list that is cut may lose the nearest event. A calendar that the provider keeps in its bin after deletion is also worth checking: it still answered a direct request.

## Acceptance Criteria

- [x] Events come in order of start in the requested time zone, all-day events first on their day, with a stable order for equal starts, across calendars and accounts.
- [x] A deleted calendar that the provider keeps in its bin is not listed.
