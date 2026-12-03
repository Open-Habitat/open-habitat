# Sign-in growth demo: result

## Kierros 3: yksi ihminen, yksi kirjautumistapa

**Lyhyesti:** demo on valmis Habitat-näkymäksi. Kierroksen 2 asetus
`gateway.passkeys` on poistettu kokonaan. Tilalla on keskustelussa ehdotettu
sääntö: **jokaisella ihmisellä on yksi kirjautumistapa**, joka valitaan
silloin, kun hänet päästetään sisään. Säännön sisällä jäi yksi aito
valinta: ovatko ylläpitäjät poikkeus. Suuntia on siksi kaksi. Suositus on
**B · Ei poikkeuksia**. Valintaa varten alla on viisi kysymystä.

Round: `design-system/prototypes/rounds/2026-12-03-kirjautumisen-laajeneminen-3/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 2400 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-3 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-03-kirjautumisen-laajeneminen-3/offline.html`
(one self-contained file, no network, embedded fonts). The picker reads
`A · Ylläpitäjillä varapääsyavain` and `B · Ei poikkeuksia`.

### Sanat, joita tämä kierros käyttää

Kierrosten 1–2 sanasto on alempana ja pätee yhä. Lyhyesti tärkeimmät:

- **Pääsyavain** (passkey): kirjautuminen ilman salasanaa. Laite (kone tai
  puhelin) säilyttää avaimen ja kysyy sormenjäljen, kasvot tai PIN-koodin.
- **Yritystili**: työpaikan oma kirjautuminen, jolla työntekijä kirjautuu
  kaikkiin työjärjestelmiin (demossa Microsoft Entra ID). Kun yritys
  sulkee tilin, kirjautuminen sillä lakkaa toimimasta kaikkialla.
- **Yrityksen sääntö**: palvelimen asetustiedostossa oleva rivi, joka
  päästää sisään esimerkiksi kaikki yrityksen ryhmän "Habitat-käyttäjät"
  jäsenet. Lisäksi ylläpitäjä voi Asetuksissa **sallia** yksittäisen
  yrityksen ihmisen, jota sääntö ei koske.
- **Kutsu**: ylläpitäjän tekemä kertakäyttölinkki (voimassa 72 tuntia)
  henkilölle, jolla ei ole yritystiliä, esimerkiksi alihankkijalle.
- **Asennuslinkki**: palvelimen pääkäyttäjän (rootin) päätteessä tekemä
  kertakäyttölinkki, jolla palvelimen omistaja tekee itselleen tilin
  (ADR 0041).
- **Pääsyavainihminen**: tuli asennuslinkillä tai kutsulla ja kirjautuu
  pääsyavaimella. Hänen tunnisteensa on `local:<tunnus>`.
- **Yrityksen ihminen**: tuli yrityksen säännöllä tai sallittuna ja
  kirjautuu yritystilillä. Hänen tunnisteensa on `oidc:<tiiviste>`.
- **Vaihto yritystiliin**: pääsyavainihminen, joka saa myöhemmin
  yritystilin, muuttaa itse kirjautumistapansa yritystiliksi. Hänen
  pääsyavaimensa poistetaan samalla hetkellä. Kierroksella 2 tätä
  kutsuttiin liittämiseksi.
- **Varapääsyavain** (vain suunnassa A): ylläpitäjän pääsyavain yritystilin
  rinnalla, jotta hän pääsee sisään, kun yrityksen palvelu ei vastaa.
- **Katko**: yrityksen kirjautumispalvelu ei vastaa tai hylkää Habitatin,
  esimerkiksi koska Habitatin salaisuus siinä on vanhentunut.
- **Istunto**: kirjautumisen jälkeinen tila, jossa selain pysyy sisällä
  ilman uutta kirjautumista.

### Sääntö

- Tapa valitaan, kun henkilö päästetään sisään: asennuslinkki ja kutsu
  antavat pääsyavaimen, yrityksen sääntö tai salliminen yritystilin.
- Asetusta pääsyavainten käytöstä ei ole. Kuka kirjautuu millä, seuraa
  siitä, miten hänet päästettiin sisään.
- Kutsuttu voi itse vaihtaa yritystiliin. Vaihto kerrotaan ennen kuin
  mitään muutetaan, ja pääsyavaimet poistetaan vasta vahvistuksessa.
- Yrityksen ihminen ei voi itse vaihtaa takaisin pääsyavaimeen.

### Mitä demossa kävellään läpi

Vasemmalla on kulku (7 vaihetta), jokaiseen voi hypätä, ja vihje kertoo,
mitä napsauttaa seuraavaksi. Kulun alla on säännön tiivistelmä.

1. **Omistaja ottaa palvelimen käyttöön.** Pääkäyttäjä tekee päätteessä
   asennuslinkin (`open-habitat host sign-in-link`). Selaimessa ehdotettu
   tilin nimi `aino` on SSH-tili, joten sivu sanoo sen varatuksi ja tarjoaa
   vapaat `aino-habitat` ja `aino2`. Sitten nimi ja pääsyavain. Ainon tapa
   on pääsyavain.
