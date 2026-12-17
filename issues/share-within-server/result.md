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
