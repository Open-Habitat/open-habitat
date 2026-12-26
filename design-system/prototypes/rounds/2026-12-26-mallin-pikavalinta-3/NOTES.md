# Mallin valinta, kierros 3: missä oma lista tehdään

Pohjana on kierroksen 2 suunta Oma: ihminen tekee listan, eikä mikään muutu siinä itsestään.

**Akseli: millainen paikka se on, jossa lista tehdään.** Valitsin on kaikissa suunnissa sama.

**Suositus: Työpöytä (2).** Listaa muokataan harvoin, ja silloin yleensä punnitaan mallia: mihin se sopii, kuinka nopea se on, mitä se kuluttaa ja kuka maksaa. Vain Työpöydällä nämä näkee kaikista malleista vierekkäin. Listalle tarvitaan joka tapauksessa paikka asetuksissa, koska kaikki eivät etsi sitä viestikentästä. Painalluksissa se ei häviä tietokoneella millekään.

| Suunta | Millainen paikka | Mitä se maksaa |
| --- | --- | --- |
| 1 Paikallaan | Valitsin aukeaa muokattavaksi siinä, missä se on. Rivi avautuu, ja jokainen taso on selitetty. Lisättävät ovat alla. | Malleja ei voi vertailla, vain lukea yksi kerrallaan. Avattu rivi työntää lisättävät pois näkyvistä. Asetuksiin tarvitaan silti sama lista. |
| 2 Työpöytä | Oma sivu: oma lista, valittu malli ja kaikki mallit rinnakkain. | Viesti jää taakse; luonnos säilyy ja Valmis palauttaa valitsimeen. Puhelimessa rinnakkaisuus katoaa: lista ja kaikki mallit ovat kaksi välilehteä, ja lisääminen vie yhden painalluksen enemmän. |
| 3 Työlajit | Ei listaa vaan kolme kohtaa: Arki, Vaativa työ ja Pikkuasiat. Kussakin on malli ja taso. | Sama malli ei voi olla kahdessa kohdassa, vaikka juuri se olisi luonteva toive. Kolme lajia on tuotteen arvaus. Kohdat eivät mahdu Pi:n asetuksiin. Puhelimessa sivu on pitkä. |

**Kaksi mallia samaan työhön (3):** kohtaan voi lisätä toisen, ja ensimmäinen näkyy valitsimessa ylempänä. Silloin kohta ei enää kerro, kumman ottaa, ja suunta on väliotsikoitu lista. Esimerkin Arjessa on kaksi mallia, jotta tämän näkee heti.

## Valitsin

- Rivi on malli, ja painallus ottaa sen oletustasolla. Reunassa ei ole tasoa eikä kulmaa, vain valitun rasti.
- **Minkä tason saa:** se lukee nimen alla ennen maksajaa, ”High · Claude-tilaus”, ja valinnan jälkeen viestikentän painikkeessa.
- **Taso tälle kerralle** on yhdessä paikassa listan alla ja koskee vain valittua mallia. Poikkeava taso sanoo: ”Vain tähän keskusteluun, oletus on Medium.” Kun mallin valitsee myöhemmin uudelleen, se alkaa taas oletuksella.
- Uudesta versiosta on yksi rivi ja Katso, joka vie muokkaukseen.
- Kaikki mallit on ennallaan yhden painalluksen takana.

Hinta: toinen malli ja samalla muu kuin sen oletustaso vie neljä painallusta, kierroksella 2 kolme. Se on harvinaisempi kuin arjen vaihto, ja rauhallisempi rivi tulee juuri tästä.

## Painallukset

Avaaminen mukaan lukien, mitattu rakennetusta sivusta (`measure.mjs`) kehyksessä, jossa on Habitatin sisältökäytäntö.

| Hetki | Kierros 2, Oma | 1 Paikallaan | 2 Työpöytä | 3 Työlajit |
| --- | --- | --- | --- | --- |
| Arki: Sonnet → Opus | 2 | 2 | 2 | 2 |
| Nykyisen mallin taso kerran | 2 | 2 | 2 | 2 |
| Toinen malli ja muu kuin sen oletustaso | 3 | 4 | 4 | 4 |
| Listan ulkopuolinen kerran | 3 | 3 | 3 | 3 |
| Mallin oletustaso | ei omaa paikkaa | 4 | 3, puhelimessa 4 | 3 |
| Uusi malli listalle ja sille taso | 3 ilman tasoa | 4 | 4, puhelimessa 5 | 5 |
| Pois listalta | 3 | 3 | 3 | 3 |
| Uusi versio tilalle ja käyttöön | 3 | 5 | 5 | 5 |

Uusi versio vie enemmän, koska tarjous on nyt muokkauksessa eikä valitsimessa. Siellä näkee, mitä vaihto pitää ja mitä se ei koske.

## Samaa kaikissa