2. **Kutsuttu ulkopuolinen.** Aino kutsuu Eeron Asetuksissa. Eero käy saman
   käyttöönoton (tilin nimi, nimi, pääsyavain). Eeron tapa on pääsyavain.
3. **Kollega yrityksen säännöllä.** Pääkäyttäjä lisää asetustiedostoon
   yrityksen kirjautumisen ja säännön; pääsyavaimille ei ole riviä.
   `host apply` kertoo, ketkä kirjautuvat edelleen pääsyavaimella. Sanna
   kirjautuu yritystilillä ensimmäistä kertaa, vastaa "Onko sinulla jo
   tili?" (demossa voi kokeilla "Minulla on jo tili", jolloin selain ei
   löydä pääsyavainta), valitsee tilin nimen (ehdotus `sanna` on varattu)
   ja nimen. Pääsyavainvaihetta ei ole. Sannan tapa on yritystili.
4. **Henkilöt ja heidän tapansa.** Asetukset › Käyttäjät ja pääsy:
   jokaisen rivillä merkki **Pääsyavain** tai **Yritystili**, ja mistä hän
   tuli. A:ssa ylläpitäjä Pirjo näyttää **Yritystili + varapääsyavain**.
   Sannan tekeminen ylläpitäjäksi kertoo vahvistuksessa, mitä se tekee
   kirjautumiselle (A: voi lisätä varapääsyavaimen; B: ei muutu). Sannan
   omat asetukset näyttävät yhden tavan ja syyn, miksi pääsyavainta ei voi
   lisätä (A:ssa ylläpitäjänä hän voi lisätä varapääsyavaimen).
5. **Kutsutusta yritystiliin.** Eero saa työpaikan ja yritystilin.
   Omista asetuksistaan hän valitsee "Vaihda yritystiliin…". Varoitus
   kertoo ennen mitään muutosta, mitä poistuu (kaksi pääsyavainta ja niillä
   avatut istunnot), mitä pysyy (tili, kotihakemisto, työtilat) ja mitä
   jatkossa tapahtuu. Eero kirjautuu yritystilillä ja vahvistaa vielä
   pääsyavaimella; vasta silloin avaimet poistuvat. Vasemmalta voi valita:
   - *Sääntö ei koske Eeroa*: yritys vahvistaa tilin, mutta se ei kuulu
     ryhmään. Sivu sanoo "Mitään ei muutettu": Eero kirjautuu yhä
     pääsyavaimella. Aino sallii Eeron yritystilin Asetuksissa, ja Eero
     yrittää uudelleen.
   - *Kirjautumissivulta*: Eero napsauttaa yrityksen painiketta, saa saman
     "Onko sinulla jo tili?" -kysymyksen kuin Sanna, vahvistaa vanhan
     tilinsä pääsyavaimella ja päätyy samaan varoitukseen.
6. **Lähdöt ja katkot.**
   - *Käyttäjä lähtee*: yritys sulki Mikon tilin, eikä hän pääse sisään;
     alihankkija Ville kirjautuu pääsyavaimella kuten ennen.
   - *Ylläpitäjä lähtee*: Pirjo lähtee. A: varapääsyavain päästää hänet
     yhä sisään ylläpitäjänä. B: hän on ulkona samalla hetkellä kuin Mikko.
   - *Yrityksen palvelu ei vastaa*: Sanna näkee ilmoituksen, ettei hänen
     tarvitse tehdä mitään; pääsyavainta hänellä ei ole. A: Pirjo pääsee
     sisään varapääsyavaimella. B: Pirjo odottaa kuten Sanna.
   - *Omistaja korjaa*: Aino kirjautuu pääsyavaimella, näkee syyn
     Asetuksissa ja korjaa salaisuuden päätteessä.
7. **Miksi ristiriitoja ei synny.** Taulukko kierroksen 2 yhdeksästä
   ristiriidasta ja siitä, miten sääntö poistaa kunkin, ja sen alla
   rehellisesti ne tapaukset, joita sääntö ei poista (alla).

### Akseli ja suunnat

Akseli on **ovatko ylläpitäjät poikkeus säännöstä**.

| # | Suunta | Mitä se tarkoittaa käytännössä | Milloin se on oikea | Mitä se maksaa |
|---|---|---|---|---|
| A | **Ylläpitäjillä varapääsyavain** (keskustelussa ehdotettu) | Ylläpitäjä, joka kirjautuu yritystilillä, voi lisätä pääsyavaimen sen rinnalle. Hän pääsee selaimella sisään myös katkon aikana. | Kun ylläpitäjiä on useita, he eivät ole pääkäyttäjiä, ja heidän pitää päästä selaimeen katkon aikana. | Ylläpitäjä, joka lähtee yrityksestä, pääsee varapääsyavaimella sisään ylläpitäjänä, kunnes joku poistaa hänet. Tämä on juuri kierroksen 2 lähtijäongelma, nyt pahimmassa paikassa. |
| B | **Ei poikkeuksia** (suositus) | Kenelläkään ei ole kahta tapaa. Katkon aikana sisään pääsevät pääsyavainihmiset (omistaja, kutsutut). | Useimmissa: yrityksen kirjautumisen vika korjataan joka tapauksessa päätteessä. | Yritystilillä kirjautuva ylläpitäjä odottaa katkon ajan kuten muut. Jos kaikki ylläpitäjät ovat vaihtaneet yritystiliin, selaimella ei pääse kukaan ylläpitäjä; pääkäyttäjä korjaa silti päätteessä. |

