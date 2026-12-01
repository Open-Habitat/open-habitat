# Ajastetut ajot, kierros 6 · 1.12.2026

Issue `scheduled-agent-runs`. Konsepti on issuen `design.md`:ssä, ja
päätökset ja kysymykset ovat sen `result.md`:n kohdassa "Kierros 6".

Jarin palaute kierroksesta 5: suunta 2, *Viestinä*, mutta viestin puhujalla
pitää olla oma nimensä (ei "Sinä" eikä pelkkä "Ajastus"), ja teksti on iso
muuhun käyttöliittymään verrattuna. Tämä kierros pitää Viestinä-sivun:
lista vasemmalla, valittu ajastus oikealla, toistuvuus ja seuraava ajo,
ohje viestinä, *Muuta ohjetta tai aikaa keskustelussa* ja kolme natiivia
`<details>`-avattavaa tuotannon nuolella.

Koot ovat kaikissa suunnissa samat ja tulevat `tokens/typography.css`:n
rooleista niin kuin tuotannon sivut niitä käyttävät: sivun otsikko
`--ah-size-h1` (kuten Asetukset), ajastuksen nimi `--ah-size-h2` (asetusten
osio-otsikko), toistuvuus `--ah-size-title`, viestin teksti sama leipäteksti
kuin keskustelussa, muu `--ah-size-ui`, `-meta` ja `-label`. Kierroksen 5
28 px:n toistuvuus ja 17 px:n ohje on poistettu.

Valitsimen akseli: kenen viesti ohje on. Sama puhuja aloittaa jokaisen ajon
keskustelun (tilanne *Ajon keskustelu*).
**1 · Ajastuksen nimi** (kello ja ajastuksen nimi tuotannon agentin kirjeen
pinnalla, `AgentMessage.css`; ajon keskustelussa nimi avaa ajastuksen),
**2 · Ajastin** (yksi nimetty lähettäjä kaikille ajastetuille viesteille
tuotannon `UserMessage`-kuplassa; puhuja annetaan kierroksessa
`SharedViewer`-kontekstilla, joka jo nimeää viestin puhujan, toteutus ottaisi
sen propsina) ja **3 · Agentin kirje** (tuotannon `AgentLetter` siitä
keskustelusta, jossa agentti kirjoitti ohjeen; nimi avaa sen keskustelun).

Tuotannosta, muuttamatta: `AppShell`, `WorkspaceRail`, `NowSections`,
`QuietSection`, `WorkspaceNavRow`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `AgentLetter`,
`MessageTime`, `Composer`, `Badge`, `Menu`, `ControlButton`, `Icon`,
natiivin `summary`-elementin nuoli ja herätysrivin tyyli. Kierroksen omat:
paikan kuvake (`PLACE_ICONS.schedules` vain tässä kierroksessa), suunnan 1
kirjeen otsake (kello ajastuksen nimen edessä) ja asettelu. Sivun "nyt" on
ma 30.11.2026 klo 7.36; riippuvuusajo on käynnissä. Kaikki on synteettistä.

URL: `?v=1|2|3` suunta, `?s=` tilanne (`ajastus`, `ajot`, `muutettu`,
`virhe`, `kiinni`, `uusi`, `keskustelu`), `?theme=light|dark`. Polun
`/schedules/<id>/runs|origin|settings` avaa sen avattavan.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta (tai
linkitetty päächeckoutin hakemistoon). Linuxissa scratch-hakemistossa omalla
TMPDIR:llä.

```sh
round=design-system/prototypes/rounds/2026-12-01-ajastetut-ajot-6
node "$round/build.mjs"   # dist/2026-12-01-ajastetut-ajot-6/offline.html ja index.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-12-01-ajastetut-ajot-6/offline.html <kuvahakemisto> [--quick]
```

`check.mjs`:n alku kertoo, mitä se käy läpi: muun muassa puhujan suunnittain
(ei koskaan "Sinä"), tekstiroolit (mikään ajastuksen tiedoissa ei ole
`--ah-size-h2`:ta suurempi, toistuvuus on `--ah-size-title` ja ohje
leipätekstin kokoa) ja sivuraidan puuttumisen listassa ja ajastuksen
tiedoissa.