- **Tason selitys:** ”Medium: Miettii kohtuullisesti. Riittää useimpiin töihin.” Suunnassa 1 näkyvät kaikkien tasojen selitykset, suunnissa 2 ja 3 valitun.
- **Järjestys:** vedetään pisteistä, tai nuolinäppäimet niiden kohdalla. Sama onnistuu painikkeilla ilman vetämistä. Suunnassa 3 järjestetään työlajit, ja puhelimessa vain painikkeella.
- **Uusi versio:** Vaihda (taso ja paikka säilyvät), Pidä molemmat tai Pidä vanha. Ajastukset ja oletukset eivät vaihdu.
- **Pois ottaminen:** kerrotaan, mikä mallia yhä käyttää, ja vieressä on Kumoa. Viimeistä ei voi ottaa pois, koska tyhjä lista tarkoittaa Pi:ssä kaikkia malleja.
- **Esteet:** torjuttu malli ja ylläpitäjän keskeyttämä palvelu ovat paikallaan syineen. Ajastuksessa vain keskusteluihin käyvä malli on harmaana.
- **Ensimmäinen päivä:** suunnissa 1 ja 2 lista alkaa kunkin palvelun perusmalleista ilman Haikua. Kolmella tilauksella niitä on kuusi. Suunnassa 3 alussa on yksi malli kohtaa kohden. Pelkällä Claude-tilauksella Pikkuasiat jäisi tyhjäksi.
- Jokainen muutos tallentuu heti. Valmis vain sulkee.

Nopeus ja kulutus ovat neljän askeleen palkkeja, jotka on johdettu tuotteen nykyisistä mallikuvauksista. Ne vertaavat saman palvelun malleja, eivät palveluja keskenään. Tuntemattomasta mallista sanotaan, ettei tietoa ole. Kulutus on tilauksella kiintiötä ja avaimella rahaa.

## Mahtuuko se Pi:n asetuksiin

`enabledModels` on järjestetty lista tarkkoja tunnuksia ja `modelThinkingLevels` yksi taso mallia kohden.

| | Mahtuu | Ei mahdu |
| --- | --- | --- |
| Kaikki suunnat | mallit, järjestys, oletustaso | saman mallin kaksi tasoa; tieto siitä, että uusi versio on jo hylätty (Pidä vanha) |
| 3 Työlajit | mallit peräkkäin | mihin työlajiin malli kuuluu, lajien järjestys ja tyhjä laji. Tarvitsisi oman tallennuspaikan, eikä pääte näkisi lajeja. |

Sama malli tilauksesta ja API-avaimesta on kaksi eri mallia, joten niillä voi olla eri tasot.

Keskustelussa vaihdettu taso ei muuta oletusta: Pi kirjoittaa sen istuntoon, ja Open Habitat kirjoittaa `modelThinkingLevels`ia vain, kun oletusmalli tallennetaan.

## Mitä toteutus tarvitsee (suunta 2)

1. Daemon lukee ja kirjoittaa listan, järjestyksen ja oletustasot Pi:n asetusten kautta. Lähtölista kirjoitetaan vasta ensimmäisessä muutoksessa.
2. Perusmallien sääntö ilman Haikua yhteen paikkaan daemoniin.
3. Jokainen keskustelu käynnistetään nimetyllä mallilla. Muuten Pi voi aloittaa listan ensimmäisellä, ja silloin järjestyksen muuttaminen vaihtaisi mallin.
4. Yhteinen valitsin kaikkiin paikkoihin ja sivu Asetukset › Tekoäly › Mallit. Oletusmallin tallennus kirjoittaa samaa tasoa, joten asetuksissa ja listalla on näyttävä sama arvo.
5. Uuden version tunnistus daemonin nykyisen ”vanhempi”-ryhmittelyn avulla, ja päätös hylätyn tarjouksen muistamisesta.
6. Nopeus ja kulutus malliperheittäin nykyisten kuvausten viereen.
7. Ajastukselle oma taso (auki kierrokselta 2).

## Ylläpitäjän päätettävä

1. Mikä paikka? Suositus: Työpöytä.
2. Riittääkö, että muu taso toiselle mallille vie neljä painallusta? Suositus: kyllä.
3. Missä Pidä vanha muistetaan? Suositus: selaimessa. Toisella laitteella tarjous näkyy silloin vielä kerran, mutta uutta tallennuspaikkaa ei tarvita.
4. Saako ajastus oman tason? Suositus: kyllä. Kysymys on auki kierrokselta 1.

## Miten katsoa

Sivu avautuu muokkaukseen, ja Valmis näyttää valitsimen. Hetket ovat yläreunassa samat joka suunnassa, ja palkki laskee painallukset. Hetken voi avata osoitteella, esimerkiksi `?v=2&at=month`; hetket ovat `edit`, `daily`, `once`, `day1`, `level`, `add`, `order`, `drop`, `month`, `barred`, `long`, `schedule` ja `phone`. Tietokoneella Puhelin näyttää kaksi puhelinta: vasemmalla lista tehdään, oikealla se on käytössä.

Työpöydän lista ja kaikki mallit ovat rinnakkain, kun sivulla itsellään on vähintään 780 pikseliä. Kapeammassa, esimerkiksi paneelissa keskustelun vieressä, ne ovat välilehtinä kuten puhelimessa.

Nuolet liikkuvat, Enter valitsee ja Esc palaa. Sisältö on keksittyä eikä mikään tallennu. Näkymässä näppäimistö toimii vasta ensimmäisen painalluksen jälkeen.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-26-mallin-pikavalinta-3
node design-system/prototypes/check-round.mjs rounds/2026-12-26-mallin-pikavalinta-3 --out <kuvahakemisto>
node design-system/prototypes/rounds/2026-12-26-mallin-pikavalinta-3/measure.mjs
```