**Mitä suunnat tarkoittavat valtuuksille:** kummassakaan ei mitään uutta.
Pääkäyttäjä päättää edelleen, kenen sanaan palvelin luottaa (yrityksen
kirjautuminen ja sääntö asetustiedostossa). Selaimen ylläpitäjä kutsuu,
sallii ja poistaa ihmisiä. Vaihdon yritystiliin voi tehdä vain henkilö itse
omasta istunnostaan ja vain todistamalla omistavansa molemmat; ylläpitäjä ei
voi vaihtaa toisen tapaa. Kierroksen 2 asetus poistuu, joten pääkäyttäjältä
poistuu yksi päätös.

**Miksi suositus on B.** Sääntö poistaa kierroksen 2 ristiriidat kummassakin
suunnassa. A jättää yhden, ja se osuu pahimpaan paikkaan: lähtevällä
ylläpitäjällä on enemmän valtaa kuin kenelläkään muulla, ja hänen pääsynsä
jää taas jonkun muistin varaan. A:n etu on pieni, koska suunnassa C
yrityksen kirjautumisen vika korjataan päätteessä pääkäyttäjänä joka
tapauksessa; selaimeen pääsy katkon aikana näyttää ylläpitäjälle vain syyn.
Omistaja on pääsyavainihminen ja pääsee B:ssäkin aina sisään.

### Mitä sääntö ei poista

Demon vaihe 7 näyttää nämä. Ne ovat kysymyksinä alla.

- **Vain A: ylläpitäjä lähtee yrityksestä** (kysymys 2): varapääsyavain
  toimii, kunnes joku poistaa hänen ylläpitäjyytensä.
- **Vain B: katko, kun ylläpitäjällä on yritystili** (kysymys 2): hän
  odottaa kuten muut.
- **Kaksi tiliä yhdelle ihmiselle** (kysymys 3): kutsuttu, joka valitsee
  ensimmäisellä yritystilikirjautumisella "Olen uusi täällä", saa toisen
  tilin. Habitat ei yhdistä tilejä sähköpostilla, joten se ei voi estää
  tätä; kysymys ohjaa oikeaan, ja ylläpitäjä voi poistaa ylimääräisen.
- **Jo avoin istunto** (kysymys 4): suljettu yritystili estää uuden
  kirjautumisen heti, mutta avoin istunto päättyy vasta seuraavassa
  tarkistuksessa (enintään 8 tuntia, kierroksen 2 päätös).
- **Yrityksen ihminen jatkaa ulkopuolisena** (kysymys 5): esimerkiksi
  työntekijästä tulee alihankkija. Hän ei voi itse vaihtaa takaisin
  pääsyavaimeen.
- **Tiedoksi, ei tämän säännön asia:** ylläpitäjän erikseen sallima
  yrityksen ihminen pysyy sisällä, vaikka hänet poistetaan yrityksen
  ryhmästä; vain tilin sulkeminen katkaisee pääsyn. Tämä on kierroksen 1
  sallimisen ominaisuus.

### Mitä host-tietoja demo olettaa

- `site.json`: `gateway.sign_in: "local" | "github" | "oidc"` ja
  `gateway.oidc` kuten kierroksella 2. `gateway.passkeys` ei ole olemassa.
- Henkilön kirjautumistapa johdetaan hänen tunnisteestaan: `local:`
  kirjautuu vain pääsyavaimella, `oidc:` (tai `github:`) vain
  yrityksen kirjautumisella. A:ssa lisäksi ylläpitäjän pääsyavaimet
  kirjaavat sisään yritystunnisteen rinnalla (ADR 0041:n pääsyavaimet on
  tallennettu tunnisteen mukaan, joten ne voi liittää myös `oidc:`-ihmiseen).
- Vaihto yritystiliin korvaa henkilön `local:`-tunnisteen `oidc:`-
  tunnisteella saman Linux-tilin sidonnassa, poistaa hänen pääsyavaimensa ja
  päättää niillä avatut istunnot yhdessä tapahtumassa. Se tehdään vain
  henkilön omasta istunnosta, kun hän on juuri kirjautunut yritystilillä ja
  vahvistanut pääsyavaimella. Vaihto edellyttää, että yrityksen sääntö tai
  ylläpitäjän salliminen päästää yritystilin sisään; muuten mitään ei
  muuteta.
- Kutsu tekee aina pääsyavainihmisen. Kutsun voi tehdä ylläpitäjäksikin.
- A: ylläpitäjäksi nimetty yrityksen ihminen voi lisätä varapääsyavaimen,
  ja ylläpitäjyyden poisto poistaa sen. B: ylläpitäjyys ei muuta
  kirjautumista.
