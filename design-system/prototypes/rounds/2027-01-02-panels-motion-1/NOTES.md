# Kaikki, mikä avautuu keskustelun viereen ja päälle

Mistä pinta tulee ja minne se menee, niin että aina tietää, miten pääsee takaisin? Kartoituksen (`2027-01-02-motion-1`) kohdat **9**, **11**, **12**, **17** ja **18** yhtenä kokonaisuutena. Pohjana on valittu *Laskeutuu*. Paneeli on kuitenkin osa huonetta ja muuttaa muiden leveyttä, joten suunnat ratkaisevat tilan eri tavoin.

- **1 Reunasta**: jokaisella pinnalla on oma reunansa, josta se tulee ja johon se palaa.
- **2 Avaajasta**: pinta kasvaa siitä, mistä se avattiin. Kortti ja paneeli pysyvät kiinni toisissaan, ja pääte riippuu painikkeestaan.
- **3 Väistyen** (rohkea): keskustelu väistyy, ja uusi on jo paikallaan sen takana. Kysymykset jakavat paneelin näkymän kanssa.
- **4 Pinoon**: avattu lasketaan päälle. Alla oleva näkyy reunana, jota painamalla pääsee takaisin.
- **Nykyinen** on vertailutila, ei suunta.

## Suositus: 1-2-1-2-4-1

Järjestys on paneeli, kysymykset, pääte, valikko, ikkuna, puhelin.

**Huoneen osat tulevat reunasta, pienet pinnat avaajastaan ja päätös lasketaan eteen.** Paneelilla ja päätteellä on aina sama paikka, joten sama reuna opettaa paluun kerralla. Valikko ja kysymykset kuuluvat painikkeeseen, josta ne avattiin. Ikkuna pyytää päätöstä ja saa katkaista muun. Puhelimessa sormi vie pinnan takaisin samaan reunaan.

Suurin muutos ei ole liike vaan paikka: kysymykset aukeavat kentän yläpuolelle, ja näkymä, josta kysytään, jää viereen. Nyt ne vievät sen paikan.

Muiden hinta: suunnassa 2 yhteys avaajaan katoaa, kun kortti vieritetään pois. Suunnassa 3 koko teksti liikkuu joka avauksella. Suunnassa 4 reunat vievät paneelista 36 px kerrosta kohti.

## Pinnat nyt

Mikään alla olevista ei liiku nyt, ellei toisin sanota. Kysymyksen vastauskortti vaihtaa muotoaan 180 ms, ja tilivalikon arkkia voi vetää sormella.

| Pinta | Avaaja ja paikka | Peittää vai siirtää | Sulkeminen | Monta yhtä aikaa |
| --- | --- | --- | --- | --- |
| Näkymä, tiedosto | kortti tai lista; oikea puoli | kaventaa keskustelun, alle 680 px peittää sen | ×, Esc paneelin omista painikkeista, kortti uudelleen; puhelimessa "Keskustelu" ja laitteen Takaisin | yksi, muistaa edellisen |
| Avoimet kysymykset | ilmoitus kentän yllä; oikea puoli | sama, korvaa näkymän | ×, Esc, ilmoitus; viimeinen vastaus | samassa paikassa |
| Opas | yläpalkki; oikea puoli, 400 px | sama | ×, painike | samassa paikassa |
| Editori | yläpalkki, tiedostolinkki; oikea puoli, 62 % | sama | ×, painike; kehyksessä Esc kuuluu editorille | samassa paikassa |
| Palvelimen selain | paikkavalikko, keskustelu; oikea puoli | sama | ×, painike | samassa paikassa |
| Pääte | yläpalkki; keskustelun alla | nostaa kenttää, enintään 760 px peittää | nuoli alas, painike; puhelimessa myös ‹ | paneelin kanssa kyllä |
| Sivuvastaus | kenttä; kelluu kentän yllä | peittää tekstin | vain ×, jonka jälkeen "Avaa uudelleen" | yksi |
| Tuotosten lista, taustatyöt | kentän yläreuna; kentän yllä | peittää tekstin | Esc, painallus ulos | yksi; jää näkymän päälle |
| Kelaus | viesti; kentän yllä | peittää tekstin | Peruuta, Esc | yksi |
| Valikot, mallin valinta, Git-tila | oma painike; sen vieressä, Git puhelimessa arkki | peittää | Esc, painallus ulos, valinta | yksi |
| Jakaminen | kortti tai paneeli; painikkeen vieressä | peittää | Esc palaa ensin askeleen | yksi |
| Tili | sivupalkin alareuna; valikko, puhelimessa arkki alhaalta | peittää | Esc, ulos, veto, laitteen Takaisin | yksi |
| Asetukset ja paikat (tuotokset, ajastukset, palvelin, käytössä) | valikko; keskustelun tilalla | peittää | Esc, paluulinkki, laitteen Takaisin | yksi |
| Ikkunat (nimi, vaihtaja, liitteen kuva, konteksti, prosessi, rivien arvio, palaute, uuden keskustelun malli) | oma painike; keskellä | peittää ja himmentää | ×, Peruuta, Esc, painallus ulos | päällekkäin harvoin |
| Lyhyt ilmoitus | teko; oikea alakulma | peittää | ajastin, arkistoinnissa myös Esc | viimeinen näkyy |
| Puhelimen päävalikko | ☰; vasen reuna | peittää ja himmentää | ‹, painallus ulos, Esc | yksi |

