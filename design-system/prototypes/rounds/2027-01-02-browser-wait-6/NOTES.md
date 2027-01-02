# Sana kirjoitetaan

Kuvake ja sen tahti ovat kierroksen 5 *Seuraus* sellaisenaan. Tässä ratkaistaan vain, miten *odottaa* kirjoitetaan nimen alle.

Paina **Toista**, sitten **Puolet hitaammin ½×** ja **Agentti jatkaa**. Katso kirjoitusta oikeassa koossa, ei vain suurennoksessa, ja lopuksi **Sovellus** viestiä lukiessasi. **Kierros 5** näyttää häivytetyn sanan vertailuksi. Näppäimet 1–4 vaihtavat riffiä, R toistaa.

| Riffi | Miten | Kesto | Hinta |
| --- | --- | ---: | --- |
| 1 Kohdistin | Merkki nousee pystyyn. Kohdistin ilmestyy nimen alle, kirjaimet tulevat tasaisesti, kohdistin välähtää kerran ja lähtee. | 2,2 s | Pisin. Sana on valmis 1,8 sekunnissa, loput on kohdistinta. |
| 2 Yhdessä | Kirjaimet tulevat pisteiden pudotessa. Viimeinen kirjain ja merkki valmistuvat yhdessä. | 1,5 s | Kaksi katsottavaa yhtä aikaa. Kirjain 140 ms:n välein on hitaampi kuin oikea kirjoittaja. |
| 3 Näppäily | Merkki ensin, sitten käsi: *odo*, pieni mietintä, *ttaa*. Ei kohdistinta. | 2,1 s | Pienenä tauko voi näyttää nykäykseltä, koska mikään ei kerro, että teksti jatkuu. |
| 4 Uudelleen | *Selain* pyyhitään ja kirjoitetaan uudelleen yhdessä sanan kanssa. Kohdistin on mukana alusta asti. | 1,8 s | Nimi on kokonaan poissa 0,24 s ja vajaa 0,8 s. Liikettä on eniten. |

**Suosittelen Kohdistinta.** Painikkeen pienessä tekstissä juuri kohdistin erottaa kirjoittamisen siitä, että sana vain paljastuu. Kun merkki on jo pystyssä, katse ehtii sanaan, eikä nimi katoa. Jos tasainen tahti tuntuu koneelta, Näppäilyn rytmin saa Kohdistimeen vaihtamalla yhden arvon.

## Ajat millisekunteina

Nolla on hetki, jolloin odotus alkaa. Kuvakkeen ja värin ajat ovat kierroksen 5 NOTES.md:n sarakkeessa *Seuraus*; merkki on pystyssä 1400. Kaikki on taulukossa [pace.ts](pace.ts).

| Osa | Kohdistin | Yhdessä | Näppäily | Uudelleen |
| --- | ---: | ---: | ---: | ---: |
| Tila toiselle riville | 1000–1300 | 220–520 | 1060–1360 | 350–590 |
| Nimi pyyhitään | – | – | – | 110–340 |
| Nimi kirjoitetaan | – | – | – | 580–900 |
| Kohdistin ilmestyy | 1300 | 440 | – | 20 |
| Ensimmäinen kirjain | 1420 | 560 | 1400 | 1050 |
| Viimeinen kirjain | 1820 | 1400 | 2080 | 1430 |
| Kohdistin sammuu, syttyy, lähtee | 1940, 2060, 2220 | –, –, 1480 | – | 1550, 1670, 1830 |
| **Koko liike** | **2220** | **1480** | **2080** | **1830** |
| **Paluu** | **640** | **640** | **640** | **640** |

Kirjain ja kohdistin syttyvät heti, ilman häivytystä: näppäin on painettu tai ei ole. Kirjainten väli on 67 ms (Kohdistin), 140 ms (Yhdessä) ja 63–64 ms (Uudelleen). Näppäilyssä välit ovat 115, 70, 250, 62, 118 ja 65 ms: tupla-t tulee samalla sormella nopeasti, tauko on ennen sitä. Uudelleen siirtää kohdistimen riviltä toiselle 90 ms ennen sanan ensimmäistä kirjainta.

## Ratkaistu