- Henkilöt-lista näyttää kunkin tavan ja sen, miten hän tuli
  (asennuslinkki, kutsu, yrityksen sääntö, sallittu). Kierroksen 2
  "kirjautuu vain pääsyavaimella" -merkintää ei tarvita.
- GitHub-asennuksissa GitHub on yrityksen kirjautuminen: nykyiset
  GitHub-ihmiset eivät muutu, ja A:ssa ylläpitäjät saavat
  varapääsyavaimen.

### Päätökset myöhempää tarkistusta varten

- **Kaksi suuntaa yhden sijaan.** Ohje salli toisen suunnan, jos aito
  vaihtoehto löytyy; ylläpitäjien poikkeus on se. Muuten kaikki on
  suunnissa samaa.
- **Kutsu tekee aina pääsyavainihmisen**, myös jos kutsuttavalla olisi
  yritystili. Vaihtoehto oli, että kutsusivu tarjoaisi yritystiliä ja
  kutsu sallisi sen. Yksi kutsu, yksi tulos pitää säännön yksinkertaisena;
  yrityksen ihminen tulee säännöllä tai sallittuna.
- **Vaihto, jota sääntö ei kata, hylätään eikä mitään muuteta.**
  Vaihtoehto oli, että kutsun antama salliminen siirtyisi yritystilille.
  Silloin yrityksen ryhmästä poisto ei koskisi häntä, ja yritys ei
  päättäisikään hänestä. Ylläpitäjä voi sallia hänet erikseen.
- **Varoitus ennen yrityksen kirjautumista, vahvistus sen jälkeen.**
  Varoitus näkyy ennen kuin henkilö lähtee yrityksen sivulle, ja avaimet
  poistuvat vasta, kun yritys on vahvistanut tilin ja sääntö on tarkistettu.
  Asetuksista aloitettu vaihto pyytää vielä pääsyavaimen (ADR 0041:n
  tuoreen vahvistuksen sääntö); kirjautumissivulta aloitettu on juuri
  käyttänyt sitä, joten se ei kysy uudelleen.
- **Yrityksen ihminen ei voi itse vaihtaa takaisin pääsyavaimeen.** Muuten
  lähtijä voisi tehdä itselleen pääsyavaimen ennen lähtöään. Demo olettaa,
  että ylläpitäjän uusi kutsu samaan tiliin tekee siitä taas
  pääsyavainihmisen (kysymys 5).
- **Sanna ylläpitäjäksi näytetään Henkilöt-vaiheessa**, koska suunnat
  eroavat juuri siinä.
- **Kirjautumissivulla on aina kaksi painiketta**: yrityksen ja
  pääsyavaimen, jonka alla kerrotaan, kenelle se on. Pääsyavainihmisiä on
  aina (omistaja, kutsutut), joten piilotettu linkki olisi väärä vihje.
- **Demo on vain suomeksi**, ja kaikki nimet, yritys ja osoitteet ovat
  keksittyjä. Yrityksen palveluksi on kiinnitetty Entra ID; palvelun
  valinta näytettiin kierroksella 1.

### Kysymykset ylläpitäjälle

1. **Kelpaako sääntö "yksi ihminen, yksi kirjautumistapa" sellaisena kuin
   demo sen näyttää?** Käytännössä: kutsu antaa aina pääsyavaimen ja
   yrityksen sääntö aina yritystilin, asetusta ei ole, ja kutsuttu voi
   itse vaihtaa yritystiliin, jolloin hänen pääsyavaimensa poistetaan.
2. **Kumpi: A "ylläpitäjillä varapääsyavain" vai B "ei poikkeuksia"
   (suositus)?** Käytännössä: A:ssa ylläpitäjä pääsee selaimeen katkon
   aikana, mutta yrityksestä lähtenyt ylläpitäjä pääsee sisään, kunnes
   joku poistaa hänet. B:ssä lähtenyt ylläpitäjä on ulkona heti, mutta
   katkon aikana yritystilillä kirjautuva ylläpitäjä odottaa; omistaja
   pääsee sisään pääsyavaimella, ja vika korjataan päätteessä.
3. **Hyväksytäänkö, että sama ihminen voi päätyä kahdeksi tiliksi, jos hän
   valitsee yritystilillä "Olen uusi täällä", vaikka hänellä on jo
   pääsyavaintili?** Käytännössä: kyllä tarkoittaa, että ylläpitäjä
   siivoaa ylimääräisen. Estäminen vaatisi tilien yhdistämistä
   sähköpostin perusteella, minkä kierros 1 hylkäsi, koska sähköpostin voi
   väärentää joissakin palveluissa.
4. **Riittääkö, että jo avoin istunto päättyy enintään 8 tunnin kuluttua
   tilin sulkemisesta?** Käytännössä: lyhyempi väli sulkee lähtijän
   nopeammin mutta kuormittaa yrityksen palvelua ja voi katkaista
   työpäivän useammin.
