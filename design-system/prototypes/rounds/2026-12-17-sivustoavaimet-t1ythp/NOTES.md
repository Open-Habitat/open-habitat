# Sivustoavaimet · Palveluavaimet ironin kautta, käyttö ja rajat

Ensimmäinen kierros issuelle `site-api-keys`. Ylläpitäjä lisää avaimen mihin
tahansa HTTPS-rajapintaan (nimi, avain vain kirjoitettavana, otsakkeen malli,
täsmälliset sallitut osoitteet, testipyyntö), näkee käytön henkilöittäin ja
avaimittain pyyntöinä ja asettaa henkilökohtaisen päivärajan. Henkilö näkee
omat palvelunsa, oman käyttönsä ja täyden rajan sekä Asetuksissa että
keskustelussa. Palvelut, osoitteet ja ihmiset ovat keksittyjä.

Akseli: **mistä ylläpitäjän näkymä alkaa**: avaimesta, käytöstä vai
kaikesta kerralla. Lomake, testi, rajasäätimet, poiston vahvistus, henkilön
Käyttö-sivu ja keskustelu ovat kaikissa suunnissa samat.

| Suunta | Ensimmäinen näkymä | Muokkaus ja rajat | Hinta |
| --- | --- | --- | --- |
| 1 Lista | Palvelimen ylläpito › **Palveluavaimet**: lista avaimista (osoitteet, tämän päivän pyynnöt, Toimii / Ei toimi · 401), rivillä Avaa. | Avaimen oma sivu, jossa välilehdet **Asetukset** (avain …7Qx2, otsake, osoitteet, paikkamerkki, testi; Muokkaa, Poista) ja **Käyttö ja rajat** (oletusraja, ihmiset ja heidän rajansa). | Kahden askeleen päässä siitä, kuka käyttää mitä. Avainten välistä vertailua ei näe yhdeltä sivulta. |
| 2 Taulukko | Taulukko ihmiset × avaimet: tänään 47 / 50 ja palkki solussa, jaksoina Tänään / 7 pv / 30 pv. | Solu avaa henkilön rajan taulukon alle, ja sarakkeen otsikko avaa avaimen asetukset sivupaneeliin. Puhelimella sarakkeet ovat avainpainikkeiden rivi, ja henkilöt näkyvät lohkoina. | Ei mahdu leveyteen, kun avaimia on yli 5–6. Avaimen asetukset ovat piilossa, ja rikkinäinen avain näkyy vain varoitusmerkkinä otsikossa. |
| 3 Kortit | Jokainen avain on yksi auki oleva kortti: tiedot, viimeisin testi ja Kokeile, sitten käyttö ja käyttäjäkohtaiset rajat. | Muokkaus kortin sisällä. **Tallennus vaatii onnistuneen testipyynnön** sillä otsakkeella, avaimella ja osoitteilla, jotka tallennetaan. | Sivu kasvaa nopeasti: neljä avainta tekee jo pitkän vierityksen. Käyttäjäkohtaisia rivejä näkyy vain niistä, jotka ovat käyttäneet avainta. |

Yhteistä kaikille suunnille:

- **Avain** lähetetään kerran, ja takaisin näkyy vain sen loppu (…7Qx2). Kun
  avaimen vaihtaa, agenttien paikkamerkki ei muutu, joten käynnissä olevat
  työt jatkuvat.
- **Otsake**: valmiit mallit `Authorization: Bearer`, `x-api-key` ja
  `xi-api-key` sekä Muu, kaikki vapaasti muokattavina. `{avain}` merkitsee
  paikan. Ilman sitä tai ilman muotoa `Nimi: arvo` tulee virhe.
- **Osoitteet** ovat täsmällisiä. Jokerimerkki, `https://`, polku, portti ja
  IP-osoite hylätään syyn kanssa, samoin osoite, joka on jo toisella
  avaimella.
- **Testipyyntö** on `GET` ensimmäiseen osoitteeseen ja valittuun polkuun
  ironin kautta, samaa reittiä kuin agentin pyyntö. Tuloksessa näkyvät tila,
  aika ja palvelun vastaus selkokielellä. Prototyypissä Videopajan avain
  palauttaa 401, jotta rikkinäisen avaimen tila näkyy.
- **Rajat** ovat pyyntöjä vuorokaudessa, ja ne uusiutuvat keskiyöllä.
  Avaimella on oletusraja (tai Ei rajaa). Henkilön oma raja palautetaan
  oletukseen tuotannon `LimitReset`-kuvakkeella. Raja 0 ottaa palvelun
  henkilöltä pois, eikä palvelu silloin näy hänelle.
