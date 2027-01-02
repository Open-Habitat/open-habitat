# Työtilat: mitä arkistosta aukeaa

Sivu on valittu (Osat). Tämä kierros ratkaisee vain, mitä näkyy, kun *Arkisto* on avattu, ja miten tästä päivästä pääsee parin vuoden taakse. Kaikissa lähiaika on hienoina askelina ja kaukainen karkeina.

Valitse tilanne ja vaihda suuntaa näppäimillä 1–4. **Kierros 1** näyttää saman tilin edellisen kierroksen arkistona: kaikki 30 kuukautta allekkain ilman vuosia.

| Suunta | Mitä näkyy ensin | Painallus | Hinta |
| --- | --- | --- | --- |
| 1 Sisäkkäin | Kaksi viikkoa, kolme kuukautta ja vuodet lukuineen | Vuosi aukeaa kuukausiksi, kuukausi viikoiksi, viikko riveiksi. Monta voi olla auki. | Kaukaiseen on eniten painalluksia, ja viikko pitää arvata. |
| 2 Asteikko | Koko aika pylväinä ja tämän viikon rivit | Painallus tai veto vie luettelon siihen kohtaan. Asteikko pysyy näkyvissä. | Kuukausi on yksi pitkä luettelo. Puhelimessa pylväs on kapea, joten viereiseen mennään nuolella. |
| 3 Kalenteri | Tämän viikon rivit, viime viikon päivät ja vuosien kuukaudet | Jokaiseen päivään ja kuukauteen on yksi painallus. Yksi on auki kerrallaan. | Yli 30 pientä painiketta heti. Kuukausi on yksi pitkä luettelo. |
| 4 Sisältö | Samat jaksot kuin Sisäkkäin ja työtilat, joissa silloin tehtiin tavallista enemmän | Jakso aukeaa työtiloiksi, työtila riveiksi. | Eniten luettavaa suljettuna. Työtila pitää muistaa. Yhden työtilan arkistossa nimet vaihtuvat otsikoiksi, eivätkä ne auta, jos työ on joka viikko samaa. |

**Suosittelen Sisäkkäin-suuntaa.** Se on Jarin ajatus sellaisenaan, ja ele on sama kuin sivun muissa osissa: otsikko, luku, avaa. Siinä on vähiten luettavaa ennen avaamista: aina enintään kymmenkunta riviä, vanheni tili miten paljon tahansa. Sen hinta, neljä painallusta kevääseen 2025, osuu harvoin, ja nimen muistava käyttää hakua. Jos vanhaa selataan usein tietämättä mitä etsii, Asteikko on parempi.

## Kolme etsittyä keskustelua

Painallukset, kun arkisto on auki, keskustelun avaaminen mukana / luettavat rivit / vieritys ikkunan korkeuksina (900 × 800). Etsijä tietää päivän tai viikon, Sisällössä työtilan. Väärä viikko ohitetaan otsikostaan. Luvut antaa `check-view.mjs … count`.

| | Ensin rivejä | Viime tiistai | Marraskuu | Kevät 2025 |
| --- | ---: | --- | --- | --- |
| Kierros 1 | 32 | 2 / 13 / 0 | 2 / 47 / 1,6 | 2 / 84 / 3,0 |
| 1 Sisäkkäin | 8 | 2 / 13 / 0 | 3 / 21 / 0,3 | 4 / 41 / 0,9 |
| 2 Asteikko | 7 | 2 / 13 / 0 | 2 / 19 / 1,6 | 2 / 27 / 2,5 |
| 3 Kalenteri | 10 | 2 / 10 / 0 | 2 / 26 / 1,9 | 2 / 35 / 2,8 |
| 4 Sisältö | 8 | 3 / 5 / 0 | 3 / 18 / 0,1 | 4 / 30 / 0,6 |

Kalenterin 10 riviä on laskettu riveinä: viikon päivät ovat yksi rivi ja vuoden kuukaudet yksi.

## Mikä on kaikissa samaa

