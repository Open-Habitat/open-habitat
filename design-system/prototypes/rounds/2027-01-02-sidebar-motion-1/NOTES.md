# Sivupalkki liikkeessä

Kolme hetkeä oikeassa sivupalkissa: **1** uusi rivi, **2** arkistointi ja palautus, **14** ensiviesti, josta keskustelu syntyy. Mukana on myös rivin vaihto osiosta toiseen. Kieli on valittu *Laskeutuu*: asiat lasketaan paikalleen, lyhyesti ja ilman matkaa. Suunnat eroavat siinä, **milloin lista liikkuu ja mitä sillä välin näkyy**.

- **1 Nosto**: pois lähtevä rivi nostetaan listasta ja palaava lasketaan takaisin. Lista sulkeutuu, kun käsi on ollut hetken paikallaan. Rivi ja nimi laskeutuvat.
- **2 Paikka**: lista avaa ensin näkyvän kolon, ja rivi laskeutuu siihen. Arkistoidusta jää kolo. Ensiviestissä viesti laskeutuu ensin, rivi sen jälkeen, ja nimi kirjoittuu tyhjään riviin.
- **3 Rivillään**: muutos pysyy rivillään. Arkistoitu himmenee ja saa oman Palauta-napin, ja lista asettuu vasta, kun käsi on lähtenyt. Uusi keskustelu on listassa jo luonnoksena, ja nimi kirjoittuu viestin sanojen päälle.
- Vertailuun: **Nykyinen** ja valikosta **4 Sama rivi**, jatkumon kierroksen sivupalkki.

## Suositus: 1-3-2

**Uusi rivi laskeutuu, arkistoitu pysyy rivillään, keskustelu syntyy viesti edellä.**

- **Uusi rivi, suunta 1.** Rivejä tulee monta päivässä, eikä kukaan odota niitä. Lyhin liike riittää.
- **Arkistointi, suunta 3.** Arkistointi tehdään usein sarjana. Rivit eivät liiku, ennen kuin sarja on ohi, ja jokaisen voi palauttaa siitä, missä se oli. Puhelimessa muuta hyvää paikkaa ei ole: arkistoinnin ilmoitus on avoimen valikon takana.
- **Ensiviesti, suunta 2.** Tämä on harvinainen hetki, joten sillä saa olla järjestys: viesti, rivi, nimi. Niiden yhteys syntyy vuorottelusta, eikä mikään lennä ruudun yli.

Yhtenä suuntana ottaisin 1:n. Se on halvin, ja siitä puuttuu vain palautus rivillä.

## Ajat

Millisekunteja; "a + b" on viive ja kesto. Lähde on `pace.ts`.

| Hetki | 1 Nosto | 2 Paikka | 3 Rivillään |
| --- | --- | --- | --- |
| Lista tekee tilaa tai sulkeutuu | 220 | 240 | 220 |
| 1 Uusi rivi | 130 + 340 | kolo 180, rivi 280 + 320 | 130 + 340 |
| Osio vaihtuu: nousu, lasku | 170, 190 + 320 | 150, 380 + 320 | 150, 190 + 320 |
| 2 Arkistoitu lähtee | 170 | 150, kolo jää | himmenee 160 |
| 2 Lista odottaa: hiiri | 600 | 1400 | kunnes hiiri lähtee |
| 2 Lista odottaa: kosketus / näppäimet | 600 / 170 | 1400 / 400 | 2500 / 2500 |
| 2 Palautus, kun paikka on auki | 40 + 300 | 0 + 320 | 60 + 220 |
| 2 Palautus suljettuun listaan | 60 + 320 | 240 + 320 | 60 + 320 |
| 14 Viesti (valittu kierroksella 3–7) | 130 + 340 | sama | sama |
| 14 Rivi | 130 + 340 | 430 + 320 | on jo paikallaan |
| 14 Nimi | vanha 120, uusi 60 + 260 | 38 merkki, enintään 900 | 30 merkki, enintään 750 |
| Vajaa pyyhkäisy palaa | 180 | 180 | 180 |

Käyrät: tila `cubic-bezier(.22,.7,.25,1)`, pudotus `cubic-bezier(.45,0,.35,1)`.

## Mikä pitää kaikissa

- Tila vaihtuu heti, vain paikat odottavat kättä. Kun arkistoi kolme peräkkäin ja jokin rivi vaihtaa välissä osiota, tähdätty rivi pysyy osoittimen alla.
- Kaksoispainallus arkistoi yhden rivin. Suunnassa 3 Palauta tulee arkistointinapin kohdalle, joten se ei ota osoittimen painallusta ensimmäiseen 500 ms:iin.
- Vieritetyssä 60 rivin listassa luettava kohta ei liiku, kun ylös tulee uusi rivi.
- Arkistoinnin jälkeen kohdistus siirtyy seuraavaan riviin, viimeisestä edelliseen. Palautus vie sen palautettuun. Lähetyksen jälkeen se pysyy kentässä.
- Ruudunlukija saa lopputuloksen heti yhtenä lauseena, ja liikkuvat kopiot on piilotettu siltä.
- Liike pois: kaikki on heti paikallaan. Arkistoidun rivin odotus säilyy, koska se on suojaa eikä liikettä.
- Vain `transform`, `translate`, `opacity` ja `clip-path` liikkuvat.

