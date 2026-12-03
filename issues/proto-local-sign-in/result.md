# Local sign-in demo: result

## Kierros 2: laitteiden ja avainten lisääminen

**Lyhyesti:** demo on valmis Habitat-näkymäksi. Se jatkaa kierroksen 1
suuntaa 1 (Linkki) ja näyttää, miten omistaja lisää muita laitteita ja
avaimia: varalaite heti käyttöönotossa, etusivun muistutus, puhelin, toinen
tietokone, turva-avain, synkronoidut pääsyavaimet ja Asetukset ›
Kirjautuminen. Suuntia on kolme tavalle, jolla uusi laite pääsee sisään.
Suositus on **2 · Puhelimella**. Valintaa varten alla on kuusi kysymystä.

Round: `design-system/prototypes/rounds/2026-12-03-paikallinen-kirjautuminen-2/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-2 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-03-paikallinen-kirjautuminen-2/offline.html`
(one self-contained file, no network, embedded fonts). The picker reads
`1 · Lisäyslinkki`, `2 · Puhelimella`, `3 · Koodi`. The three directions are
described one line each at the top of the page, with the recommendation
under them, so the differences are readable without switching.

Kierroksen 1 päätökset ovat mukana sellaisinaan: tilin nimen kohta
(SSH-käyttäjä ehdotettuna, törmäys ja sen korjaus), nimi kysytään
käyttöönotossa, ja komento on `sudo open-habitat host sign-in-link`.
Palautuksen tuloste kertoo, minkä tilin se palauttaa
("Kirjautumislinkki omistajalle aino-habitat (Aino Virtanen)").

### Mitä demossa kävellään läpi

Vasemmalla on kulku. Jokaiseen vaiheeseen voi hypätä, ja vihje kertoo,
mitä napsauttaa seuraavaksi.

1. **Asennus päättyy.** Pääte tulostaa kertakäyttölinkin ja uuden linkin
   komennon.
2. **Ensimmäinen käynti.** Nimi, Linux-tilin nimi ja ensimmäinen pääsyavain
   (MacBook, Touch ID).
3. **Varalaite heti.** Heti ensimmäisen pääsyavaimen jälkeen käyttöönotto
   kysyy: "Lisää varalle toinen laite". Vaihtoehdot ovat Puhelin,
   Turva-avain ja Myöhemmin. Sivu sanoo syyn suoraan: jos ainoa laite
   katoaa, takaisin pääsee vain palvelimen pääkäyttäjänä SSH:n kautta.
   Ilmoitus kertoo myös, että MacBookin avain on iCloud-avainnipussa ja
   siksi jo saman Apple ID:n iPhonessa ja iPadissa.
4. **Etusivun muistutus.** Jos varalaitteen ohitti, etusivulla on
   varoitus "Vain yksi laite pääsee sisään" ja painikkeet Lisää varalaite
   ja Muistuta myöhemmin (piiloutuu 14 päiväksi).
5. **Puhelin.** Kirjautuneelta MacBookilta lisätään Android-puhelin.
   Demossa puhelin on Android, koska iPhone olisi jo valmiiksi mukana
   iCloud-avainnipun kautta. Puhelimen ruudulla näkyy, mitä puhelimessa
   tapahtuu.
6. **Toinen tietokone.** Windows-työpöytäkone, jolla ei ole pääsyavainta,
   ja puhelin, jolla on.
7. **Turva-avain.** YubiKey lisätään varalle (USB, toimii myös puhelimessa
   NFC:llä).
8. **Asetukset › Kirjautuminen.** Lista laitteista (laite, laji, lisätty,
   viimeksi käytetty), uudelleennimeäminen ja poisto. Viimeistä laitetta
   ei voi poistaa. Vasemmalta saa näkyviin tilanteen "Vain yksi laite
   jäljellä".
9. **Kaikki laitteet kadonneet.** Pääkäyttäjän komento ja palautussivu,
   kuten kierroksessa 1. Se on viimeinen keino, ja sivut sanovat sen.
