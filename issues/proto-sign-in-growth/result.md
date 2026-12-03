# Sign-in growth demo: result

## Kierros 1: kutsut, yrityksen kirjautuminen ja liittäminen

**Lyhyesti:** demo on valmis Habitat-näkymäksi. Se jatkaa siitä, mihin
paikallinen kirjautuminen jäi, ja näyttää kuudessa vaiheessa, miten palvelin
kasvaa yhden omistajan palvelimesta työyhteisön ja yrityksen palvelimeksi.
Suuntia on kolme sille, **missä kirjautumista hallitaan**: päätteessä,
selaimessa vai jaettuna. Suositus on **C · Jaettu**. Valintaa varten alla on
kuusi kysymystä.

Round: `design-system/prototypes/rounds/2026-12-03-kirjautumisen-laajeneminen-1/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-1 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-03-kirjautumisen-laajeneminen-1/offline.html`
(one self-contained file, no network, embedded fonts). The picker reads
`A · Päätteessä`, `B · Selaimessa`, `C · Jaettu`. Each direction is
described in one line at the top of the page, with the recommendation under
them, so the differences are readable without switching.

### Sanat, joita demo käyttää

- **Pääsyavain** (passkey): kirjautumistapa ilman salasanaa. Laite (Mac,
  puhelin, Windows-kone) säilyttää avaimen ja kysyy sormenjäljen, kasvot tai
  PIN-koodin. Omistaja kirjautuu jo nyt näin.
- **Kertakäyttölinkki**: linkki, joka toimii kerran ja vanhenee. Omistaja
  sai sellaisen asennuksessa; tässä demossa omistaja tekee samanlaisen
  kollegalle (kutsulinkki).
- **Pääkäyttäjä ja SSH**: palvelimen ylläpitäjä, joka kirjautuu palvelimelle
  päätteestä (SSH) ja ajaa komentoja `sudo`-oikeuksin. Hän voi tehdä
  palvelimella mitä tahansa.
- **Asetustiedosto** (`site.json`): palvelimen asetukset tiedostona, jota
  vain pääkäyttäjä voi muuttaa. Muutos otetaan käyttöön komennolla
  `sudo open-habitat host apply`.
- **Yrityksen kirjautuminen** (kirjautumispalvelu): yrityksen oma palvelu,
  jolla työntekijät kirjautuvat kaikkiin työjärjestelmiin, esimerkiksi
  Microsoft Entra ID tai Google Workspace. Kun Habitat käyttää sitä,
  työntekijä painaa "Kirjaudu yrityksen tilillä", kirjautuu yrityksen
  sivulla ja palaa Habitatiin.
- **OpenID Connect** (OIDC): yhteinen standardi, jota lähes kaikki
  yritysten kirjautumispalvelut puhuvat. Yksi toteutus kattaa Entra ID:n,
  Google Workspacen, Keycloakin ja muut.
- **Palvelun osoite** (issuer), **sovelluksen tunnus ja salaisuus** (client
  ID, client secret) ja **paluuosoite**: kun Habitat rekisteröidään
  yrityksen palveluun, palvelu antaa Habitatille tunnuksen ja salaisuuden
  (kuin käyttäjätunnus ja salasana), ja Habitat kertoo paluuosoitteen,
  johon kirjautunut henkilö palautetaan.
- **Pääsylista** (`identities.admission`): palvelimen nykyinen lista siitä,
  ketkä saavat tilin. Ylläpitäjä sallii nyt GitHub-tunnuksia tai -tiimejä
  sekä asetustiedostossa että selaimessa.
- **Tunniste**: se, millä palvelin tunnistaa ihmisen. Demossa
  `local:…` (pääsyavaimella tullut), `github:<numero>` ja
  `oidc:<tiiviste>` (yrityksen palvelun osoitteesta ja henkilön pysyvästä
  tunnuksesta laskettu, päätetty 29.11.). Sähköposti ei ole koskaan
  tunniste.

### Mitä demossa kävellään läpi

Vasemmalla on kulku. Jokaiseen vaiheeseen voi hypätä, ja vihje kertoo, mitä
napsauttaa seuraavaksi.

