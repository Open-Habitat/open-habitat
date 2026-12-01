# Moninpeli 4: painike työtilan etusivulla · 29.11.2026

Issue `multiplayer-own-conversation-kind`. Suunnat, suositus ja kysymykset
Jarille ovat issuen `result.md`:n kohdassa *Kierros 4*. Kierroksella 3
valittiin Ketä kutsut. Tämä kierros näyttää painikkeen tuotannon oikealla
työtilan etusivulla ja uuden keskustelun aloitusnäkymässä, ja kierroksen 3
piirtämä lookalike-sivu jää pois.

Akseli: **missä Moninpeli-painike on ja minkä muotoinen se on**.

- **1 Otsakkeessa**: etusivun kuvakerivissä vihreän +:n vasemmalla puolella
  on nimetty Moninpeli-painike (toissijainen). Puhelimessa näkyy vain
  kuvake, ja nimi jää ruudunlukijalle.
- **2 Kentässä**: etusivulla ei ole erillistä painiketta. Uuden keskustelun
  kentän rivillä on Moninpeli-siru mallisirun edellä (puhelimessa kuvake).
  Kenttään jo kirjoitettu luonnos siirtyy moninpeliin.
- **3 Plussan nuoli**: + aloittaa edelleen yhdellä painalluksella tavallisen
  keskustelun. Sen kylkeen liitetty nuoli avaa valikon, jossa ovat
  vaihtoehdot Uusi keskustelu ja Moninpeli…

Kaikissa suunnissa painike jatkuu samaan Ketä kutsut -valikkoon (ihmiset ja
mallirivi asetuksista) ja samaan uuteen moninpeliin kierroksen 3 valinnoin:
kieltäytyminen näkyy rivinä, ja omistaja voi kirjoittaa ja agentti vastaa
ennen kuin kukaan liittyy. Ilman API-avainta painike avaa ikkunan, joka vie
Moninpeli-asetuksiin. Kun moninpeli ei ole käytössä, painiketta, sirua tai
nuolta ei ole.

## Rajaus

Tuotannon osat: `AppShell`, `WorkspaceRail`, `AgentNavItem`,
`WorkspaceNavRow`, `AccountShelf`, `WorkspaceActions` (kuvakerivi ja vihreä
+), `WorkspaceStrip`, `WorkspaceIcon`, `WorkspaceIntro`, `WorkspaceGitLayer`,
`HomeConversationGrid`, `StartHere`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `Composer`
(Liitä, Komennot, Tiedosto, Sanele), `ModelChip`, `ControlButton`,
`ControlMenuItem`, `Checkbox`, `PersonAvatar` sekä `WorkspacePage.css` ja
`WorkspaceHeader.css`. `WorkspacePage` itse on sovelluskomponentti, joka on
sidottu hostin storeen. Siksi sen otsakkeen ja osioiden merkintä toistetaan
kierroksessa näiden komponenttien ympärillä samassa muodossa kuin
`WorkspacePage` sen kirjoittaa (työtilan kuvakkeet päällä, c2a-otsake pois).
Suuntien 1 ja 3 painike viedään portaalilla `WorkspaceActions`-ryhmän sisään,
joten ryhmä pysyy tuotannon komponenttina. Kierroksen omia ovat painike,
siru, nuoli ja sen valikko sekä kierroksen 3 Ketä kutsut, ihmisrivi,
Habitatin rivit ja moninpelin merkki. Henkilöt, työtila ja tekstit ovat
synteettisiä.

Yläpalkki: *Ainon tilanne* (oma API-avain, ylläpitäjän antama avain, ei
API-avainta, moninpeli ei käytössä), Teema, *Ville liittyy*, *Maija
kieltäytyy*, *Etusivulle*, Alusta. URL:
`?v=1|2|3&keys=own|site|none|off&theme=light|dark` (muuten teema tulee
`initialTheme()`ista).

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-11-29-moninpeli-4
node "$round/build.mjs"   # dist/2026-11-29-moninpeli-4/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-moninpeli-4/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
