# Jatkumo yhtenä liikkeenä, kierros 1

Kysymys: mistä näkee, että sama työ jatkuu, vaikka keskustelu on uusi? Mukana on neljä suuntaa ja nykyinen vaihto vertailuna. Näkymä on tuotteen omista komponenteista, ihmiset ja työ on keksitty.

## Nykyinen vaihto

Mitattu synteettisellä palvelimella 1280 ja 390 pikselin leveydellä. Kuvia otettiin 100 ms:n välein ja muutokset kirjattiin joka ruudunpäivityksellä. Nopea on palvelimen oma vauhti. Hitaassa käynnistystä pidäteltiin 3 s ja aloitusviestin tallennusta vielä 2 s. Kumpikin ajettiin kerran leveyttä kohti, joten luvut ovat suuntaa antavia.

| Painalluksesta | Nopea | Hidas |
| --- | --- | --- |
| Kortti tyhjenee, jäljelle jää "Avataan jatkoa…" | 0,03 s | 0,03 s |
| Uusi rivi listaan, vanha on yhä valittuna | 0,3 s (vaihdon jälkeen) | 0,26 s |
| Otsikko, teksti, valinta ja kenttä vaihtuvat samassa kuvassa | 0,24 s | 3,2 s |
| Avoimet kysymykset palaavat kentän ylle | 0,5–1,2 s | 6,7–6,9 s |
| Taustatyöt palaavat | 0,4–3,4 s | 8,5–8,7 s |

- **Hyppää:** koko sivu kerralla. Sen jälkeen keskustelun alareuna nousee vielä kahdesti (45 ja 35–41 px), kun kysymykset ja taustatyöt palaavat.
- **Tyhjää:** kortti koko odotuksen ajan. Uudella sivulla on hetken vain aloitusviesti.
- **Ei ymmärrä:** kysymykset ja taustatyöt siirtyvät mukana, mutta näyttävät katoavan 0,2–5,5 sekunniksi. Mikään ei kerro, että uusi sivu on jatkoa edelliselle, paitsi pieni linkki.
- **Kohdistus** putoaa pois kentästä painalluksesta vaihtoon asti. Luonnos säilyy.
- **Ruudunlukija** kuulee uudesta keskustelusta tilatietoja ("Odottaa sinua", "Uusi vastaus", "Kysyy sinulta") muttei sitä, että nyt ollaan siinä.
- Yhdessä neljästä ajosta otsikko oli 0,1 s "Keskustelu" (`handoff-generic-title-flash`).

Kierroksen **Nykyinen** toistaa tämän järjestyksen. Kysymykset palaavat siinä 0,9 s ja taustatyöt 2,6 s vaihdon jälkeen.

## Suunnat

1. **Kortti.** Ehdotuskortti avautuu arkiksi ja arkki uudeksi sivuksi. Kortin otsikko nousee sivun otsikoksi, ja aloitusviestin voi lukea jo odottaessa. *Hinta:* vanhaa tekstiä ei näe odotuksen aikana.
2. **Taitto.** Uusi sivu nousee kortin paikalta, ja vanha taittuu sen taakse yläreunan viivaksi, joka vie takaisin. *Hinta:* viiva vie 34 pikseliä jokaisesta jatketusta keskustelusta. Tilaa vievä taittoliike on suunnista näyttävin, ja toistuessaan se alkaa tuntua pitkältä.
3. **Rivi.** Listan rivi ja sivun otsikko pysyvät paikallaan, ja nimi vaihtuu niiden sisällä. *Hinta:* vaihto on niin hiljainen, että uutta keskustelua voi luulla vanhaksi.
4. **Paperi.** Keskustelu rullaa eteenpäin samalla paperilla, ja uusi alkaa viivan alta. Vanhaan pääsee vierittämällä. Tämä on rohkein suunta. *Hinta:* paperi antaa ymmärtää, että agentti muistaa yllä olevan. Siksi viivan alla lukee, että agentti tuntee vain aloitusviestin.

**Sama rivi listassa** -painike lisää suunnan 3 rivin muihin suuntiin.

## Ajat (ms)

Viive + kesto. Käyrät ja perusajat tulevat liikekartoituksesta. Kaikki on tiedostossa `pace.ts`.

| Hetki | 1 Kortti | 2 Taitto | 3 Rivi | 4 Paperi |
| --- | --- | --- | --- | --- |
| Painallus | arkki 520, teksti 140 + 300, yläpalkki 300 + 220 | sivu nousee 420 | rivi siirtyy 620 | viiva 60 + 420, nimi 200 + 38 kirjaimelta |
| Uusi käynnistyi | arkki täyteen 420 | taitto 640, viiva 420 + 300 | nimi 460, teksti pois 220, sisään 140 + 360 | rullaus 820, otsikko 300 + 38 kirjaimelta |
| Ei käynnistynyt | 320 | 300 | 400 | 300 |
| Takaisin / uuteen | 400 / 480 | 520 / 560 | 420 / 420 | 620 / 620 |