1. **Omistaja kutsuu kollegan.** Omistaja (Aino) tekee kutsulinkin. Kollega
   (Eero) avaa sen omalla koneellaan, näkee kuka kutsui, valitsee
   Linux-tilin nimen ja luo pääsyavaimen. Hän päätyy omaan Habitatiinsa.
   Lopuksi omistaja näkee henkilölistan: nimi, miten kukin kirjautuu, rooli,
   Linux-tili ja tunniste.
2. **Yrityksen kirjautuminen.** Ylläpitäjä lisää yrityksen
   kirjautumispalvelun. Vasemmalta voi vaihtaa palvelun: Entra ID, Google,
   Keycloak (muu OpenID Connect) tai GitHub. Habitat tarkistaa asetukset ja
   kertoo paluuosoitteen. Sitten uusi työntekijä (Sanna) painaa
   kirjautumissivulla yrityksen painiketta, kirjautuu yrityksen sivulla
   (simuloitu, neutraali ulkoasu), valitsee tilin nimen ja on sisällä.
3. **Ketkä pääsevät sisään.** Kolme sääntöä: koko yritys (verkkotunnus),
   ryhmä tai vain listatut henkilöt. Googlella ryhmä ei ole valittavissa,
   koska Google ei kerro kirjautuessa ryhmiä. Lisäksi voi sallia yksittäisen
   henkilön sähköpostiosoitteella. Sivun alalaidan "Pääsylista" näyttää,
   mitä siitä tulee: sama lista kuin nyt, ja sääntö on siinä yksi rivi.
   Vasemmalta näkee myös, mitä ulkopuolinen näkee ("Ei pääsyä").
4. **Liittäminen.** Eero, jolla on pääsyavain, kirjautuu ensimmäistä kertaa
   yritystilillä. Habitat kysyy: "Onko sinulla jo tili tällä palvelimella?"
   Eero valitsee liittämisen ja vahvistaa sen vanhalla pääsyavaimellaan.
   Hänellä on edelleen yksi tili ja kaksi tapaa kirjautua.
   Toisin päin: Sanna, joka tuli yritystilillä, lisää itselleen pääsyavaimen
   Asetuksista.
5. **Kun yrityksen palvelu ei vastaa.** Yrityksen palvelu hylkää Habitatin,
   koska sovelluksen salaisuus on vanhentunut (Entra ID:ssä salaisuudet
   vanhenevat oikeasti). Muut näkevät kirjautumissivulla selvän ilmoituksen.
   Omistaja kirjautuu pääsyavaimella, näkee Asetuksissa syyn ja korjaa sen.
6. **Nykyiset GitHub-asennukset.** Mikään ei muutu: GitHub on yksi
   kirjautumistavoista, ihmiset, tunnisteet (`github:…`), jaetut keskustelut,
   moninpelin jäsenyydet ja GitHub-tiimien pääsy pysyvät. Uutta on vain, että
   jokainen voi halutessaan lisätä pääsyavaimen.

### Akseli ja suunnat

Akseli on **missä kirjautumista hallitaan**. Vaiheet 1, 2, 3 ja 5 erottavat
suunnat; kirjautuva ihminen (Eero, Sanna) näkee kaikissa saman.