- **Mikään ei liu'u.** Koko sana on paikallaan alusta asti, ja kirjaimet ovat vain näkymättömissä. Keskeltä kasvavaa riviä ei tehty riffiksi: jokainen kirjain siirtäisi edellisiä noin 3 px, ja pienenä se näyttää tärinältä. Muut paikat eivät liiku missään riffissä.
- **Paluu.** Sana pyyhitään lopusta alkuun, noin 30 ms kirjainta kohti, sitten merkki palaa pisteiksi. Nimi jää myös Uudelleen-riffissä, sillä paluu ei pyydä mitään. Yhdessä palaa samaa tietä kuin tuli: sanan pyyhintä kestää siinä 0,4 s, koska pisteet palaavat samalla.
- **Kesken kääntyminen.** Seuraava liike alkaa samoista kirjaimista, jotka ovat näkyvissä. Kesken kirjoituksen kääntyvä sana pyyhitään siitä, ja uusi pyyntö jatkaa kirjoittamista. Jos Uudelleen kääntyy, kun nimi on pyyhitty, nimi kirjoitetaan takaisin.
- **Kielet.** Suomi ja englanti tulevat kirjaimittain. Japania ja kiinaa kirjoitetaan koostamalla, joten ne tulevat sanoittain: で｜待機｜中, 等｜你｜操作, ja paikan nimi yhtenä sanana. Sana vie saman ajan kielestä riippumatta, joten lyhyessä on pidemmät välit. Keskeneräisen koostamisen alleviivausta ei näytetä, koska 10 pikselin tekstissä se näyttäisi linkiltä. Äidinkielisen kannattaa katsoa rytmi.
- **Kohdistin** on tekstin värinen 1 px:n viiva, korkeassa kontrastissa 1,5 px. Se on reunaviiva, koska Windowsin pakotetut värit säilyttävät reunan mutta poistavat taustan ja varjon. Se ei vie tilaa rivillä.
- **Puhelin.** Valikon rivillä nimi *Oma selain* pysyy. Entinen tila häipyy ensin, sitten rivin loppuun kirjoitetaan *Selain odottaa*. Väli on vähintään 45 ms, joten Kohdistin kestää rivillä 2,4 s. Uudelleen ei pyyhi rivillä mitään.
- **Vähennetty liike:** koko teksti heti, ei kohdistinta.
- **Ruudunlukija:** saavutettava nimi vaihtuu heti ja odotuksesta tulee yksi ilmoitus. Yksittäiset kirjaimet eivät kuulu.
- **Rivi ja otsikko** ovat ennallaan: *Siirto*, kuvake valmiina.

## Toteutukseen kierroksen 5 listan lisäksi

- Odottava teksti jaetaan kirjaimiin `Array.from`illa, japanissa ja kiinassa `Intl.Segmenter`illä (`granularity: "word"`). Kirjaimet ovat tavallisia `inline`-elementtejä, jotta niiden välit pysyvät samoina kuin jakamattomassa tekstissä.
- Kohdistin ei vaadi mittaamista. Jokaisen kirjaimen perässä on valmiina näkymätön kohdistin (`position: absolute` ilman `left`- ja `top`-arvoja), ja vain yksi niistä näkyy kerrallaan.
- Askelten käyrä on `steps(1)`. Takaperin ajettuna sen on oltava `steps(1, start)`, muuten jokainen kirjain myöhästyy yhdellä.
- Paluulla levosta on oma taulukko (`home`). Kesken kääntynyt liike jatkaa siinä taulukossa, joka on näkyvissä.
- Kirjaimiin jaettu teksti tarvitsee painikkeelle oman saavutettavan nimen, kuten nyt.

## Rakentaminen ja video

```sh
P=design-system/prototypes
R=2027-01-02-browser-wait-6
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

`check-view.mjs` ottaa perään myös osan (`button` tai `app`) ja teeman. Osoite esimerkiksi `offline.html?v=1&at=other&place=strip&w=900&lang=ja`; teema fragmentilla `#ah-theme=dark`.

```js
const b = window.browserWait;
await b.show({v:1, place:"strip", at:"other", w:900, lang:"fi", theme:"light", old:false, reduce:false});
await b.arrive();        // oikea nopeus ilman esiviivettä; arrive(0.5), arrive(0.25)
await b.slow();          // ½×
b.proceed();             // paluu samalla nopeudella; proceed(1), proceed(0.5)
b.again();               // agentti pyytää uudelleen, myös kesken paluun
b.second();              // toinen pyyntö, myös kesken liikkeen
await b.arrive(); b.seek(0); // pysäytä samassa kutsussa
b.seek(1620);            // kellon ms; ½×-nopeudella 2 × taulukon aika
b.state();               // tilan kopio
```

`show` asettaa lopputilan ilman liikettä. `v`: 1 Kohdistin, 2 Yhdessä, 3 Näppäily, 4 Uudelleen. `old:true`: kierroksen 5 Seuraus. `place`: strip (painike yksin), all, row, header. `w`: 0 = ikkuna, 390, 760, 900, 1280, 1920; enintään 800 näyttää puhelimen valikon rivin. `lang`: fi, en-US, ja, zh-CN, zh-TW, koskee vain paikkojen nimiä. `theme`: light, dark, contrast. `at`: before, other, same, quiet, busy, two, open, menu (390 tai 760), fold (900 tai leveämpi), take, finished, back, gone. Luettelot: `b.cases`, `b.places`, `b.widths`, `b.langs`, `b.paces`. Kuvaa `.stage`; suurennos `.large .strip-box`. Kohteet: `[data-testid=place-browser]`, `[data-testid=browser-wait-header]`, `[data-testid=agent-item-1] a`, `#do`, `[data-testid=browser-done]`.
