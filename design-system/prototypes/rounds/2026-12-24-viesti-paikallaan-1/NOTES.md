# Viesti paikallaan, kierros 1

Kun viestiin tulee nopea vastaus, lähetetty kupla nousee noin 60 px ja laskee noin 45 px. Kierros näyttää, mikä voisi antaa periksi, jotta kupla pysyy paikallaan.

**Akseli: mikä antaa periksi.**

| Suunta | Mitä näet | Milloin oikea | Hinta |
| --- | --- | --- | --- |
| 1 Odottaa | Työrivi ja ”Sillä aikaa” -rivi tulevat vasta 3 sekunnin kohdalla | Valtaosa vastauksista tulee alle 3 sekunnissa | Kupla alkaa alempaa ja nousee enemmän kuin nyt. Ensimmäiset 3 sekuntia mikään keskustelussa ei kerro, että agentti työskentelee. Hitaammassa vastauksessa kupla yhä laskee |
| 2 Varattu | Kuplan alla on heti tyhjä paikka työriville ja lyhyelle vastaukselle. Kupla ei laske koskaan | Vastaukset ovat yleensä yhden tai kahden rivin mittaisia | Vanha teksti nousee lähetyksessä enemmän. Vastauksen alle jää tyhjää seuraavaan lähetykseen asti. Pidempi vastaus nostaa kuplaa |
| 3 Kasvaa alas | Kupla asettuu näkymän yläosaan ja kaikki uusi kasvaa sen alle. Seuraavat viestit täyttävät samaa sivua, kunnes tila loppuu | Vastausten pituus vaihtelee | Vanha keskustelu nousee sivun vaihtuessa paljon kerralla. Lyhyen vastauksen alle jää paljon tyhjää |
| 4 Kentässä | ”Sillä aikaa” -rivi on tyhjän viestikentän sisällä, joten kentän korkeus ei muutu | Vain lasku häiritsee | Vastaus nostaa kuplaa kuten nyt. Odottavien keskustelujen nimet eivät mahdu, ja puhelimessa rivi peittää osan kentän vihjetekstistä |

**Suositus: 3 Kasvaa alas.** Se on ainoa, jossa kupla ei liiku nopeassa eikä keskipitkässä vastauksessa. Se on myös jo tuotteen tapa: tässä näkymässä aloitettu keskustelu kasvaa alas ensimmäisestä viestistään, ja suunta tekee saman jatketulle keskustelulle. Uudelleen avattu keskustelu on kentän päällä kuten nyt. ”Sillä aikaa” -rivi voi jäädä ennalleen, koska sen lähtö ei enää liikuta mitään.

## Mitä nykyisin tapahtuu

Työrivi ei nosta kuplaa: sen paikka on varattu jo lähetyksessä. Kuplan nostaa **vastaus**, ja sen laskee kentän yltä poistuva ”Sillä aikaa” -rivi, joka näkyy vain, kun muut keskustelut odottavat sinua. Siksi pelkkä työrivin viivästys tai sen paikan varaaminen ei auta. Suunta 2 varaa paikan myös vastaukselle.

## Mitattu liike

Kuplan liike pikseleinä lähetyksestä vuoron loppuun: ylös / alas. Ikkuna 1440 × 900 ja 390 × 844. Lyhyt ja pitkä keskustelu antoivat samat luvut, paitsi suunnan 3 pitkässä vastauksessa 1440 pikselillä (267 lyhyessä, 290 pitkässä).

| | Pika 1 s | Keski 6 s | Pitkä 40 s |
| --- | --- | --- | --- |
| **1440** Nykyinen | 59 / 45 | 166 / 45 | 624 / 45 |
| Odottaa | 103 / 0 | 255 / 45 | 713 / 45 |
| Varattu | 0 / 0 | 60 / 0 | 519 / 0 |
| Kasvaa alas | 0 / 0 | 0 / 0 | 267–290 / 0 |
| Kentässä | 59 / 0 | 166 / 0 | 624 / 0 |
| **390** Nykyinen | 68 / 49 | 274 / 49 | 756 / 49 |
| Odottaa | 112 / 0 | 367 / 49 | 849 / 49 |
| Varattu | 0 / 0 | 168 / 0 | 650 / 0 |
| Kasvaa alas | 0 / 0 | 0 / 0 | 457 / 0 |
| Kentässä | 68 / 0 | 274 / 0 | 756 / 0 |