Kierros näyttää näistä kuusi lajia: oikea puoli, kentän yllä, pääte, painikkeen vieressä, keskellä ja puhelimen koko ruutu.

## Ajat

Millisekunteja, sisään / ulos. Lähde on `pace.ts`.

| Laji | 1 Reunasta | 2 Avaajasta | 3 Väistyen | 4 Pinoon |
| --- | --- | --- | --- | --- |
| Paneeli | 300 / 220 | 320 / 240 | 360 / 300 | 240 / 150 |
| Kysymykset | 260 / 190 | 260 / 190 | 300 / 240 | 220 / 140 |
| Pääte | 260 / 190 | 260 / 190 | 300 / 240 | 220 / 140 |
| Valikko | 110 / 70 | 120 / 70 | heti / 80 | 110 / 70 |
| Ikkuna ja ilmoitus | 220 / 150 | 220 / 150 | 200 / 120 | 220 / 130 |
| Puhelin | 300 / 220 | 300 / 220 | 320 / 260 | 240 / 160 |
| Vanhat rivit häipyvät | 30 + 130 | 30 + 130 | 80–100 + 130 | 30 + 130 |

Vastaus: sana asettuu 180, kortti viipyy 800 ja lähtee 150, muut sulkevat aukon 220.

## Mikä pitää kaikissa

- Tila vaihtuu heti ja liike näytetään perässä. Kirjain, painallus ja uusi avaus kesken liikkeen osuvat uuteen tilaan, ja liike jatkuu siitä, mikä näkyy.
- Luettava rivi pysyy korkeudellaan, myös leveyttä vedettäessä. Teksti rivitetään kerran. Vanhat rivit häipyvät uusien päältä, joten mikään ei rivity matkalla.
- Sivu, editori ja pääte saavat kokonsa kerran. Niitä vain siirretään tai paljastetaan. Suljettu näkymä pysyy muistissa eikä lataudu uudelleen.
- Uusin sulkeutuu ensin: Esc ja Takaisin noudattavat samaa järjestystä. Pääte pitää oman Esc-näppäimensä. Kohdistus menee avattuun ja palaa avaajaan.
- Oikealla puolella on yksi leveys sisällöstä riippumatta. Nyt editori ja opas vaihtavat sitä.
- Liike pois: kaikki on heti paikallaan. Lähtevien kuvat ovat ruudunlukijan ja sarkaimen ulottumattomissa.
- Paneelin levitys koko leveyteen vaihtuu kaikissa suunnissa heti.

## Rakentaminen

**S** muutama tunti, **M** noin päivä, **L** useita päiviä testeineen.

