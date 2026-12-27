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
  most 2000). A conversation or file with no record is absent, which reads as
  nothing chosen: `{rev: 0, put_back: 0}`, with no `generation`, `checkpoint`,
  `seen` or `reply_seen`.
- **Write:** `PUT /api/v1/account/read-positions/<conversation>` (conversation
  UUID) takes the complete desired position:
  `{base_rev, base_put_back, base_generation?, reset?: true, checkpoint?, seen?, reply_seen?}`.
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
  `~/.config/open-habitat/read-positions.json` (0600, atomic replace, 2000
  conversations / 1 MiB, least recently written gives way, each record tagged
  with a random `generation`), serves
  `GET /api/v1/account/read-positions` and
  `PUT /api/v1/account/read-positions/<conversation>`, enforces optimistic
  `rev`/`put_back`/`generation` and publishes `read.changed` on the existing journal.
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
- **Bounds** (chosen: 2000 conversations, 1 MiB total, 200 seen rows, evict
  least recently written; `seen` > 200 rejected 400 so the browser folds the
  oldest gaps into `checkpoint` first; alternative: TTL or pruning on archive)
  — later raised from 512/128 KiB by the independent review so an ordinary
  person does not meet the bound; the file stays bounded without scanning
  history. Trade-off: old conversations' positions are still eventually
  evicted by activity, and archived ones stay until then.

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
- A checkpoint key outside the loaded history page is unresolved reading:
  loaded rows stay unread until reading advances a valid boundary; no extra
  page is fetched automatically to find it. Merge still uses the commutative
  fallback for unknown keys.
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


## Independent review fixes (26.12.2026)

All eight findings of the review of commit `5cad20d2a` were confirmed from the
code and with failing tests before each fix. Three were blockers.

### What changed

- **Put-back during an in-flight read ack (finding 1).** `sendReadWrite` now
  binds each response to the pending operation that sent it, ignores a
  response for a replaced operation, and keeps a reset requested while a
  forward write was in flight instead of clearing `reset` and merging over it.
  Test: a forward acknowledgement arriving after `putBackRead` leaves the
  reset checkpoint and sends the reset against the returned counters. It
  failed before the fix (checkpoint became `a2` instead of `u1`).
- **Migration baseline from the old reply record (finding 2).**
  `baselineFor` seeds the missing record's checkpoint from the old seen reply
  when session progress is absent, and, when no read boundary is known, stops
  the baseline before entries newer than the account reply horizon instead of
  at the tail. Tests: old `reply_seen` only leaves newer rows unread, and a
  recordless conversation with replies after the horizon keeps them unread.
  Both failed before the fix (checkpoint was the tail).
- **Put-back hold from the press (finding 3).** `putBackRead` moves the local
  `put_back` counter immediately, so the open window establishes the hold
  before the reset PUT is acknowledged, and the latest-reply dwell respects
  the same hold as row reading. Unit test failed before the fix (`put_back`
  stayed `0`); the new browser test in `read-position.spec.ts` delays the
  reset PUT past the dwell, releases it, and verifies the row and reply mark
  stay unread without further input. It passes.
- **Opening a conversation marks its reply (finding 4).** `markSeen` no longer
  acknowledges the reply from `setVisible`; only the visible-message dwell
  path calls `noteReplyRead`. Store test failed before the fix (`reply_seen`
  changed from `a0` to `a2` on `setVisible`).
- **Unresolved checkpoint disables unread tracking (finding 5).** `unreadAfter`
  treats a defined checkpoint that is not on the loaded page as unresolved
  reading, returning all loaded rows until a valid boundary is established.
  Tests in `readState.test.ts` and `useNewSinceAway.test.ts` failed before the
  fix (empty unread set).