| # | Suunta | Mitä se tarkoittaa käytännössä | Milloin se on oikea | Mitä se maksaa |
|---|---|---|---|---|
| A | **Päätteessä** | Kutsut, yrityksen kirjautuminen ja pääsysäännöt kirjoitetaan asetustiedostoon pääkäyttäjänä. Kutsulinkki tulee komennosta (`sudo open-habitat host invite`). Asetukset vain näyttävät tilan. | Kun palvelimen ylläpitäjä on aina sama ihminen kuin omistaja ja tottunut päätteeseen. | Jokainen kutsu ja jokainen sallittu ihminen vaatii SSH:n. Ylläpitäjä, jolla ei ole pääkäyttäjän oikeuksia, ei voi kutsua ketään. Nykyinen selaimessa salliminen jäisi pois tai pitäisi säilyttää erikseen. |
| B | **Selaimessa** | Omistaja kutsuu, lisää yrityksen kirjautumisen (palvelun osoite, tunnus, salaisuus) ja valitsee säännön Asetuksissa. Palvelin tallentaa ne itse. Rikkinäinen salaisuus vaihdetaan Asetuksista. | Kun ylläpitäjällä ei ole SSH:ta tai halua käyttää sitä, esimerkiksi hostattu palvelin. | Selaimesta voisi vaihtaa sen, kenen sanaan palvelin luottaa kirjautumisessa. Jos ylläpitäjän selainistunto kaapataan, kaappaaja voi lisätä oman kirjautumispalvelunsa ja päästää itsensä sisään pysyvästi. Salaisuus säilytetään palvelimen selainta palvelevassa osassa, ei pääkäyttäjän tiedostossa. |
| C | **Jaettu** (suositus) | Kutsut ja yksittäiset sallitut ihmiset Asetuksissa, kuten GitHub-tunnusten salliminen nyt. Yrityksen kirjautuminen ja koko yritystä koskeva sääntö (verkkotunnus tai ryhmä) asetustiedostossa. Asetukset näyttävät niiden tilan ja kertovat korjauksen komennon. | Useimmissa: kirjautumistapa asetetaan kerran, ihmisiä kutsutaan ja sallitaan jatkuvasti. | Yrityskirjautumisen korjaus (esimerkiksi vanhentunut salaisuus) vaatii SSH:n. Ylläpitäjä ilman pääkäyttäjän oikeuksia näkee vian syyn ja komennon mutta ei voi korjata sitä itse. |

**Mitä suunnat tarkoittavat valtuuksille** (kuka saa päättää mitä):

- **A:** kaikki valta pääkäyttäjällä (root). Selain ei voi muuttaa
  mitään kirjautumiseen liittyvää. Tämä on tiukin, mutta se ottaa pois
  nykyisen mahdollisuuden sallia ihmisiä selaimessa.
- **B:** omistaja selaimessa saa saman vallan kuin pääkäyttäjä
  kirjautumisen osalta: hän voi vaihtaa kirjautumispalvelun. Palvelimen
  selainta palveleva osa (gateway) kirjoittaa silloin kirjautumisen
  asetukset itse. Tämä on arkkitehtuurimuutos, joka siirtää valtaa
  pääkäyttäjältä selaimeen; se pitäisi päättää ennen toteutusta.
- **C:** pääkäyttäjä päättää, kenen sanaan palvelin luottaa (mikä
  kirjautumispalvelu ja mikä sääntö). Omistaja selaimessa päättää, ketkä
  yksittäiset ihmiset pääsevät sisään. Tämä on sama jako kuin nyt:
  GitHub-sovellus on asetustiedostossa, ja selaimessa sallitaan ihmisiä.

**Mitä suunnat tarkoittavat ensimmäisen vaiheen "yksi kirjautumistapa"
-päätökselle:** kaikissa kolmessa pääsyavaimet ovat aina käytössä, ja niiden
lisäksi on yksi yrityksen kirjautuminen (GitHub tai yksi OpenID Connect
-palvelu). A:ssa ja C:ssä asetustiedostoon mahtuu yksi; B:ssä Asetukset
tarjoavat "Vaihda palvelu…" eivätkä "Lisää toinen". Jos myöhemmin halutaan
useampi, A ja C lisäävät sen asetustiedostoon, B lomakkeeseen.

**Miksi suositus on C.** Kirjautumispalvelu on se, minkä sanaan palvelin
luottaa, kun joku sanoo olevansa joku. Sen vaihtaminen on harvinaista ja
vaikutukseltaan suurta, joten se kuuluu pääkäyttäjälle, ja sen salaisuus
pysyy pääkäyttäjän tiedostossa. Kutsut ja yksittäiset ihmiset taas ovat
arkea, ja niiden tekeminen selaimessa on jo nykyinen tapa. C ei siirrä
valtaa mihinkään uuteen paikkaan. Hinta on, että yrityskirjautumisen vika
korjataan päätteessä; demo näyttää, että pääsyavain päästää ylläpitäjän
silti sisään näkemään syyn.

### Mitä host-tietoja demo olettaa

- Kutsulinkki on samanlainen kuin omistajan asennuslinkki: salaisuus
  osoitteen `#`-osassa, kertakäyttöinen, kuluu vasta kun pääsyavain on
  luotu. Kutsuun kirjataan nimi ja rooli.
