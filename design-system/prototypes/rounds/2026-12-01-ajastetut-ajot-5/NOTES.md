# Ajastetut ajot, kierros 5 · 1.12.2026

Issue `scheduled-agent-runs`. Konsepti on issuen `design.md`:ssä, ja
päätökset ja kysymykset ovat sen `result.md`:n kohdassa "Kierros 5".

Jarin palaute kierroksesta 4: suunta 2, *Avattavat*, on hyvä. Ohjelohkon
sivuraita on kuitenkin `design.md`:n vastainen ("Ilme ja luettavuus": ei
levennettyä `border-left`iä eikä `inset`-varjoa pinnan sivussa). Tämä kierros
pitää Avattavat-sivun ja vaihtaa vain sen, miten ohje ja aika esitetään ja
millä tuotannon komponentilla avattavat piirretään.

Kaikissa suunnissa sama: kierroksen 2 A-asettelu (lista vasemmalla, valittu
ajastus oikealla), otsikon toiminnot (*Aja nyt*, *Keskeytä* / *Jatka*,
tuotannon ikoni-`Menu` ⋯ kuten kierroksessa 4), toistuvuus isolla ja sen
alla seuraava ajo, työtila ja aikavyöhyke, ohje kokonaan, *Muuta ohjetta
tai aikaa keskustelussa* sekä kolme suljettua avattavaa (*Ajot*,
*Alkuperä*, *Asetukset ja rajat*) yhteenvetoineen. Avattavien sisältö on
kierroksen 4 sisältö.

Valitsimen akseli: kuinka paljon pintaa ohje ja aika saavat.
**1 · Kortti** (yksi asetuskortti `Settings.css`:n `s-card`: aika, ohje ja
avattavat ovat sen rivejä, jakona kortin oma 1 px viiva; tuotannon
`Disclosure` kortin rivinä), **2 · Viestinä** (ohje tuotannon
`UserMessage`-kuplana syöterivillä, sellaisena kuin jokainen ajo alkaa;
avattavat natiivina `<details>`-elementtinä tuotannon nuolella kuten
*Valmiit* ja *Arkisto*) ja **3 · Teksti** (ei pintaa: pienet otsikot
*Milloin* ja *Mitä agentti tekee*, aika isolla ja ohje lukutekstinä;
tuotannon `Disclosure` sellaisenaan, vain vierekkäiset jakavat yhden
viivan).

Myös muut kierroksen 4 kohdat, jotka ohittivat `design.md`:n, on korjattu:
listan valittu rivi käyttää tuotannon neutraalia nykyisen kohteen pintaa
(`--ah-current`) aksentin sijaan, uuden ajastuksen rivi ei saa aksenttireunaa
(*Uusi*-merkki kertoo sen), ja henkilön pyyntö *Alkuperä*-kohdassa on
lainausmerkeissä ilman lainausviivaa.

Tuotannosta, muuttamatta: `AppShell`, `WorkspaceRail`, `NowSections`,
`QuietSection`, `WorkspaceNavRow`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `Composer`,
`Badge`, `Menu`, `Disclosure`, `ControlButton`, `Icon`, `Settings.css`:n
kortti, natiivin `summary`-elementin nuoli ja herätysrivin tyyli.
Kierroksen omat: paikan kuvake (`PLACE_ICONS.schedules` vain tässä
kierroksessa) ja suuntien asettelu. Sivun "nyt" on ma 30.11.2026 klo 7.36;
riippuvuusajo on käynnissä. Kaikki on synteettistä.

URL: `?v=1|2|3` suunta, `?s=` tilanne (`ajastus`, `ajot`, `muutettu`,
`virhe`, `kiinni`, `uusi`, `keskustelu`), `?theme=light|dark`. Polun
`/schedules/<id>/runs|origin|settings` avaa sen avattavan.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta (tai
linkitetty päächeckoutin hakemistoon). Linuxissa scratch-hakemistossa omalla
TMPDIR:llä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-01-ajastetut-ajot-5
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 180 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-01-ajastetut-ajot-5 --out <kuvahakemisto>
# Kierroksen laajemmat regressiot:
timeout 300 node design-system/prototypes/tests/2026-12-01-ajastetut-ajot-5.mjs \
  design-system/prototypes/dist/2026-12-01-ajastetut-ajot-5/offline.html <regressiokuvat> [--quick]
```

Regressiotiedoston alku kertoo, mitä se käy läpi; se myös hylkää sivuraidan
(yli 1 px:n ja oikeaa reunaa leveämmän `border-left`in tai `inset`-varjon)
listassa ja ajastuksen tiedoissa.
