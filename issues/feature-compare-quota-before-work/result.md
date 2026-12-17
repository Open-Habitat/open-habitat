# Claude slice: test-server check

Use a test-server account with its own Claude subscription sign-in. Do not copy credentials, provider replies or screenshots of a real account into the issue.

1. With **Settings › Experimental features › Subscription usage** off, open the account menu on desktop and on a phone. There should be no **Usage** item or Settings section. `/settings/usage` should return to Settings without asking the provider.
2. Turn the experiment on. In the account menu, check the 24 px Claude ring beside **Usage**. On desktop, hover the ring for the figures; on a phone, open it from the bottom sheet. Both should lead to **Settings › Usage › Subscriptions**. There is no ring on the name outside the menu.
3. Check labels, row order, percentages and renewal times against Claude Code’s own `/usage` for the same signed-in account. After the displayed minute changes, click **Refresh** and check the measured time updates. The first cold read should complete without a model turn; also try an established account with long histories and one whose access token needs renewal.
4. A period that will run out at the measured pace should have an amber arc/bar and a projected time in words. 'Full' is red; a high usage percentage that is keeping pace is calm. Compare the hairline in all three themes: its colour and width stay the same as the arc changes. No hairline appears for a full period, a period that just started, or a meter whose start is not known. Use the synthetic browser spec for states unavailable on the test account; do not spend quota just to make a warning.
5. Open Usage, make the Claude provider unavailable once, and refresh. An earlier measurement from the same native login should be marked old, with its original time; no earlier measurement means unknown, not zero. Reconnect or switch the native Claude account and refresh; the previous account's figures must not reappear. A second Habitat user with no Claude sign-in must never see the first user's meters.
6. With Usage open, an existing Claude quota warning or limit hit should wake the report read without changing the existing conversation notice. Close Usage, then hide the browser tab; there should be no periodic usage requests. Turn the experiment off again and check the menu and page disappear.

Local evidence: the daemon and gateway race tests exercised the pinned SDK with a synthetic Claude Code peer, credential replacement, stale fallback, experiment gating and the existing limit notices. Generated contracts and fixtures checked cleanly. The focused web tests and synthetic desktop and phone browser specs passed. Astra and Fable reviewed the daemon and contract independently. The broader Go run hit its timeout; this is not a full-gate result or a live provider check.

Only Claude is wired in this slice. The SDK's report supplies the meters, measured percentages and reset times. Habitat uses the fixed duration of its named 5-hour and weekly windows, and omits the pace marker for an unrecognised window without a start. Provider plan names, add-on spend and per-subscription menu options are not shown in this slice.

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
