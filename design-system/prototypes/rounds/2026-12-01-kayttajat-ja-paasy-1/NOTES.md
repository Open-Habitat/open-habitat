# Käyttäjät ja pääsy, kierros 1 · 1.12.2026

Issue `users-access-page-layout`. Päätökset ja kysymykset ovat sen
`result.md`:n kohdassa "Kierros 1".

Asetukset › Palvelimen ylläpito › Käyttäjät ja pääsy, kun henkilöitä on
yksitoista: omistajan oma rivi, kaksi nimettyä ylläpitäjää, kolme käyttäjää
(yksi tiimin kautta, yhdellä yhdeksän oletusrepoa ilman pääsyä pitkillä
nimillä), neljä sallittua, jotka eivät ole vielä kirjautuneet, ja yksi,
jonka pääsy on poistettu.

Valitsimen akseli on henkilölistan asettelu:
**1 · Rivit** (tunnus ja yksi tilarivi; rivi avaa paikalleen tiedot ja
toiminnot), **2 · Ryhmät** (tilan mukaan omat korttinsa otsikoineen, rivi
yhdellä rivillä ja samat kuvaketoiminnot samoilla paikoilla, tuotannon
`PeopleList`) ja **3 · Taulukko** (Henkilö-sarake saa leveyden, Tila ja
Viimeksi kapeina, kaikki toiminnot rivin ⋯-valikossa).

Kaikissa suunnissa sama: tuotannon GitHub-tunnus- ja tiimikenttä ja
tiimirivi, tuotannon suodatin, sama sisältö, samat toiminnot samassa
järjestyksessä (rooli, palautus, poisto viimeisenä), yksi *Poista…*, jonka
ikkuna kysyy, poistetaanko vain pääsy vai henkilö kokonaan, ja
käyttöönoton puuttuvat repot lukuna, jonka nimet saa näkyviin.

Tuotannosta, muuttamatta: `AccountSettings` (asetuskehys osiossa
`kayttajat`), `ServerAdministration`, `AppShell`, `WorkspaceRail`,
`AccountShelf`, `SectionCard`, `SectionSubhead`, `PeopleList`, `PeopleRow`,
`Segmented`, `ControlButton`, `Menu`, `RadioGroup`, `TextField`, `Icon`
sekä `ServerAccess.tsx`:n sisäiset `AddLogin`, `TeamLine`, `StateMark`,
`Reasons` ja `GrantDialog`. `build.mjs` ohjaa
`app/ServerAccessSettings`-tuonnin kierroksen `page.tsx`:ään ja lisää
`ServerAccess.tsx`:n loppuun vientirivin; tuotantotiedostoja ei muuteta.
Kierroksen omat: henkilölistat, tietolista, poistoikkuna ja repolista.
Jaettujen linkkien rivi jää pois, koska tuotanto ei piirrä sitä, kun
linkit ovat pois käytöstä eikä niitä ole. Muutokset tapahtuvat heti ilman
tuotannon "odottaa palvelinta" -tilaa. Kaikki nimet ovat keksittyjä.

URL: `?v=1|2|3` suunta, `?theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta (tai
linkitetty päächeckoutin hakemistoon). Linuxissa scratch-hakemistossa omalla
TMPDIR:llä.

```sh
round=design-system/prototypes/rounds/2026-12-01-kayttajat-ja-paasy-1
node "$round/build.mjs"   # dist/2026-12-01-kayttajat-ja-paasy-1/offline.html ja index.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-12-01-kayttajat-ja-paasy-1/offline.html <kuvahakemisto> [--quick]
```

`PROTO_DEBUG=1` rakentaa ilman minifiointia, jolloin virheen pino on
luettava. `check.mjs`:n alku kertoo, mitä se käy läpi.