## Uutta käytöstä

Nämä eivät ole pelkkää liikettä, joten valinta koskee myös niitä:

- **Pyyhkäisy vasemmalle arkistoi** puhelimessa. Sitä ei tänään ole. Nappi jää rinnalle.
- **Palauta rivillä** (suunta 3). Ylhäällä oleva ilmoitus näkyy vasta, kun rivi on poistunut.
- **Luonnos rivinä** (hetken 14 suunta 3). Tänään lähettämätön luonnos näkyy vain plusnapissa.
- **Nimetön rivi on tyhjä ja siinä on kohdistin** (hetken 14 suunta 2). Tänään siinä lukee "Uusi keskustelu", ja ruudunlukijalle lukee edelleen.

## Rakentaminen

**S** muutama tunti, **M** noin päivä, **L** useita päiviä testeineen.

| Osa | 1 | 2 | 3 | Missä |
| --- | --- | --- | --- | --- |
| Pohja: näkyvä lista erikseen tilasta, käden seuranta | M | M | M | `RailStateMotion.tsx`, `Navigation.tsx` |
| 1 Uusi rivi ja osion vaihto | S | M | S | `RailStateMotion.tsx` |
| 2 Arkistointi ja palautus | S | M | M | `Navigation.tsx`, `ArchiveNotice.tsx` |
| 2 Pyyhkäisy | M | M | M | `Navigation.tsx` |
| 14 Rivi ja nimi | S | M | L | `BrowserConversation.tsx`, `Navigation.tsx` |

Suositus on noin viikko: pohja M, uusi rivi S, arkistointi M, pyyhkäisy M, ensiviesti M. Pohja ja uusi rivi ensin.

Prototyyppi löysi kolme kohtaa, jotka tuotteen pitää hoitaa:

- `.ah-rail-convs` on vain sisältönsä korkuinen. Kun lista lyhenee, alin vielä liikkuva rivi leikkautuu. Lista saa täyttää tilansa.
- Ilmoitus palauttaa vain viimeksi arkistoidun. Sarjan jälkeen muut löytyvät vain arkistosta. Suunta 3 korjaa tämän niin kauan kuin rivit ovat näkyvissä; ilmoitus voisi palauttaa koko sarjan.
- Rivin teksti ja paikka kuuluvat eri kerroksiin: `translate` siirtää paikkaa ja `transform` nostaa. Silloin uusi muutos kesken liikkeen ei hyppää.

## Ideoita muihin

- **8 Työrivit auki**: kolo avautuu ja rivit laskeutuvat siihen yhdessä, ei yksitellen.
- **9 Kysymys**: kysymys laskeutuu. Vastattu himmenee paikallaan, kunnes seuraava tulee.
- **10 Taustatyö**: merkki laskeutuu palkkiin, ja valmis odottaa himmeänä, kunnes käsi lähtee.
- **11 Sivupaneeli**: paneeli avaa paikan ensin ja sisältö laskeutuu siihen, jolloin teksti ei rivity matkalla.
- **12 Valikko ja ikkuna**: lasku ilman koloa, koska ne ovat kaiken päällä.
- **13 Yhteys katkeaa**: tila kirjoittuu paikalleen kuten nimi. Mikään ei siirry.
- **15 Palvelu yhdistyy**: palvelun rivi pysyy, ja vain sen merkki laskeutuu.
- **16 Kaksiosainen valinta**: valinta nostetaan ja lasketaan viereen, kuten osion vaihto.
- **17 ja 18 Puhelimen pinnat**: ennallaan. Pyyhkäisyn nosto sopisi myös niiden sulkemiseen sormella.
- Käden odotus sopii kaikkiin listoihin, joista poistetaan monta: liitteet, jono ja ajastukset.

## Kokeileminen

```
node design-system/prototypes/build-round.mjs rounds/2027-01-02-sidebar-motion-1
node design-system/prototypes/check-round.mjs rounds/2027-01-02-sidebar-motion-1 --out <hakemisto>
node design-system/prototypes/rounds/2027-01-02-sidebar-motion-1/check-view.mjs design-system/prototypes/dist/2027-01-02-sidebar-motion-1/offline.html [--slow 6] [--part 0/3]
```

Yläreunan numerot toistavat hetken, valikko vieressä ottaa sen toisesta suunnasta ja **¼×** hidastaa viimeksi toistetun. Säädöissä ovat tapahtumat (uusi rivi, agentti valmistuu, hiljainen herää, nimi), 60 keskustelua, kapea sivupalkki, leveys, teema ja liike pois.

Osoite `?mix=132&at=typed&w=390&theme=dark&rows=60&folded=1&drawer=1&reduce=1` avaa saman tilan. Kutsuina `sidebarMotion`: `.mix("132")`, `.play(1 | 2 | 14 | "all", nopeus)`, `.show({mix, at, w, theme, rows, folded, drawer, reduce})`, `.send()`, `.archive(id)`, `.restore(id)`, `.arrive()`, `.finish(id)`, `.wake(id)`, `.name()`, `.state()`; `.hold()` ja `.step(ms)` ajavat liikettä käsin. Paikat `at`: `list`, `new`, `typed`.

Agentti on sijainen ja sisältö keksittyä.