- Yrityksen kirjautumisen asetukset: palvelun osoite, tunnus, salaisuus
  (tiedostossa), painikkeen teksti. Palvelin hakee loput palvelun
  osoitteesta ja tarkistaa ne (`host apply` tai B:n Tarkista).
- Palvelin seuraa yrityksen kirjautumisen tilaa (toimii / hylkää /
  ei vastaa) ja näyttää sen Asetuksissa ja kirjautumissivulla.
- Pääsylistan rivit: `local:<id>`, `github:<numero>`,
  `oidc:yritys:domain:<verkkotunnus>`, `oidc:yritys:group:<ryhmän tunniste>`,
  `oidc:yritys:email:<osoite>` (sidotaan ensimmäisellä kirjautumisella
  henkilön `oidc:<tiiviste>`-tunnisteeseen).
- Liittäminen: yhdellä tilillä voi olla useampi tunniste (pääsyavain ja
  yritystili). Liitos tehdään vain, kun henkilö on todistanut molemmat
  samassa kulussa (yritystilin kirjautuminen ja vanha pääsyavain).
- Ensimmäisen yritystilikirjautumisen tilin nimi ehdotetaan
  sähköpostiosoitteen alusta.

### Päätökset myöhempää tarkistusta varten

- **Kutsulinkki toimii 72 tuntia ja kerran.** Omistajan oma linkki on 30
  minuuttia, koska omistaja on itse paikalla. Kollega avaa kutsun
  sähköpostista ehkä vasta seuraavana päivänä; viikko olisi pitkä aika
  linkille, joka on avain uuteen tiliin.
- **Kutsussa valitaan rooli (käyttäjä tai ylläpitäjä).** Vaihtoehto oli
  nimetä ylläpitäjä vasta jälkikäteen. Kutsuessa omistaja jo tietää, kenet
  hän kutsuu.
- **Kutsuttu antaa itse tilin nimen ja voi muuttaa nimensä.** Sama tapa kuin
  omistajalla; ehdotus tulee kutsuun kirjoitetusta nimestä.
- **Pääsyavaimet ovat aina käytössä eivätkä ole "se yksi"
  kirjautumistapa.** Muuten omistaja menettäisi varatien, kun yrityksen
  kirjautuminen lisätään, ja kutsutut ilman yritystiliä eivät pääsisi
  sisään.
- **Ylläpitäjät nimetään erikseen, ei yrityksen ryhmästä.** Ryhmä antaa vain
  käyttäjän oikeudet. Muuten yrityksen palvelun ylläpitäjä voisi tehdä
  kenestä tahansa Habitatin ylläpitäjän lisäämällä hänet ryhmään.
- **Yrityksen sääntö on pääsylistassa yksi rivi**, ei erillinen osa
  kirjautumisasetuksia. Näin "ketkä pääsevät sisään" on yhä yksi lista,
  jonka voi lukea yhdestä paikasta.
- **Googlella ei ole ryhmäsääntöä.** Googlen kirjautuminen ei kerro ryhmiä,
  vain verkkotunnuksen. Ryhmien hakeminen erikseen olisi Google-kohtaista
  koodia.
- **Liittämistä kysytään jokaiselta, joka kirjautuu yritystilillä
  ensimmäistä kertaa** ("Onko sinulla jo tili?"). Vaihtoehto oli
  liittäminen vain Asetuksista. Kysymys on se hetki, jolloin ihminen
  muuten loisi vahingossa toisen tilin.
- **Tilejä ei koskaan yhdistetä sähköpostin perusteella itsestään.**
  Joissakin palveluissa (Entra ID) sähköpostiosoitteen voi asettaa
  vapaasti, ja automaattinen yhdistäminen on tunnettu tapa kaapata tilejä.
- **Kirjautumissivun ilmoitus näytetään kaikille, kun yrityksen palvelu
  hylkää tai ei vastaa.** Ilmoitus ei kerro syytä (salaisuus), koska sivu
  näkyy myös kirjautumattomille; syy näkyy ylläpitäjälle Asetuksissa.
- **B:n rikkinäisen salaisuuden vaihto on yksi painike demossa.** Oikeasti
  siinä liitetään uusi salaisuus ja palvelin tarkistaa sen.
