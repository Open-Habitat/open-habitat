# Häiriörivi · Kuka toimii seuraavaksi?

Jatkokierros valitulle Riville (`2026-12-15-palveluhairio-psh7w1`). Sivu on
tapausselain: se käy läpi inventaarion kaikki 116 tapausta ja näyttää, mitä
kukin niistä sanoisi yhtenä rivinä. Aineisto on
`issues/service-unavailable-uniform/row-cases.json` sellaisenaan; se upotetaan
sivuun rakennettaessa, eikä sivu hae mitään ajon aikana.

Akseli: **millä rivi kertoo, kuka toimii seuraavaksi** (Habitat itse, sinä, ei
kukaan, tai tulos on epävarma). Teksti, toiminto, paikka ja tilasiirtymät ovat
samat kaikissa suunnissa.

1. **Merkki** — merkki kertoo tilan, lause syyn. Toiminto on hiljainen painike
   lauseen perässä, lisätiedot nuolen takana. Ensimmäisen kierroksen Rivi.
   Pyörivä merkki on vain omalla uusinnalla; tilan uudelleenluvulla on eri,
   paikallaan pysyvä merkki.
2. **Sana** — rivi alkaa vakiosanalla omassa sarakkeessaan: *Habitat hoitaa*,
   *Odottaa sinua*, *Tulos epävarma* tai *Tiedoksi*. Toiminto on aina rivin
   oikeassa reunassa. Monta riviä allekkain luetaan sanasarakkeesta.
3. **Viiva** — ei merkkiä eikä painiketta. Sävytetty viiva sitoo rivin
   kohteeseen (yhtenäinen: uusinta, pisteviiva: tilaluku, katkoviiva: epävarma
   tulos), ja toiminto on linkki samassa virkkeessä. Rivittyy kapealla kuin
   teksti.

## Sivun kaksi puolta

Katkoviivalla merkityt, upotetut alueet ovat **arvioijan työkaluja**: haku,
suodattimet, simuloidut tapahtumat ja inventaarion tiedot. Ainoa tuotetta
esittävä alue on **Habitat-näkymä**. Sen sisällä kaikki painikkeet toimivat,
eikä mikään niistä tee oikeaa pyyntöä.

- **Selaus:** Edellinen / Seuraava tai `j` / `k` (myös nuoli ylös / alas),
  `/` siirtää hakuun, `Esc` tyhjentää sen. Haku osuu ID:hen, palveluun,
  kohtaan, nykyisiin teksteihin ja ehdotukseen. Suodatus sijoituksen ja
  palautumistavan mukaan, ryhmittely alueen, sijoituksen, palautumisen tai
  palvelun mukaan. Suunnan vaihto (1–3, nuolet vasen / oikea) säilyttää
  valitun tapauksen, haaran ja simulaation tilan.
- **Vertailu:** nykyiset suomenkieliset tekstit ja toiminnot vasemmalla,
  ehdotus oikealla. Lähteen mallit näytetään synteettisin arvoin täytettyinä
  (pisteviiva-alleviivaus); mallin alkuperäinen muoto ja lähdeviitteet ovat
  kohdassa *Lähteet ja mallit*. Malleja ei suoriteta: ne pilkotaan ja
  täytetään kiinteästä taulukosta.
- **Simulointi:** arvioija valitsee, miten isäntä vastaa seuraavaksi (oma
  uusinta onnistuu tai epäonnistuu, luku löytää tai ei löydä muutosta,
  Habitat-yhteys katkeaa tai palaa). *Kolme yhtä aikaa* näyttää kehyksen
  katkon, synkronoinnin uusinnan ja epävarman kirjoituksen samassa näkymässä.

## Mitä näkymä ei väitä

- Rivissä ei ole yritysnumeroa, kelloa, laskuria eikä syytä, jota
  inventaariossa ei ole.
- Epävarma kirjoitus ei saa uusintapainiketta. ”Luku ei löydä muutosta”
  jättää rivin paikalleen; vain löytynyt sama muutos poistaa sen.
- Tilan uudelleenluku ja toiminnon uusinta ovat eri tiloja, eri merkein ja
  eri lisätiedoin.
- Yhteyden paluu Habitatiin ei kuittaa yhtään riviä. Katkon aikana rivit ovat
  ”viimeksi tiedettyjä” eivätkä pyöri.
- *Habitatin kehys*, *Nykyinen säilyy* ja *Ei riviä* eivät piirrä riviä, vaan
  selityksen. *Ei vielä havaittavissa* piirtää rivin katkoviivakehyksessä
  havainnollistuksena, ilman tapahtumia.

## Rajat

- Rivin ympäristö on kuusi kaavamaista pohjaa (työkalukutsu, vuoro,
  asetuskortti, ikkuna, paneeli, kirjoituskenttä) tuotannon komponenteista.
  Pohja valitaan tapauksen `surface`-tekstistä, joten se näyttää rivin
  paikan, ei kyseisen näkymän tarkkaa ulkoasua.
- Lisätietojen lause (”Tila luetaan itsestään uudelleen…”) ja Sana-suunnan
  neljä sanaa ovat tämän kierroksen ehdotuksia, johdettu `recovery.mode`sta.
  Inventaariossa niitä ei ole. `mixed`-tapauksille ei ole yhtä totta olevaa
  lausetta, joten ne näyttävät vain kohteen ja saavat sanan *Tiedoksi* tai
  *Odottaa sinua*.
- Kirjautumista tai avainta vaativa toiminto avaa simuloidun vaiheen
  (Valmis / Peruuta), ei tuotannon ikkunaa.
- Korkean kontrastin teemaa ei ole tarkistettu.

## Rakennus

```
node build-round.mjs rounds/2026-12-15-hairiorivi-dxwfq1
node check-round.mjs rounds/2026-12-15-hairiorivi-dxwfq1 --out <kuvahakemisto>
```

`window.hairiorivi` kertoo upotetut ID:t ja mallit, joita täyttö ei osannut
ratkaista (tyhjä lista).

## Kysymykset

- Riittääkö Merkki-suunnan kaksi merkkiä erottamaan uusinnan ja tilaluvun,
  vai tarvitaanko Sana-suunnan sana tai Viiva-suunnan lause?
- Saako rivin lisätiedoissa olla palautumistavasta johdettu vakiolause, vai
  pitääkö jokaiselle tapaukselle kirjoittaa oma?
- 95 tapauksella 116:sta ei ole rivitoimintoa. Onko se oikea määrä, vai
  pitäisikö osan `manual`-tapauksista saada linkki oikeaan asetukseen?
