# Sivustoavaimet 2 · Etusivu, Rajat ja Raportti

1. **Välilehdet**: yksi sivu ja välilehdet Avaimet | Rajat | Raportti, avaimen sivu omana sivunaan.
2. **Yhteenvedot**: etusivulla lista ja sen yllä kaksi yhteenvetoa (Rajat, Raportti), jotka avaavat omat sivunsa.
3. **Rinnakkain**: Rajat, Raportti ja avain avautuvat leveään paneeliin, ja avainlista jää sivuun valitsimeksi.

**Suositus: 2 Yhteenvedot.** Kysymykset Jarille ovat alempana.

Toinen kierros issuelle `site-api-keys`. Jarin palaute kierrokselta 1 oli,
että etusivu on Lista ja Rajat ja Raportti ovat omia näkymiään. Kierroksen
1 suunnista tuli siksi kokonaisuuden osia:

- **Etusivu = Lista**: avaimet, tila (Toimii / Ei toimi · 401), tämän päivän
  pyynnöt ja Lisää avain.
- **Avaimen sivu = Korttien sääntö**: asetukset ja testipyyntö. Uutta avainta,
  uutta salaisuutta, otsakkeen muutosta tai osoitteen muutosta ei voi
  tallentaa ennen kuin testipyyntö samoilla tiedoilla onnistuu. Jos tietoja
  muutetaan testin jälkeen, tallennus lukittuu uudelleen. Sivun lopussa on
  rivi *Käyttö ja rajat* ja painikkeet Rajat ja Raportti, jotka avaavat
  näkymät tähän avaimeen rajattuina.
- **Rajat = Taulukko muokkaimena**: ihmiset riveinä ja avaimet sarakkeina.
  Solussa on tämän päivän käyttö ja päiväraja palkin kanssa. Henkilön oma
  raja näkyy merkillä *oma* ja täysi raja merkillä *täynnä*. Ylimpänä on
  Oletus-rivi, jonka solu muuttaa avaimen oletusrajaa. Valittu solu avaa
  ikkunan alareunaan kiinnittyvän muokkaimen, jossa ovat askelsäädin,
  *Ota pois* (raja 0) ja *Oletukseen (50 / vrk)*. Suodatin *Poikkeukset*
  näyttää vain ihmiset, joilla on oma raja tai täysi raja.
- **Raportti (uusi)**: jaksoksi 7 pv tai 30 pv. Ylhäällä ovat luvut
  (pyynnöt, rajalla hylätyt `429`, käyttäjät ja toimimattomat avaimet).
  Niiden alla on *Huomattavaa*: milloin avain lakkasi toimimasta ja kuka osui
  rajaan kuinka monena päivänä, ja rivin painike *Muuta rajaa* avaa Rajat
  ja valitsee juuri sen solun. Lisäksi raportissa ovat Avaimittain ja
  Henkilöittäin. Päiväpalkeissa rajalla hylätyt päivät ovat oransseja, ja
  päivät, joina avain ei toiminut, on raidoitettu punaisella.

Akseli on se, **miten etusivulta päästään Rajoihin ja Raporttiin**. Kaikissa
suunnissa näkymät, lomake, testi, muokkain, henkilön Käyttö-sivu ja
keskustelu ovat samat. Sisältö on myös sama: 5 avainta ja 12 ihmistä, joten
taulukon leveys on todellinen ongelma.

| Suunta | Miten Rajat ja Raportti avautuvat | Milloin oikea | Hinta |
| --- | --- | --- | --- |
| 1 Välilehdet | Sivun otsikon alla ovat välilehdet Avaimet, Rajat ja Raportti. Avaimen sivu on oma sivunsa, ja paluulinkki vie takaisin Avaimiin. Sarakkeen valinta Rajoissa seuraa mukana Raporttiin rajauksena. | Ylläpitäjä vaihtaa usein näkymästä toiseen, ja kolme samanarvoista näkymää on helppo selittää. | Rajat ja Raportti eivät näy etusivulla lainkaan, joten täysi raja tai hylkäykset jäävät huomaamatta, ellei välilehteä avaa. Avaimen sivulla välilehdet katoavat. Taulukko saa vain asetussivun leveyden (720 px): viisi avainta mahtuu, kuudes vierittää. |
| 2 Yhteenvedot | Listan yläpuolella on kaksi yhteenvetoriviä. *Rajat* näyttää esimerkiksi tekstin "Oletusraja 4 avaimella · 3 omaa rajaa · 2 ilman palvelua · Täynnä tänään: Mikko (Kuvagen)", ja *Raportti* tekstin "7 pv: 4 640 pyyntöä · 12 hylätty rajalla · Videopaja ei ole toiminut 18.12. klo 8.40 alkaen". Kumpikin avaa oman sivun paluulinkillä. | Etusivulta näkee jo, tarvitseeko jotain tehdä, ja Rajat ja Raportti avataan vain silloin. | Yksi siirtymä lisää. Yhteenvetojen sanat on mitoitettava niin, etteivät ne kasva toiseksi raportiksi. Taulukolla on sama 720 px:n raja kuin Välilehdissä. |
| 3 Rinnakkain | Rajat, Raportti tai avain avautuu paneeliin, joka käyttää koko leveyden (asetusten navigaatio väistyy). Avainlista jää vasemmalle: Rajoissa se korostaa sarakkeen, Raportissa rajaa avaimeen ja avaimen sivulla vaihtaa avainta. Puhelimella paneeli on koko näkymä, ja siinä on paluulinkki ← Palveluavaimet. | Avaimia ja ihmisiä on paljon, ja taulukko tarvitsee leveyttä. | Uusi asettelumalli, jota muualla Asetuksissa ei ole. Sivulista toistaa etusivun listan, ja puhelimella sivulista puuttuu kokonaan. |