- **Demon yrityksen kirjautumissivu on neutraali** eikä jäljittele
  Microsoftin tai Googlen ulkoasua tai logoja.
- **Demo on vain suomeksi.**

### Kysymykset ylläpitäjälle

1. **Mikä suunta: A Päätteessä, B Selaimessa vai C Jaettu (suositus)?**
   Käytännössä: A:ssa kaikki kirjautumiseen liittyvä, myös jokainen kutsu,
   tehdään päätteessä. B:ssä kaikki tehdään selaimessa, mutta selaimen
   kautta voisi silloin vaihtaa myös sen, kenen sanaan palvelin luottaa.
   C:ssä ihmiset kutsutaan ja sallitaan selaimessa, ja yrityksen
   kirjautuminen asetetaan ja korjataan päätteessä.
2. **Kun yrityksen kirjautuminen on käytössä, saako tavallinen käyttäjä yhä
   kirjautua pääsyavaimella?** Demossa saa (Sanna lisää itselleen
   pääsyavaimen). Käytännössä: kyllä tarkoittaa, että kun yritys sulkee
   lähtijän tilin, hänen pääsyavaimensa toimii Habitatissa, kunnes
   ylläpitäjä poistaa hänet myös Habitatista. "Vain ylläpitäjät" tarkoittaa,
   että yrityksen palvelu päättää aina, kuka pääsee sisään, mutta muut eivät
   pääse sisään silloin, kun yrityksen palvelu ei toimi.
3. **Kysytäänkö liittämistä ensimmäisellä yritystilikirjautumisella, kuten
   demossa?** Käytännössä: kyllä tarkoittaa yhtä ylimääräistä kysymystä
   jokaiselle uudelle yritystilin käyttäjälle, mutta harva päätyy
   vahingossa kahteen tiliin. Ei tarkoittaa, että liittäminen tehdään
   Asetuksista, ja se joka ei sitä tiedä, saa toisen tilin.
4. **Riittääkö 72 tunnin kutsulinkki?** Käytännössä: lyhyempi on
   turvallisempi, jos linkki päätyy väärään paikkaan, mutta kutsu vanhenee
   useammin ennen kuin kollega ehtii avata sen, ja omistaja joutuu tekemään
   uuden.
5. **Ovatko pääsyavaimet aina käytössä yrityksen kirjautumisen rinnalla,
   kuten demossa?** Käytännössä: kyllä tarkoittaa, että omistajalla on aina
   varatie ja kutsuja voi tehdä ihmisille, joilla ei ole yritystiliä. Ei
   tarkoittaisi, että yrityksen palvelun vika lukitsee kaikki ulos, kunnes
   pääkäyttäjä tekee kertakäyttölinkin.
6. **Nimetäänkö ylläpitäjät aina erikseen, ei yrityksen ryhmästä?**
   Käytännössä: kyllä tarkoittaa, että yrityksen palvelun ylläpitäjä ei voi
   tehdä ketään Habitatin ylläpitäjäksi. Ryhmästä nimeäminen säästäisi
   työtä isossa yrityksessä, mutta antaisi sen vallan yrityksen palvelulle.

### Tarkistukset ja evidenssi

- `check-round.mjs` passed: 316 captures across 3 directions, light and
  dark, 1440 and 390 px, with no console errors or network requests. The
  click lists walk direction A through the invite command, the colleague's
  join page and passkey, the owner's people list, the site file and
  `host apply`, the new employee's first sign-in through the provider page,
  the "listed people" rule, linking with the existing passkey, the owner's
  passkey sign-in during the outage and the terminal fix, and the GitHub
  installation; direction B the invite in Settings, the Google Workspace
  form with its checks, the first sign-in, the rule and an allowed person,
  the refused page, linking, the reverse (adding a passkey), the outage and
  the fix in Settings; direction C the invite in Settings, Keycloak in the
  site file, an allowed person in Settings, and the outage from both sides.
- Screenshots are outside the repository in
  `/var/tmp/agent-keep/proto-sign-in-growth/r1-check/`. All content is
  synthetic (`habitat.example.org`, `esimerkki.fi`, invented people).