- **Henkilö** näkee Asetukset › Käyttö › *Palvelimen palvelut* -kortit:
  mihin palvelua käytetään, tänään 50 / 50, 7 pv ja 30 pv, täysi raja
  (oranssi palkki ja Callout: agentti saa vastauksen `429`, raja uusiutuu
  klo 00.00, rajasta päättää ylläpitäjä), rikkinäinen avain (punainen) ja
  avattavana kohtana osoitteet ja oma paikkamerkki.
- **Keskustelussa** agentti kertoo, että kolmas pyyntö palasi `429`, ja
  Habitat lisää viestin alle `ServiceFailureRow`-rivin *Tiedoksi · Kuvagen:
  päivän raja täynnä (50 pyyntöä)* ja painikkeen Näytä käyttö. Kentän
  yläpuolella on lyhyt vihje kuten Käyttö 8 -kierroksella. Kun ylläpitäjä
  nostaa Mikon rajaa, ilmoitus katoaa.

Yläpalkki: Näkymä (Ylläpitäjä, Mikon käyttö, Keskustelu), *Mikon
Kuvagen-raja täynnä* sekä Teema (Päivä, Yö, Kontrasti). Tila säilyy näkymästä
toiseen, joten ylläpitäjän muutos näkyy heti Mikon sivulla ja keskustelussa.

Tuotannon osat: `SectionCard`, `SectionRow`, `SectionLead`, `SectionSubhead`,
`PeopleList`/`PeopleRow`, `UsageFigure`, `LimitReset`, `NumberStepper`,
`Segmented`, `ControlButton`, `Callout`, `Surface`, `LetterMark`,
`ServiceFailureRow`, `AgentHeader`, `ConversationTimeline`, `Composer` ja
Settings-tyylit. Omia ovat lomakkeen kentät, testirivi, taulukko ja
sivupaneeli.

## Suositus

**Lista** ja siihen Korteista yksi sääntö: uuden avaimen voi tallentaa vasta,
kun testipyyntö on onnistunut, ja otsakkeen tai osoitteiden muutos vaatii
uuden testin.

Perustelut: avaimia lisätään harvoin ja käyttöä katsotaan silloin tällöin,
mutta avainten määrä kasvaa. Lista ja avaimen oma sivu skaalautuvat sekä
avainten että ihmisten mukaan ja jatkavat nykyisen AI-avain-sivun tapaa (avain
on oma asiansa, eikä se näy takaisin). Taulukko vastaa parhaiten kysymykseen
"kuka käyttää mitä", mutta se hajoaa sarakkeiden määrään ja piilottaa
avaimen terveyden. Korttien testisääntö on kuitenkin juuri se varmistus,
jota issue pyytää: väärään otsakkeeseen tai osoitteeseen mennyt avain
huomataan ennen kuin agentit käyttävät sitä. Jos ihmisiä ja avaimia on
myöhemmin paljon, Taulukon näkymän voi lisätä Listan sivulle 7 päivän
yhteenvedoksi.

## Kysymykset Jarille

1. Riittääkö raja **vuorokaudessa**, vai tarvitaanko myös kuukausiraja
   (videot ja kalliit kutsut)?
2. Saako henkilö pyytää rajan nostoa Habitatissa, vai riittääkö maininta
   "rajasta päättää Aino Virtanen"?
3. Saako ylläpitäjä ilmoituksen, kun avain lakkaa toimimasta (401 agentin
   pyynnöissä), vai riittääkö merkintä sivulla?
4. Pidetäänkö kenttä *Mihin sitä käytetään*? Se ei ole issuessa, mutta
   agentti ja henkilö tarvitsevat sen, jotta tietävät, mihin palvelu on.
5. Onko raja 0 oikea tapa ottaa palvelu pois yhdeltä henkilöltä, vai
   kuuluuko pääsy sivuston kytkimiin ja ryhmiin?

Host-tiedot, jotka näkymä olettaa: iron laskee pyynnöt henkilön oman
paikkamerkin mukaan ja palauttaa rajan täyttyessä `429`:n. Lisäksi Habitat
saa tiedon, että pyyntö hylättiin rajan takia, jotta keskusteluun voi tulla
ilmoitus. Viimeisin testitulos tallennetaan avaimen yhteyteen.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-17-sivustoavaimet-t1ythp
node design-system/prototypes/check-round.mjs rounds/2026-12-17-sivustoavaimet-t1ythp --out <oma-hakemisto>
```

Korkea kontrasti: Teema › Kontrasti tai `?theme=contrast`.
