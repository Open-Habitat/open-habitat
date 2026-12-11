# People on every multiplayer row (rail-wide members and presence), implemented

The owner's rail rows of all their shared conversations show faces, not only
the open one. Nothing is read per row and nothing polls.

## The fact

- **Snapshot** `agents[].people` (`contracts/v1/snapshot.schema.json`): for a
  conversation the owner shares, its members in invitation order, each with
  subject, display name, `state` (invited or joined), `here` and `typing`.
  Absent for a conversation nobody is invited to, an archived one, and while
  the multiplayer feature is off. Built in `internal/daemon/snapshot_linux.go`
  from the membership record and the in-memory presence by
  `railPeopleByAgent` (`membership_linux.go`), after the journal cursor like
  the snapshot's other per-agent facts.
- **Event** `members.changed` (`event.schema.json`): the conversation's whole
  member list after an invitation, join, role change, removal, or the end of
  its memberships (archive, workspace deletion: empty list). Presence rides
  the existing `presence.changed` event, which the owner's stream already
  carried for every conversation; the browser did not use it before.
- **Browser**: `app/railPeople.ts` seeds from the snapshot and applies the two
  events, then hands the list to the unchanged `publishRowPeople`. An event
  newer than the snapshot being applied is kept over it (compared by journal
  sequence in the same daemon life). `ConversationStore` is the one source;
  the open conversation's own source (`useRowPeopleOf`, polled reads) is
  removed so two sources cannot disagree or clear each other.

## What one person can learn about others

Only the owner's snapshot and event stream carry it (the daemon's trusted
socket, the gateway maps a session to its own Unix user). `members.changed` is
not in `guestPassKinds`, so a participant's stream drops it (test), and the
participant's state route lists only that one conversation's members and
presence, as before. No avatar URL is in the new fact. Invited people appear
to the owner who invited them, as in the owner's members route.

## A participant's own rows

Left as they were. Conversations shared with a person are not in the ordinary
rail (the "shared with you" list is a separate place), and the existing guest
state carries members and presence for the one open shared conversation only;
no rail-wide guest fact exists, and the brief asked for none.

## Verification

Under `umask 077`; logs in `/var/tmp/agent-scratch/people-*.log`.

- Go `./internal/daemon` (full package) and `./internal/gateway`: ok. New
  `rail_people_linux_test.go`: snapshot list, join/presence/typing, removal
  and archive empty the list as events, events validate against
  `event.schema.json`, `guestFrame` drops `members.changed`, feature off gives
  nothing.
- Contracts area: generation clean, host contracts valid.
- Web area in full: biome, tsc, 295 files / 2,525 tests passed, with
  `railPeople.test.ts` and a `ConversationStore` routing test.
- Browser `multiplayer.spec.ts` (6 tests, `OH_BROWSER_WORKERS=2`) passed. The
  `@rail-faces` spec now leaves the conversation (it is not open any more),
  sees the row keep Bob's face, and sees it turn to the writing mark when Bob
  types, then back to his initial. The whole browser suite was not run.

## Review

Independent `/llm-review` (finder gpt-6-astra: no findings; high-risk boundary,
so one false-negative probe to claude-fable-5-2: no path by which a
non-owner learns members or presence of a conversation they are not joined to,
or any `members.changed`). The probe noted one older residual that this change
does not touch: a person just removed can still receive one last
`presence.changed` frame of the conversation they were in, because the stream
is cancelled just before presence is dropped; it names who remains present
there and nothing else, so it was not filed. `/assess-findings` had nothing to
triage (no findings).

## Decisions for later review

- **Snapshot plus events, not a new route.** Alternative: a rail-wide GET read
  plus its own refresh rules. Why: the snapshot is already re-read on every
  reconnect and daemon restart, so recovery from missed events costs nothing
  new, and the rail already listens to the stream.
- **`members.changed` carries the whole list, not a diff**, and no role: the
  rail shows invited/joined only; a role change re-sends the same list.
- **Only the existing `presence.changed` for presence** rather than a second
  combined event; the browser merges the two by subject.
- **Presence of a person not in the record is never shown** (the browser
  names only listed members), so a stale presence entry cannot show a face for
  someone removed.
- **The open conversation's polled source was removed**, not kept as a second
  source. The owner's people band under the header still polls its own reads.
