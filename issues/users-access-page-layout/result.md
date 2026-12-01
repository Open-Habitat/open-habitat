# Result: users and access page with many people

## Kierros 1

Prototyyppi: `design-system/prototypes/rounds/2026-12-01-kayttajat-ja-paasy-1/`
(rakennus ja tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).
Sivu on tuotannon asetuskehys osiossa Käyttäjät ja pääsy, ja vain
henkilölista vaihtuu suunnan mukaan. Sisältö on yksitoista keksittyä
henkilöä: oma rivisi, kaksi ylläpitäjää, kolme käyttäjää (yksi tiimin
kautta, yhdellä yhdeksän oletusrepoa ilman pääsyä), neljä sallittua, jotka
eivät ole kirjautuneet, ja yksi poistettu.

**Akseli: henkilölistan asettelu.**

- **1 · Rivit**: rivillä on tunnus, nimi ja yksi tilarivi (tila · viimeksi
  tai sallittu · puuttuvien repojen määrä). Rivin painallus avaa
  paikalleen tiedot nimettyinä riveinä ja toiminnot.
- **2 · Ryhmät**: Ylläpitäjät, Käyttäjät, Ei vielä kirjautuneet ja Poistetut
  ovat omia korttejaan otsikoineen (tuotannon `PeopleList`). Rivi on yksi
  rivi, ja jokaisella on samat kuvaketoiminnot samoilla paikoilla: rooli ja
  punainen poisto.
- **3 · Taulukko**: Henkilö-sarake vie leveyden, Tila ja Viimeksi ovat kapeita
  sarakkeita, ja kaikki toiminnot ovat rivin ⋯-valikossa (Tiedot…, rooli,
  Poista…). Puhelimessa tila siirtyy nimen alle ja Viimeksi jää pois.

Suositus on 1. Jokainen rivi on yhtä matala ja kertoo tilan yhdellä
silmäyksellä. Toimintoja ei näy ennen kuin henkilö avataan, joten oikea
reuna pysyy tasaisena ja poisto on aina harkittu teko. Sama rivi toimii
myös puhelimessa sellaisenaan. 2 näyttää ryhmät parhaiten mutta toistaa
suodattimen, ja sen kuvaketoiminnot ovat tiheät. 3 on tiivein, mutta
toiminnot jäävät valikkoon, eikä taulukko mahdu puhelimeen sarakkeineen.

Kaikissa suunnissa sama:

- Tunnus ei katkea kesken sanan, vain omasta yhdysmerkistään. Unix-tili,
  viimeksi, ylläpitäjyys, käyttöönotto ja kotihakemisto eivät pinoudu
  henkilösarakkeeseen. Ne ovat avattavissa tiedoissa (1, 3) tai yhdellä
  rivillä (2).
