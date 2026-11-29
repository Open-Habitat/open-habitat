# Ajastetut ajot, kierros 3 · 29.11.2026

Issue `scheduled-agent-runs`. Konsepti on issuen `design.md`:ssä, ja
päätökset ja kysymykset ovat sen `result.md`:n kohdassa "Kierros 3".

Jarin päätös kierroksen 2 jälkeen: suunta A, *Lista ja ajot*, on selvästi
paras, mutta yhden ajon tiedot ovat sekavat. Tämä kierros pitää A:n
asettelun ja vaihtaa vain sitä, miten yksi ajo näytetään ajotaulukon rivillä
ja avattuna.

Valitsimen akseli: **1 · Lause ensin** (rivi on lause, joka alkaa
lopputuloksesta, ja avautuu paikallaan), **2 · Ajokortti** (valittu ajo on
kokonainen kortti tiiviin ajohakemiston yllä, vanhempi/uudempi-selaus) ja
**3 · Agentin sanoin** (rivillä agentin oman loppuvastauksen ensimmäinen
lause; ajo avautuu sivupaneeliin keskustelun esikatseluna). Kaikissa sama:
sisältö, ajastuksen otsikko ja toiminnot, epäonnistuneen viimeisimmän ajon
palkki, ajon keskustelu ja sen Open Habitat -rivi sekä sivupalkki.

Yhteinen muutos kierrokseen 2 nähden: ajot tulevat ennen tietoja ja ohjetta,
ja erillinen "Ajo jäi väliin" -palkki on poistettu, koska väliin jääneen
ajon oma rivi kertoo sen.

Tuotannosta, muuttamatta: `AppShell`, `WorkspaceRail`, `NowSections`,
`QuietSection`, `WorkspaceNavRow`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `Composer`,
`WarningBanner`, `Badge`, `Menu`, `ControlButton`, `Icon` ja herätysrivin
tyyli. Kierroksen omat: paikan kuvake (`PLACE_ICONS.schedules` vain tässä
kierroksessa), ajastussivu ja kolme ajon esitystä. Sivun "nyt" on
ma 30.11.2026 klo 7.36; riippuvuusajo on käynnissä. Kaikki on synteettistä.

URL: `?v=1|2|3` suunta, `?s=` tilanne (`ajot`, `kysyi`, `virhe`,
`viimeisin`, `ohitettu`, `myohassa`, `kaynnissa`, `kiinni`, `ensimmainen`,
`keskustelu`), `?theme=light|dark`. Ilman `?theme=`-valintaa teema tulee
`initialTheme()`-funktiosta.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta (tai
linkitetty päächeckoutin hakemistoon). Linuxissa scratch-hakemistossa omalla
TMPDIR:llä.

```sh
round=design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-3
node "$round/build.mjs"   # dist/2026-11-29-ajastetut-ajot-3/offline.html ja index.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-ajastetut-ajot-3/offline.html <kuvahakemisto> [--quick]
```

`check.mjs`:n alku kertoo, mitä se käy läpi.