- **Nimet:** *Tällä viikolla*, *Viime viikolla*, *Marraskuu*, *2025*. Viikko kuukauden sisällä on päivinä, *16.–22.11.* Viikkonumeroita ei ole.
- **Rajan ylittävä viikko** on kokonainen, kun se on tämä tai viime viikko. Kuukausi, josta se ottaa päiviä, on silloin *Aiemmin joulukuussa*. Vanhemmat viikot katkeavat kuukauden rajaan, koska kuukauden nimen pitää pitää paikkansa; alle neljän päivän pätkä liittyy naapuriinsa. Keskustelu on yhdessä paikassa. Poikkeus on Kalenteri: siinä joulukuu on kokonainen ja viime viikko sen oikotie.
- **Vuosi, josta osa on jo kuukausina,** on *Aiemmin 2026*. Kolme viimeistä kuukautta näkyvät aina, joten marraskuu ei katoa vuoden alle tammikuun ensimmäisenä päivänä.
- **Vain olemassa oleva näkyy.** Kolmen viikon tilillä on kolme jaksoa. Enintään 12 keskustelun arkisto näytetään suoraan, ja enintään 25 keskustelun kuukausi aukeaa suoraan riveiksi.
- **Paluu keskustelusta:** samat auki, sama vieritys, kohdistus samalla rivillä. Seuraavalla käynnillä Arkisto on niin kuin jäi, mutta sen jaksot ovat kiinni: etsitty on jo löytynyt. (Paluu on kokeiltavissa, seuraava käynti on ehdotus.)
- **Haku** antaa osumat samoissa jaksoissa, avoimet keskustelut ensin. Enintään 12 osumaa näkyy suoraan jaksojen alla, enemmän suunnan omalla tavalla uusin jakso auki.
- **Työtilan oma arkisto** toimii samoin ilman työtilan nimeä rivillä.
- **Lukematta jäänyt** sanotaan Arkiston, vuoden ja kuukauden kohdalla, ja *Lue uudelleen* on siellä, mistä osa puuttuu. Jos ajankohtaa ei tiedetä, merkki on vain Arkiston kohdalla.
- **Päivä** on rivin lopussa kerran päivää kohti. Ruudunlukija kuulee sen joka rivillä.
- **Näppäimistö:** nuolet kulkevat riveillä, Enter ja välilyönti avaavat. Asteikko on liukusäädin: nuolet siirtävät jakson, Page Up ja Page Down vuoden, Home ja End päihin, ja se sanoo jakson nimen ja määrän.
- Painettu pysyy paikallaan, vaikka sen yläpuolelta sulkeutuu jotain.

## Mitä palvelimen pitää osata sanoa suljetusta jaksosta

- **Kaikki:** keskustelujen määrä päivittäin henkilön aikavyöhykkeellä. Selain kokoaa siitä viikot, kuukaudet ja vuodet. Kahdessa ja puolessa vuodessa on alle tuhat lukua, eikä yhtään otsikkoa tarvita. Lisäksi tieto siitä, minkä päivien lukeminen jäi kesken.
- **Avattaessa:** rivit ajalta alku–loppu, uusin ensin, halutessa yhdestä työtilasta.
- **Haku:** samat päiväluvut osumista.
- **Vain Sisältö:** luvut myös työtiloittain, ja työtilan omassa arkistossa jakson kaksi suurinta keskustelua.

Nykyinen snapshot antaa jo jokaisen arkistoidun tiedot, joten ensimmäinen toteutus voi laskea jaksot selaimessa ja siirtyä päivälukuihin myöhemmin ilman muutosta näkymään.

## Toteutukseen (Sisäkkäin)

- [ ] Jaksot yhdestä puhtaasta funktiosta (`time.ts` on malli): kaksi viikkoa, kolme kuukautta, vuodet. Korvaa `stretchOf`- ja `groupArchive`-ryhmittelyn.
- [ ] Testit ajalle: viikko yli vuoden ja kuukauden vaihteen, kesäaika, tammikuun ensimmäinen päivä, alle neljän päivän pätkä, yhden kuukauden vuosi, tulevaisuuteen osuva kello.
- [ ] Arkisto-osa, työtilan oma arkisto ja haun osumat käyttävät samaa komponenttia.
- [ ] Nimet kaikille katalogin kielille; *Aiemmin joulukuussa* tarvitsee kuukauden taivutuksen.
- [ ] Avatut jaksot elävät sivun ajan, Arkisto-osan oma tila selaimessa.
- [ ] Vierityksen ja kohdistuksen paluu, painetun pysyminen paikallaan.
- [ ] Puuttuva osa jaksonsa kohdalla.
- [ ] 390 px ilman sivuttaisvieritystä, kosketuskohteet 44 px.

## Avaaminen kutsulla

```js
await workspacesArchive.show({ v: 2, at: "spring", now: false, w: 0, theme: "dark" });
workspacesArchive.state();
workspacesArchive.way(1, "november"); // painettavien data-testid-arvot järjestyksessä
```

`v` on suunta 1–4, ja `now: true` näyttää kierroksen 1 arkiston. `at` on `open`, `closed`, `tuesday`, `november`, `spring`, `back` (palattu keskustelusta), `young`, `find`, `findmany`, `own`, `own12` tai `gap`. `w` on 0, 390, 760, 900, 1280 tai 1920. Sama osoitteena: `?v=2&at=spring&w=390&theme=dark`. Ihmiset, työtilat ja keskustelut on keksitty, ja päivä on aina tiistai 5.1.2027.

## Rakentaminen ja tarkistus

```sh
P=design-system/prototypes
R=2027-01-02-workspaces-archive-2
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/kuvat" moments both
```

`check-view.mjs` avaa kierroksen Habitatin näkymän kehyksessä. Osat ovat `moments` (jokainen tilanne ja leveys), `ways` (kolme etsittyä, paluu, haku, näppäimistö, veto), `press` (jokainen painike) ja `count` (yllä olevat luvut).
