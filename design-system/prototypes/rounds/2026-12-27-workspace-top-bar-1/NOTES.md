# Kuinka paljon työtilan yläpalkissa pitää näkyä?

**Suosittelen suuntaa 3, Asetukset.** Työtilasivulta etsitään keskustelua tai aloitetaan uusi. Työtilan tunnistaa nimestä, polusta ja kuvakkeesta. Ääntä tai kuvaketta tuskin vaihdetaan joka käynnillä, eikä poistamista tarvitse tarjota yhtä näkyvästi kuin aloittamista. Tämä on arvio käytöstä, ei käyttölaskuri. Ratkaiseva kysymys on malli: pitääkö sen nimi nähdä ennen aloitusta painamatta mitään?

1. **Laatat.** Nykyinen Sarake ja tutut muokkauspaikat. Arvot näkyvät kokonaan, mutta puhelimessa lähes kolmannes näytön korkeudesta kuluu yhä palkkiin. Pitkä otsikko saa oman rivin.
2. **Nimi ensin.** Kuvake, ääni ja malli ovat pieniä painikkeita. Osoitin, sarkain tai valitsimen avaaminen kertoo, mitä merkki tarkoittaa. Toimittajan kuva ei yksin erota saman toimittajan malleja. Poisto on yhä näkyvissä, hieman erillään.
3. **Asetukset.** Ratas avaa toisen rivin. Siinä näkee äänen ja mallin nimet sekä löytää piilotuksen ja poiston. Nimeä ja kuvaketta voi edelleen muuttaa suoraan. Poisto on poissa arkitoimien vierestä, ei ilman vahvistusta. Mallin tarkistaminen kosketusnäytöllä maksaa painalluksen.
4. **Lähtökohta.** Nykyinen palkki katkaisuineen. Vertaa erityisesti tavallista työtilaa, pitkää polkua ja puuttuvaa moninpeliä.

## Mitä muutos maksaa?

Painallukset suljetusta palkista. Luvut päättyvät toiminnon käynnistykseen tai valintaan, eivät palvelimen vastaukseen.

| Tehtävä | Nyt | Laatat | Nimi ensin | Asetukset |
|---|---:|---:|---:|---:|
| Uusi keskustelu, uusi worktree tai polun kopiointi | 1 | 1 | 1 | 1 |
| Nimen muokkaus auki tai kuvakevalitsin auki | 1 | 1 | 1 | 1 |
| Äänen vaihto ja Valmis | 3 | 3 | 3 | 4 |
| Mallivalitsin auki | 1 | 1 | 1 | 2 |
| Piilota tai avaa poistotarkistus | 1 | 1 | 1 | 2 |

Mallirivin valinta lisää yhden painalluksen kaikissa. Tuotannon mahdollinen ajattelutason valinta ja sulkeminen eivät muutu. Äänivalitsimessa **Sama kuin oletus** on oma vaihtoehtonsa; valintamerkki erottaa sen myös samannimisestä työtilan äänestä. Mallivalitsin kertoo **Oma oletus** tai **Työtilan malli** ja antaa palata omaan oletukseen. Työtilan oma valinta ja samanniminen oletus ovat eri asioita.

Palkin mitattu korkeus pikseleinä (Chromium, `.ws-strip`, tavallinen / pitkä nimi ja polku, ilman prototyypin valitsimia ja kuvausta). Ikkunan leveys ei ole sama kuin palkin: sivun sisältö on enintään 860 px.

| Ikkuna | Laatat | Nimi ensin | Asetukset | Lähtökohta |
|---|---:|---:|---:|---:|
| 390 | 230 / 303 | 156 / 233 | 108 / 181 | 230 / 256 |
| 760 | 231 / 234 | 108 / 137 | 60 / 107 | 230 / 230 |
| 900 ja 1280 | 120 / 224 | 54 / 133 | 54 / 89 | 120 / 120 |

Nykyinen pitkä otsikko näyttää mahtuvan, koska osa jää pois. Asetukset avattuna tavallinen palkki on vastaavasti 201, 154 ja 157 px. Pitkä mallinimi kasvattaa Laattoja 900 px:n ikkunassa 120:stä 130 pikseliin.

