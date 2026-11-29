# Toteutus: suunta A oletussoinniksi

Jarin 29.11.2026 valitsema **Matala ja soiva** on nyt kaikkien kymmenen
huomioäänen sointi, molemmissa pituuksissa. Aiemmat valinnat käyttävät sitä
suoraan; uutta suuntavalitsinta ei lisätty. Äänet ovat edelleen oletuksena
pois. Kalimba pysyy oletusäänenä, ja äänenvoimakkuus, mykistys,
yöhiljaisuus sekä aktiivisen laitteen sääntö ovat ennallaan.

## Live check

Julkaisun jälkeen: avaa **Asetukset › Äänet**, laita äänet päälle ja
kuuntele kaikkien kymmenen äänen esikuuntelu lyhyenä ja pitkänä. Kokeile
myös työtilan omaa ääntä ja taustalla valmistuvaa vastausta. Soinnin pitäisi
vastata kierroksen 2 suuntaa A: matalampi runko ja pidempään soivat
yläsävelet, ei suuntien B/C napsahdusta eikä kukintaa. Kuuntele lopuksi
omalla tavallisella äänenvoimakkuudella. Tätä toteutusta ei ole vielä
julkaistu eikä kuunneltu elävässä asennuksessa.

## Toteutuksen todisteet

- `soundSynth.ts` on tyypitetty, pelkkään A:han rajattu siirto kierroksen
  `2026-11-29-aanet-laatu-2/candidates.mjs` synteesistä. Ei äänitiedostoja,
  Apple-ääntä, uusia riippuvuuksia eikä asetusten tai sopimuksen muutoksia.
- Kaikkien 20 renderöinnin molemmat Float32-kanavat ovat **näyte näytteeltä
  samat** kuin prototyypin A:ssa. Myös iskujen ajat, voimakkuudet ja
  merkin aaltojen kestot täsmäävät. Testien PCM-sormenjäljet tuotettiin
  prototyypistä, ei muutetusta tuotantokoodista.
- Kierroksen mittarilla jokainen tuotannon renderöinti on −17 ±0,3 LUFS-M
  ja true peak alle −2,9 dBFS. Vertailu ja mittaus:
  `timeout 120 node --experimental-strip-types /var/tmp/agent-keep/attention-sounds-quality/implementation-a/verify-direction-a.mjs`
  repositorion juuresta.
- `timeout 240 flock --shared /var/tmp/agent-scratch/.lease ./scripts/test-web-fast.sh`:
  staattiset tarkistukset, tyypitys ja **272 testitiedostoa / 2327 testiä läpi**.
- `OH_BROWSER_WORKERS=2 OH_PORT_BASE=15300 timeout 360 flock --shared /var/tmp/agent-scratch/.lease ./scripts/test-focused.sh --area browser --spec attention-sound.spec.ts --spec attention-sound-active-device.spec.ts`:
  **13/13 läpi**. Synteettinen host ja Chromium: esikuuntelu, valinnat,
  mykistys, yöhiljaisuus, taustavastaukset ja aktiivisen laitteen säännöt.
- Ensimmäinen staattinen ajo löysi tyypittämättömän paikallisen muuttujan
  ja likiarvovaroitukset; ne korjattiin säilyttäen hyväksytyn suodattimen
  kertoimet. Ensimmäinen selainajo pysähtyi puuttuvaan Pi SDK -fixtureen;
  lukitut riippuvuudet asennettiin ja koko kohdistettu ajo uusittiin.
- Mittaus- ja testilokit ovat hakemistossa
  `/var/tmp/agent-keep/attention-sounds-quality/implementation-a/`.
  Testatut Git-blobit: `soundSynth.ts`
  `4fc6a280c86f3e12b44e6cc318189236f874ac5a`, `soundSynth.test.ts`
  `39b4988f3de8fc4a28d21894bbc79fbf41569ee6`. Ajon jälkeen muutettiin vain
  raporttia ja issuen tilaa. Koko selainpakettia tai julkaisun clean gatea
  ei ajettu.
- `issuectl --root . doctor --json`,
  `python3 scripts/validate-project-view.py` ja `git diff --check`: läpi.

## Focused review

Matalan riskin paikallinen diff-katselmointi: vertasin A:n reseptit,
satunnaissiementen järjestyksen, moodit, vaipat, kaiun, suodatuksen ja
normituksen prototyyppiin sekä tarkistin toiston kutsujan kesto- ja
voimakkuuskäytön. Poistettu B/C-koodi ei vaikuta A:n laskentaan; tarkka
PCM-vertailu varmistaa tämän. Rajapinta, äänitunnisteet ja Kalimba-oletus
säilyvät. Ei sessio-, daemon-, sopimus- tai valtuusrajan muutoksia, joten
erillistä mallikatselmointia ei tarvittu. Ei jäljelle jääneitä löydöksiä.

