# Kierros 1: luettu toisella koneella (26.12.2026)

Valittu 26.12.2026: suunta 2, *Paikallaan*, ilman taittumista. Akseli: **mitä auki jäänyt ikkuna tekee, kun luit pidemmälle
muualla**.

- **1 · Siirtyy**: ikkuna on valmiiksi uusien alussa. Takaisin pääsee yhdellä painikkeella. *Suositus.*
- **2 · Paikallaan**: ikkuna pysyy, ja yksi painike kertoo, mihin asti luit muualla, ja vie uusiin.
- **3 · Taittuu**: muualla luettu on yksi rivi, ja uudet ovat heti sen alla.

Sama kaikissa: muualla luettu ei ole missään lukematta, väliin jäänyt pysyy
lukemattomana, käytössä oleva ikkuna ei hyppää, ja jos olit vierittänyt
takaisin vanhaan, ikkuna pysyy siinä (kierroksen 10.12. *Paikallaan*).

**Löytö:** nyt viesti kuittautuu sekunnissa, vaikka kukaan ei olisi koneella.
Yhteisenä se kadottaisi viestejä muiltakin koneilta, joten luetuksi tulo vaatii
ikkunan koskettamista viimeisen minuutin aikana tai sen jälkeen.

## Päätettävä

1. Suunta.
2. Saako ihmisen oma daemon tallentaa, mitä hän on lukenut (pieni tiedosto,
   `turn-marks.json`:n malli)? Ilman tätä mikään suunta ei toimi, ja siitä
   tehdään ADR ennen toteutusta.
3. Tuleeko ”palauta lukemattomaksi” mukaan heti? Suositus: kyllä.

## Missä

- Lähde ja perustelut: `design-system/prototypes/rounds/2026-12-26-luettu-toisella-koneella-1/`
  (`NOTES.md`: hinnat, host-tiedot, videon kutsut, mihin kukin ikkuna päätyy).
- Rakennus: `node design-system/prototypes/build-round.mjs rounds/2026-12-26-luettu-toisella-koneella-1`.
- Rakennettu sivu: `~/.local/state/oh-conductor/proto/read-position-1/offline.html`.

## Tarkistettu

`check-round.mjs` ja kierroksen oma `check-view.mjs` hiekkalaatikoidussa
kehyksessä Habitatin sisältökäytännöllä: kaikki suunnat, hetket ja vaiheet
leveyksillä 390, 760, 900 ja 1280, vaaleana ja tummana. Skripti tarkistaa, mihin
kukin ikkuna päätyy, ja lukee toisella ikkunalla käsin. Safaria ja oikeaa
puhelinta ei kokeiltu.

## Contract for the browser

Server half only (ADR 0054). Types and client functions are in
`web/src/app/readPositions.ts`; the wire schema is
`contracts/v1/read-position.schema.json`. Nothing else in the browser was
built yet.

- **Read:** `GET /api/v1/account/read-positions` returns
  `{schema_version: 1, positions: [{conversation_id, read_position}]}` (at
  most 512). A conversation or file with no record is absent, which reads as
  nothing chosen: `{rev: 0, put_back: 0}`, with no `checkpoint`,
  `seen` or `reply_seen`.
- **Write:** `PUT /api/v1/account/read-positions/<conversation>` (conversation
  UUID) takes the complete desired position:
  `{base_rev, base_put_back, reset?: true, checkpoint?, seen?, reply_seen?}`.
  `seen` is up to 200 `[row_key, through_key]` pairs in native order; keys
  match `^[A-Za-z0-9_-]{1,128}$`. Omitted fields mean not chosen. Body limit
  64 KiB.
- **Reply:** `{schema_version: 1, conversation_id, applied, read_position,
  event_cursor?}`. `applied: true` means the write became the stored position
  (or already equalled it); `applied: false` means `base_rev`/`base_put_back`
  was stale and `read_position` is the stored position. Stale is HTTP 200,
  not an error. Errors: `400 invalid_request` (shape, path, limit),
  `401 authentication_required`, `403` CSRF/peer refusal,
  `503 read_positions_unavailable` (unsafe/unreadable file or write failure).
