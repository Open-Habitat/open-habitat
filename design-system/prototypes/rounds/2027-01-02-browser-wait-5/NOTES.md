# Pudotus hitaammin, ja sana sen mukana

Pisteet vierivät yläpalkin keskelle ja putoavat sivulle huutomerkiksi, kuten valitsit. Nyt liike on ajoitettu uudelleen, ja teksti *Selain* → *Selain odottaa* kuuluu samaan liikkeeseen.

Paina **Toista**, sitten **Puolet hitaammin ½×** ja **Agentti jatkaa**. **Painike** näyttää painikkeen suurena, oikeassa koossa ja muilla kielillä. Katso lopuksi **Sovellus** ja lue viestiä samalla, kun painike muuttuu silmän reunassa. **Kierros 4** on vanha tahti vertailuksi. Näppäimet 1–4 vaihtavat riffiä, R toistaa.

| Riffi | Tahti | Teksti | Hinta |
| --- | --- | --- | --- |
| 1 Seuraus | Kuvake 1,4 s, pieni tauko ennen kumpaakin putoamista. Koko liike 1,9 s. | *odottaa* tulee nimen alle vasta, kun merkki on pystyssä. | Painike on 1,5 s sininen ilman sanaa. Puhelimen valikossa rivillä lukee saman ajan vielä "agentti · 2 ikkunaa". |
| 2 Putous | Yksi liike ilman taukoja, 1,0 s. | *odottaa* putoaa nimen takaa samaan aikaan kuin vasen piste. | Lyhin, joten vieriminen jää vähimmälle. Alemmat paikat siirtyvät 14 px. |
| 3 Tahti | Kaksi erillistä iskua, 1,5 s. | Kumpikin piste tuo kirjaimia, keskeltä ulospäin. | Iskujen välissä lukee hetken "ott". Levottomin ja työläin toteuttaa. |
| 4 Hiljaa | Hitain, 2,5 s. | Sana ja väri vaihtuvat ensin 0,4 sekunnissa, sitten liikkuu vain kuvake. | Teksti ja kuvake ovat kaksi asiaa peräkkäin, ja liike jatkuu silmän reunassa pisimpään. |

**Suosittelen Seurausta.** Siinä vieriminen saa aikaa ja putoaminen pysyy putoamisena, ja sana tulee viimeisenä selittämään, mitä juuri tapahtui. Väri kertoo heti, että painike kutsuu, joten hitaus ei jätä sitä epäselväksi. Jos haluat sanan näkyviin heti, valitse Hiljaa.

## Mihin aika menee

Kierroksen 4 ¼× venytti kaiken. Aikaa tarvitsee **vieriminen**, koska siinä näkee, että pisteet ovat samat kuin palkissa: 0,1 sekunnista 0,4–0,7 sekuntiin. **Putoaminen** saa 0,23–0,36 s; hitaampana pisteet leijuvat. **Tauko** ennen putoamista on 60 ms (Seuraus) tai 120 ms (Hiljaa), juuri sen verran että pudotuksen ehtii odottaa. **Väri** vaihtuu aina heti, 0,24–0,32 s, koska se kertoo asian.

## Alemmat paikat eivät liiku

Nyt toinen tekstirivi työntää Käytössä-, Haku- ja Palvelin-paikkoja 14 px alas. Paikka on 48 px korkea, joten keskelle tähtäävä osuu yhä, mutta yläreunaan tähtäävä painaa naapuria.

Riffeissä 1, 3 ja 4 rivi mahtuu painikkeeseen: kuvake ja nimi nousevat 6–7 px, ja sininen pohja kasvaa 4 px kumpaankin suuntaan paikkojen väliseen tyhjään. Muut paikat pysyvät kohdallaan, eikä tavallisessa tilassa ole aukkoa. Putous näyttää siirtymän, jossa paikat väistyvät sanan edeltä. Pysyvästi varattu toinen rivi hylättiin: se jättäisi 14 px:n aukon aina, kun kukaan ei odota.

Tämä sopii mihin tahansa riffiin, myös Putoukseen.

## Liike millisekunteina

Nolla on hetki, jolloin odotus alkaa. Muodossa alku–loppu. Kaikki arvot ovat taulukossa [pace.ts](pace.ts); kuvake, teksti, tila ja paluu lukevat samaa taulukkoa.

| Osa | Seuraus | Putous | Tahti | Hiljaa | Kierros 4 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Väri ja pohja | 0–300 | 0–240 | 0–280 | 0–320 | 110–330 |
| Ikkuna 1 → 1,13 | 0–460 | 0–320 | 0–420 | 380–1020 | 110–310 |
| Oikea piste vierii | 80–500 | 40–360 | 60–540 | 440–1140 | 140–240 |
| Oikea piste putoaa | 560–820 | 360–590 | 540–800 | 1260–1620 | 240–345 |
| Vasen piste vierii | 320–760 | 200–540 | 440–980 | 840–1560 | 200–312 |
| Vasen piste putoaa | 820–1080 | 540–770 | 980–1240 | 1680–2040 | 312–405 |
| Väliviiva ylös 1,3 | 860–1120 | 580–800 | 1020–1280 | 1740–2080 | 260–410 |
| Varsi nousee | 1080–1400 | 770–1010 | 1240–1540 | 2040–2500 | 405–530 |
| Tila toiselle riville | 1400–1700 | 470–770 | 220–540 | 0–320 | 110–390 |
| *odottaa* | 1540–1860 | 540–860 | 540–1307 | 60–360 | 110–290 |
| **Koko liike** | **1860** | **1010** | **1540** | **2500** | **530** |
| **Paluu** | **640** | **480** | **640** | **800** | **200** |