## Decisions for later review

- **A korvaa soinnin myös aiemmissa valinnoissa.** Vaihtoehtona olisi ollut
  uusi asetus tai vain uusien käyttäjien oletus; kumpikaan ei toteuttaisi
  valintaa ottaa A kaikkiin ääniin eikä säilyttäisi asetuksia ennallaan.
- **Prototyyppi on kuuntelun totuus.** Pituudet ovat 0,8/1,6 s ja Kuplat
  käyttää A:n neljää iskua kummassakin pituudessa. Vanhan tuotannon
  pituuksien tai Kuplien 5/7 iskun säilyttäminen muuttaisi hyväksyttyä ääntä.
- Ei uusia tuotepäätöksiä vanhemman ratkaistavaksi eikä aikakatkaisulla
  tehtyjä päätöksiä. Kuunteluhyväksyntä julkaisun jälkeen on vielä tekemättä.

---

# Huomioäänten laatu, kierros 1

Kierros on hakemistossa
`design-system/prototypes/rounds/2026-11-28-aanet-laatu-1/`. Rakennus:
`node design-system/prototypes/rounds/2026-11-28-aanet-laatu-1/build.mjs`,
joka kirjoittaa `design-system/prototypes/dist/2026-11-28-aanet-laatu-1/`
-hakemistoon `offline.html`:n (fontit mukana) ja `index.html`:n. Mittaukset
ja perustelut ovat [research.md](research.md):ssä.

## Saatesanat

Sivulla on kaikki kymmenen nykyistä ääntä rinnakkain ehdotussarjan kanssa.
Valitsin vaihtaa ehdotussarjaa (A Avattu, B Kirkas, C Yksi isku), ja rivin
pienet painikkeet soittavat saman äänen kahdesta muusta sarjasta. *Vertaa*
soittaa nykyisen ja heti perään ehdotuksen. Jokaisen äänen aaltomuoto on
piirretty samalle 1,6 sekunnin asteikolle. Yläreunan *Pituus* vaihtaa
lyhyen ja pitkän version välillä. Kaikki sarjat on tasattu samaan
äänekkyyteen (−17 LUFS), joten erot ovat sävyssä eivätkä voimakkuudessa.

Akseli on, kuinka paljon äänet muuttuvat. **A** korjaa vain tekniset viat:
yläpää aukeaa, häntä soi itse loppuun eikä vaimennuskäyrä katkaise sitä,
eikä oktaavia alempaa huminaa tai laatikkomaista kaikua ole. **B** tuo
lisäksi lasin, metallin ja jään yläsävelet kimaltamaan ja huojumaan,
nostaa niiden rekisteriä ja karsii iskut enintään kolmeen. Puiset äänet ja
vesi pysyvät lämpiminä. **C** lyö B:n äänet yhtenä eleenä, melkein yhtä
aikaa, jolloin koko pituus soi.

Suosittelen **B Kirkasta**. Se korjaa mitatut viat ja on lähimpänä
vertailuäänen luonnetta, mutta jokaisella äänellä on yhä oma eleensä, joten
työtilojen äänet erottuvat ja Tunnus puu on yhä Habitatin aihe. C:ssä
Marimba ja Tunnus puu muuttuvat lähes samaksi duurisoinnuksi.

## Todisteet

- `check.mjs` meni läpi 1063 tarkistuksella. Kaikkien neljän sarjan kaikki
  80 renderöintiä ovat −17 ±0,3 LUFS:n sisällä, true peak on alle −2,9
  dBFS, mikään näyte ei leikkaannu, ja viimeiset 50 ms ovat alle −50 dBFS.
  Ehdotusten hännät soivat loppuun ilman vaimennuskäyrää. Lisäksi
  tarkistettiin valitsin, kymmenen riviä ja 20 piirrettyä aaltomuotoa joka
  suunnassa 1440 ja 390 px:n leveydellä Päivä- ja Yö-teemoissa, ▶-painikkeiden
  vierekkäisyys oman aaltomuotonsa kanssa ja rivin yksirivisyys
  työpöydällä. Klikattuina tarkistettiin, että soitettu ääni on sama kuin
  Noden renderöimä, Vertaa, muiden sarjojen painikkeet, pituuden vaihto,
  äänenvoimakkuus (tuotannon neliöllinen käyrä) ja Soita kaikki.
  Konsoli pysyi puhtaana, eikä sivu tehnyt ulkoisia pyyntöjä.
- Äänet arvioitiin mittaamalla ja fysiikan perusteella, ei korvalla.
  Ratkaisu tehdään kuuntelemalla.