- **Reset / put back:** only *Palauta lukemattomaksi* sends `reset: true`,
  which increments `put_back`. A window whose local `put_back` is older than
  the stored one drops its unsent forward reading and adopts the stored
  position.
- **Merging:** reading only moves forward. On `applied: false` with the same
  `put_back`, merge in history order (browser knows entry order) and retry with
  the stored `rev` and `put_back`. Do not merge forward reports after a
  put-back. The daemon never infers reading from time or scrolling; the
  browser reports only what a window used within the last minute (or at its
  next use) made read, coalesced to at most once every two seconds per window
  and sent on hide.
- **Other windows:** an accepted change publishes `read.changed` on the
  person's existing SSE stream, resource `{agent_id: "pi:<conversation>"}`,
  payload `{read_position}`. A new window loads the list. No snapshot field
  was added, so an older browser bundle still validates the snapshot; it
  ignores the new event kind and recovers on its next known event.
- **Baseline:** with nothing chosen, the browser's first look sets
  `checkpoint` to the current history tail and `reply_seen` to the current
  `last_reply.id` (all history already present counts read, matching today's
  first-visit behaviour), then writes that baseline. Do not treat a missing
  record as all history unread and do not migrate old per-device storage as a
  competing baseline.
- **Who sees it:** `GET` and `PUT` go to the signed-in caller's own daemon
  (account path), so in a shared conversation each person's reading stays in
  their own daemon; nobody sees another's. No conversation ownership check:
  the account record is the person's own, even for a conversation hosted by
  someone else's daemon.

Example write:

```json
{"base_rev": 3, "base_put_back": 0,
 "checkpoint": "entry_0007",
 "seen": [["row_a", "row_a_end"]],
 "reply_seen": "entry_0007"}
```

Example reply:

```json
{"schema_version": 1,
 "conversation_id": "2f1a7c3e-0d4b-4e5f-9a6b-7c8d9e0f1a2b",
 "applied": true,
 "read_position": {"rev": 4, "put_back": 0,
   "checkpoint": "entry_0007", "seen": [["row_a", "row_a_end"]],
   "reply_seen": "entry_0007"},
 "event_cursor": "ev1:6d1f8a2e-3c4b-4a5d-8e9f-0a1b2c3d4e5f:42"}
```

## What changed

Server half; the browser half is below.

- **Decision record:** `docs/decisions/adr-0054-read-position-across-devices.md`
  and its row in `docs/decisions/index.md`.
- **Contract:** `contracts/v1/read-position.schema.json`; `read.changed` added
  to `contracts/v1/event.schema.json`; examples and negative checks in
  `contracts/v1/examples/` and `scripts/validate-contracts.py`; generated
  Go/TS types refreshed.
- **Browser contract client:** `web/src/app/readPositions.ts` (`loadReadPositions`,
  `writeReadPosition`, types) and the `account.read_position` mutation class.
- **Daemon:** `internal/daemon/read_positions_linux.go` owns
  `~/.config/open-habitat/read-positions.json` (0600, atomic replace, 512
  conversations / 128 KiB, least recently written gives way), serves
  `GET /api/v1/account/read-positions` and
  `PUT /api/v1/account/read-positions/<conversation>`, enforces optimistic
  `rev`/`put_back` and publishes `read.changed` on the existing journal.
  Mounted in `internal/daemon/handoff_linux.go`.
- **Gateway:** `internal/gateway/read_positions_linux.go` relays only the
  session's own daemon with the same CSRF/origin/body checks as other personal
  account routes; mounted in `internal/gateway/server.go` (body cap 64 KiB,
  inside the existing proxy limit).
- Missing file/record or older schema reads as nothing chosen; unsafe or
  malformed file answers 503 and is never overwritten. Shared conversations
  need no special place: the account route reaches each reader's own daemon,
  so owner and participant each store their own reading and nobody sees
  another's.

## Proof

- `./scripts/test-focused.sh --area contracts` passes with the new schema,
  event condition, fixtures and negative checks.
- `GOFLAGS='-run=^TestReadPosition' ./scripts/test-focused.sh --area go
  --go-package ./internal/daemon` passes: forward merge/stale conflict,
  put-back generation rejecting a late report, idempotent no-write/no-event,
  list and separate homes, older/malformed/writable/symlink files, count and
  byte bounds, concurrent reports, and HTTP/body/key boundaries.
