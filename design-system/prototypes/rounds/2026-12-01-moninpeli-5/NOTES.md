# Moninpeli 5: painike C2a-otsakkeessa · 1.12.2026

Issue `multiplayer-own-conversation-kind`. Suunnat, suositus ja kysymykset
Jarille ovat issuen `result.md`:n kohdassa *Kierros 5*. Kierros 4 tehtiin
vanhalla otsakkeella. Jari linjasi 1.12., että työtilan uusi C2a-otsake
(Kuvake, Nimi ja Ääni sekä toimintosarake niiden oikealla puolella) tulee
vakio-otsakkeeksi, joten kierros tehdään sen päälle.

Akseli: **missä Moninpeli on C2a:n toimintosarakkeessa ja kuinka näkyvä se
on**.

- **1 Sanana**: sarakkeen toisella rivillä Uusi keskustelu -painikkeen alla
  on sanallinen Moninpeli-painike (toissijainen). Uusi worktree siirtyy
  pieneksi kuvakkeeksi pienten painikkeiden riviin, joten otsakkeen korkeus
  säilyy (120 px). Puhelimessa Uusi keskustelu ja Moninpeli ovat sanoina
  rinnakkain, ja kuvakkeet ovat rivi alempana.
- **2 Kuvakkeena**: Moninpeli on pieni kuvakepainike pienten painikkeiden
  rivin alussa, nimi ja vihje "Aloita moninpeli: kutsu ihmisiä samaan
  keskusteluun". Muuten otsake on ennallaan. Puhelimessa se on myös pelkkä
  kuvake. Koska C2a:n puhelinriville ei mahdu kuudes painike rivittämättä
  Uusi keskustelu -tekstiä, Uusi worktree ja pienet painikkeet siirtyvät
  toiselle riville.
- **3 Nuolena**: Uusi keskustelu -painikkeen kylkeen liitetty nuoli avaa
  valikon, jossa ovat Uusi keskustelu ja Moninpeli…. Puhelimessa pienet
  painikkeet siirtyvät toiselle riville samasta syystä kuin suunnassa 2.

Kaikissa suunnissa painike jatkuu kierroksen 3 Ketä kutsut -valikkoon ja
samaan moninpeliin kierroksen 3 valinnoin: kieltäytyminen näkyy rivinä, ja
omistaja voi kirjoittaa ja agentti vastaa ennen kuin kukaan liittyy. Ilman
API-avainta painike avaa ikkunan, joka vie Moninpeli-asetuksiin. Kun
moninpeli ei ole käytössä, painiketta tai nuolta ei ole, ja otsake on
tuotannon C2a sellaisenaan.

## Rajaus

Tuotannon osat: `AppShell`, `WorkspaceRail`, `AgentNavItem`,
`WorkspaceNavRow`, `AccountShelf`, `WorkspaceStrip` (C2a: `headingPath` ja
`actions`), `WorkspaceActions` (`c2a`), `WorkspacePathCopy`,
`WorkspaceIcon`, `WorkspaceIntro`, `WorkspaceGitLayer`,
`HomeConversationGrid`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `Composer`,
`ModelChip`, `ControlButton` (vihjeineen), `ControlMenuItem`, `Checkbox`,
`PersonAvatar` sekä `WorkspacePage.css` ja `WorkspaceHeader.css`.
`WorkspacePage` on hostin storeen sidottu sovelluskomponentti. Siksi sen
C2a-merkintä (ei erillistä otsaketta, polku nimen alla, toimintosarake
nauhan sisällä) toistetaan kierroksessa näiden komponenttien ympärillä
samassa muodossa kuin `WorkspacePage` sen kirjoittaa lipun ollessa päällä.
CSS tuodaan komponenttien jälkeen kuten `WorkspacePage`ssa, jotta C2a:n
säännöt voittavat nauhan omat. Painike viedään portaalilla
`WorkspaceActions`-ryhmän sisään, ja suuntien asettelu on kierroksen CSS:ää
ryhmän päällä. Kierroksen omia ovat painike, nuoli ja sen valikko sekä
kierroksen 3 Ketä kutsut, ihmisrivi, Habitatin rivit ja moninpelin merkki.
Henkilöt, työtila ja tekstit ovat synteettisiä.

Yläpalkki: *Ainon tilanne* (oma API-avain, ylläpitäjän antama avain, ei
API-avainta, moninpeli ei käytössä), Teema, *Ville liittyy*, *Maija
kieltäytyy*, *Etusivulle*, Alusta. URL:
`?v=1|2|3&keys=own|site|none|off&theme=light|dark` (muuten teema tulee
`initialTheme()`ista).

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-01-moninpeli-5
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 180 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-01-moninpeli-5 --out <kuvahakemisto>
# Kierroksen laajemmat regressiot:
timeout 300 node design-system/prototypes/tests/2026-12-01-moninpeli-5.mjs \
  design-system/prototypes/dist/2026-12-01-moninpeli-5/offline.html <regressiokuvat> [--quick]
```

Regressiotiedoston alku kertoo, mitä se tarkistaa.