## Päätökset myöhempää katselmointia varten

- Vertailukohdan (Apple Glass) ääntä ei käytetty eikä mitattu: sitä ei ole
  tällä koneella, eikä siitä löytynyt julkaistua mittausta. Vertailu
  nojaa lyödyn lasin fysiikkaan ja julkisiin kuvauksiin.
- Äänekkyysnormitus on ennallaan (−17 LUFS hetkellinen maksimi, huippu
  enintään −3 dBFS). Äänekkyys ei ollut vika.
- Ehdotukset käsittelevät samat kymmenen ääntä samoilla tunnisteilla, joten
  valittu sarja voi korvata nykyiset reseptit ilman muutoksia asetuksiin
  tai tallennettuihin valintoihin.
- Pituudet ovat 0,8 s ja 1,6 s, eli aiempien rajojen ylälaidassa. Näin
  äänellä on aikaa soida loppuun.
- Sivu ei tarvitse hostilta mitään: äänet syntyvät selaimessa.

## Kysymykset Jarille

1. Kumpi sarja: suosittelemani B, vai A tai C?
2. Saako yläpää avautua yli 6 kHz:n? Kierroksella 2 linjattiin "ei
   terävyyttä yli ~6 kHz". B ja C perustuvat siihen, että tuo raja
   poistetaan, ja terävyyttä hallitaan iskun kohinalla ja yläsävelten
   tasolla. Kuuntele erityisesti läppärin omista kaiuttimista.
3. Saavatko puiset äänet (Marimba, Tunnus puu) jäädä lämpimiksi, vai
   pitäisikö niidenkin kirkastua?

# Kierros 2: mitattu macOS:n järjestelmä­ääniä vasten

Kierros on hakemistossa
`design-system/prototypes/rounds/2026-11-29-aanet-laatu-2/`. Rakennus:
`node design-system/prototypes/rounds/2026-11-29-aanet-laatu-2/build.mjs`,
joka kirjoittaa `design-system/prototypes/dist/2026-11-29-aanet-laatu-2/offline.html`:n.
Mittaukset ja perustelut ovat [research.md](research.md):n osiossa
"Round 2".

## Mitä mittaus näytti

Mittasin Macilla 14 järjestelmä­ääntä samalla skriptillä kuin omamme.
Macilta tuotiin vain luvut. Glass on matala ja kirkas yhtä aikaa:

- G4-perussävel (390 Hz), jonka yläpuolella on vain harvoja korkeita
  osasäveliä 2–15 kHz:ssä.
- Osasävelet soivat noin sekunnin, yhtä pitkään kuin perussävel.
- Iskun hetkellä kuuluu 8 kHz:n napsahdus.
- Perussävel paisuu huippuunsa vasta 90 ms:ssa.

Meidän äänemme ovat oktaavin korkeammalla, niiden kirkkaus sammuu ensin,
iskussa ei ole napsahdusta, ja ne ovat sävelmiä. Kierros 1 nosti
rekisteriä entisestään, joten se meni yhdessä tärkeimmistä asioista
väärään suuntaan.

## Suunnat

Akseli: kuinka paljon mitatusta rakenteesta äänemme ottavat. Jokainen
suunta lisää edellisen päälle.

- **A Matala ja soiva:** samat eleet oktaavia matalammalta, ja
  yläsävelet soivat lähes yhtä pitkään kuin perussävel. Isku on kuiva ja
  keskellä, jälkikaiku leveä.
- **B Isku ja kukinta:** lisäksi kirkas napsahdus iskun hetkellä
  (esineen korkeimmat moodit, ohi 10–30 ms:ssa), ja perussävel paisuu
  esiin noin 70 ms:ssa.
- **C Yksi isku:** B yhtenä tapahtumana, vain äänen pääsävel. Äänet
  erottuvat esineestä ja sävelkorkeudesta.

Jokaisen rivin alla on lähimmän vertailuäänen (Glass, Ping tai Pop)
mitatut luvut ja kuvaajat nykyisen äänen ja ehdotuksen rinnalla.
Vertailuäänen ääntä sivulla ei ole.

## Suositus

**B Isku ja kukinta.** Se korjaa neljä viidestä mitatusta erosta ja
pitää jokaisen äänen eleen. Työtilojen äänet erottuvat siis toisistaan,
ja Tunnus puu on yhä Habitatin aihe. C korjaa myös viidennen, mutta
kymmenen yksittäistä iskua samassa rekisterissä erottuu huonommin, ja
aihe katoaa.

## Todisteet