- `GOFLAGS='-run=^TestReadPositions' ./scripts/test-focused.sh --area go
  --go-package ./internal/gateway` passes: session/CSRF/origin and malformed
  path/body refusals without reaching the daemon.
- Mutation check: with the `base_put_back` comparison removed,
  `TestReadPositionsMergeForwardAndPutBack` failed on the late report after
  reset; restoring the guard made it pass.
- Event frames and replies are validated against `event.schema.json` and
  `read-position.schema.json` in the tests.
- `npm ci --prefix web`, `npm run typecheck --prefix web` and
  `npx biome check src/app/readPositions.ts src/app/mutations.ts` pass.

## Limits and what is not done

- Browser half is now wired (below). Old keys `nah:since-away:*` and
  `oh.replies.seen.*` remain readable once for the baseline but are no longer
  written; they are not deleted from existing browsers.
- No server-side write rate limiter: the contract requires the browser to
  coalesce to one report per two seconds per window and on hide, and the
  daemon writes nothing for an unchanged position. If a browser violates that,
  the daemon will still fsync each accepted change.
- No conversation existence check on PUT: the account record belongs to the
  caller's own daemon, which lets a participant store their reading for a
  conversation hosted elsewhere. Unknown or stale conversation ids stay until
  evicted by the ordinary bounds.
- The server half touched no browser spec; the browser half below adds its
  spec, screenshots and the full web suite proof.
- `web/src/app/readPositions.ts` has no dedicated browser or unit spec yet;
  it is type-checked and linted, and its wire shapes are covered by the Go
  contract tests.

## Decisions for later review