5. **Miten yrityksen ihminen, joka jatkaa ulkopuolisena, saa
   pääsyavaimen?** Käytännössä: demo olettaa, että ylläpitäjä tekee uuden
   kutsun samaan tiliin, jolloin tili säilyy ja tapa vaihtuu
   pääsyavaimeksi. Vaihtoehto on, että hänelle tehdään uusi tili ja vanha
   poistetaan.

### Tarkistukset ja evidenssi

- `check-round.mjs` passed: 352 captures across 2 directions, light
  and dark, 1440 and 390 px, with no console errors or network requests.
  A's click list walks the owner's setup link with the taken SSH name,
  the invite and Eero's landing, the site file and Sanna's first company
  sign-in (the "already have an account" try, the taken name), the People
  list, making Sanna an administrator and her fallback passkey, Eero's
  switch refused by the rule, the individual allowance and the switch
  confirmed, the leaver and the outsider, the leaving administrator's
  fallback passkey, the outage for Sanna and the administrator, the
  owner's fix and the panel. B's list walks Sanna's landing with the
  other free name, the administrator step without a passkey, the switch
  from the sign-in page, the leaving administrator and the outage without
  a passkey, the owner's fix and the panel.
- Screenshots are outside the repository in
  `/var/tmp/agent-keep/proto-sign-in-growth/r3-check/`. All content is
  synthetic (`habitat.example.org`, `esimerkki.fi`, invented people).

## Kierros 2: pääsyavaimet yritystilin rinnalla (suunta C)

**Lyhyesti:** demo on valmis Habitat-näkymäksi. Se jatkaa kierroksen 1
valitusta suunnasta **C · Jaettu** ja lisää yhden uuden asetuksen: saavatko
tavalliset käyttäjät kirjautua pääsyavaimella yrityksen kirjautumisen
rinnalla. Suuntia on kaksi, ja ne eroavat siinä, mikä on asetuksen
**oletus**. Suositus on **A · Oletus: vain ylläpitäjät**. Valintaa varten
alla on viisi kysymystä.

Round: `design-system/prototypes/rounds/2026-12-03-kirjautumisen-laajeneminen-2/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-2 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-03-kirjautumisen-laajeneminen-2/offline.html`
(one self-contained file, no network, embedded fonts). The picker reads
`A · Oletus: vain ylläpitäjät` and `B · Oletus: kaikki`.

### Sanat, joita tämä kierros lisää

Kierroksen 1 sanasto (pääsyavain, kertakäyttölinkki, pääkäyttäjä,
asetustiedosto, yrityksen kirjautuminen, OpenID Connect, pääsylista,
tunniste) on alempana ja pätee yhä.

- **`gateway.passkeys`**: uusi asetus palvelimen asetustiedostossa. Arvo
  `"administrators"` tarkoittaa, että yrityksen kirjautumisen rinnalla
  vain ylläpitäjät kirjautuvat pääsyavaimella; muut kirjautuvat aina
  yritystilillä. Arvo `"everyone"` tarkoittaa, että kuka tahansa voi
  lisätä itselleen pääsyavaimen. Jos riviä ei ole tiedostossa, käytetään
  oletusta. Asetusta muuttaa vain pääkäyttäjä (C:ssä kirjautumistapa
  kuuluu hänelle), ja Asetukset näyttävät nykyisen arvon ja muutoksen
  komennon.
- **Kutsuttu ilman yritystiliä** (vieras): henkilö, joka tuli
  kutsulinkillä eikä ole liittänyt yritystiliä, esimerkiksi
  alihankkija. Hänellä ei ole muuta tapaa kirjautua kuin pääsyavain, joten
  hän pitää sen kummallakin asetuksella.
- **Lähtijä**: henkilö, jonka yritys on sulkenut tilin. Yrityksen
  palvelu ei enää päästä häntä läpi, mutta Habitat ei saa siitä erillistä
  tietoa.
- **Käyttöönotto** (landing sequence): sama sivusarja, jolla omistaja,
  kutsuttu ja nyt myös yritystilillä ensimmäistä kertaa tuleva saa tilin:
  tilin nimi (varattu nimi kerrotaan ja vapaita ehdotetaan), oma nimi ja
  tarvittaessa pääsyavain.
- **Istunto**: kirjautumisen jälkeinen tila, jossa selain pysyy sisällä
  ilman uutta kirjautumista.

### Mitä demossa kävellään läpi

Vasemmalla on kulku (7 vaihetta), jokaiseen voi hypätä. Kulun alla on
kytkin **Pääsyavaimet yritystilin rinnalla: Vain ylläpitäjät / Kaikki**,
joka vaihtaa asetusta kummassakin suunnassa; suunta päättää vain, kumpi on
oletus.

1. **Omistaja kutsuu kollegan** Asetuksissa. Eero avaa kutsun ja käy
   käyttöönoton: tilin nimi, nimi, pääsyavain.
