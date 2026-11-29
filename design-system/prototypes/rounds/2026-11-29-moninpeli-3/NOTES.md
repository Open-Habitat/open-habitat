# Moninpeli 3: aloitus · 29.11.2026

Issue `multiplayer-own-conversation-kind`. Suunnat, suositus ja kysymykset
Jarille ovat issuen `result.md`:n kohdassa *Kierros 3*. Tämä on viidestä
alueesta toinen. Asetukset ratkaistiin kierroksella 2 (Oma osio), joten malli
tulee Asetusten Moninpeli-osiosta. Omistajan ja osallistujan näkymä
käynnissä olevassa keskustelussa sekä kulmatapaukset ovat omat kierroksensa.

Akseli: **kuinka paljon Moninpeli-painike kysyy ennen kuin keskustelu syntyy**.

- **1 Heti**: ei mitään. Moninpeli avautuu asetusten mallilla, ja
  keskustelun alussa on *Kutsu ihmisiä* -paneeli (ihmiset ja mallin vaihto
  ennen ensimmäistä viestiä).
- **2 Ketä kutsut**: painikkeen viereen avautuu valikko, jossa valitaan vain
  kutsuttavat. Malli näkyy rivinä asetuksista.
- **3 Ikkuna**: ikkuna, jossa annetaan nimi, malli (oletus asetuksista),
  kutsuttavat ja saate kutsutuille.

Kaikissa sama: nimetty *Moninpeli*-painike *Uusi keskustelu* -painikkeen
vieressä työtilan sivulla, ja tavallisen keskustelun otsikossa sama painike,
jonka vahvistus kertoo mallin vaihdon ja kysyy lisäksi sen, mitä suunta
kysyy aloittaessa. Ilman API-avainta painike avaa ikkunan, joka kertoo syyn
ja vie Moninpeli-asetuksiin. Kun moninpeli ei ole käytössä (kokeilu pois tai
ylläpitäjä kieltänyt), painiketta ei ole. Kutsu näkyy kutsutulla kohdassa
*Jaettu kanssasi* (Liity / Kieltäydy). Omistajan uudessa keskustelussa
näkyy ihmisrivi kutsuttuineen, Habitatin rivit (aloitus, kutsut,
liittyminen, kieltäytyminen) ja kentän yllä odotustila, kunnes joku liittyy.

## Rajaus

Tuotannon osat: `AppShell`, `WorkspaceRail`, `AgentNavItem`,
`WorkspaceNavRow`, `AccountShelf`, `AgentHeader`, `ConversationFrame`,
`ConversationStream`, `ConversationTimeline`, `UserMessage`,
`AssistantMessage`, `Composer` (odotustila `beforeField`-paikassa),
`PageNotice`, `Checkbox`, `PersonAvatar`, luokat `ah-mp-band`,
`ah-mp-line`, `ah-mp-invite` sekä tuotannon dialogi- ja popover-rakenne.
Kierroksen omia ovat painike, aloitusvalikko ja -ikkuna, paneeli,
muunnosikkuna, odotustilan lauseet, kutsusivun sanat ja moninpelin merkki.
Mukautuvan sivupalkin keskustelualueen korkeus on ohitettu, koska kierros ei
syötä sille elävää rivimäärää. Henkilöt, työtila ja viestit ovat
synteettisiä.

Yläpalkki: *Aino aloittaa / Ville saa kutsun*, *Ainon tilanne* (oma
API-avain, ylläpitäjän antama avain, ei API-avainta, moninpeli ei käytössä),
Teema, *Ville liittyy*, *Maija kieltäytyy*, Alusta. URL:
`?v=1|2|3&view=owner|guest&keys=own|site|none|off&theme=light|dark`
(muuten teema tulee `initialTheme()`ista).

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-11-29-moninpeli-3
node "$round/build.mjs"   # dist/2026-11-29-moninpeli-3/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-moninpeli-3/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