- **File and account route** (chosen: private JSON file in the person's own
  daemon; `GET/PUT /api/v1/account/read-positions[/<conversation>]`; alternative:
  conversation route in the owner's daemon) — keeps a participant's reading in
  their own daemon and adds no authority to the owner's; the owner cannot see
  it because the gateway maps the account route to the signed-in person.
- **Wire shape: complete position per write** (chosen: omit optional fields to
  clear; `base_rev`/`base_put_back` guard the replace; alternative: per-field
  patches) — one atomic record per conversation, and the browser merges with
  history order it alone knows. A stale write is HTTP 200 `applied:false` with
  the stored position, not an error.
- **`read.changed` event instead of a snapshot field** (chosen: new event kind
  carrying `read_position`, plus bounded list GET on load; alternative: add a
  field to each agent in the snapshot) — an older browser validates the closed
  snapshot schema and would reject an unknown field; it ignores the new event
  kind and recovers on its next known event, while the snapshot itself stays
  compatible. Trade-off: the older bundle sees a sequence gap and resnapshots
  after such an event until it reloads.
- **Baseline seeded by this browser's old state, not bulk migration**
  (chosen: a missing record means nothing chosen; the first record written
  for a conversation comes from this browser's old local state when it has
  any, otherwise from today's first-visit tail and last reply, and a server
  record always wins. A reply after the account's first baseline stays unread
  in a conversation without a record; loading the list writes nothing.
  Alternative: upload every device's old progress or blindly baseline the
  current state on first look.) — keeps what was unread in an old browser or
  a scheduled conversation unread while avoiding old positions resurfacing
  from a newer device; a blind tail baseline wipes overnight replies.
- **Counters and reset** (chosen: `rev` for merge conflicts and `put_back`
  for reset generation; alternative: server-side merge) — daemon does not need
  to read history; explicit reset increments `put_back` and older windows drop
  their unsent forward reading. Trade-off: a reset racing a forward write from
  the same `put_back` generation still resolves by `rev` CAS, so the browser
  must retry the reset or report the conflict.
- **Bounds** (chosen: 512 conversations, 128 KiB total, 200 seen rows, evict
  least recently written; `seen` > 200 rejected 400 so the browser folds the
  oldest gaps into `checkpoint` first; alternative: TTL or pruning on archive)
  — matches `turn-marks.json` and keeps the file bounded without scanning
  history. Trade-off: old conversations' positions are eventually evicted by
  activity, and archived ones stay until then.

## Review these first

1. `internal/daemon/read_positions_linux.go`: compare-and-swap and reset
   generation (`applyReadPosition`), eviction loop under byte pressure, and
   tolerant reading of missing/older files versus unsafe files.
2. `contracts/v1/read-position.schema.json` and the `read.changed` condition in
   `event.schema.json`: compatibility claim that no snapshot field was added,
   and whether `applied:false` at HTTP 200 with the stored position is
   acceptable to the browser worker.
3. `internal/gateway/read_positions_linux.go`: exact path/UUID/body checks and
   that participant calls always hit the caller's own daemon, not the owner's.

## Browser half

### What changed in the browser

- `web/src/app/conversationStore.ts` loads the bounded `GET` list once per
  identity, applies `read.changed` to every window (also without an open
  window), writes through the coalesced queue (at most one report per two
  seconds per window, flushed on hide with keepalive), merges stale forward
  reports with `rev` in history order and retries, drops a stale forward
  report after a `put_back` moved, and retries an explicit reset on a newer
  `rev`. The rail's reply mark is driven by `reply_seen`, not by the old
  per-browser reply storage.
- `web/src/app/readState.ts` holds the pure read-position operations: forward
  merge compacting gaps into `checkpoint`, 200-row fold, reset from a message,
  commutative merge, read-row coverage and reply lookup. `readBaseline.ts`
  reads the old `oh.replies.seen.*` and `nah:since-away:*` records once and
  keeps the account reply horizon; `windowUse.ts` records input on the page so
  a window counts as used from load (including a link pressed before the view
  mounted) and stays fresh for a minute.
- `web/src/app/useNewSinceAway.ts` now follows the shared position: the
  unread rows, divider and one floating button come from it. The button says
  where reading elsewhere ended and how many new rows remain, or that reading
  elsewhere reached the end, and goes to the first unread row or the end. A
  window left at its end remembers its own native end in `sessionStorage`
  (`nah:read-end:*`) so reopening there does not jump to an old divider; an
  untouched window reads nothing, and a put-back holds its rows until the next
  use. The latest assistant reply gets `reply_seen` after its row end has
  been on screen for a second in a used window, also when the history prefix
  already covered it.
- **Palauta lukemattomaksi** is the corner dot (`UnreadCorner.tsx`) on saved
  read assistant messages; it resets the shared position from that entry
  onward, increments `put_back` and clears the reply mark up to the previous
  reply. It is wired in both conversation views through the timeline prop.
- All new or changed copy is in Finnish, US/UK English, Japanese, Simplified
  Chinese and Traditional Chinese; Explain cards K36 and K37 are rewritten
  for the direction and K38 explains the put-back dot.
- `internal/daemon/conversation_linux.go` exposes `FixtureReadPositions` and
  `test/browser-host/main.go` mounts it so the synthetic host exercises the
  real daemon handler and journal, including `read.changed`.

### Proof for the browser half

- `web/src/app/readState.test.ts`: read-after-gap, commutative merge, tail
  compaction, 200-row fold, reset from a message and the reply mark before it.
- `web/tests/read-position.spec.ts` (host-backed synthetic Chromium, two
  browser contexts of one account):
  - an unused window reads nothing until its next use, while the active
    window does read;
  - a window open at an old place stays there after another device reads
    elsewhere, shows one button and reaches the end with one press;
  - old local read state keeps an already read conversation read and its
    baseline is written from that old state;
  - old local unread state stays unread on the first shared record;
  - put-back makes the target and newer messages unread in both windows and
    survives a reload.
- Regression cases updated and run: `conversation-return.spec.ts` (14),
  `reply-view-file.spec.ts` (9), `rail-unread.spec.ts` (1),
  `tall-reply-scroll.spec.ts` (2), and the three affected
  `browser-conversation.spec.ts` cases (expanded-output latest action and the
  two latest-pill unread cases). All pass in focused Playwright runs.
- `./scripts/test-focused.sh --area web` (whole web unit/component suite:
  345 files, 3041 tests) and `npm run typecheck --prefix web`,
  `npx biome check --error-on-warnings`, and
  `python3 scripts/generate-ui-reference.py --check` pass.
- Observed failures before the corresponding fixes: `rail-unread.spec.ts`
  stayed on `data-state="waiting"` until the window-use listener was installed
  at module load; `conversation-return.spec.ts` failed the end-of-window and
  last-write-on-hide cases until the window end marker and hide flush were
  added; the new `read-position.spec.ts` cases failed while the shared record
  and window-stay handling were being wired. Each passes after its fix.

### Limits and what is not done (browser half)

- Put-back is offered on saved assistant message corners, not on user,
  notice or automation rows; a reply whose entry is not in the loaded page
  cannot be targeted.
- A checkpoint key outside the loaded history page is treated as absent for
  row display and ordered by the commutative fallback during merge; no extra
  page is fetched to order unknown keys.
- The browser was exercised on the synthetic host only; no live installation
  or real multiple-device trial was done. Synthetic screenshots at 1440 and
  390 px in Finnish and English are under
  `~/.local/state/oh-conductor/shots/read-position-across-devices/`; the
  Explain-mode cards were not visually inspected in the lab in this worker.
- The independent review asked for by the issue is left to the conductor on
  the landed change; this worker read the diff adversarially below.

### Points a reviewer should look at first

1. `conversationStore.ts`: `sendReadWrite` / `reconcile` stale handling,
   baseline dropping when a server record appears, and the put-back
   generation rule.
2. `baselineFor` / `readBaseline.ts`: the old session progress and reply
   record read once, the account reply horizon, and the "server record always
   wins" ordering.
3. `useNewSinceAway.ts`: `effectiveBatch` counting and regroup owners, the
   window-end `nah:read-end` marker, the input freshness gate and the
   put-back hold.
4. `readState.ts`: `resetFrom` when checkpoint is before/inside/after the
   target, `mergePositions` ordering for unknown keys and `boundSeen` folding.
5. Schema registration for `read.changed` in `conversationEvents.ts`,
   `snapshot.ts` and `multiplayer.ts` (landed on main while this branch ran;
   the browser branch keeps no copy of those edits).

### Decisions for later review (browser half)

- **Browser-owned merge with optimistic pending writes.** Chosen: apply the
  desired position locally, keep one pending write per conversation based on
  the confirmed `rev`/`put_back`, merge on stale replies and on `read.changed`,
  and retry at most one report per two seconds (or immediately on hide/reset).
  Alternative: have the daemon merge or store per-window deltas. The daemon
  does not know history order; the browser does, and one pending desired
  position keeps two windows from undoing each other. Trade-off: stale
  checkpoints outside the loaded page have no order and use a commutative
  fallback.
- **Window end is window state in `sessionStorage`.** Chosen: keep the newest
  native entry this window reached at its end beside its reading place, so
  reopening at the end does not jump to an older shared divider. Alternative:
  store a per-window field on the daemon. The shared position is the person's,
  not a window's, and the server contract has no window identity. Trade-off:
  the marker is per-tab, like the existing place; a fresh tab with unread rows
  opens at the first unread row.
- **Window use tracked in the browser from page input.** Chosen: a
  module-level input listener records key/pointer/touch/wheel from load, and
  rows only report after a second in a window touched in the last minute.
  Alternative: ask `activeDevice.ts`'s daemon report or treat page load as use.
  The daemon already has an active-device channel for sound, but it omits
  input from before its hook mounts and would add server state to read
  decisions; the browser can decide locally whether a window was used.
- **Reply mark from the shared position, with a visible-row reply dwell.**
  Chosen: `reply_seen` advances when a reply row is read or its message end is
  on screen for a second in a used window; the rail reads `reply_seen`.
  Alternative: keep a browser-local reply map. One shared fact makes a phone
  glance clear the mark on the computer too, as the decision requires.
- **One button for read-elsewhere, separate live jump preserved.** Chosen:
  shared unread rows from the return batch plus new rows after read-elsewhere
  or put-back drive the divider/button; ordinary live new replies are not
  promoted into the return batch and keep the existing jump-latest control.
  Alternative: make every unread row use the shared button. The separation
  keeps the existing new-reply chip for a window the person is reading in
  place and avoids replacing its count/label; the shared button appears when
  another window's reading or a put-back changes the shared position.
- **Put-back holds its rows locally until the next use.** Chosen: a window
  that sees `put_back` increment holds the newly unread rows until a later
  input, so an open window does not re-read them immediately. Alternative:
  rely on the one-minute freshness alone. Freshness alone let an open window
  undo a put-back from another device.