2. **Yrityksen kirjautuminen.** Pääkäyttäjä kirjoittaa asetustiedostoon
   `gateway.sign_in: "oidc"` ja palvelun tiedot (ADR 0041:n kenttä, nyt
   myös arvolla `"oidc"`) ja ajaa `host apply`. Sanna kirjautuu
   ensimmäistä kertaa yritystilillä ja tulee **samaan käyttöönottoon**:
   ensin "Onko sinulla jo tili tällä palvelimella?". Demossa voi kokeilla
   "Minulla on jo tili": Sannalla ei ole, joten selain ei löydä
   pääsyavainta ja sivu neuvoo valitsemaan "Olen uusi täällä". Sitten
   tilin nimi: ehdotus `sanna` on varattu, ja sivu tarjoaa vapaat
   `sanna-habitat` ja `sanna2`, kuten omistajan asennuksessa. Sitten nimi.
   Asetuksella "kaikki" lopussa on vielä valinnainen pääsyavain.
3. **Ketkä pääsevät sisään**: sääntö asetustiedostossa, yksittäinen
   sallittu henkilö Asetuksissa, ja mitä ulkopuolinen näkee.
4. **Liittäminen.** Eero, jolla on pääsyavain, kirjautuu ensimmäistä
   kertaa yritystilillä ja saa saman ensimmäisen kysymyksen. Hän valitsee
   "Minulla on jo tili" ja vahvistaa sen pääsyavaimella. Asetuksella
   "vain ylläpitäjät" Eero kirjautuu sen jälkeen yritystilillä, ja
   pääsyavain jää listaan kirjaamatta sisään (sivu sanoo sen ennen
   liittämistä). "Toisin päin": asetuksella "kaikki" Sanna lisää
   pääsyavaimen Asetuksista; asetuksella "vain ylläpitäjät" Asetukset
   kertovat, miksi hän ei voi.
5. **Pääsyavaimet yritystilin rinnalla** (uusi):
   - *Kirjautumissivu* rinnakkain: "kaikki" näyttää kaksi samanarvoista
     painiketta; "vain ylläpitäjät" näyttää yrityksen painikkeen ja sen
     alla pienen "Ylläpitäjän pääsyavain" -linkin.
   - *Asetukset*: Käyttäjät ja pääsy › Kirjautumistavat näyttää rivin
     "Pääsyavaimet: vain ylläpitäjät" (tai "kaikki"), arvon
     `gateway.passkeys: "…"`, onko se oletus, ja muutoksen komennon.
     Pääte alla tekee muutoksen ja kertoo, keiden pääsyavaimet lakkasivat
     kirjaamasta sisään.
   - *Lähtijä* rinnakkain: Mikko lähti yrityksestä ja yritys sulki
     tilin. "Vain ylläpitäjät": yrityksen sivu ei päästä häntä läpi, eikä
     hänellä ole pääsyavainta. "Kaikki": hänen pääsyavaimensa päästää
     hänet yhä sisään.
   - *Ylläpitäjä poistaa*: Henkilöt-listassa ilmoitus "Kirjautuu vain
     pääsyavaimella" ja Mikon rivillä "Yritystilillä viimeksi 28.2.2027.
     Sen jälkeen vain pääsyavaimella." Ylläpitäjä avaa rivin ja poistaa
     pääsyn; vahvistus kertoo, mitä poistuu ja mitä jää.
6. **Kun yrityksen palvelu ei vastaa**, rinnakkain: "kaikki" päästää
   Sannan pääsyavaimella töihin; "vain ylläpitäjät" kertoo Sannalle, että
   hän pääsee sisään, kun palvelu toimii taas. Ylläpitäjä (Aino) pääsee
   kummallakin asetuksella sisään pääsyavaimella ja korjaa vian
   päätteessä.
7. **Nykyiset GitHub-asennukset**: GitHub-kirjautuminen ei muutu.
   Pääsyavaimet noudattavat samaa asetusta: oletuksella "vain
   ylläpitäjät" ylläpitäjät saavat pääsyavaimen varatieksi, "kaikki"
   antaa sen jokaiselle.

### Akseli ja suunnat

Akseli on **`gateway.passkeys`-asetuksen oletus**. Kumpikin arvo on
kummassakin suunnassa valittavissa; suunta päättää, mitä palvelin tekee,
kun pääkäyttäjä ei ole kirjoittanut riviä.

| # | Suunta | Mitä se tarkoittaa käytännössä | Milloin se on oikea | Mitä se maksaa |
|---|---|---|---|---|
| A | **Oletus: vain ylläpitäjät** (suositus) | Yrityksen ihmiset kirjautuvat aina yritystilillä. Ylläpitäjillä ja kutsutuilla ilman yritystiliä on pääsyavain. Kirjautumissivulla yksi iso painike ja pieni "Ylläpitäjän pääsyavain". | Kun yritys hoitaa työsuhteen päättymisen sulkemalla tilin, kuten useimmat tekevät. | Kun yrityksen palvelu ei vastaa, tavalliset käyttäjät odottavat korjausta. Pääkäyttäjä voi vaihtaa arvoon "everyone". |
| B | **Oletus: kaikki** | Jokainen voi lisätä pääsyavaimen yritystilin rinnalle, ja käyttöönotto tarjoaa sitä. Kirjautumissivulla kaksi samanarvoista painiketta. | Pieni työyhteisö, jossa yrityksen palvelu on epäluotettava tai jossa lähtijät poistetaan muutenkin käsin. | Lähtijä pääsee sisään pääsyavaimella, kunnes ylläpitäjä huomaa ja poistaa hänet. Habitat ei tiedä tilin sulkemisesta; se voi vain kertoa, kuka kirjautuu enää pelkällä pääsyavaimella. |

