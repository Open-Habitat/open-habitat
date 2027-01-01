# Calendar list ordering and deleted calendars

`agent calendar list` now returns event rows sorted by start in the requested
time zone. All-day rows sort first on their day, and equal starts use a stable
order across accounts, calendars, event paths, recurrence IDs and UIDs.

Calendar discovery also drops resource types marked as deleted or trash, so a
calendar the provider keeps in its bin after deletion is not listed or queried.
The list help text and `CHANGELOG.md` describe the ordering and deleted-calendar
behaviour.

## Proof

- `TestCalendar` in `./internal/daemon/integrations` passed. It covers the DAV
  list across expansion fallbacks, the all-day/timed order on the same day,
  equal-start tie-breaking across accounts and calendars, timezone offsets, and
  deleted calendars carrying Nextcloud (`deleted-calendar`) and CalDAV (`trash`)
  resource-type markers.
- No live account was used.

## Limits

- Provider discovery is checked with synthetic DAV responses, not a live
  deletion on a provider. The 5000-event result cap still applies while reading
  a period, before the final sort.