Yhteistä kaikille suunnille:

- **Kun avain lakkaa toimimasta**, ylläpitäjän yläpalkin kello näyttää
  tuotannon `StatusBell`-komponentilla palvelinryhmän vakavan ilmoituksen
  *Videopaja ei toimi*. Avattuna siinä lukee 18.12. klo 8.40 alkaen,
  14 agentin pyyntöä palasi 401, ja painike *Avaa Videopaja* vie avaimen
  sivulle. Avaimen sivulla toimimattoman avaimen ensisijainen toiminto on
  *Vaihda avain*. Kun uusi avain tallennetaan onnistuneen testin jälkeen,
  ilmoitus poistuu. Välilehdissä ja Rinnakkain-suunnassa etusivulla on
  lisäksi Callout; Yhteenvedoissa saman kertoo Raportti-rivi.
- **Puhelimella** taulukko näyttää yhden avaimen kerrallaan: ylhäällä ovat
  avainpainikkeet, sitten Oletusraja ja ihmiset, ja muokkain on sama.
  Taulukko vaihtaa tähän muotoon, kun sen oma tila jää alle 600 px:n.
- **Henkilön Käyttö-sivu ja keskustelu** ovat kierrokselta 1. Henkilö näkee,
  että rajasta päättää Aino Virtanen, eikä hänellä ole nostopyyntöä. Kun
  ylläpitäjä nostaa Mikon Kuvagen-rajaa Rajoissa, ilmoitus katoaa
  keskustelusta. Mikko ei näe Videopajaa, koska hänen rajansa on 0.

Ensimmäisen kierroksen avoimet kysymykset ovat tässä oletuksina, ja Jari
voi muuttaa niitä: raja on vain päiväraja (ei vielä kuukausirajaa);
nostopyyntöä ei ole, vaan henkilö näkee, kuka rajasta päättää; toimimaton
avain ilmoitetaan ylläpitäjälle kellon kautta; kenttä *Mihin sitä
käytetään* pysyy; raja 0 ottaa palvelun pois.

## Suositus

**Yhteenvedot.** Etusivu on edelleen lista, kuten Jari pyysi, mutta siltä
näkee myös, tarvitseeko jotain tehdä: kenen raja on täynnä tänään, montako
pyyntöä hylättiin ja mikä avain ei toimi. Rajat ja Raportti avautuvat
omina sivuinaan vain silloin, kun niitä tarvitaan. Sama kaava on jo
tuotannon Asetuksissa, joissa rivi (`LinkRow`) vie omalle sivulle. Välilehdet
piilottavat juuri sen tiedon, jonka vuoksi Rajat ja Raportti avataan.
Rinnakkain ratkaisee leveyden parhaiten, mutta se tuo Asetuksiin uuden
asettelun viidelle avaimelle, jotka vielä mahtuvat. Jos avaimia tulee
kuusi tai enemmän, Rajat-sivun voi myöhemmin leventää
Settings.css:n `.s-page.wide`-säännöllä (1000 px). Rinnakkain-suuntaa ei siihen tarvita.

## Kysymykset Jarille

1. Riittääkö Raportin jaksoiksi **7 pv ja 30 pv**, vai tarvitaanko
   kalenterikuukausi laskutuksen vertailua varten?
2. Avataanko Rajat suoraan **koko taulukkona** vai oletuksena
   *Poikkeukset*-suodattimella, jolloin näkyvät vain ihmiset, joilla on oma
   tai täysi raja?
3. Pitääkö kellon ilmoittaa myös silloin, kun **joku osuu rajaan
   toistuvasti** (esim. kolmena päivänä viikossa), vai riittääkö Raportin
   *Huomattavaa*-lista?

Host-tiedot, jotka näkymä olettaa (kierroksen 1 lisäksi): iron laskee
rajalla hylätyt pyynnöt henkilöittäin ja avaimittain päivän tarkkuudella,
ja Habitat huomaa avaimen lakanneen toimimasta agenttien pyyntöjen 401- tai
403-vastauksista, ei vain ylläpitäjän testistä. Sen hetki ja epäonnistuneiden
pyyntöjen määrä tallennetaan. Päiväkohtaiset luvut säilyvät vähintään 30
päivää.

Tuotannon osat: kierroksen 1 osat ja lisäksi `StatusBell`. Omia ovat
välilehtirivi, yhteenvetorivit, rajataulukko ja sen muokkain, päiväpalkit
sekä Rinnakkain-suunnan sivulista ja paneeli.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-20-sivustoavaimet-k2
node design-system/prototypes/check-round.mjs rounds/2026-12-20-sivustoavaimet-k2 --out <oma-hakemisto>
```

Korkea kontrasti: Teema › Kontrasti tai `?theme=contrast`.