- **Eviction resets counters (finding 6).** Bounds are now 2000 conversations
  and 1 MiB, and each record has a random `generation` (with
  `base_generation` on writes). A record recreated after eviction gets a new
  generation; the server rejects writes based on the old one, and the browser
  adopts a recreated record and drops old unsent reading instead of merging it
  over a later put-back. Contract schema, examples, generated types and ADR
  0054 were amended. Go tests cover count and byte bounds and a recreated
  record refusing an old window even with matching counters; browser store
  tests failed before the fix (`gen_new` event ignored and old generation
  write retried). A write that itself creates the replacement record is not
  mistaken for another window's recreation, so newer local reading stays
  pending. Measured under the race detector: 2000 records with 5 seen
  pairs each (698 KB) took 52 ms to write, 282 ms to read and 397 ms for an
  apply that evicts one; 2000 with no seen pairs (360 KB) took 19 ms / 111 ms /
  178 ms. The 1 MiB byte bound still pulls the file back before it exceeds the
  readable size when records carry many seen pairs.
- **Missed read events after sleep/restart (finding 7).** Read positions reload
  on journal `reseed`, on stream reattachment/online, and pending writes are
  reconciled against the returned put-back before any forward retry. Tests
  failed before the fix (second list load did not happen) and now verify both
  the dropped forward work over a later put-back and the refreshed position.
- **Reply-only write conflict (finding 8).** A fallback merge without history
  entries now preserves the returned checkpoint and seen rows and merges only
  the reply acknowledgement; the dwell path passes `entries` so ordering
  evidence is used. Test failed before the fix (retry carried old checkpoint
  `a0` over stored `a2`).

### Proof

- Focused web unit/component suite (rerun after rebase):
  `./scripts/test-focused.sh --area web` passed (351 files, 3080 tests;
  includes biome check, typecheck and UI reference check). Added tests:
  `web/src/app/readPositionWrites.test.ts` (12 cases, verified focused; a
  later full-suite rerun hit one unrelated `FileViewer.test.tsx` timing
  failure that passed standalone), `readState.test.ts`,
  `useNewSinceAway.test.ts`, updated `conversationStore.test.tsx`.
- Contracts: `./scripts/test-focused.sh --area contracts` passed (150 schemas,
  generated contract clean).
- Go: `GOFLAGS='-run=^TestReadPosition' ./scripts/test-focused.sh --area go
  --go-package ./internal/daemon` passed under `-race` in about 20 s, including
  the new generation test and updated bounds tests.
- Browser: `read-position.spec.ts` (all 6 cases, including the new
  delayed-reset hold test) and `reply-view-file.spec.ts` (all 9 cases) passed
  in a focused Chromium run after rebase. In the focused `conversation-return.spec.ts`
  + `reply-view-file.spec.ts` run, 21 of 22 passed; the desktop `history left
  mid-way reopens at the same rows` case failed at the switcher's previous-row
  assertion, which this work does not touch (`SwitcherHost` timing under load);
  disclose as a focused-run failure. A retry of that single spec hit a busy
  browser-host port before running.

### Limits and what is not done

- No live installation or real multi-device trial was done; browser checks ran
  on the synthetic host. Screenshots from the earlier browser half remain
  under `~/.local/state/oh-conductor/shots/read-position-across-devices/`;
  none of these state/race repairs changes visible layout, so no new screenshots
  were taken.
- The read-position schema gained `generation` and `base_generation`; a
  schema-1 file from a build before the tag reads its records as the stable
  `legacy` generation and keeps that on the next write, with no migration
  rewrite. A record with a nonempty malformed generation is still rejected as
  malformed (503).
- Auto-fetching older pages to resolve a checkpoint outside the initial page
  is not added; rows stay conservatively unread until the person loads older
  history or reads forward.
- No external review was commissioned, as the brief directs; the conductor's
  independent review remains the acceptance gate.

### Decisions for later review (review fixes)

- **Large eviction bound plus generation.** Chosen: 2000 conversations and
  1 MiB, with a random `generation` in each record and `base_generation` on
  writes. Alternative: stop evicting at all, or keep a per-window identity on
  the daemon. The larger bound keeps an ordinary person below it while staying
  bounded, and the generation makes recreation distinguishable without server-
  side window state. Trade-off: a worst-case record with 200 seen rows is
  large, so byte pressure still evicts oldest records; the contract carries one
  more identifier.