10. **Muut tilanteet.** Seuraava kirjautuminen, vanhentunut linkki,
    käytetty linkki ja selain ilman pääsyavaimia (kierroksesta 1).

Synkronoidut pääsyavaimet selitetään yhdellä lauseella siellä, missä niillä
on merkitystä: varalaitesivulla, Kirjautuminen-kortin alussa ja puhelimen
valmis-ruudussa. Listan laji-rivi kertoo jokaisesta avaimesta, synkronoituuko
se ("synkronoituu iCloud-avainnippuun") vai onko se vain yhdessä laitteessa
("Windows Hello · vain tässä koneessa"). Selain kertoo tämän Habitatille
avainta luotaessa.

### Akseli ja suunnat

Akseli on **miten uusi laite lisätään**. Vaiheet 5 ja 6 erottavat suunnat.
Varalaite, turva-avain, lista ja palautus ovat kaikissa samat, paitsi siltä
osin kuin puhelin lisätään eri tavalla.

| # | Suunta | Mitä se tarkoittaa | Milloin se on oikea | Mitä se maksaa |
|---|---|---|---|---|
| 1 | **Lisäyslinkki** | Laite, jolla olet jo sisällä, näyttää Asetuksissa QR-koodin ja linkin. Puhelin skannaa QR-koodin. Toinen tietokone avaa linkin, jonka olet lähettänyt itsellesi. Linkki toimii 10 minuuttia ja kerran. | Kun laitteita lisätään harvoin ja aina oman, jo kirjautuneen laitteen vieressä. Toimii myös ilman puhelinta: kone voi lisätä koneen. | Linkki on avain tiliisi. Jos se päätyy väärään paikkaan, esimerkiksi sähköpostiin tai chattiin, kuka tahansa voi lisätä sillä oman laitteensa 10 minuutin ajan. Uudelle koneelle linkki pitää ensin siirtää jotenkin. |
| 2 | **Puhelimella** (suositus) | Uusi kone valitsee "Kirjaudu pääsyavaimella". Selain näyttää QR-koodin, puhelin skannaa sen ja vahvistaa sormenjäljellä. Kun olet sisällä, Habitat tarjoaa tallentaa avaimen myös koneeseen. Puhelin lisätään samalla tavalla selaimen omasta ikkunasta. Habitat ei tee omaa linkkiä eikä koodia. | Kun omistajalla on puhelin. Tämä on sama tapa, jota isot palvelut käyttävät, ja selaimet osaavat sen valmiiksi. | Ilman puhelinta tai turva-avainta uusi kone ei pääse sisään omin avuin, vaan tarvitaan pääkäyttäjän linkki. Puhelimessa ja koneessa pitää olla Bluetooth päällä. |
| 3 | **Koodi** | Laite, jolla olet jo sisällä, näyttää 6-numeroisen koodin. Uuden laitteen kirjautumissivulla valitaan "Minulla on lisäyskoodi" ja kirjoitetaan koodi. Koodi toimii 5 minuuttia, ja yrityksiä on 5. | Kun laite pitää lisätä ilman puhelinta eikä linkkiä voi siirtää helposti, esimerkiksi lainakone. | Koodin voi kalastella: joku voi pyytää omistajaa lukemaan sen ääneen tai kirjoittamaan sen väärälle sivulle. Lisäksi tämä on yksi uusi kirjautumistapa, joka pitää tehdä ja ylläpitää. |

Kaikissa kolmessa suunnassa selaimen oma "Käytä toista laitetta" toimii
silti, koska se on selaimen ominaisuus. Ero on siinä, mitä Habitat
näyttää ja opastaa, ja siinä, rakentaako Habitat lisäksi oman linkin tai
koodin.

**Miksi suositus on 2.** Se ei tuo Habitatiin uutta salaisuutta, joka
voisi vuotaa tai jonka voisi kalastella. Selain vaatii, että puhelin on
fyysisesti lähellä (Bluetooth), joten kaukana oleva huijari ei pysty
käyttämään sitä. Suunnat 1 ja 3 lisäävät kirjautumistavan, joka on yhtä
voimakas kuin pääsyavain mutta heikommin suojattu. Synkronoidut avaimet
hoitavat saman tilin laitteet ilman mitään lisäämistä, ja turva-avain
kattaa tilanteen, jossa puhelinta ei ole. Pääkäyttäjän linkki jää
viimeiseksi keinoksi.

