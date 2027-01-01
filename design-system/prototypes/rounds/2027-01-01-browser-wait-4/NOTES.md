# Miten selaimen oma kuvake kutsuu?

Merkki on kaikissa kolmessa paikassa selaimen ikkuna, ei lippu. Valitse **Kuvake** ja paina **Hitaasti ¼×**: näet saman muutoksen oikeassa koossa (16 ja 20 px) ja seitsenkertaisena. **Agentti jatkaa** näyttää paluun. Alarivillä kutsuva kuvake on naapurimerkkien vieressä. **Kaikki** toistaa saapumisen sovelluksessa. Näppäimet 1–4 vaihtavat suuntaa, R toistaa.

| Suunta | Miten tavallinen ikkuna muuttuu kutsuvaksi | Hinta |
| --- | --- | --- |
| 1 Pudotus | Yläpalkin kaksi pistettä vierivät keskelle ja putoavat sivulle. Oikeasta tulee huutomerkin piste, vasen nousee varreksi. Mitään uutta ei tule, samat osat järjestyvät uudelleen. | Kaunein liike, hiljaisin lopputulos: ohut ääriviiva kuten naapureilla. Pisteet puuttuvat palkista. |
| 2 Kaihdin | Yläpalkki täyttyy ja väri laskeutuu siitä alas kuin kaihdin. Huutomerkki piirtyy pintaan vaaleana. Palkki, rako ja pisteet jäävät. | Painavin merkki. Jos odotus kestää tunteja, se näkyy koko ajan. |
| 3 Piste | Käynnissä olevan selaimen vihreä piste siirtyy ikkunan kulmaan, kasvaa ja muuttuu siniseksi huutomerkiksi. Ikkuna ei muutu. | Tutuin tapa, mutta lähimpänä muita lisämerkkejä: lukumääriä ja palvelimen punaista. 16 pikselissä ikkunasta jää näkyviin noin puolet. |
| 4 Käsi | Ikkuna väistää ja käsi nousee sen kulmaan. Sormi painaa kerran ja ikkuna antaa periksi. | Ainoa, joka sanoo "tule tekemään" eikä "huomio". 16 pikselissä käsi on pieni tumma muoto, jonka tunnistaa vasta tuttuna. |

**Suosittelen Kaihdinta.** Kutsuvan ikkunan pitää erottua ilman väriä kuvakkeiden joukosta, jotka kaikki ovat ohuita ääriviivoja. Kaihdin on joukon ainoa täysi muoto, joten sen näkee myös puhelimen otsikossa, jossa ei ole sanoja, ja keskustelun rivillä. Yläpalkki ja kaksi pistettä pitävät sen selaimena. Jos se tuntuu liian raskaalta, seuraava on Pudotus.

**Nykyinen lippu** on julkaistu versio vertailuksi, ei suunta.

## Muoto

Yksi SVG, 24 × 24, tuotteen `BrowserWindowIcon` pohjana: kehys (3; 4,5), 18 × 15, säde 2,5, viiva 1,8, väliviiva 9,5, pisteet (6,2; 7) ja (9; 7). Polut ja jokaisen osan alku-, väli- ja loppuasento ovat samassa taulukossa, [icon.tsx](icon.tsx) `parts()`. Liikkumaton kuvake piirretään saman taulukon ensimmäisestä tai viimeisestä asennosta, joten liike ja vähennetty liike päätyvät aina samaan muotoon.

- **Väri.** Merkki `--ah-turn`, pohja ja merkin sisäiset raot `--ah-turn-soft`. Kaikki kolme teemaa käyttävät samoja tokeneita. Raot on maalattu, ei leikattu, joten merkki tarvitsee alleen tuon pohjan; se on jo kaikissa kolmessa paikassa.
- **Koko.** Reuna 20 px, muut 16 px. Tuotteessa nyt: reuna 19, puhelimen valikko 17, rivi 14, otsikko 16. Rivin 14 px ei riitä huutomerkille.
- **Ikkunan kasvu.** Pudotus ja Kaihdin suurentavat ikkunan 1,13-kertaiseksi keskeltä, jotta huutomerkille jää tilaa. Kuvakkeen ala ei muutu, joten teksti ei siirry.
- **Vihreä piste** on piirretty samaan SVG:hen, koska se on muutoksen osa: muissa suunnissa se sulkeutuu, Pisteessä siitä tulee merkki. Odotuksen aikana sitä ei ole, kuten ei nytkään.
- **Naapurit.** Lukumäärä on vihreä numero ja palvelimen varoitus punainen piste, kumpikin oikeassa yläkulmassa. Lupapyyntö on kysymysmerkki kilvessä. Näytetyn paikan rengas kiertää painikkeen hetkeksi eikä koske kuvaketta.
- **Painikkeen sininen reunaviiva** on piirretty sisäpuolelle (`inset`). Oikea reunus siirtäisi ikkunaa 1,5 px kesken muutoksen.

## Liike millisekunteina

Nolla on tilan muutos. **Toista** näyttää ensin lähtötilaa 320 ms. Käyrät: E `cubic-bezier(.22,.7,.25,1)`, B `cubic-bezier(.6,0,.3,1)`, putoaminen `cubic-bezier(.5,0,.8,.5)`. Jokainen liike tapahtuu kerran.