- **Uncertain reading stays unread.** Chosen for missing checkpoints and
  migration boundaries: preserve unread rows rather than infer read from an
  unresolved boundary. Alternative: treat unresolved as read or fetch history
  pages automatically. This follows the conductor's direction that uncertainty
  keeps messages unread.
- **Optimistic `put_back` counter locally.** Chosen: increment the local
  counter at `putBackRead` so the hold begins at the press; the server's
  acknowledged counter reconciles it. Alternative: a separate local hold signal
  in store metadata. The optimistic counter reuses the existing position
  identity and the hook's put-back effect. Trade-off: a coalesced reset before
  sending can briefly show a higher local `put_back` until the acknowledgement
  corrects it.

### Points a reviewer should look at first (review fixes)

1. `conversationStore.ts`: response binding and generation checks in
   `sendReadWrite`, reload reconciliation in `loadSharedReadPositions` and
   `reseed`, optimistic `put_back` in `putBackRead`, and `mergeForward` for
   reply-only conflicts.
2. `internal/daemon/read_positions_linux.go`: generation creation and
   validation, `base_generation` compare, and the 2000 / 1 MiB eviction loop;
   `contracts/v1/read-position.schema.json` and ADR 0054.
3. `useNewSinceAway.ts` + `readState.ts`: hold applied to both row and reply
   dwell, and conservative unread rows for an unresolved checkpoint.
4. `baselineFor`: old reply-only checkpoint seeding and the horizon cut.

## Second review fixes (findings 1, 5, 3, 4, 2, 6)

Reviewed commit `9b21dfa01`. All six findings were reproduced and repaired in
the requested order, each as its own commit. Each new or changed test was run
against the unfixed code first and failed, then passed with the fix.

### What changed

- **1 — pre-generation records read as `legacy`.** `readReadPositions` treats
  a schema-1 record with an empty `generation` as the stable `"legacy"`
  lifetime and keeps it on the next write, with no migration rewrite.
  `TestReadPositionsPreGenerationRecordsReadAsLegacy` failed first with
  `503 read_positions_unavailable`, then passed; malformed nonempty
  generations still return 503.
- **5 — second put-back survives the first reset's SSE event.**
  `conversationStore.ts` records the expected `rev`/`put_back` of the sent
  reset; its matching SSE acknowledgement rebases a newer pending reset
  instead of deleting it. A competing reset still discards the pending reset.
  The new cases in `readPositionWrites.test.ts` failed first (checkpoint
  reverted to `a1`, only one PUT) and passed after.
- **3 — new all-unread conversation keeps its opening batch.**
  `useNewSinceAway.ts` records whether this visit actually opened with no
  rows instead of inferring it from a missing checkpoint. New
  `useNewSinceAway.opening.test.ts` failed first (`first` was `undefined`) and
  passed after; a populated all-unread conversation gets its opening divider
  and navigation.
- **4 — reading an AI-rule refusal clears its reply mark.** `messageEntry`
  recognizes a typed `ai_rule` refusal and the rendered refusal row carries
  `data-reply-entry`, serving both read-progress and reply-only dwell paths.
  `readState.test.ts` and `HistoryView.test.tsx` new cases failed first
  (`lastReadReply` was `undefined`; marker was `null`) and passed after.
- **2 — full bounded read-position list loads in the browser.**
  `loadReadPositions` raises its bounded response limit from 160 KiB to 2 MiB
  for the 2,000-record list and envelope. `readPositions.test.ts` failed first
  with `Error: invalid` on a 900-record list and passed after.
- **6 — ordinary activation respects the write throttle.**
  `activateReadPosition` uses `scheduleReadWrite(id)` instead of immediate
  flushing; explicit put-back and hide remain immediate paths. The new case in
  `readPositionWrites.test.ts` failed first with two writes called immediately
  and passed after, with the second write arriving after the two-second timer.

### Proof

