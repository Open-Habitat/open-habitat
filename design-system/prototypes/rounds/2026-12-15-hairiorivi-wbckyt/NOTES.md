# Häiriörivi · tapaukset ja tekstit

Jatkokierros valitulle Rivi-suunnalle (kierros `2026-12-15-palveluhairio-psh7w1`).
Kierros käy läpi inventaarion kaikki 116 tapausta
(`issues/service-unavailable-uniform/row-cases.json`). Inventaario upotetaan
rakennukseen sellaisenaan, eikä sitä muokata.

Akseli: miten tiivis rivi kertoo kohteensa ja tarjoaa ainoan toimintonsa.
Lause, toiminto ja tapaus ovat kaikissa suunnissa samat. Suunnan vaihto pitää
valitun tapauksen ja simulaation tilan.

1. **Lause**: merkki, ehdotettu lause ja hiljainen toiminto yhdellä rivillä.
   Kohde (palvelu · toiminto) avautuu nuolesta.
2. **Otsake**: pieni kohdeotsake rivin yllä, lause ja toiminto sen alla.
   Mitään ei piiloteta, ja rivi vie kaksi riviä tilaa.
3. **Jatke**: rivi on sisennetty kohteen jatkeeksi tonin värisen reunaviivan
   kanssa. Toiminto on tekstilinkki, ja kohde avautuu lausetta painamalla.

## Sivun osat

- **Vasemmalla (arviointi):** haku tunnisteesta, palvelusta, toiminnosta sekä
  nykyisestä ja ehdotetusta tekstistä, sijoitussuodattimet lukumäärineen,
  palautumistavan suodatin ja ryhmittely (ryhmä, sijoitus, palautuminen tai ei
  ryhmittelyä).
- **Keskellä:** ylhäällä tapauksen siirtimet (Edellinen/Seuraava, J/K) ja
  suunnan yhden rivin kuvaus. Niiden alla on kehystetty Habitat-näkymä, joka on
  ainoa tuotetta esittävä osa. Kun leveys on 900 px tai alle, kaikki on yhdessä
  vierityksessä ja Näkymä/Tiedot/Tapaukset-välilehdet hyppäävät osiin.
- **Oikealla (arviointi):** Simuloi-paneeli, mitä tapahtui, nykyinen ja
  ehdotus rinnakkain, haaravalinta (`variants`), mallien lähdemuoto,
  esimerkkipalvelun valinta, palautuminen ja rajat. Lähteet ja lainausten
  paikat ovat avattavan osion takana.

Aloitustapaus on `microsoft-mcp-unknown-write`.

## Miten sijoitukset erotetaan

- `inline`: rivi piirretään yhteyteen, joka on päätelty pinnasta
  (keskustelu, asetuskortti, ikkuna, selainpaneeli, worker, työtila, ajastus
  tai kirjoituskenttä).
- `keep-existing` ja `no-row`: rivin paikalla on raidallinen ja katkoviivainen
  *Arvioijan merkintä*, joka kertoo syyn. Käyttöliittymää ei keksitä.
- `not-yet-observable`: rivi näkyy oranssissa katkoviivakehyksessä, jossa lukee
  "Havainnollistus · ei nykyisistä tiedoista".
- `habitat-frame`: tuotannon banneri tuotannon tekstein. Saman näkymän
  `microsoft-mcp-unknown-write`- ja `sync-pass-remote`-rivit näyttävät
  vaaditun yhdistelmän. Yhdistä palauttaa yhteyden, mutta kumpikaan rivi ei
  kuittaannu.
- Jos tapauksella ei ole kiinteää suomenkielistä tekstiä, nykyisen sarakkeessa
  lukee "Ei näyttöä" ja inventaarion `absence`.
- `agent-only` ja `not-detectable` saavat merkinnän siitä, ettei
  tuotenäkymällä ole tilaa.

## Mallit ja simulaatio

Tekstimallit (`${…}`) jäsennetään datana (tunniste, `a ?? "x"`,
`c ? "x" : "y"`), eikä niitä koskaan suoriteta. Synteettiset arvot ovat
`template.ts`:ssä, ja korvattu kohta on alleviivattu pisteviivalla. Aidosti
avoimet arvot, kuten `${why}`, näkyvät muodossa ‹palvelun oma syyteksti›.

Simuloi ei tee oikeita pyyntöjä:

- Habitat-yhteyden voi katkaista ja palauttaa missä tahansa tapauksessa.
  Katkon aikana rivin toiminto ei ole käytettävissä eikä havaintoja tule.
  Paluu ei kuittaa riviä.
- Automaattiset tilat (`auto_*`, `on_use`, `mixed` ilman toimintoa):
  *Onnistuu* poistaa rivin hiljaa. *Sama tulos* jättää rivin ennalleen ilman
  laskuria.
- Kirjaudu/Yhdistä uudelleen/Aloita alusta avaa kirjautumisikkunan ja
  Vaihda avain/tunnus avainikkunan. Tuloksen (onnistuu/ei) valitsee arvioija.
  Tunnistetussa kirjautumisestossa odottava viesti lähtee vasta, kun korjaus on
  vahvistettu.
- Yritä uudelleen ja Tarkista tekevät yhden synteettisen luvun.
- Epävarma kirjoitus keskustelussa: rivillä ei ole Yritä uudelleen -toimintoa.
  "Kirjoita tarkistuspyyntö" täyttää vain kirjoituskentän, ja viesti lähtee
  vasta Lähetä-painikkeesta. Agentin vastaus erottaa "löytyi" ja "ei löytynyt
  (ei vielä varmista, ettei lähtenyt)". Rivi jää historiaan.
- Epävarma kirjoitus asetuksissa: "Kortti luetaan uudelleen" päivittää kortin,
  ja rivi jää.

## Mitä kierros olettaa hostista

Ei uutta host-käyttäytymistä. Yhteyden valinta (`ctxOf`) on pinnan nimestä
tehty esitysvalinta eikä reittitieto. Synteettinen kello (10.42/10.44) on
mukana vain nykyisissä malliteksteissä ja simuloidussa kortin tilassa. Rivin
ehdotettuun lauseeseen aikaa ei lisätä.

## Kysymykset

- Mikä suunta kantaa parhaiten tapaukset, joissa on toiminto (kirjautuminen,
  avain): hiljainen painike (1), toissijainen painike (2) vai tekstilinkki (3)?
- Riittääkö kohde (palvelu · toiminto) avattavana (1, 3), vai pitääkö se näkyä
  aina (2), kun lause jo alkaa palvelun nimellä?
- Pitäisikö `not-yet-observable`-tapaukset näyttää prototyypissä vain
  merkintänä, kuten `no-row`, eikä havainnollistettuna rivinä?
