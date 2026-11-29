# Ajastetut ajot, kierros 2 · 29.11.2026

Issue `scheduled-agent-runs`. Konsepti on issuen `design.md`:ssä, ja
päätökset ja kysymykset ovat sen `result.md`:n kohdassa "Kierros 2".

Jarin päätökset kierroksen 1 jälkeen: oma *Ajastukset*-paikka sivupalkissa,
agentti tekee ajastukset (ei lomaketta), ja jokainen ajo on uusi keskustelu,
joka voi viitata aiempiin.

Valitsimen akseli on se, miten Ajastukset-sivu esittää ajastukset ja niiden
ajot: **A · Lista ja ajot** (lista ja valitun ajastuksen tiedot ajotaulukkoineen
rinnakkain), **B · Ajonauhat** (kortti kustakin ajastuksesta, viimeisimmät ajot
nauhana; kortti avautuu paikallaan) ja **C · Aikajana** (tulevat ja tehdyt ajot
kaikista ajastuksista yhdellä janalla; ajastussiru rajaa janan ja näyttää
tiedot). Kaikki muu on kaikissa samaa: sisältö, paikan luku, agentin luoman
ajastuksen *Uusi*-merkki ja "Agentti loi tämän … keskustelussa" -rivi,
luontikeskustelun Open Habitat -rivi (*Avaa ajastus*, *Keskeytä*,
*Poista…*), ajon rivi edellisen ajon linkkeineen, *Aja nyt*, *Keskeytä* /
*Jatka*, *Muuta keskustelussa* ja *Poista…*.

Tuotannosta, muuttamatta: `AppShell`, `WorkspaceRail` (mukautuvat paikat),
`NowSections`, `QuietSection`, `WorkspaceNavRow`, `AgentHeader`,
`ConversationFrame`, `ConversationTimeline`, `UserMessage`,
`AssistantMessage`, `Composer`, `WarningBanner`, `Badge`, `Menu`,
`ControlButton`, `Icon` ja herätysrivin tyyli (`ScheduledWake.css`).
Kierroksen omat: paikan tunniste ja kuvake (`PLACE_ICONS.schedules` vain
tässä kierroksessa), sivun kolme asettelua, ajastuksen otsikko ja tiedot,
ajonauha, aikajana sekä Open Habitatin luonti- ja ajorivit. Sivun "nyt" on
ma 30.11.2026 klo 9.12. Kaikki on synteettistä.

URL: `?v=1|2|3` suunta, `?s=` tilanne (`sivu`, `ajastus`, `uusi`, `luonti`,
`ajo`, `virhe`, `tauko`, `ohitettu`), `?theme=light|dark`. Ilman
`?theme=`-valintaa teema tulee `initialTheme()`-funktiosta. Muutokset
säilyvät sivun sisällä, kunnes tilanne vaihdetaan.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta (tai
linkitetty päächeckoutin hakemistoon). Linuxissa scratch-hakemistossa omalla
TMPDIR:llä.

```sh
round=design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-2
node "$round/build.mjs"   # dist/2026-11-29-ajastetut-ajot-2/offline.html ja index.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-ajastetut-ajot-2/offline.html <kuvahakemisto> [--quick]
```

`check.mjs`:n alku kertoo, mitä se käy läpi.