- Go: `GOFLAGS='-run=^TestReadPosition' ./scripts/test-focused.sh --area go
  --go-package ./internal/daemon` passed under the race detector (~22 s).
- Individual web test files passed: `readPositionWrites.test.ts` (15),
  `useNewSinceAway.opening.test.ts` (1), `readState.test.ts` +
  `HistoryView.test.tsx` (57), `readPositions.test.ts` (1).
- Browser `read-position.spec.ts` (all 6 cases, 2 workers) passed.
- Full focused web suite after rebase (`./scripts/test-focused.sh --area web`,
  4 workers) ran check, typecheck and all 354 files / 3,098 tests: passed.
  Earlier pre-rebase runs under load had unrelated timing failures
  (`SpinoffConversation.test.tsx`, `BrowserEditor.test.tsx`,
  `finnishScan.test.ts`), which passed together standalone; none touched this
  work.
- UI reference regenerated with `python3 scripts/generate-ui-reference.py`.

### Limits and what is not done

- No live multi-device trial; the conductor's independent review of the
  landed change remains the acceptance gate, and the issue's feature
  acceptance criteria remain unticked here.
- Pre-generation records keep generation `legacy` until recreated rather than
  receiving a new random lifetime on the first write; eviction and recreation
  still assigns a new random generation.
- Auto-fetching older pages for a checkpoint outside the loaded page remains
  untouched from the first round.

### Decisions for later review (second review fixes)

- **1 — `legacy` as a stable generation.** Chosen: read an empty generation
  as the valid id `"legacy"` and preserve it on the next write, with no
  rewrite on GET. Alternative: assign a fresh random generation during the
  next write. This follows the brief's "legacy or given one at the next
  write" and avoids a write on read; the trade-off is that all pre-generation
  records share the same generation string, though comparison is per
  conversation and a recreated record still gets a random one.
- **5 — reset acknowledgement by expected counters.** Chosen: store the sent
  reset's expected resulting counters (`rev+1`, `put_back+1`, and known
  generation) and treat a matching event as that operation's
  acknowledgement; a newer local reset is rebased, a non-matching reset still
  discards. Alternative: keep every pending reset until its HTTP reply.
  Matching the exact expected result distinguishes our acknowledgement from a
  competing reset without adding server-side operation ids.
- **3 — remember an actually empty opening.** Chosen: a per-scope ref records
  that the visit opened with no rows; a populated conversation without a
  checkpoint is all unread. Alternative: add a flag to the stored position or
  use `read_end`; the visit is window state, so it belongs in the hook.
- **4 — typed refusal recognition.** Chosen: treat entries carrying `ai_rule`
  as replies and mark only the rendered typed refusal row. Alternative: treat
  every kind-unknown extension row as a reply, which would clear reply marks
  on unrelated extension lines. Entries without a typed cause still render
  their fallback and are not claimed as replies.
- **2 — 2 MiB browser response bound.** Chosen: `2 << 20` covers the 1 MiB
  daemon file plus envelope and conversation ids while remaining bounded.
  Alternative: stream or paginate the list; the contract's single bounded
  list stays simpler.
- **6 — throttle only by explicit path.** Chosen: activation calls the
  ordinary `scheduleReadWrite(id)`; put-back and hide keep immediate sends.
  Alternative: drop the throttle entirely or keep immediate activation. This
  preserves the two-second coalescing contract while still flushing baselines
  as soon as there is no recent write.

### Points a reviewer should look at first (second review fixes)

1. `internal/daemon/read_positions_linux.go` legacy normalization and that a
   malformed nonempty generation still fails closed.
2. `web/src/app/conversationStore.ts` `sentReset` matching, rebasing of a
   newer local reset in `receiveReadChanged`, and the non-immediate
   `activateReadPosition`.
3. `web/src/app/useNewSinceAway.ts` `openedEmpty` lifetime across scope and
   visibility changes.
4. `web/src/app/readState.ts` + `HistoryView.tsx` refusal reply recognition
   and marker placement.