**Mitä asetus tarkoittaa valtuuksille:** ei mitään uutta. C:ssä
kirjautumistapa on pääkäyttäjän, ja tämä asetus on osa sitä: se päättää,
kenen sanaan palvelin luottaa, kun yrityksen ihminen kirjautuu. Selain ei
voi muuttaa sitä. Ylläpitäjä selaimessa voi edelleen poistaa ihmisiä ja
kutsua uusia. Kutsun salliminen pääsyavaimella ei ohita asetusta, koska
kutsu tehdään juuri henkilölle, jolla ei ole yritystiliä.

**Miksi suositus on A.** Yrityksen tili on se paikka, jossa yritys päättää,
kuka on töissä. Kun tili suljetaan, ihminen menettää pääsyn sähköpostiin,
tiedostoihin ja muihin työjärjestelmiin samalla kertaa, eikä kenenkään
tarvitse muistaa jokaista erikseen. Habitatissa ajetaan agentteja
ihmisen omilla oikeuksilla ja avaimilla, joten unohtunut pääsy on
suurempi riski kuin hetken katko. B jättää lähtijän poistamisen
ylläpitäjän muistin varaan, ja demo näyttää, että Habitat voi vain
arvata, kuka on lähtenyt. A:n hinta on katko: tavalliset käyttäjät
odottavat, mutta ylläpitäjät pääsevät aina sisään korjaamaan, ja
pääkäyttäjä voi valita B:n käytöksen yhdellä rivillä.

### Mitä host-tietoja demo olettaa

- `site.json`: `gateway.sign_in: "local" | "github" | "oidc"` (ADR 0041:n
  kenttä saa arvon `"oidc"`), `gateway.oidc` (painikkeen teksti, palvelun
  osoite, sovelluksen tunnus, salaisuustiedosto) ja
  `gateway.passkeys: "administrators" | "everyone"`. Pääsyavaimet ovat aina
  käytössä yrityksen kirjautumisen rinnalla; `passkeys` päättää vain,
  kenelle. Arvolla `"local"` asetus ei vaikuta mitään (pääsyavain on
  ainoa tapa). ADR 0041 ehdotti vaihtoehtona, että `sign_in` muuttuisi
  listaksi; tämä demo pitää sen yhtenä arvona.
- Pääsyavain kirjaa henkilön sisään, jos asetus on `"everyone"`, tai jos
  hän on ylläpitäjä, tai jos hänellä ei ole yritystunnistetta (kutsuttu
  ilman yritystiliä). Asetuksen vaihto ei poista avaimia; se lopettaa
  pääsyavaimella avatut istunnot niiltä, joita se koskee, ja `host apply`
  kertoo heidät.
- Palvelin muistaa kunkin henkilön viimeisen kirjautumisen kullakin
  tavalla, jotta Henkilöt-lista voi näyttää "Yritystilillä viimeksi …,
  sen jälkeen vain pääsyavaimella".
- Yritystilillä avattu istunto tarkistetaan yrityksen palvelusta
  uudelleen enintään 8 tunnin välein, joten suljettu tili päättää myös
  avoimen istunnon viimeistään silloin.
- Pääsyn poisto selaimessa poistaa henkilön pääsyavaimet ja
  yritystunnisteen liitoksen ja päättää istunnot heti; Linux-tili ja
  kotihakemisto jäävät pääkäyttäjälle (`host plan`).
- Tilin nimen tarkistus kertoo vain vapaa / varattu / ei kelpaa ja
  ehdottaa kaksi vapaata (`<nimi>-habitat` ensin), kuten ADR 0041:n
  `name_check`. Se ei kerro, kenen tili varattu nimi on.
- Yritystilillä ensimmäistä kertaa tulevan ehdotus tulee sähköpostin
  alusta pisteeseen asti, nimi yrityksen palvelulta.

### Päätökset myöhempää tarkistusta varten

- **Asetuksen nimi `gateway.passkeys` ja arvot `"administrators"` /
  `"everyone"`.** Vaihtoehdot: `gateway.sign_in`-lista (ADR 0041:n
  ehdotus) tai totuusarvo `passkeys_for_everyone`. Lista sekoittaisi
  "mikä yrityksen palvelu" ja "kenelle pääsyavaimet" samaan kenttään;
  nimetty arvo on luettavampi ja laajennettavissa.
- **Kutsutut ilman yritystiliä pitävät pääsyavaimensa myös asetuksella
  "administrators".** Vaihtoehto oli, että asetus koskee kaikkia
  ei-ylläpitäjiä, jolloin kutsuja ei voisi tehdä kuin ylläpitäjille.
  Asetuksen tarkoitus on, että yritys päättää yrityksen ihmisistä;
  kutsuttu vieras ei ole yrityksen palvelussa ollenkaan.
