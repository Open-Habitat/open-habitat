# CalDAV calendar changes and deletions

`open-habitat agent calendar update` and `delete` use the strong `version`
from `show` as `If-Match` on the actual write. They refuse a stale version;
`--dry-run` reads and validates the plan without writing. After a lost reply
an update checks the saved resource against the intended one, and a delete
checks whether the resource is gone. If the read cannot settle it, the
result is unknown. The command never blindly repeats a write. Creation
still uses its key and `If-None-Match: *` rather than overwriting an event.

For a repeating event the agent must choose `--occurrence` with the original
recurrence ID, or `--series`. Moving an occurrence keeps its original ID.
Creating its override copies the master, including its alarms and extension
properties; removing an occurrence excludes the original slot without
removing the series. A series update changes the supplied fields, including
on existing exceptions. The generated guide uses these commands instead of
raw DAV requests. No connection migration is needed.

## Provider checks

- **iCloud:** Apple's [Calendar documentation](https://support.apple.com/en-mide/guide/calendar/icl4308d6701/mac)
  covers the client, not hosted REPORT behavior. [Direct probes](https://github.com/python-caldav/caldav/issues/730)
  found no usable expansion; [another client observed](https://github.com/chrischall/apple-icloud-mcp/blob/main/docs/APPLE-API.md)
  conversion of expanded all-day dates to UTC times. A [moved-instance probe](https://github.com/python-caldav/caldav/issues/784)
  also found the hosted time filter can omit moved events. The command reads
  original objects without that filter and expands them locally for iCloud.
- **Nextcloud:** Its [CalDAV backend](https://github.com/nextcloud/server/blob/master/apps/dav/lib/CalDAV/CalDavBackend.php)
  uses [SabreDAV's `calendarQueryReport` implementation](https://github.com/sabre-io/dav/blob/master/lib/CalDAV/Plugin.php),
  which implements `expand`. A [reported Nextcloud result](https://github.com/nextcloud/server/issues/54095)
  returned unexpanded recurrence data. The command detects that shape and
  retries the read without `expand`.
- **Fastmail:** Its [service documentation](https://www.fastmail.com/help/articles/1500000278342/)
  lists CalDAV support, and Fastmail [names Cyrus as its calendar backend](https://www.fastmail.com/company/open-source/).
  The [Cyrus implementation](https://github.com/cyrusimap/cyrus-imapd/blob/master/imap/http_caldav.c)
  implements CalDAV `expand`. This is implementation evidence, not a live
  verification of the deployed version.
- **Google:** The [developer guide](https://developers.google.com/workspace/calendar/caldav/v2/guide)
  lists supported CalDAV REPORTs but does not specify `expand` separately.
  A [client maintainer reports incomplete expansion behavior](https://github.com/python-caldav/caldav/issues/86).
  Google requires OAuth, so the existing app-password CalDAV connection is
  not a Google connection. This work does not add a Google OAuth route.

Expansion uses the maintained Go `iCalendar` library, not a second store
or a new recurrence engine. If neither server expansion nor local recovery
can produce the calendar's events, `list` marks the agenda incomplete and
names the affected calendar. iCloud's original-object query remains subject
to the same response size and deadline limits. No live provider was used in
this run.

## Proof and limits

- A synthetic TLS CalDAV server exercises both successful and refused or
  ignored server expansion, a moved override, a daylight-saving transition,
  all-day and floating dates, and incomplete results when recovery fails.
- The same curl path in a second stand-in checks preview without writes,
  conversion of an occurrence to an exception without losing unknown data,
  deletion by original ID, the series boundary, a stale version before and
  during a write, and lost update and delete replies. It also checks that a
  later competing edit is not evidence that the planned update succeeded.
- Astra's review led to two regressions: malformed properties now block a
  rewrite instead of being dropped, and a series edit refuses to change
  durations when an explicit `RDATE` period would keep its old end.
- Focused CLI and generated-guide checks cover strict inputs and help. The
  run output contains `calendar-live-check.sh`; without arguments naming a
  test account and calendar path it makes no writes. With them it creates,
  replays, previews, changes and removes only its own test event.
- Complex whole-series time changes that would change recurrence meaning or
  detach exceptions are refused. Per-occurrence changes and local expansion
  refuse `RANGE=THISANDFUTURE` rather than treat it as a single exception.
  This is not a general recurrence-rule editor and `create` creates a single
  event. Provider rewrites can make an ambiguous PUT unverifiable.

## Decisions for later review

- CalDAV has no enforced approval prompt. An event with guests or other
  scheduling properties is refused by default. `--allow-notices` is explicit
  and the guide says to use it only after the person asks for that exact
  invitation, edit, or deletion. It is not approval infrastructure or a
  bypass of provider permissions. Standalone creation can include guests
  with that flag; the connected account is the organizer. Provider delivery
  of invitations or cancellations is not asserted by command success.
- Conditional writes rely on the provider honoring strong `If-Match`.
  There is no local write ledger. A missing strong version, conflicting edit,
  or ambiguous outcome is not permission to force a write.