Lista suunnissa 1, 2 ja 4: muut tekevät tilaa 400, uusi rivi 130 + 360, vanha pois 260, aukko sulkeutuu 140 + 400, valmis rivi vaihtaa osiota 620.

## Samaa kaikissa

- Kenttä, taustatyöt ja avoimet kysymykset eivät liiku. Kohdistus siirtyy painalluksesta kenttään, ja luonnos säilyy. Kirjoittaa voi koko ajan.
- Odottaessa lähetetty viesti jää jonoon uudelle agentille. Jos käynnistys epäonnistuu, teksti palaa kenttään ja ehdotus takaisin.
- Odotus näyttää hitaasti sykkivän pisteen ja sanat "Avataan jatkoa…". Neljän sekunnin jälkeen rivi kertoo myös, että edellinen on auki. Edistymistä ei näytetä, koska sitä ei tiedetä.
- Prosessikysymys tulee ennen liikettä, ja liike alkaa vasta vastauksesta. Heti torjuttu vaihto palaa samaa tietä kuin epäonnistunut.
- Uusi tila on sivulla heti ja liike tulee perässä. Liikkeen voi keskeyttää missä kohdassa tahansa.
- Ruudunlukija kuulee yhden ilmoituksen: "Jatkuu uudessa keskustelussa: Kesäjuhlan kutsut". Pitkä odotus sanotaan erikseen. Ilman liikettä kaikki vaihtuu heti paikalleen.

## Suositus

**1 Kortti ja listaan suunnan 3 sama rivi.** Painettu asia muuttuu itse siksi, mitä siitä tuli, joten yhteyttä ei tarvitse selittää. Odotusaika menee aloitusviestin lukemiseen, ja juuri siitä näkee, mitä uusi agentti tietää. Sama rivi poistaa listasta hetken, jolloin sama työ näkyy kahtena. Liike toimii sellaisenaan, vaikka sama rivi jäisi pois.

## Mitä toteutus tarvitsee

Palvelimelta ei mitään uutta suuntiin 1 ja 2. Otsikko ja aloitusviesti ovat selaimessa jo ennen painallusta (`offer.title`, `offer.prompt`), ja nykyiset tilat `opening`, `archived` ja `source_kept` riittävät.

Selaimessa:

- Molemmat sivut ovat hetken näkyvissä, ja kenttä on niille yhteinen. Nyt koko näkymä vaihtuu reitin mukana, ja tämä on työn suurin osa.
- Edellisen kysymykset ja taustatyöt pysyvät näkyvissä, kunnes uuden omat ovat tulleet. Välissä annettu vastaus menee jo nyt uudelle agentille.
- Odottaessa lähetetty viesti pidetään selaimessa, kunnes uusi on käynnistynyt. Jos sivu suljetaan sitä ennen, teksti säilyy luonnoksena.
- Sama rivi (3 ja suositus): lista näyttää edeltäjän ja seuraajan yhtenä, kunnes edeltäjä on arkistoitu. Jos edeltäjä jää auki (`source_kept`), rivejä on taas kaksi.
- Suunta 4 tarvitsee kaksi keskustelua samaan vieritykseen, ja lukupaikan, haun ja linkkien pitää tuntea raja. Se on selvästi suurin työ.

Käynnistystä ei voi perua, joten odotuksessa ei ole perumista. Edistymistietoa ei tarvita.

## Kokeileminen

`node design-system/prototypes/build-round.mjs rounds/2027-01-02-handoff-motion-1`, tarkistus `check-round.mjs` ja `node check-motion.mjs [leveys …]` (kenttä, kohdistus, luettavan tekstin paikka, yksi ilmoitus, keskeytys, paluu).

Osoitteessa `?v=1…4`, `today=1`, `row=same`, `reduce=1`, `w=390|760|900|1280|1920`, `delay=<ms>` ja `at=` `offer`, `wait`, `long`, `question`, `failed`, `refused`, `opened`, `done` tai `back`.

`window.handoffMotion`: `show({v, at, w, theme, reduce, row, delay, case, draft})` avaa hetken, `v: 0` on nykyinen ja `case` on `plain`, `process`, `fails` tai `refused`. `play(0.25)` soittaa neljäsosanopeudella. `press()`, `confirm()`, `send()`, `back()` ja `forward()` ovat painallukset. `hold()` pysäyttää ajan ja `step(ms)` siirtää sitä.
