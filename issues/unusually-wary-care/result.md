# Result

A participant removed while their request waits no longer takes the request
off the owner's card. The request stays with the owner, who can still let the
agent continue (Salli kaikki / Hyväksy yksitellen) or decline it.

## What changed

- `internal/daemon/membership_linux.go`: `saveMembership` no longer prunes a
  conversation entry whose last member was removed. The memberless entry is
  the marker that the conversation was shared, so `sharedState` keeps reading
  facts for it. It admits nobody (every guest check needs a member). It goes
  when the conversation is archived or deleted (`endMemberships`), or when a
  new conversation needs a place in a full record (`unsharedToEvict`, which
  drops only an entry that names nobody, has no line waiting to be written
  and whose native history reads with no request waiting, or whose history
  or working directory is gone; it reads the histories without holding the
  membership lock and the record side is rechecked under it). An invitation into a memberless entry whose history has moved
  takes the new working directory, since there is no sharing to carry over,
  instead of refusing with `conversation_moved`.
- `internal/daemon/turn_modes_linux.go`: a release or decline for someone the
  record no longer names takes their name from the waiting request in native
  history, so the Habitat line says the person's name rather than their
  account subject; the subject remains the fallback.
- Tests: `TestRemovedParticipantsRequestStillWaits` (daemon) and the browser
  case "a removed participant's waiting request stays with the owner, who can
  still decline it" in `web/tests/multiplayer.spec.ts`. The existing
  line-delivery test now expects the memberless entry to remain.

The browser side needed no change: it already reads facts at opening and keeps
reading them while a request waits.

## Decisions for later review

- **The request survives removal and stays actionable** (the issue left this
  open). Alternative: removal ends the request, with the card and ADR text
  saying so. Chosen because native history still has the request unsettled,
  the companion and release path already accept a release for someone removed
  since, and the take-back prototype round assumed this behaviour. Releasing
  starts a run in the owner's own mode on the owner's decision, so nothing is
  granted to the removed person.
- **The marker is the existing entry, not a new field.** Alternatives: an
  explicit `shared` flag in the record, or dropping the membership gate and
  reading facts for every conversation. Kept the record format unchanged and
  kept never-shared conversations out of the whole-branch read.
- **A memberless entry is kept until archive, deletion or capacity eviction**,
  even after its waiting requests are settled; it costs one branch read per
  owner opening of that conversation. A GET that rewrote the record to drop it
  was rejected.

## Review

Independent `/llm-review` (GPT-6 Astra as finder, Claude Fable as a focused
verifier) found three should-fix points in the first version, all in the
capacity eviction, all fixed: eviction ignored native waiting requests, it
read histories under the membership lock, and an entry whose workspace
directory was gone could never give way. Every authorization path was checked
and refuted. Two low residuals remain, both only at the 256-entry cap: a
history the listing omits through a transient open failure counts as gone,
and an entry evicted during an approve-each run loses its `release` fact.