**Reunan painike** alkaa 110 ms kohdalla. Pohja, viiva ja väri 220 ms. Vanha teksti häipyy 110 ms:ssa, uusi tulee 180 ms:ssa, alemmat paikat siirtyvät 280 ms:ssa. Kuvakkeen osat painikkeen alusta:

| Suunta | Osat (alku–loppu) | Kesto |
| --- | --- | ---: |
| Pudotus | Ikkuna 1 → 1,13 (0–200, B). Oikea piste keskelle ja alas (30–280, painuu 0,5 yli). Väliviiva ylös 1,3 (150–300). Vasen piste keskelle, alas ja varreksi 0 → 3,5 → 2,9 (90–420). | 420 |
| Kaihdin | Ikkuna 1 → 1,13 (0–200, B). Palkki täyttyy, pisteet vaalenevat (0–110). Rako (60–170). Pinta palkista alas, `scaleY` 0 → 1 (70–280, B). Varsi ylhäältä alas (190–320). Piste 0 → 1,25 → 1 (290–440). | 440 |
| Piste | Vihreä piste kulmasta ikkunan päälle ja siniseksi, koko 0,73 → 1,2 → 1 (0–300, huippu 62 %). Huutomerkki 0 → 1,15 → 1 (110–300). | 300 |
| Käsi | Ikkuna ylös vasemmalle (−1; −2), painalluksessa (−0,7; −1,3) ja takaisin (0–420). Käsi kohdasta (4; 9), perillä 205, painaa 0,88 kokoon 280 kohdalla, takaisin (30–420). | 420 |

**Rivi ja otsikko** ovat kierroksen 3 Siirto, ja kuvake saapuu niissä valmiina. Rivi kulkee vanhasta paikasta Sinun vuorosi -otsikon alle 0–440, vanha kuva häipyy 90 ms:ssa, merkki liukuu 220–530. Otsikko tekee tilaa 200 kohdalta, ilmoitus liukuu 260–570. Liuku on 18 px oikealta, peittävyys 0 → 1, E. Muut rivit siirtyvät 280 ms:ssa. Viestejä ja kirjoituskenttää ei siirretä.

**Paluu** alkaa heti ja kestää 200 ms, kaikki osat yhtä aikaa ilman ylityksiä. Pudotuksen pisteet palaavat samaa reittiä. Vihreä piste tulee takaisin, jos selain jää käyntiin. Otsikon ilmoitus häipyy 8 px ylös 190 ms:ssa, rivi palaa 300 ms:ssa.

**Vähennetty liike** tai **Liike pois**: muoto, väri ja paikka vaihtuvat heti.

## Tilanteet

- **Suppea palkki:** sama painike ja muutos kuin leveässä. Keskustelun tunnus vaihtaa paikkaa ilman lisämerkkiä.
- **Puhelin:** valikko kiinni vain otsikon kuvake saapuu, ilman sanoja. Valikko auki painike muuttuu ja rivi siirtyy. Piiloon jäänyt ei liiku myöhemmin.
- **Toinen pyyntö:** puolen tunnin jälkeen sallittu vaihto. Rivit vaihtuvat, kuvake pysyy liikkumatta.
- **Painaminen, odotuksen päättyminen ja tekstit** ovat ennallaan. Painalluskohde ja saavutettava nimi vaihtuvat heti, liikkuvat kopiot eivät ota kohdistusta, ja ruudunlukijalle tulee yksi tilailmoitus.

## Rakentaminen ja video

```sh
P=design-system/prototypes
R=2027-01-01-browser-wait-4
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

Osoite esimerkiksi `offline.html?v=2&at=other&place=icon&w=900`; teema fragmentilla `#ah-theme=dark`. 620–800 px:n paneeli näyttää aluksi 900 px sovitettuna, **Ikkuna** todellisen leveyden.

```js
const b = window.browserWait;
await b.show({v:2, at:"other", place:"icon", w:900, theme:"light", now:false, reduce:false});
await b.arrive();        // normaali nopeus ilman esiviivettä
await b.slow();          // ¼×, myös arrive(true)
b.proceed(true);         // paluu ¼×, ilman parametria 1×
await b.show({v:2, at:"other", w:900, place:"all"});
b.second();              // ensimmäisestä pyynnöstä seuraavaan
b.state();               // tilan kopio
await b.arrive(); b.seek(0); // pysäytä samassa kutsussa
b.seek(240);             // kellon ms, hitaana 4 × taulukon aika
```

`show` asettaa kuvan ilman liikettä. `v`: 1 Pudotus, 2 Kaihdin, 3 Piste, 4 Käsi. `place`: all, icon, strip, row, header. Paikassa icon kuvakkeen ajat alkavat nollasta, muualla 110 ms kohdalta. `w`: 0 = ikkuna, 390, 760, 900, 1280, 1920. `theme`: light, dark, contrast. `now:true` = julkaistu lippu. `at`: before, other, same, quiet, busy, two, open, menu (390 tai 760), fold (900 tai leveämpi), take, finished, back, gone. Tilassa two toisto alkaa ensimmäisestä odotuksesta. Luettelot: `b.cases`, `b.places`, `b.widths`. Kuvaa `.stage`, suurennokset `.sample.big`. Kohteet: `[data-testid=browser-wait-header]`, `[data-testid=place-browser]`, `[data-testid=agent-item-1] a`, `#do`, `[data-testid=browser-done]`.
