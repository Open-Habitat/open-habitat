# Herätys siruna · kierros 2 · 29.11.2026

Issue `wake-as-chip`. Suunnat, suositus ja kysymykset Jarille ovat issuen
`result.md`:n kohdassa *Kierros 2*. (Ajastetun herätyksen omat kierrokset
`2026-10-27-agentin-heratys` ja `-2` antoivat nykyisen paneelin kentän
yllä; ne ovat Git-historiassa.)

Akseli: **mitä siru sanoo ja mihin herätyksen tiedot avautuvat**.

- **1 Ponnahdus**: siru sanoo kellonajan (`22.22`, useammasta `+2`).
  Painallus avaa taustapalkin kelluvan paneelin sirujen yläpuolelle, kuten
  tiedostolista; keskustelu ei liiku. Jokaisella herätyksellä on oma
  korttinsa, aikansa, muistiinpanonsa ja toimintonsa.
- **2 Paikallaan**: siru sanoo `Herätys 22.22` (useammasta `· 2 muuta`).
  Painallus näyttää tuotannon paneelin (`PendingWakeBar`) muuttamattomana
  sen nykyisellä paikalla kentän yllä; keskustelu nousee. Vain seuraavaa
  herätystä voi muuttaa, kuten nyt.
- **3 Taustatyössä**: siru on taustatyön merkki kuten Workerit ja
  Prosessit: kello ja lukumäärä. Painallus avaa taustapaneelin
  *Herätykset*-välilehden; herätys on yksi rivi (aika ja muistiinpano), ja
  rivi avaa koko ajan, muistiinpanon ja toiminnot.

Kaikissa sama: kun herätys on alle 15 minuutin päässä, siru näyttää
lähtölaskennan (`4 min`) korostusreunuksella; sivupalkin rivi näyttää ajan
kuten tuotannossa; viimeisen herätyksen peruminen vie sirun.

## Rajaus

Kierros kokoaa tuotannon kehyksen (`AppShell`, `WorkspaceRail`,
`AgentNavItem`), keskustelun (`ConversationFrame`, `ConversationTimeline`),
kentän (`Composer` ja sen `beforeField`), taustapalkin (`BackgroundStrip`),
tiedostosirun (`ConversationAssets`) ja herätyspaneelin (`PendingWakeBar`)
muuttamattomina. Herätyssiru, suuntien 1 ja 3 paneelit ja niiden
ajanmuokkain ovat kierroksen omia; muokkain käyttää tuotannon paneelin
luokkia ja sääntöä (aika tulevaisuudessa). Tuotannon taustapaneelin
välilehdet ovat React Ariaa `ProcessView`-tilan takana, joten suunnan 3
välilehti on piirretty samoilla luokilla. Herätykset lasketaan sivun
avaushetkestä (seuraava 22.22 vähintään tunnin päässä), joten sirun aika on
aina tuleva. Ihmiset, työtilat, tiedostot ja ajat ovat synteettisiä.

Yläpalkki: *Tilanne* (Yksi herätys, Siru avattuna, Herää pian, Kolme
herätystä), *Leveys* (Työpöytä; Puhelin näyttää keskustelun 390 px
sarakkeessa, ja oikea puhelinasettelu näkyy 390 px ikkunassa), Teema,
Alusta. URL: `?v=1|2|3&state=one|open|soon|many&width=desk|phone&theme=light|dark`
(muuten teema tulee `initialTheme()`ista).

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-11-29-heratys-siruna-2
node "$round/build.mjs"   # dist/2026-11-29-heratys-siruna-2/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-heratys-siruna-2/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