- Käyttöönoton puuttuvat repot näkyvät lukuna ("9 oletusrepoa ilman
  pääsyä"). Nimet aukeavat pyynnöstä rajatun korkeuteen ruutuun, ja nimi
  rivittyy kauttaviivasta ja yhdysmerkeistä eikä merkki kerrallaan.
- Toiminnot ovat samat ja samassa järjestyksessä joka rivillä: rooli (*Tee
  ylläpitäjäksi* tai *Poista ylläpitäjyys*), palautettavalla *Palauta
  pääsy*, viimeisenä yksi *Poista…*. *Poista pääsy* ja *Poista henkilö* eivät
  ole enää vierekkäin.
- Poistoikkuna selittää eron. Kirjautunutta henkilöä poistettaessa se
  kysyy, poistetaanko **vain pääsy** (Unix-tili ja tiedostot jäävät, pääsyn
  voi palauttaa) vai **henkilö kokonaan** (palvelut, linkit ja kotihakemisto,
  14 päivän armonaika tai heti, vahvistus kirjoittamalla tunnus). Ennen
  kirjautumista poistetaan vain sallinta, eikä valintaa tarvita.
  Poistetulle jää vain henkilön poisto.
- Oma rivisi sanoo *Sinä*, eikä siinä ole poistoa. Rooli ja pääsy tulevat
  palvelimen asetuksista, ja rivi kertoo sen.
- GitHub-tunnus- ja tiimikenttä, tiimirivi ja suodatin ovat tuotannon
  komponentteja sellaisinaan.

Näkymä olettaa hostilta saman kuin nyt (`AccessView`): uutta tietoa ei
tarvita. Puuttuvien repojen määrä lasketaan käyttöönottokuitin riveistä.

Tarkistus: `check.mjs` meni läpi kaikissa kolmessa suunnassa Päivä- ja
Yö-teemalla leveyksillä 1440 ja 390 (292 tarkistusta, konsoli puhdas, ei
verkkopyyntöjä). Ruutukaappaukset (58 kpl) ovat hakemistossa
`/var/tmp/agent-keep/users-access-page-layout/kierros-1/`.

### design.md:n säännöt, joita kierros noudattaa

- Ilme ja luettavuus: ei sivuraitaa eikä `inset`-varjoa (`check.mjs` hylkää
  ne). Yksi ensisijainen toiminto kerrallaan, toissijaiset hillittyinä. Tila
  näkyy merkistä ja sanasta (tuotannon `StateMark`). Koneelliset tunnisteet
  (Unix-tili, repot) ovat monospacella. Pitkä teksti saa kasvattaa sisältöä
  peittämättä toimintoja.
- Kuvake voittaa sanan (2): kuvakepainikkeella on saavutettava nimi ja
  vihje, joka kertoo teon ja kohteen ("Tee @li ylläpitäjäksi").
- Painikkeet: roolit `row` ja `page` tuotannon `ControlButton`illa. Poisto
  on viimeinen, vähintään `--ah-s4` erillään edellisestä, punaisena ikonina
  toissijaisella pinnalla. Toiminnot ovat yksi nimetty `role=group`.
- Palvelinosioiden normi: johdanto kortin yllä ja henkilölista väliotsikon
  alla omana korttinaan sarakeotsikoineen (2 ja 3; 1 poikkeaa tästä
  tarkoituksella, koska sillä ei ole sarakkeita).
- Nykyinen kohde erottuu neutraalilla pinnalla (`--ah-current`, avattu rivi
  suunnassa 1). Vähennetty liike poistaa nuolen kääntymisen.

### Kysymykset Jarille

1. Mikä suunta? (Suositus 1.)
2. Saako *Poista…*-ikkunan valinta "vain pääsy / henkilö kokonaan" korvata
   nykyiset kaksi erillistä painiketta ja ikkunaa, vai pitääkö henkilön
   poiston olla erillinen, vaikeammin saavutettava teko?
3. Pitääkö suodattimen jäädä, jos valitset suunnan 2, jossa ryhmät jo
   jakavat listan tilan mukaan?

### Päätökset myöhempää tarkistusta varten

- **Kenen pääsy poistetaan ensin.** Kirjautuneelle oletus on *Vain pääsy*.
  Vaihtoehto olisi, ettei oletusta ole lainkaan. Valitsin oletuksen, koska
  pääsyn poisto on palautettavissa ja henkilön poisto vaatii lisäksi
  tunnuksen kirjoittamisen.
- **Kaksi ylläpitäjää ja oma rivisi.** Tulkitsin briefin niin, että omistajan
  oma rivi on kahden nimetyn ylläpitäjän lisäksi, joten ylläpitäjiä on
  kolme. Vaihtoehto oli, että oma rivi olisi toinen kahdesta.
- **Poistetun palauttaminen.** *Palauta pääsy* vie henkilön takaisin
  käyttäjäksi. Tuotannon välitila "Ei vielä kirjautunut" jää pois, koska
  tili on jo olemassa.
- **Jaettujen linkkien rivi** jäi pois kierroksesta. Tuotanto ei piirrä sitä
  palvelimella, jolla linkit ovat pois käytöstä eikä niitä ole.
- **Odottava tila.** Muutokset tapahtuvat heti, eikä tuotannon "odottaa
  palvelinta" -merkkiä näytetä. Toteutus pitää merkin rivin tilarivillä
  (1, 2) tai Tila-sarakkeessa (3).
- **Suodattimen kääntyminen puhelimessa** kahdelle riville on tuotannon
  `Segmented`-käytöstä, eikä kierros muuttanut sitä.

## Toteutus (suunta 1 · Rivit)

Tuotannossa `web/src/components/ServerAccess.tsx`: henkilö on tunnus ja
yksi tilarivi (tilamerkki · sallittu/poistettu/viimeksi · puuttuvien
oletusrepojen määrä), ja kaikki rivit ovat yhtä matalia. Rivin painallus
avaa paikalleen tiedot nimettyinä riveinä (GitHub, Unix-tili, rooli,
pääsy, viimeksi, käyttöönotto, AI-avain, kotihakemisto, poiston tila) ja
toiminnot yhtenä ryhmänä järjestyksessä rooli, palauta/salli, peru poisto,
*Poista…* viimeisenä. Puuttuvat oletusrepot ovat luku, jonka nimet aukeavat
syittäin rajatun korkeuteen ruutuun. GitHub-tunnus- ja tiimikenttä,
tiimirivit, lähtijäilmoitukset ja suodatin ovat ennallaan. Epävarman rivin
*Päivitä* ja kieltäytymisen syy näkyvät rivillä avaamatta.

Yksi *Poista…* korvaa *Poista pääsy*- ja *Poista henkilö* -painikkeet.
Ikkuna tarjoaa vain sen, mitä vanhat painikkeet tarjosivat samoilla
ehdoilla: kirjautuneelle valinnan *Vain pääsy* (oletus, sama `remove`) tai
*Henkilö kokonaan* (sama `removePerson`, armonaika tai heti, tunnus
kirjoitettava), sallitulle vain sallinnan poiston, poistetulle vain
henkilön poiston. Host-operaatioihin tai sopimukseen ei tullut muutoksia;
`ServerAccessSettings.tsx` on ennallaan.

Testit: `ServerAccess.test.tsx` (kaikki tilat, rivin avaus, molemmat
poistopolut ja niiden tarjoamisehdot, oma rivi, repot pyynnöstä),
`ServerAccessSettings.test.tsx`, ja selaimessa `server-access.spec.ts`
(lisäys/poisto/palautus, epävarma vastaus, ylläpitäjän nimeäminen, tiimi,
henkilön poisto armonajalla, peruminen ja heti, sekä uusi asettelutesti:
rivit yhtä matalia, oman rivin teksti ei mene päällekkäin, ei sivuttaisvieritystä,
toimintojen välit, axe ja poistoikkuna mahtuu; työpöytä vaalea suomeksi ja
puhelin tumma englanniksi), `onboarding-default-repos.spec.ts`,
`site-ai-key.spec.ts`, `account-settings.spec.ts`. Uudet tarinat
`ManyPeople` ja `ManyPeoplePhone`.

Ruutukaappaukset (labra, yksitoista keksittyä henkilöä, työpöytä ja
puhelin, vaalea ja tumma, FI/EN, suljettu, oma rivi auki, rivi ja repot
auki, poistoikkuna kummallakin valinnalla):
`/var/tmp/agent-keep/users-access-page-layout/toteutus/`, tehty
skriptillä `web/lab/capture-users-access.mjs`.

### Päätökset myöhempää tarkistusta varten

- **Oma rivi ei voi sanoa *Sinä*.** Selain ei tiedä, mikä rivi on
  kirjautuneen ylläpitäjän: pääsylistassa, istunnossa tai snapshotissa ei
  ole kirjautuneen GitHub-id:tä, ja `self`-ominaisuutta ei ole koskaan
  välitetty. Vaihtoehto oli lisätä sopimukseen näyttötieto (esim.
  `self: true` riville), mutta brief kielsi sopimusmuutoksen. Raportoitu
  ongelma, palvelimen asetuksista tulevan operaattorin rivi, näkyy nyt
  oikein: rooli tilarivillä ja tiedoissa, ja avattuna se kertoo, että pääsy
  tulee palvelimen asetuksista. `self` on toteutettu (Sinä tilarivillä, ei
  toimintoja, selitys) valmiiksi sitä varten, että host joskus nimeää
  rivin.
- **Oma rivi ilman toimintoja.** Kun `self` tunnetaan, rivillä ei ole
  mitään toimintoa (kierroksen mukaisesti), vaikka host sallisi oman pääsyn
  poiston tai itse nimetyn roolin poiston. Vaihtoehto oli jättää ne;
  valitsin pois, koska molemmat lukitsisivat ylläpitäjän ulos tältä
  sivulta, ja toinen ylläpitäjä voi tehdä ne.
- **Yksi avoin rivi kerrallaan.** Toisen rivin avaaminen sulkee edellisen.
  Vaihtoehto oli sallia useampi; yksi pitää listan lyhyenä ja vastaa
  kierrosta.
- **Puuttuvat repot kattavat kaikki luovuttamatta jääneet** (ei pääsyä, ei
  tarkistettu, ei vastausta), ei vain *ei pääsyä*. Rivillä luku sanoo
  "N oletusrepoa puuttuu", ja nimet ovat syittäin ryhmiteltyinä.
- **Explain-kortit** UA01 (henkilön rivi) ja UA02 (*Poista…*) lisättiin;
  vanhoilla painikkeilla ei ollut omaa korttia.
