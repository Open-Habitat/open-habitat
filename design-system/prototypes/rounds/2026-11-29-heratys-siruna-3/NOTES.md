# Herätys siruna · kierros 3 · 29.11.2026

Issue `wake-as-chip`. Suunnat, suositus ja kysymykset Jarille ovat issuen
`result.md`:n kohdassa *Kierros 3*. Edellinen kierros
`2026-11-29-heratys-siruna-2` antoi suunnan 1 Ponnahdus: siru sanoo
seuraavan ajan ilman sanaa *Herätys*, on tavallinen siru herätykseen asti
(ei lähtölaskentaa eikä korostusta) ja avaa kelluvan paneelin, jossa
jokaisella herätyksellä on oma korttinsa.

Akseli: **miten siru kertoo, että seuraavan jälkeen odottaa muita**.

- **1 Luku**: seuraava aika ja tuotannon lukupilleri (`22.22 +1`,
  `22.22 +4`), kuten tiedostosiru laskee tiedostonsa.
- **2 Pino**: seuraava aika sirussa, jonka takana on yksi (kaksi
  herätystä) tai kaksi (kolme tai useampi) pinottua sirun reunaa; numeroa
  ei ole, määrä on saavutettavassa nimessä ja paneelissa.
- **3 Kaksi aikaa**: kaksi seuraavaa aikaa (`22.22 · ti 7.30`), ja kun
  herätyksiä on enemmän, perään `…`.

Paneeli on kaikissa sama: otsikko *Herätykset* ja lukumäärä, kortissa aika,
*agentti asetti*, *Muuta aikaa…* ja *Peru* samalla rivillä ja agentin
muistiinpano alla enintään kahdella rivillä. Yläpalkin *Siru, kun
herätyksiä on 1 / 2 / 5* näyttää valitun suunnan sirun kaikilla
määrillä, joten ero näkyy avaamatta mitään.

## Rajaus

Kierros kokoaa tuotannon kehyksen (`AppShell`, `WorkspaceRail`,
`AgentNavItem`), keskustelun (`ConversationFrame`, `ConversationTimeline`),
kentän (`Composer` ja sen `beforeField`), taustapalkin (`BackgroundStrip`)
ja tiedostosirun (`ConversationAssets`) muuttamattomina. Herätyssiru,
paneeli ja ajanmuokkain ovat kierroksen omia; muokkain käyttää tuotannon
paneelin luokkia ja sääntöä (aika tulevaisuudessa). Herätykset lasketaan
sivun avaushetkestä (ensimmäinen seuraava 22.22 vähintään tunnin päässä,
viimeinen viikon päästä), joten ajat ovat aina tulevia. Ihmiset, työtilat,
tiedostot ja ajat ovat synteettisiä.

Yläpalkki: *Tilanne* (Yksi, Kaksi (oletus), Viisi herätystä, Viisi ja
paneeli auki), *Leveys* (Työpöytä; Puhelin näyttää keskustelun 390 px
sarakkeessa, ja oikea puhelinasettelu näkyy 390 px ikkunassa), Teema,
Alusta. URL: `?v=1|2|3&state=one|two|five|open&width=desk|phone&theme=light|dark`
(muuten teema tulee `initialTheme()`ista).

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-11-29-heratys-siruna-3
node "$round/build.mjs"   # dist/2026-11-29-heratys-siruna-3/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-heratys-siruna-3/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