Tuotannon koodista synteettisessä testipalvelimessa mitattu nykyinen liike on sama: ensimmäinen yhden rivin vastaus nosti kuplaa 59 px (1440) ja 68 px (390), ja rivin poistuminen laski sitä 45 ja 49 px.

**Vanha teksti** liikkuu lähetyksen hetkellä kaikissa. Ensimmäisessä lähetyksessä se nousee 1440 pikselillä nyt 166 px, suunnassa 1 77 px, suunnassa 2 272 px, suunnassa 3 500–524 px ja suunnassa 4 121 px. Kun lähetät perään, suunnassa 2 se nousee joka kerta 180 px. Suunnassa 3 joka toinen lähetys ei liikuta mitään ja joka toinen vaihtaa sivun (338–361 px). Puhelimessa yksi lyhyt vaihto täyttää sivun, joten suunnassa 3 vanha teksti nousee joka lähetyksellä 198 px.

## Sivu

- **Toista lähetys** aloittaa alusta, **Lähetä perään** lähettää seuraavan viestin. Myös kenttä toimii: työn aikana lähetetty viesti menee jonoon.
- **¼ nopeus** hidastaa vuoron. Katkoviiva jää siihen, mistä kupla lähti.
- **Vertaa nykyiseen** vaihtaa samaan hetkeen ilman suuntaa. Nykyinen ei ole valittava suunta.
- Käyrä ja *Viesti nyt* mittaavat ruudulla olevaa lähetystä. *Mitattu*-rivi on yllä olevasta taulukosta.
- Valitsin tai näppäimet 1–4 vaihtavat suunnan, R toistaa.

## Mitä toteutus vaatisi

Hostilta ei tarvita mitään uutta. Suunnassa 3 keskustelun loppuun tulee tyhjä tila, joka pienenee samaa tahtia kuin vastaus kasvaa, ja sääntö, ettei kupla laske. Kierroksen `lock.ts` tekee tämän tuotannon oman seurannan (`useReadingPosition`, `useFollowLatest`) rinnalla. Tuotannossa sen pitää kuulua samaan seurantaan, koska kaksi vierityksen omistajaa riitelee. Erikseen on ratkaistava jonosta lähtevät viestit, agentin itse aloittamat vuorot, avatut työkalutulosteet, näppäimistön avautuminen puhelimessa ja ikkunan koon muutos.

Lukija, joka on vierittänyt ylös, pysyy paikallaan kaikissa suunnissa. Tämä on tarkistettu suunnissa 2 ja 3.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 3.)
2. Saako lyhyen vastauksen alle jäädä tyhjää, kunnes lähetät seuraavan viestin tai avaat keskustelun uudelleen? (Suositus: kyllä. Tilan sulkeminen siirtäisi juuri luettua vastausta.)
3. Kun pitkä vastaus täyttää sivun, seurataanko sen loppua kuten nyt? (Suositus: kyllä. Vaihtoehto on pysähtyä ja antaa sinun vierittää.)

## Rakentaminen, mittaus ja tarkistus

Tuotannosta tulevat sovelluskehys, keskustelu, työrivit, viestikenttä, ”Sillä aikaa” -rivi ja vieritys. Vastausten ajoitus, yläpalkin sisältö ja suuntien säännöt ovat kierroksen omia. Sisältö on keksittyä. ¼ nopeus hidastaa vuoron tapahtumia, ei selaimen omia alle 0,3 sekunnin siirtymiä; kuusisekuntisen vastauksen liike oli kummallakin nopeudella sama.

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-24-viesti-paikallaan-1
node design-system/prototypes/check-round.mjs rounds/2026-12-24-viesti-paikallaan-1 --out <kuvahakemisto>
node design-system/prototypes/rounds/2026-12-24-viesti-paikallaan-1/measure.mjs <kuvahakemisto>
```

`measure.mjs` kirjoittaa `measured.json`-tiedoston, jonka sivu näyttää, joten rakenna sen jälkeen uudelleen.