- **Liittäminen asetuksella "administrators" lopettaa tavallisen
  käyttäjän pääsyavaimen kirjautumiskäytön.** Muuten kutsuttu, joka
  myöhemmin liittää yritystilin, kiertäisi asetuksen. Sivu kertoo sen
  ennen liittämistä, ja avain jää listaan.
- **"Onko sinulla jo tili?" on käyttöönoton ensimmäinen vaihe**, ennen
  tilin nimeä, koska vastaus päättää, tarvitaanko nimeä lainkaan.
- **Ylläpitäjän pääsyavain on kirjautumissivulla pieni linkki**, ei
  piilossa. Piilotettu tai erillinen osoite olisi vaikea löytää juuri
  katkon aikana. Linkin alla kerrotaan, että kutsutut kirjautuvat samasta.
- **Lähtijää ei tunnisteta automaattisesti.** OpenID Connect ei kerro
  Habitatille tilin sulkemisesta. Henkilöt-lista näyttää, kuka on
  kirjautunut viimeisen yritystilikirjautumisen jälkeen vain
  pääsyavaimella; ilmoitus näkyy, kun sellaisia on.
- **Avoin yritystilin istunto tarkistetaan 8 tunnin välein.** Lyhyempi
  väli kuormittaa yrityksen palvelua ja katkaisee työpäivän useammin;
  pidempi jättää lähtijän sisään pidempään.
- **Asetuksen vaihto ei poista pääsyavaimia**, vaan ne lakkaavat
  kirjaamasta sisään. Arvon palauttaminen ei silloin pakota ketään
  tekemään avaimia uudelleen.
- **Demo on vain suomeksi**, ja kaikki nimet, yritys ja osoitteet ovat
  keksittyjä.

### Kysymykset ylläpitäjälle

1. **Kumpi oletus: A "vain ylläpitäjät" (suositus) vai B "kaikki"?**
   Käytännössä: A:ssa yrityksen ihmiset kirjautuvat aina yritystilillä,
   joten tilin sulkeminen yrityksessä päättää pääsyn Habitatiin heti; kun
   yrityksen palvelu ei vastaa, he odottavat. B:ssä jokainen voi lisätä
   pääsyavaimen, joten katko ei pysäytä töitä, mutta lähtijä pääsee
   sisään, kunnes ylläpitäjä poistaa hänet.
2. **Pitävätkö kutsutut ilman yritystiliä pääsyavaimensa, vaikka asetus
   on "vain ylläpitäjät", kuten demossa?** Käytännössä: kyllä tarkoittaa,
   että alihankkijan tai muun ulkopuolisen voi yhä kutsua. Ei
   tarkoittaisi, että asetuksella "vain ylläpitäjät" kutsuja voi tehdä
   vain ylläpitäjille.
3. **Lakkaako tavallisen käyttäjän pääsyavain kirjaamasta sisään, kun hän
   liittää yritystilin asetuksella "vain ylläpitäjät"?** Käytännössä:
   kyllä tarkoittaa, että liittämisen jälkeen yritys päättää hänenkin
   pääsystään. Ei tarkoittaisi, että joka tuli ensin kutsulla, pitää
   pääsyavaimensa ja pääsee sisään yrityksestä lähdettyäänkin.
4. **Riittääkö Henkilöt-listan merkintä "kirjautuu vain pääsyavaimella"
   lähtijöiden löytämiseen asetuksella "kaikki"?** Käytännössä: Habitat ei
   saa tietoa tilin sulkemisesta, joten se voi vain näyttää epäilyttävän
   tilanteen. Jos halutaan enemmän, pääsyavaimet voisi vaatia uusimaan
   yritystilillä esimerkiksi 30 päivän välein, mikä taas vie osan
   katkosuojasta.
5. **Kelpaako asetuksen nimi `gateway.passkeys` ja arvot
   `"administrators"` / `"everyone"`?** Käytännössä: nimi näkyy
   asetustiedostossa, Asetuksissa ja ohjeissa; se on helpointa vaihtaa
   nyt ennen toteutusta.

### Tarkistukset ja evidenssi

- `check-round.mjs` passed: 296 captures across 2 directions, light and
  dark, 1440 and 390 px, with no console errors or network requests. The
  click list for A walks the invite in Settings and Eero's landing
  sequence, the site file and `host apply`, Sanna's first company sign-in
  (the "already have an account" try without a passkey, the new-account
  path, the taken name and a free alternative), the "allowed people"
  rule and an allowed person, the refused page, Eero's linking under
  "administrators", Sanna's Settings, the side-by-side sign-in pages, the
  setting changed in the terminal, the leaver side by side and his
  passkey sign-in under "everyone", the administrator removing him, the
  outage side by side with Sanna's passkey sign-in, the owner's fix and
  the GitHub installation. B's list walks Google Workspace, the new
  employee's optional passkey step, linking, both values of the switch in
  the leaver and removal steps, and the owner's fix.
- Screenshots are outside the repository in
  `/var/tmp/agent-keep/proto-sign-in-growth/r2-check/`. All content is
  synthetic (`habitat.example.org`, `esimerkki.fi`, invented people).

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