## Moninpeli

`WorkspacePage` näyttää `StartMultiplayer`-osan, kun kokeilu on päällä, käyttäjätunniste ja CSRF-tunniste ovat saatavilla eikä työtila ole piilotettu. `readShares` tarkistetaan avattaessa ja ikkunan aktivoituessa. Ilmoitus syntyy jo ennen painallusta, jos `start_configured` on `false` (yhdyskäytävälle ei ole määritetty moninpeliä) tai kysely palauttaa `gone`. Myös jo yritetyn aloituksen `multiplayer_unavailable` tuottaa saman tekstin. Pelkästä tekstistä ei voi päätellä, kumpi tapahtui.

Leveässä palkissa `.ah-c2a-problem` on sijoitettu painikeryhmän alle varaamatta tilaa. **Kun toimintoa ei ole määritetty, jätetään sekä painike että ennakkoilmoitus pois.** Ylläpitäjän tauko (`site_rule: off`) on eri tilanne: syy näkyy omalla rivillään ennen kuvausta. Jo painetun toiminnon epäonnistumista ei koskaan vaieta: sama paikka, `role=alert`. Kokeile tilanteita Moninpeli puuttuu, Moninpeli tauolla ja Moninpeli käytössä.

## Toteutukseen

- Säilytä `WorkspaceStrip`-editori, `WorkspaceActions`-toimintojen ehdot, oikeat valitsimet, mallimerkit, selitteet ja poiston tarkistus. Worktree vain Git-päätyöpuulle. Älä johda asetuksen alkuperää merkkijonosta: käytä `ownSound`- ja `choice`-tietoja. Ei uusia palvelintietoja.
- Anna tekstin ja rivien kasvaa käännöksen mukaan. Siirrä pitkä otsikko omalle riville käytettävissä olevan tilan, ei prototyypin merkkimäärän perusteella. Tarkista myös välilyönnitön nimi, suurennus ja kaikki käyttöliittymäkielet. Suunnassa 3 kokoa avattavat toiminnot oikeasti rattaan jälkeiseen ryhmään myös sarkainjärjestyksessä. Lisää rattaalle Selitä-kortti.
- Prototyyppi käyttää tuotannon komponentteja ja tyylejä. Mallilaatan pinta vastaa `WorkspaceModelTile`a, mutta verkkohaku on korvattu lyhyellä paikallisella listalla. Kuvakevalitsin rajautuu emojeihin. Käynnistys, siirtymät, leikepöytä ja poisto on simuloitu. Ääni soi paikallisesti. Tämä on suomenkielinen vertailu, ei tuotannon kielitesti.

## Kokeilu ja video

Aja repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-27-workspace-top-bar-1
node design-system/prototypes/check-round.mjs rounds/2026-12-27-workspace-top-bar-1 --out "$TMPDIR/kuvat"
```

Avaa `design-system/prototypes/dist/2026-12-27-workspace-top-bar-1/offline.html`. Suunnat 1–4, nuolinäppäimet tai alapalkki. Sulje avoin valitsin Escillä. Tilanteen vaihto aloittaa esimerkin alusta. `?v=3&at=model#ah-theme=dark` tai samassa dokumentissa `window.showHeader(3, 'model')`. Odota `.v3 .ws-strip`, avoimessa valitsimessa myös `.ah-popover` ja `document.fonts.ready`. Teemat `light` ja `dark`.

Tilanteet järjestyksessä: `normal`, `long`, `own`, `default`, `plain`, `sound`, `model`, `missing`, `paused`, `allowed`, `wide`, `phone`. `own` ja `default` näyttävät saman pitkän mallin eri alkuperällä. Suunnassa 3 avaa `#settings`. `wide` varaa 900 px vieritettävää tilaa, `phone` enintään 390 px. Tarkkaa kuvausta varten käytä myös oikeaa ikkunaleveyttä, sillä kosketuskoko seuraa ikkunaa. Pelkkä palkki: `.ws-strip`. Ilmoitus ja kuvaus mukaan: `.ah-workspace-page`.
