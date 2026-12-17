# Prototype round 7: a quieter pace mark

Round: `design-system/prototypes/rounds/2026-12-17-kaytto-7-k5vjtt/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-17-kaytto-7-k5vjtt/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-17-kaytto-7-k5vjtt`.

Round 6 chose **Merkki**: a mark on the ring and on the Tilaukset card's bar
where use would be at an even pace (the elapsed share of the window). The
mark was too loud: a 2 px full-ink line with a surface halo. Everything else
stays as in round 6 (Kohdassa in the production account menu, the bands, the
"Tahti seuraa" rule, the hover card, the second line only when something
needs attention, the Tilaukset card). Only the mark changes.

## Axis and directions

The axis is **what marks the elapsed-time position when the mark must not
shout**.

| # | Direction | Ring (24 px) | Card bar | Far ahead | Its cost |
| --- | --- | --- | --- | --- | --- |
| 1 | Hiusviiva | A 1 px line in muted ink from the ring's inner edge to just past its outer edge, with no halo. | A 1 px muted line that overhangs the bar a little above and below. | The line stays muted; the arc turns amber as in round 6. | On the dark arc the line almost disappears; the short overhang is what you read. |
| 2 | Lovi | A 1.5 px gap cut through track and arc (a mask), so whatever is behind the ring shows through. No colour of its own. | A 2 px gap through the bar. | The gap stays colourless; the arc is amber. | When use is exactly on pace the gap sits on the arc's end and reads as the arc ending a hair early. |
| 3 | Piste | A tiny muted dot just outside the ring, like the minute dot on a watch bezel. | A tiny dot under the bar. | The dot takes the arc's amber, the only direction where the band shows in the mark's colour. | The dot sits outside the ring, so it needs the 5 px gap between rings and can sit near the corner badge. |
| 4 | Sävy | No separate mark: everything changes tone at the time position. The track is full and a step darker for time gone and thin and pale for time left. The arc is solid up to the time position, with a paler tail past it. | The same: a two-tone, two-weight track and a paler tail on the fill. | A long pale amber tail. | It is the newest thing to learn, and behind/on pace depends on seeing the track's two weights. In high contrast the two greys are too close, so the weight carries it. |

Shared by all four:

- There is no mark when the window is full or less than a tenth gone,
  because the pace is not judged then. The new state "Jakso alkoi juuri"
  shows this.
- Far ahead stays noticeable without shouting: the arc turns amber, and the
  Käyttö item's second line says it in words ("Claude: tällä tahdilla täynnä
  huomenna n. 13.40"). The mark itself does not have to raise the alarm.
- The new **Näyte** view in the top bar puts every band side by side for the
  chosen direction (well behind, on pace, ahead, far ahead, late in the
  window, full, just started), in light, dark and high contrast, at 24 px,
  enlarged, at 36 px and as the card bar. The menu itself is still in the
  Keskustelu view, with the wide and narrow rail and the phone sheet.

## Recommendation

**Lovi (2).** It is the quietest mark that still reads at 24 px. It adds no
ink at all, so it works in all three themes without a token of its own, and
it is the same gap on the ring and on the bar. Far ahead is carried by the
amber arc and the sentence, as it already was. Sävy is the choice if the
mark should disappear completely into the ring. It says the most (ahead
shows as a pale tail) but asks the most of the reader. Piste is the
lightest touch but lives outside the ring, where the rings are packed
tight. Hiusviiva is closest to round 6 but loses itself on the arc.

## Host facts the view assumes

As in round 6: each window's length and reset time, so the elapsed share
can be computed from the same snapshot. Nothing new.

## Checks

`check-round` passed: light and dark, 1440 and 390 px, every direction's
interactions (Näyte, states including the just-started one, the follow rule,
the menu in the wide and narrow rail and as the phone sheet, Päivitä,
Kirjaudu uudelleen), clean console. High contrast was checked in the Näyte
view and in the menu by eye. Screenshots are outside git under
`/var/tmp/agent-scratch/kaytto-7-k5vjtt/` and expire with scratch.

## Questions for Jari

1. Which mark: hairline, gap, dot, or the tone change?
2. Is the amber arc plus the sentence enough for far ahead, or should the
   mark itself turn amber too (as Piste does)?
