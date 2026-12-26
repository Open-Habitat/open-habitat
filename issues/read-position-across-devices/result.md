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
