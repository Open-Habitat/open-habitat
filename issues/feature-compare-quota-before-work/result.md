# Prototype round 8: the warning case

Round: `design-system/prototypes/rounds/2026-12-17-kaytto-8-qnh0x/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-17-kaytto-8-qnh0x/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-17-kaytto-8-qnh0x`.

Round 7 chose **Hiusviiva** (a 1 px muted line at the elapsed-time
position). Every direction keeps it, and everything from rounds 5–7 stays.
The axis is **how the warning case reads**: use runs so far ahead of time
that the window fills before it renews. Calm states stay calm.

## What was the wrong way round in round 7

1. It opened on the calm case: "Reilusti jäljessä" was the default, the
   first state button and the first sample row.
2. The hairline was crisp on empty track in the calm states and vanished
   under the dark arc exactly when use was ahead of time.
3. Amber came from 80 % or "far ahead": "Loppupää" (86 % used, 90 % of the
   time gone, so behind pace) was amber, while "Edellä" (58 % / 46 %, runs
   out on Saturday) was grey and looked like "Tahdissa".
4. "Jäljessä" sounds bad and "edellä" good, but here behind is good and
   ahead is bad.

Round 8 opens on the Näyte view and the state "Loppuu ennen uusiutumista"
(Fable week 92 % used, 76 % of the time gone, runs out tonight around 23.10,
renews on Saturday at 4.00). States and samples list the warnings first.
Amber means one thing only: at this pace the window fills before it renews
(more than 5 points ahead of time). Words say the direction: "kuluu ajan
tahtia nopeammin", "loppuu …", "riittää hyvin".

## Directions

| # | Direction | Warning in the ring and bar | Its cost |
| --- | --- | --- | --- |
| 1 | Ylitys | Only the part of the arc past the line is amber; the line is the colour boundary. | The most urgent case looks weakest: late in the window the part past the line is short, so "runs out tonight" is less amber than "runs out tomorrow". |
| 2 | Ohitus | The whole arc turns amber, and the line flips into a cut through the arc with a longer amber flag outside the ring (and above and below the bar). | Says that it runs out, not how soon; the second row says when. |
| 3 | Ennuste | A faint continuation shows where use ends up at reset; amber and closing the ring when it runs out. | Calm states gain a grey continuation, and on pace closes the ring in grey. The most to learn. |
| 4 | Kellonaika | The whole arc turns amber and the moment it runs out is written under the ring ("23.10", "huom.", "la") and under the bar's percentage. | The Käyttö item grows a line while warning, and the time repeats the second row. |

## Recommendation

**Ohitus (2).** It is Jari's sentence drawn: the arc has passed the line,
and that is when the line becomes visible (cut and amber flag) instead of
disappearing under the arc. The ring is amber only when the quota runs out
before it renews, so calm states stay grey however high they are. The time
is in the second row as words. Kellonaika is the choice if the time belongs
on the ring itself.

## Host facts the view assumes

As in round 7: each window's length and reset time from the same snapshot.

## Checks

`check-round` passed: light and dark, 1440 and 390 px, every direction's
interactions (menu in wide and narrow rail and as the phone sheet, the
warning, calm, full, just-started, stale and signed-out states, Tahti
seuraa, the name mark, Päivitä, Kirjaudu uudelleen), clean console. High
contrast checked by eye in the Näyte view. Screenshots are outside git
under `/var/tmp/agent-scratch/kaytto-8/` and expire with scratch.

## Questions for Jari

1. Which warning: the amber excess, the line flipping, the projection, or
   the time under the ring?
2. Is "more than 5 points ahead of time" the right threshold for amber, or
   should a smaller lead that still runs out before reset count too?