| Osa | 1 | 2 | 3 | 4 | Missä |
| --- | --- | --- | --- | --- | --- |
| Pohja: tekstin siirto ja luettava rivi | L | L | L | L | `ViewPanel.tsx`, `useKeepReadingPlace.ts` |
| Pohja: yksi sulkemisjärjestys | M | M | M | M | `ViewHost.tsx`, `placeNavigation.ts` |
| Paneeli | S | M | L | M | `ViewHost.tsx`, `ViewPanel.tsx` |
| Kysymykset | M | M | L | M | `OpenQuestions.tsx`, `ViewHost.tsx` |
| Pääte | S | M | M | S | `TerminalPanel.tsx` |
| Valikko ja ikkuna | S | S | S | S | `Overlays.tsx`, yhteinen kaikille |
| Puhelin ja sormi | L | L | L | L | `Navigation.tsx`, `ViewPanel.tsx`, `TerminalPanel.tsx` |

Suositus on noin kaksi viikkoa agentin työtä. Valikko ja ikkuna ensin, koska ne ovat halvimmat ja eniten käytetyt. Sitten pohja, paneeli ja pääte, sitten kysymykset ja puhelin viimeisenä.

## Nykyisten pintojen viat

- **Laitteen Takaisin ohittaa kaksi pintaa.** Puhelimen päävalikko ja pääte eivät ole historiassa. Takaisin vie pois keskustelusta eikä sulje niitä.
- **Nuoli tarkoittaa eri asioita.** Näkymä levitetään nuolella ‹ ja editori nuolella ›. Sama ‹ on myös "Takaisin" ja "Keskustelu".
- **Kolme tapaa sulkea, kolme lopputulosta.** × unohtaa edellisen näkymän, "Keskustelu" piilottaa sen ja laitteen Takaisin pitää valinnan.
- **Esc toimii vain paneelin omissa painikkeissa.** Kun on painettu näkymän sisältöä, näppäin jää kehykselle. Tämä koskee myös prototyyppiä. Korjaus vaatisi viestin kehykseltä.
- **Pääte sulkeutuu puhelimessa kahdesta painikkeesta**, jotka tekevät saman.
- **Lista jää päälle.** Tuotosten lista peittää keskustelun, vaikka siitä avattiin jo näkymä.
- **Ilmoitus peittää Lähetä-painikkeen**, kun keskustelu ulottuu oikeaan reunaan.

## Kokeileminen

```
node design-system/prototypes/build-round.mjs rounds/2027-01-02-panels-motion-1
node design-system/prototypes/check-round.mjs rounds/2027-01-02-panels-motion-1 --out <hakemisto>
node design-system/prototypes/rounds/2027-01-02-panels-motion-1/check-view.mjs [still fast quick order words phone slow]
```

Kaikki on oikeaa: avaa kortti, toinen kortti, pääte ja `…`-valikko, vedä leveyttä ja sulje missä järjestyksessä tahansa. "Agentti kysyy" on valikossa ja säädöissä. Puhelimen leveydellä pinnan voi vetää pois yläpalkistaan, ja päävalikko aukeaa vasemmasta reunasta. **‹ Takaisin** on laitteen oma ele. Yläreunan nimet toistavat lajin, valikko vieressä ottaa sen toisesta suunnasta ja **¼×** hidastaa viimeksi toistetun. Rivi "Yhdistelmä 1-2-1-2-4-1" on koko valinta.

Osoite `?mix=121241&at=questions&w=390&theme=dark&reduce=1` avaa saman tilan. Paikat `at`: `start`, `middle`, `view`, `notice`, `questions`, `terminal`, `menu`, `dialog`, `all`, `drawer`. Kutsuina: `panelsMotion.mix("121241")`, `.play("P" | "K" | "T" | "V" | "I" | "F" | "all", nopeus)`, `.show({mix, at, w, theme, reduce, read})`, `.open("a" | "b" | "c" | "questions")`, `.close(…)`, `.back()`, `.ask()`, `.answer(id, teksti)`, `.dock(true)`, `.menu(true)`, `.dialog(true)`, `.drawer(true)`, `.state()`; `.hold()` ja `.step(ms)` ajavat liikettä käsin.

Sisältö ja ihmiset ovat keksittyjä. Opas, selain, asetukset ja jakaminen eivät ole mukana, koska ne kuuluvat samoihin lajeihin.
