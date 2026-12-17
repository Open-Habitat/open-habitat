# Round 1: sharing within the server

Design note: [design.md](design.md). Prototype round:
`design-system/prototypes/rounds/2026-12-17-sisainen-jako-7ma4hd/`, built with
`node design-system/prototypes/build-round.mjs rounds/2026-12-17-sisainen-jako-7ma4hd`
into `design-system/prototypes/dist/2026-12-17-sisainen-jako-7ma4hd/offline.html`
(untracked). `check-round` passes: 180 captures, three directions, light and
dark, 1440 and 390 px, with each direction's click list ending in high
contrast.

**Axis:** where a share is made and where it is received. Each direction
walks the whole journey in four steps from the lab bar: the owner shares,
the recipient opens, the owner sees who has it and withdraws, the
administrator's list and site setting.

| Direction | Decides | Cost |
| --- | --- | --- |
| 1 Taso | Sharing is the card's level control, where publishing already sits. Recipients find shares in Tuotokset › Jaettu sinulle and can approve or request changes on that version. | Smallest new surface; the response is modest. |
| 2 Lähetys | Sharing is sending with a cover note and an optional approval request; recipients get a Saapuneet inbox. | A second inbox beside conversations and a new message kind. |
| 3 Kirjanpito | Sharing is managed on the Tuotokset page, people-first; view-only. | Clearest who-has-what, but sharing is a page away from the item, and approval happens elsewhere. |

**Recommendation:** direction 1 (Taso), with direction 2's "request
approval" wording on the response bar, and direction 3's people view as a
later tab of Tuotokset if owners ask for it.

**Questions for Jari** (each with a recommendation in design.md):
authority (gateway keeps the grant list and responses, an ADR 0032
amendment); responses or view-only; read receipts; no default expiry for
internal shares; a three-value site setting independent of public links;
which direction.

# Round 2: Taso on the production components

Round `design-system/prototypes/rounds/2026-12-17-sisainen-jako-2-cdgyfq/`,
built with
`node design-system/prototypes/build-round.mjs rounds/2026-12-17-sisainen-jako-2-cdgyfq`
into `design-system/prototypes/dist/2026-12-17-sisainen-jako-2-cdgyfq/offline.html`
(untracked). `check-round` passes: 184 captures, three riffs, light and
dark, 1440 and 390 px, each click list ending in or passing through high
contrast.

The shell, rail, conversation, offer cards (OfferCard and OfferActions),
panel (ViewSplit, ViewHeader), Tuotokset page markup and the Kutsu list are
production; only the level control, the response and the view content are
the round's own. The lab bar walks Aino sharing, Matti opening and
responding, and Aino following up.

**Axis:** where the share lives on the real card and panel.

| Riff | Decides | Cost |
| --- | --- | --- |
| 1 Valikko | The globe's place opens a level menu; people are added one press at a time from the Kutsu list; who has it and their responses sit under the levels in the same menu. Recipient answers from a Vastaa menu in the header. | On desktop the control is under the pointer only, so the card's state is a small glyph; following up takes a press. |
| 2 Rivillä | The level is words on the facts line ("Matti, Sanna ▾"), people are ticked and shared at once, and each person's state and response is a line on the card. Recipient's Hyväksyn / Pyydän muutoksia are visible in the header. | The busiest card; a long people list wraps on a phone. |
| 3 Otsake | The card shows the level only; sharing is a sheet under the open panel's header with the production Segmented, the people list inline, and responses. Recipient answers in a bar at the panel's foot. | Sharing always opens the item; on a phone the sheet and the answer bar take much of the screen. |

**Recommendation:** 1 Valikko, because the level then behaves exactly like
publishing does today (same place, same popover idiom, nothing new on a
quiet card), with riff 2's response buttons visible in the recipient's
header instead of behind Vastaa, since approving is the reason the
recipient came.

**Questions for Jari:** which riff; whether the recipient's answer should
be visible at once (riff 2) or behind one press (riff 1); and whether
people are added one at a time as in Kutsu or ticked and shared together.
The open decisions from round 1 (authority, responses, read receipts,
expiry, site setting) stand as written in design.md.