### Mitä host-tietoja demo olettaa

Kierroksen 1 oletukset pätevät edelleen. Uusina:

- Selain kertoo avainta luotaessa, synkronoituuko pääsyavain (WebAuthnin
  backup eligible- ja backup state -liput) ja mikä laite sen loi (AAGUID).
  Niistä tulevat listan laji-rivi ja oletusnimi.
- Habitat tallentaa avaimesta lisäyspäivän ja viimeisen käyttökerran.
- Suunnat 1 ja 3: palvelin pitää yllä lyhytikäisiä lisäyslinkkejä tai
  -koodeja omistajan identiteettiä kohti. Linkki tai koodi on sidottu
  siihen istuntoon, joka sen loi, ja se näkyy luoneella laitteella, kun
  uusi laite käyttää sen. Suunta 2 ei tarvitse tätä.
- Suunta 2: uusi kone kirjautuu puhelimen avaimella ja lisää sitten oman
  avaimensa. Sama "lisää avain kirjautuneeseen identiteettiin"
  -toiminto, jota Asetukset käyttää, riittää.

### Päätökset myöhempää tarkistusta varten (kierros 2)

- **Varalaite kysytään käyttöönoton kolmantena vaiheena eikä pakota.**
  Vaihtoehdot olivat pakollinen toinen laite tai pelkkä etusivun
  muistutus. Pakollinen estäisi omistajaa, jolla on vain yksi laite,
  ottamasta palvelinta käyttöön. Pelkkä muistutus jäisi helposti
  huomaamatta juuri silloin, kun asia on mielessä.
- **Muistutus piiloutuu 14 päiväksi**, ei pysyvästi. Pysyvä piilotus
  unohtuu, ja jatkuva muistutus alkaa ärsyttää. 14 päivää on arvaus.
- **Muistutus ei tiedä omistajan muista Apple-laitteista**, joten se
  sanoo "jos sinulla ei ole muita saman Apple ID:n laitteita". Habitat
  tietää vain, että avain synkronoituu, ei sitä, mihin.
- **Lisäyslinkki 10 minuuttia (1), koodi 5 minuuttia ja 5 yritystä (3).**
  Linkki on pidempi, koska se pitää siirtää toiselle laitteelle. Koodi on
  lyhyt, koska kuusi numeroa on arvattavissa ilman rajaa.
- **Laitteen voi poistaa, vaikka sillä olisi juuri kirjautuneena**;
  vahvistus kertoo, että silloin kirjaudut ulos myös siltä. Vaihtoehto oli
  estää oman laitteen poisto. Varastetun laitteen tilalle hankittu uusi
  laite on usein se, jolla poisto tehdään, joten esto ei auttaisi.
- **Kun poiston jälkeen jää yksi laite, vahvistus sanoo sen.** Viimeisen
  laitteen poisto on estetty kuten kierroksessa 1.
- **Puhelin on demossa Android.** MacBookin avain on iCloud-avainnipussa,
  joten iPhone olisi jo mukana, eikä vaihetta 5 näkisi.
- **Turva-avainta ei lisätä linkillä tai koodilla** suunnissa 1 ja 3,
  vaan suoraan kirjautuneella koneella. Avain on fyysisesti käsissä, joten
  siirrettävää ei ole.
- **Demo on vain suomeksi.**

### Kysymykset ylläpitäjälle

1. **Mikä suunta: 1 Lisäyslinkki, 2 Puhelimella (suositus) vai 3 Koodi?**
   Käytännössä: valitsetko 2:n, uusi kone pääsee sisään puhelimen avulla,
   ja ilman puhelinta tai turva-avainta tarvitaan pääkäyttäjän linkki.
   Valitsetko 1:n tai 3:n, kone voi lisätä koneen ilman puhelinta, mutta
   Habitatiin tulee uusi linkki tai koodi, joka antaa pääsyn tiliin, jos
   se joutuu vääriin käsiin.