- `check.mjs` meni läpi 1949 tarkistuksella. Kaikki 80 renderöintiä
  ovat −17 ±0,3 LUFS:n sisällä, true peak on alle −2,9 dBFS, mikään
  näyte ei leikkaannu, ja viimeiset 50 ms ovat alle −50 dBFS.
- Joka suunta tekee sen, mitä sen rivi lupaa:
  - A ja B pitävät iskujen määrän.
  - C lyö kerran.
  - A ja B ovat sävelellisissä äänissä vähintään 10 puolisävelaskelta
    nykyistä matalammalla, ja C on enintään 700 Hz:ssä.
  - B:n ja C:n isku on lasissa, jäässä ja putkissa vähintään 1,5 kertaa
    A:ta kirkkaampi.
- Mac-mittauksissa on vain lukuja.
- Sivu tarkistettiin 1440 ja 390 px:n leveydellä Päivä- ja
  Yö-teemoissa:
  - kymmenen riviä, 20 aaltomuotoa ja kymmenen tavoitelohkoa, joissa
    kaikissa on täytetty taulukko ja kaksi kuvaajaa
  - ▶-painikkeiden vierekkäisyys ja ei vaakavieritystä
  - klikattuina toisto (sama ääni kuin Noden renderöimä), Vertaa,
    muiden suuntien painikkeet, pituus, äänenvoimakkuus ja Soita kaikki
  - Lasien taulukon luvut ovat samat kuin Noden mittaamat.
  - Konsoli pysyi puhtaana, eikä sivu tehnyt ulkoisia pyyntöjä.
- Ruutukaappaukset: `/var/tmp/agent-keep/attention-sounds-quality/round-2-check/`
  (Habitatin ulkopuolella, ei repossa).
- Äänet arvioitiin mittaamalla, ei korvalla. Ratkaisu tehdään
  kuuntelemalla.

## Päätökset myöhempää katselmointia varten

- **Mittaus Macilla, vain luvut.** Mittauskoodi lähetettiin Macille
  väliaikaiseen hakemistoon, joka poistettiin, ja ffmpeg purki äänet
  putkeen. Repoon tuli vain `macos-measurements.json` (luvut sekä 10 ms:n
  verhokäyrä kuvaajia varten). Vaihtoehto olisi ollut mitata vain Glass
  ja Ping, mutta 14 äänen joukko näyttää, mikä on yhteistä ja mikä on
  Glassin omaa.
- **Ei Glassin kopiota.** Glassin osasävelet ovat harvoja, lähes
  kokonaislukuisia kerrannaisia (6, 8, 15, 20…). Me pidämme jokaisen
  esineen omat, epäharmoniset moodit. Otimme rakenteen periaatteet
  (rekisteri, kestävä kirkkaus, napsahdus, kukinta), emme sen sävyä.
  Siksi B:n lasin napsahdus jää 5,6–6 kHz:iin Glassin 8,4 kHz:n sijaan.
- **Vertailuäänet riveittäin:** Glass lasille, jäälle, putkille ja
  kulholle, Ping kalimballe, puille ja vibrafonille, Pop pisaralle ja
  kuplille. Vaihtoehto oli Glass kaikille, mutta puu ja vesi eivät ole
  lasia.
- **"Kirkkaus kestää" -luku** on yli 2 kHz:n osuus 0,3–0,8 s iskun
  jälkeen. Yläsävelten T60-suhdetta ei voi lukea moni-iskuisista
  äänistä, koska seuraava isku katkaisee osasävelen jäljen. Suhde
  ilmoitetaan research.md:ssä yksittäisille iskuille ja nykyisille
  resepteille suoraan niiden luvuista.
- **Äänekkyys pysyy ennallaan** (−17 LUFS, huippu enintään −3 dBFS).
  Glass on −22,6 LUFS, ja meidän äänemme soivat oletuksena 70 %:n
  voimakkuudella noin −23 LUFS:ssa, joten äänekkyys ei ole vika.
- **Kulho pysyy G4:ssä, pisarat laskevat 7 ja kuplat 2
  puolisävelaskelta.** Niiden rekisteri oli jo lähellä vertailua.
- **Pituudet ovat 0,8 ja 1,6 s** kuten kierroksella 1.

## Kysymykset Jarille

1. Mikä suunta: suosittelemani B, vai A tai C?
2. Kuulostaako oktaavia matalampi rekisteri huomioääneltä vai liian
   raskaalta, erityisesti puisissa äänissä (Marimba, Tunnus puu)?
3. Onko B:n napsahdus läppärin kaiuttimista miellyttävä kilahdus vai
   terävä naksahdus?
4. Jos C:n yksi isku miellyttää eniten, saako Tunnus puu silti jäädä
   kaksisäveliseksi aiheeksi?