5. `web/src/app/readPositions.ts` 2 MiB cap against the daemon's actual
   maximum serialized list.

## Rail mark in the synthetic lab

Both light and dark failed on the original spec: `waiting` stayed `waiting`
after opening the conversation. The routed snapshot invented a reply ID for
which the native history had no DOM row. With the visible-reply contract,
that mark cannot be cleared just by opening the conversation. A snapshot
without a reply ID also fails validation; the lab's seeded row, not an
optional unmodified snapshot fact, supplies the ID.

The fixture still supplies the newer timestamp and running service, but it
now names a finished reply that exists in the seeded history. The journey
opens the rail row, proves that reply is in the viewport without scrolling,
and requires the mark to become `read` within two seconds with its process
arc still there. All four `lab-rail-background-door.spec.ts` cases passed
with that fixture (light, dark, reduced motion and no experimental choice).

### Decisions for later review

- **Keep the dwell behavior.** Align the fixture's reply ID with native
  history rather than acknowledge on rail click. A click may leave the
  latest reply off screen; only a reply that has been in view counts.
- **Self-review of the fixture and timing assertion only.** Check that the
  snapshot key and displayed reply match and that the two-second assertion
  starts when the reply is actually visible. No production read-position
  change and no claim of independent review or live-device acceptance.

## Release browser journeys after the read-position change

Three cases were red on `e913efa76` and each failed three times in isolation
with tracing enabled. In the Latest-action case, Shift used the window but
never brought the prompt above the long reply into view. The rail journey
opened the conversation at the unread divider and showed the beginning, not
the end, of the latest reply. The controlled-return case compared the first
list item, which can be a new divider rather than a message; the trace still
showed the same native message at the same place.

The corrected Latest-action case, four return/reading cases (including
phone and writing without reading), and the rail journey all passed in
focused runs. The combined run on `4b2450ec3` then caught a fractional clip
of the grouped turn: the unread flag cleared, but the outer row's viewport
ratio was 0.99888. Centering the actual final bubble keeps the full-visibility
assertion and both rail assertions; that focused case passed.

### Opening the writing-is-not-reading fixture

The original case failed 7/20 with the pre-gate seed on `ca3021dde`, all
before typing. The held pre-gate comparison found the old document re-saved
its end after the fixture's cleanup: 3/24 opened at the tail, versus 0/24
when the same marker was cleared on new-document init.

The local replay with init cleanup also exposed a separate fixture race:
its checkpoint PUT returned 200 with `applied: false` after a dwell write
changed the revision. The test now leaves the conversation before seeding
and verifies that the checkpoint was applied. With both setup changes, the
exact-seed local check passed 3/3. Neither viewport nor unread-count
assertion changed.

**Decision for later review:** seed from outside the reading view and clear
only the per-window reading-end marker in the replacement document. In-app
reads and their compare-and-swap behavior are not changed to force a setup
write; the fixture instead proves the starting position it asserts from.

### Decisions for later review

- **Read the fixture as a person would.** Bring both native rows into view
  before isolating the Latest action; in the rail journey, bring the actual
  reply into view in the foreground tab before requiring the read mark to
  clear in both tabs. Alternative: acknowledge on opening the conversation;
  that would read replies that are still off screen.
- **Measure the existing reading-place contract by native row key.** Keep
  the offset tolerance and exclude synthetic dividers from the probe. Using
  the first visible list item's text treated a new divider as a jump.
- **Self-review of the three changed browser probes.** Review the viewport
  and foreground assumptions and the unchanged offset tolerance first. No
  production change, longer timeout, retry, or independent acceptance.

### Saved opening while loading older pages

The staged return failed three times in isolation on `ca3021dde`. A
geometry trace showed the original native anchor still at 77.125 px
against the saved 77 px; the newly paged rows above it changed which row was
first in view. A diagnostic copy checking the original key at the same
offset passed three times with both intermediate-tail assertions intact.

**Decision for later review:** check that the original row stays visible at
its saved offset even when new rows appear above it. Do not equate holding
that place with keeping it the first visible row.