2. **Riittääkö 2 yksin, vai tarvitaanko 3:n koodi varatieksi?**
   Käytännössä: 2 + 3 tarkoittaa, että kirjautumissivulla on myös
   "Minulla on lisäyskoodi" niitä varten, joilla ei ole puhelinta. Se
   palvelee useampia, mutta kalasteltava koodi on silloin olemassa.
3. **Kysytäänkö varalaite käyttöönotossa heti ensimmäisen avaimen jälkeen,
   kuten demossa?** Käytännössä: kyllä tarkoittaa yhtä sivua lisää
   käyttöönottoon (voi ohittaa "Myöhemmin"). Ei tarkoittaa, että asia
   tulee vastaan vasta etusivun muistutuksena.
4. **Onko etusivun muistutus oikean sävyinen ja oikean ikäinen** (varoitus,
   piiloutuu 14 päiväksi)? Käytännössä: voimakkaampi muistutus vähentää
   tilanteita, joissa ainoa laite katoaa ja tarvitaan SSH:ta. Lievempi
   häiritsee vähemmän.
5. **Saako laitteen, jolla on juuri kirjautuneena, poistaa?** Demossa
   saa, ja silloin kirjaudut ulos. Käytännössä: esto suojaisi
   vahingoilta, mutta varastetun koneen tilalle hankitulla koneella
   poistaminen pitää joka tapauksessa onnistua.
6. **Näytetäänkö listassa, synkronoituuko avain** ("synkronoituu
   iCloud-avainnippuun" / "vain tässä koneessa")? Käytännössä: rivi
   kertoo, mikä laite on oikeasti varmistus ja mikä katoaa laitteen
   mukana, mutta listasta tulee vähän tekninen.

### Tarkistukset ja evidenssi (kierros 2)

- `check-round.mjs` passed: 172 captures across 3 directions, light and
  dark, 1440 and 390 px, with no console errors or network requests. The
  click lists walk direction 1 from the terminal through setup, the backup
  phone (QR → phone) and another computer (add link from the phone);
  direction 2 the backup phone and another computer through the
  cross-device sign-in and "Tallenna tähän koneeseen"; direction 3 the
  phone and another computer with the code, including a wrong code.
- A scratch walkthrough script (not committed) drove the other flows at
  both widths: the home nudge (later, then add), the security key in all
  three directions, the backup security key, direction 3's backup phone,
  direction 2's phone from Settings, rename and remove, the last-device
  guard, recovery, next sign-in, the three error pages, direction 3's code
  lockout, and the browser's cross-device sign-in in direction 1. All 26
  passed without console errors.
- Screenshots are outside the repository in
  `/var/tmp/agent-keep/proto-local-sign-in/` (`r2-check/` and
  `r2-walk/`). All content is synthetic (`habitat.example.org`, invented
  people).

## Kierros 1 (ratkaistu)

Round `design-system/prototypes/rounds/2026-12-03-paikallinen-kirjautuminen-1/`.
The axis was how the first browser proves it may become the owner; the
maintainer chose 1 · Linkki (see the issue's Decisions). These round-1
decisions carry into round 2 and are still open for later review:

- **The link is used up when the passkey is created, not when the page
  opens.** Chat apps and mail scanners prefetch links, and a prefetch would
  burn the link before the person arrives.
- **The secret is in the URL fragment (`/setup#…`).** The fragment never
  reaches reverse-proxy or access logs, and the page posts it.
- **30 minutes, one use.** Shorter would break a pause during install;
  longer widens the leak window.
- **The owner gets a new Linux account, never the SSH (sudo) account.**
  Mapping the browser to a sudo account would give browser agents root
  reach.
- **The last passkey cannot be removed in Settings**; recovery is the only
  way out.
- **Recovery ticks every old passkey for removal by default**; "Säilytä
  kaikki" is one click.
- **A removed passkey also signs out its browser sessions.**