- **Käyrät.** Vieriminen, ikkuna, väliviiva ja tila `cubic-bezier(.6,0,.3,1)`. Putoaminen `cubic-bezier(.5,0,.8,.5)`. Väri, asettuminen ja häivytys `cubic-bezier(.22,.7,.25,1)`.
- **Kuvake.** Muoto on kierroksen 4 Pudotus. Kumpikin piste painuu alas tullessaan vähän yli (0,5 ja 0,3 yksikköä 24:stä). Oikea asettuu 90 ms:ssa, vasen varren noustessa. Varsi venyy 3,5:een 58 %:n kohdalla ja asettuu 2,9:ään. Väliviiva nousee vasta, kun molemmat pisteet ovat lähteneet palkista. Vihreä piste sulkeutuu värin alkaessa 200 ms:ssa (kierros 4: sama).
- **Nimi** *Selain* ei häivy missään riffissä, se vain vaihtaa väriä ja siirtyy tilan mukana.
- ***odottaa*.** Seuraus: peittävyys 0 → 1 ja 4 px ylhäältä. Hiljaa: vain peittävyys. Putous: −115 % → 5 % (72 %:n kohdalla) → 0 rivin korkeudesta, sanan oma laatikko leikkaa yläreunasta. Tahti: sama kirjaimittain, 260 ms kirjainta kohti ja 45 ms askel keskeltä ulos; sisempi puolikas alkaa 540, ulompi 980.
- **Rivi ja otsikko** ovat ennallaan: Siirto, kuvake valmiina, ajat kierroksen 4 NOTES.md:ssä.

**Paluu** on sama liike takaperin ja nopeammin: sana lähtee siinä kohdassa, jossa se tuli, pisteet nousevat palkkiin ja vierivät paikoilleen. Väri häipyy tasaisesti koko matkan ajan. Paluu on lyhyempi, koska se ei pyydä mitään.

## Tilanteet

- **Kesken liikkeen käännytään.** Jos agentti jatkaa tai pyytää uudelleen kesken liikkeen, seuraava alkaa siitä asennosta, joka on näkyvissä. Kokeile: **Agentti jatkaa** ja heti **Agentti pyytää**.
- **Toinen pyyntö** kesken liikkeen vaihtaa vain keskustelurivit. Painike ja otsikko jatkavat, ne eivät ala alusta.
- **Painallus** toimii koko ajan ja osuu siihen, mitä kohdassa näkyy. Painike kasvaa myös painettavana vain sitä mukaa kuin sininen pohja.
- **Kielet.** Jokaisessa kielessä odottava teksti alkaa paikan nimellä, joten nimi pysyy ja loppu tulee alle: Browser / waiting, ブラウザ / で待機中, 浏览器 / 等你操作, 瀏覽器 / 等你操作. Kaikki mahtuvat 76 px:n reunaan kahdelle riville. Nyt japani ja kiina katkeavat muualta (ブラウザで / 待機中, 浏览器等你 / 操作), jolloin nimi ei pysyisi. Japanin toinen rivi alkaa uudessa jaossa partikkelilla で, mikä on hieman epätavallista; äidinkielisen kannattaa katsoa se ennen julkaisua.
- **Suppea palkki:** sama teksti ja sama liike kuin leveässä.
- **Puhelin:** valikossa nimi on *Oma selain* ja *Selain odottaa* tulee rivin loppuun entisen tilan tilalle riffin tapaan. Mikään ei siirry. Valikko kiinni liikkuu vain otsikon valmis kuvake, joten hidasta liikettä ei puhelimessa yleensä näe.
- **Vähennetty liike:** kaikki vaihtuu heti.
- **Ruudunlukija:** saavutettava nimi vaihtuu heti, ja odotuksesta tulee yksi ilmoitus. Kirjaimiin jaettu sana ei kuulu, koska painikkeella on oma nimi.

## Toteutukseen

- Nimi ja loppu erotetaan vertaamalla odottavaa tekstiä paikan lyhyeen nimeen. Kielikatalogin testin kannattaa vaatia, että teksti alkaa nimellä; muuten koko teksti häivytetään.
- Oma tila syntyy ilman mittausta: odottavalla painikkeella `margin-block: -4px` ja `padding: 4px 0 calc(16px - 1lh)`, väli 2 px. Jos teksti on suurennettu niin, ettei täyte riitä, painike kasvaa ja työntää.
- Tuotteessa painikkeen osat voivat pysyä samoina elementteinä tilasta toiseen. Silloin paluu on sama animaatio takaperin eikä sanasta tarvita kopiota kuten tässä mallissa.

## Rakentaminen ja video

```sh
P=design-system/prototypes
R=2027-01-02-browser-wait-5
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
b.seek(560);             // kellon ms; ½×-nopeudella 2 × taulukon aika
b.state();               // tilan kopio
```

`show` asettaa lopputilan ilman liikettä. `v`: 1 Seuraus, 2 Putous, 3 Tahti, 4 Hiljaa. `old:true`: kierroksen 4 tahti. `place`: strip (painike yksin), all, row, header. `w`: 0 = ikkuna, 390, 760, 900, 1280, 1920; enintään 800 näyttää puhelimen valikon rivin. `lang`: fi, en-US, ja, zh-CN, zh-TW, koskee vain paikkojen nimiä. `theme`: light, dark, contrast. `at`: before, other, same, quiet, busy, two, open, menu (390 tai 760), fold (900 tai leveämpi), take, finished, back, gone. Luettelot: `b.cases`, `b.places`, `b.widths`, `b.langs`, `b.paces`. Kuvaa `.stage`; suurennos `.large .strip-box`. Kohteet: `[data-testid=place-browser]`, `[data-testid=browser-wait-header]`, `[data-testid=agent-item-1] a`, `#do`, `[data-testid=browser-done]`.
