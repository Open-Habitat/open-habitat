# CalDAV command: read and add events

`open-habitat agent calendar list` reads a period across the person's existing
CalDAV accounts. It asks for expanded occurrences, shows timed events in the
person's IANA time zone, keeps all-day start and exclusive end as dates, and
names any accounts or calendars it could not read. `show` reads a standalone
event or the stored master and exceptions, with their status, recurrence
properties and the current strong ETag when one is available. `create` adds a single event without guests. The generated
`personal-data` guide now points to the command rather than a curl recipe.
Existing accounts keep their current connection files; reconnecting is not
needed.

Creation derives the UID and resource name from a required key and uses
`If-None-Match: *`. After a lost reply, repeating the same account, calendar,
key and fields reads back the event rather than making a second one. If the
stored fields no longer match, the command refuses; it never replaces the
existing object. `--dry-run` reads and reports the plan without writing or
reserving anything. The command keeps curl's credentials in stdin, uses the
existing dial-time address check at the stored HTTPS origin, does not follow
redirects, and never forwards native error text or an HTTP error body.

## What was compared

- [`radiosilence/caldav-cli`](https://github.com/radiosilence/caldav-cli) (MIT)
  was closest: non-interactive JSON reads, server expansion with local fallback,
  time zone support and ETag-based changes. Its CLI uses a different auth
  store, has no creation key or dry run, and exposes attendee writes. Adopting
  it would still require new mutation and approval controls plus integration
  with the existing credential store, and would ship its additional Rust MCP,
  GraphQL and HTTP server stack.
- [`khal`](https://github.com/pimutils/khal) (MIT) plus `vdirsyncer`
  (BSD-3-Clause) uses a local calendar store and sync. A CLI edit is not an
  immediate, conditional CalDAV write. It adds a second copy of the person's
  agenda and two Python programs to maintain.
- [`plann`](https://github.com/PyCalendar/plann) (GPL-3.0) is a direct client
  using Python's `caldav` and `icalendar`. It would add its Python dependency
  stack and configuration, and the documented command does not offer a keyed
  check-before-replay write contract.
- [`emersion/go-webdav`](https://github.com/emersion/go-webdav) (MIT) has
  CalDAV queries and conditional PUT options. It uses a Go HTTP client and
  would replace the current pinned curl path or need a transport adapter.
  Its `FindCalendars` also returns on the first resource-property decoding
  failure. This slice keeps curl for a small set of DAV requests and uses
  [`emersion/go-ical`](https://github.com/emersion/go-ical) (MIT) for calendar
  parsing and encoding and [`tzatziki`](https://github.com/robinvdvleuten/tzatziki)
  (MIT) to serialize the system IANA time zone into the REPORT. Both use
  `rrule-go` (MIT). The provider expands recurrence via RFC 4791; no new
  recurrence or time zone engine is added.

## Proof and limits

- A synthetic TLS CalDAV server, reached through curl with pre-existing
  connection files, tests a time window spanning a daylight-saving change,
  an overridden occurrence with an original recurrence ID, all-day dates,
  and a floating item that would be missed in the server's UTC default. It
  covers partial calendar/account failures and a server ignoring expansion.
  It also checks no PUT on preview, recovery of an accepted PUT whose reply
  was lost, a raced create that receives a 412 without replacing the event,
  and cancellation or a later title and ETag change that refuse a replay.
- Astra reviewed the working code. Focused regressions confirm the resulting
  fixes for floating times, cancelled replays, recurrence details in `show`,
  and refusal to invent a timed event's end when its day/week duration would
  otherwise be treated as a fixed number of hours.
- Focused CLI and generated-guide tests check strict input, JSON help, and
  that the personal-data guide no longer names raw CalDAV requests. No live
  provider was contacted. The live-check script is in the run output only.
- This is the read-and-create slice, not the complete mutation surface. There
  is no update or delete yet, for either one occurrence or the whole series.
  Existing events and their unknown properties are never rewritten. Inviting
  other people is out: the old direct DAV route has no enforced approval
  prompt, and the guide does not offer a raw-request fallback.

## Decisions for later review

- Keep server expansion until a service we need is shown to refuse it. A
  provider that refuses or ignores it makes the list incomplete; the command
  does not invent an agenda. Some custom time zone definitions may also be
  unreadable in unexpanded `show`. Timed day/week durations without an
  explicit end are refused rather than reporting the wrong hour across a
  clock change. Revisit a maintained local expansion and
  time zone library only with a real interoperability case.
- Subsequent edits need an explicit occurrence/series target, preservation of
  unknown properties, and a strong ETag checked at the actual `PUT` or
  `DELETE`. Prove these together, including moved exceptions, rather than
  making an occurrence command that silently rewrites a whole series.
  Changing or removing events with attendees also needs the existing
  invitation decision to be respected; do not broaden the unguarded path.
- A replay key is for one deliberate create in the same CalDAV account and
  calendar. No durable host ledger is added. Reusing the key in another
  calendar, or after the original is removed, is not a replay guarantee.
