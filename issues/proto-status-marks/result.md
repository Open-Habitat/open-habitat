# Kierros G: agentti odottaa muuta kuin sinua (21.12.)

## Lyhyesti Jarille

Merkkijoukko on päätetty ja toteutettu. Kierros vastaa siihen, mikä jäi auki (kierroksen F kysymykset 2 ja 3): workereitaan odottava agentti näyttää tänään työskentelevältä ja herätystä odottava valmiilta. Kaikissa suunnissa ovi kiertää vain, kun agentti itse työskentelee, ja jokainen odotus on kierroksen F paikallaan oleva merkki.

Akseli: **missä rivi kertoo, mitä odotetaan.**

1. **Sama merkki** (suositus): ei uutta merkkiä. Workerit, kehrä, kasvot ja kello kertovat lajin jo nyt.
2. **Merkissä**: pisteen tilalla on prosessi, ihminen tai kello; workereita odottaessa keskusta on tyhjä.
3. **Rivillä**: rivin lopussa iän paikalla on kohteen nimi. Odotuksen kesto katoaa riviltä.

- Lähde, hinnat ja toteutuksen oletukset: `design-system/prototypes/rounds/2026-12-21-tilamerkit-muu-odotus-1/` (`NOTES.md`).
- Rakennettu näkymä (ei versionhallinnassa): `design-system/prototypes/dist/2026-12-21-tilamerkit-muu-odotus-1/offline.html` (`node design-system/prototypes/build-round.mjs rounds/2026-12-21-tilamerkit-muu-odotus-1`).
- Kuvat: `/var/tmp/agent-keep/2026-12-21-tilamerkit-muu-odotus-1/`: `views/` (2× tarkkuus) ja `check/` (`check-round.mjs`, 144 kuvaa, ei konsolivirheitä).

## Kysymykset Jarille

1. Suunta 1, 2 vai 3?
2. Saako workereitaan odottava agentti lakata näyttämästä työskentelevältä? Suositus: kyllä, workerit kiertävät yhä merkissä.
3. Saako herätystä odottava keskustelu näyttää odottavalta eikä valmiilta, myös Hiljaisissa? Suositus: kyllä.

# Kierros F5: Yön indigo ja vihreä (11.12.)

## Lyhyesti Jarille

Päivä on päätetty (Syvä taivas #2d5fe0) ja näkyy sivulla kerran vertailukohtana. Yössä ruudukko vertaa neljää indigoa (I0 nykyinen #a99dff, I1 #b7afff, I2 #c4bffe, I3 #d1cefe) kolmeen vihreään (G0 nykyinen #8fe36b, G1 #8fcb76, G2 #78b065). Jokaisessa 12 ruudussa on tuotannon merkki kuudessa tilassa (työskentelee, sinun vuorosi, worker odottaa sinua, lupa-kiekko, luettu, valmis) rivikoossa ja kolminkertaisena, ja ruudun tokenit ovat vain indigo ja vihreän perhe (`--ah-turn*`, `--ah-accent*`, `--ah-focus`). Vihreän vaihdon muut paikat ovat omalla kaistallaan: ensisijainen ja toissijainen painike, linkki, kohdistettu kenttä, valittu chip ja työn rivi.

Mittaus Yön palkin taustaa (#0a0f0d) vasten, etäisyys OKLab ×100 (alle 15 lukee samana sävynä rivikoossa):

| Väri | Kontrasti | Etäisyys mintusta #86dba6 | Etäisyys nykyisestä vihreästä |
| --- | --- | --- | --- |
| I0 #a99dff | 8,2 | 24 | 32 |
| I1 #b7afff | 9,7 | 21 | 28 |
| I2 #c4bffe | 11,3 | 18 | 26 |
| I3 #d1cefe | 12,9 | 17 | 24 |
| G0 #8fe36b | 12,3 | 8 | 0 |
| G1 #8fcb76 | 10,1 | 6 | 7 |
| G2 #78b065 | 7,5 | 13 | 15 |

Mitä näkyy:

- **Indigon kirkastaminen vie sen kohti laventelia.** sRGB ei kanna enempää kromaa kirkkaalla, joten I3 on jo melkein vaaleanvioletti ja I2 viimeinen, joka lukee vielä indigona; I1 on pieni askel nykyisestä.
- **Rauhallisempi vihreä lähestyy minttua, ellei se tummu.** G1 (sama vaaleus, vähemmän kylläisyyttä) on mintusta 6 päässä, yhtä lähellä kuin nykyinenkin (8); ero valmiiseen tulee silloin lähinnä muodosta (auki oleva rengas vs. suljettu). G2 on tummempi ja rauhallisin, ja ainoa, joka on selvästi erillään mintusta (13), hintana kontrasti 7,5 (yhä reilusti yli 3).
- Indigon etäisyys vihreästä on kaikissa pareissa 21–32, ja kaikissa on selvästi yli 15.
- Korostusvihreä näkyy painikkeessa, linkissä, kohdistuksessa, valitussa chipissä ja työn rivillä; G1 ja G2 muuttavat niitä samalla tavalla, G2 selvimmin (painike on hillitty mutta tekstikontrasti pysyy: `--ah-on-accent` #0a1a0b).

Suositus: **suunta 3, I2 + G2.** Indigo kirkastuu selvästi mutta pysyy sävyltään violettina, vihreä rauhoittuu näkyvästi eikä sekoitu mintun kanssa. Jos G2 näyttää liian vaisulta, suunta 2 (I2 + G1) pitää vihreän lähempänä nykyistä; suunta 1 on pienin muutos.

Lähde: `design-system/prototypes/rounds/2026-12-11-tilamerkit-odotus-5/`.
Rakennettu näkymä (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-11-tilamerkit-odotus-5/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-5`;
kopio `/var/tmp/agent-keep/proto-status-marks-odotus-5/offline.html`). Yksi
tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Tarkistettu
`check-round.mjs`:llä (44 kuvaa, ei konsolivirheitä). Kuvat:
`/var/tmp/agent-keep/proto-status-marks-odotus-5/` (`grid.png`, `strip.png`, `rail.png`, `check/`).

Sivulla liike on oletuksena pysäytetty (Jari kuvasi aiemmin, että montaa liikkuvaa näytettä sivu ei jaksa); "kuten tuotannossa" käynnistää kaikki. Picker valitsee, mikä pari näkyy Yön palkilla ruudukon alla.

## Mitä näkymä olettaa hostilta

Ei mitään uutta.

## Kysymykset Jarille

1. Pari 3 (I2 + G2, suositus), 2 (I2 + G1) vai 1 (I1 + G1)?
2. Sopiiko, että vihreä tummuu (G2, L 0,70), vai pitääkö korostusvihreän pysyä vaaleana ja vain kylläisyyden laskea (G1)?
3. Korkea kontrasti -teema ei ole mukana: sille arvo mitataan toteutuksessa.

## Päätökset myöhempää tarkistusta varten

- **Indigon askeleet** pidetty hueessa 288 ja vaaleus 0,79 / 0,83 / 0,87 niin kylläisinä kuin sRGB sallii; vaihtoehto: nostaa kromaa vaaleuden sijaan (#9a8cff), mutta se on tummempi, ei kirkkaampi.
- **Vihreät G1 ja G2** valittu laskemalla (L 0,78 C 0,13 h 137; L 0,70 C 0,12 h 138): huejä siirtämällä keltaiseen päin (olivi) saisi etäisyyttä mintusta mutta vihreä alkaisi lukea oliivina.
- **Korostusperheen johdannaiset** (ink, soft, line, hover, press, focus) laskettu samoilla suhteilla kuin nykyisessä Yössä; toteutuksessa ne tarkistetaan token- ja kontrastitesteillä.
- **Päivä näkyy vain merkkirivinä**, ei koko tilaladderina, koska se on päätetty.
- **Etäisyys ja kontrasti vain palkin taustaa vasten** kuten F3 ja F4; raja 15 on arvio, ei standardi.

# Kierros F4: Päivän ja Yön oma sävy (11.12.)

## Lyhyesti Jarille

*Hiljaa kotona* kuten F3:ssa (kaikki entinen keltainen saa odotusperheen sävyn, kiekko erottuu muodosta, sivulla ei ole keltaista). Uutta: Päivällä ja Yöllä voi olla oma sävy, joten suunta on pari (Päivä, Yö) ja molemmat teemat näkyvät aina vierekkäin samoilla tiloilla: rivikoossa, kolminkertaisena ja kapean palkin renkaana, sekä valitulle parille koko tilaladder, leveä palkki, kapea palkki ja puhelin sekä Päivässä että Yössä. Toteutuksessa muuttuvat vain odotusperheen tokenin kaksi arvoa.

Etäisyys on OKLab-etäisyys ×100 teeman omista väristä (työn vihreä on sama token kuin korostusväri, `--ah-accent`, joten se on yksi sarake; valmiin sinivihreä on `--ah-ok`). Alle 15 lukee samana sävyperheenä rivikoossa.

| # | Pari (Päivä / Yö) | Värit | Kontrasti palkin taustaan (Päivä / Yö) | Etäisyys vihreästä (Päivä / Yö) | Etäisyys sinivihreästä (Päivä / Yö) |
| --- | --- | --- | --- | --- | --- |
| 1 | Indigo / Indigo (päätetty lähtökohta) | #5a49d1 / #a99dff | 5,6 / 8,2 | 28 / 32 | 20 / 24 |
| 2 | Indigo / Taivas | #5a49d1 / #62b8ff | 5,6 / 9,0 | 28 / 26 | 20 / 19 |
| 3 | Taivas / Indigo | #1a78dc / #a99dff | 3,9 / 8,2 | 24 / 32 | 16 / 24 |
| 4 | Syvä taivas / Taivas | #2d5fe0 / #62b8ff | 4,8 / 9,0 | 27 / 26 | 18 / 19 |
| 5 | Magenta / Taivas | #b3249e / #62b8ff | 5,1 / 9,0 | 32 / 26 | 28 / 19 |

Mitä näkyy:

- **Taivas on heikko vain Päivässä.** Päivän sinivihreä (#0f6f78) on tummaa ja lähellä taivasta (etäisyys 16, kontrasti 3,9, joka on tiukin luku taulukossa). Yössä valmis on vaaleaa minttua (#86dba6) ja työ kirkas vihreä, ja taivas on niistä 19 ja 26 päässä, kontrasti 9,0. Siksi Taivas sopii Yöhön ja huonosti Päivään.
- **Syvä taivas Päivässä (4)** korjaa suurimman osan: kontrasti 4,8 ja etäisyys sinivihreästä 18 (taivaalla 16), mutta se on silti taulukon lähin pari valmiille ja näyttää rivikoossa melkein indigolta.
- **Magenta Päivässä (5)** on kauimpana sekä vihreästä että sinivihreästä (32 ja 28) ja äänekkäin; pari taivaan kanssa Yössä erottuu siis kaikesta, mutta ei ole rauhallinen.
- Kulmakiekko on joka parissa samaa väriä kuin sinun vuorosi, ja ero merkkiin tulee muodosta. Se luki jokaisessa parissa kuten F3:ssa.

Suositus: **2 Indigo / Taivas.** Se pitää Päivän indigona (paras kontrasti ja etäisyys kaikista Päivän vaihtoehdoista, jotka ovat rauhallisia) ja antaa Yölle taivaan, joka toimii siellä, koska Yön valmis on minttua eikä sinivihreä. Kaikki luvut ovat selvästi rajoissa (kontrasti ≥ 5,6, etäisyys ≥ 19). Hinta: Päivä ja Yö eivät ole samaa sävyä, jolloin kuvakaappaukset ja ohjeet näyttävät eri värin. Jos haluat yhden sävyn molempiin, 1 on turvallisin; 3 on heikoin eikä sitä kannata valita.

Lähde: `design-system/prototypes/rounds/2026-12-11-tilamerkit-odotus-4/`.
Rakennettu näkymä (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-11-tilamerkit-odotus-4/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-4`;
kopio `/var/tmp/agent-keep/proto-status-marks-odotus-4/offline.html`). Yksi
tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Tarkistettu
`check-round.mjs`:llä (84 kuvaa, ei konsolivirheitä). Kuvat:
`/var/tmp/agent-keep/proto-status-marks-odotus-4/check/`, vertailu
`cmp.png` ja palkit `rails.png` samassa hakemistossa.

Sivulla: Tokenit, kontrasti ja etäisyys -taulukko, *Vierekkäin* (jokainen pari omana lohkonaan, Päivä vasemmalla ja Yö oikealla), valitun parin kaikki tilat Päivässä ja Yössä, ja sen alla leveä palkki, kapea palkki ja puhelin kummassakin teemassa. Picker-nimet ovat lyhenteitä (I Indigo, T Taivas, S Syvä taivas, M Magenta; Päivä ensin), koska viisi pitkää nimeä ei mahdu puhelimen levyyn. Teema-valitsin muuttaa vain sivun omaa taustaa.

## Mitä näkymä olettaa hostilta

Ei mitään uutta.

## Kysymykset Jarille

1. Pari 2 (Indigo / Taivas, suositus), 1 (sama molemmissa), 4 (Syvä taivas / Taivas) vai 5 (Magenta / Taivas)?
2. Haittaako, että Päivä ja Yö ovat eri sävyä (kuvakaappaukset, ohjeet), vai pitääkö sävyn olla sama?
3. Korkea kontrasti -teema ei ole tässä kierroksessa: valitun sävyn arvo mitataan sille erikseen toteutuksessa.

## Päätökset myöhempää tarkistusta varten

- **Viisi paria**, ei kuutta: kolme vaadittua, Syvä taivas / Taivas (Päivään taivas, joka on kauempana sinivihreästä) ja Magenta / Taivas (äänekkäin Päivä F3:sta). Vaihtoehto: Korali tai Indigo / Magenta; Korali jätetty pois, koska sen kontrasti Päivässä (4,0) ja läheisyys virheen tiileen olivat F3:ssa heikkoja.
- **Syvä taivas = #2d5fe0**, valittu laskemalla: kontrasti 4,8 ja etäisyys sinivihreästä 18 (taivas #1a78dc: 3,9 ja 16). Tummempi (#2856c9) olisi kontrastiltaan parempi (5,7) mutta lähellä indigoa.
- **Molemmat teemat vierekkäin samalla sivulla** teemakohtaisina `data-theme`-kehyksinä, koska tokenit on tehty `[data-theme]`-valitsimelle. Vaihtoehto: Teema-valitsin kuten F3:ssa; vertailu vierekkäin vaati kehykset.
- **Etäisyys OKLab ×100** (raja 15 on arvio, ei standardi), lasketaan teeman omista vihreästä ja sinivihreästä; kontrastia mitattu vain palkin taustaa vasten kuten F3:ssa.
- **Picker-nimet lyhenteinä**, koska pickerin tarkistus hylkää leveämmän valitsimen puhelimessa.

# Kierros F3: Hiljaa kotona aivan uudella värillä (11.12.)

## Lyhyesti Jarille

*Hiljaa kotona* pysyy sellaisenaan (ei liikettä, asukas kotona, sinun vuorosi on merkin väri ja asukkaan koko, luettu on pieni asukas, odottaa muuta on korostusväri ja himmeä asukas). Sivulla ei ole keltaista, okraa, ruskeaa eikä meripihkaa, vertailukohta mukaan lukien: F2:n keltainen vertailu ja tuotannon nykytila on poistettu. Kaikki, mikä oli keltaista (sinun vuorosi, worker odottaa sinua, kulmakiekko ja Kysyy lupaa), saa suunnan värin. Väri on tehty tokenitasolla: suunta korvaa tuotannon `--ah-turn`-tokenin, sen viivan ja pehmeän täytön, joten kiekko, lupa ja palkin muut keltaiset paikat seuraavat sitä.

Mitattu: sivun kaikkien elementtien lasketuista väreistä (väri, tausta, reuna, täyttö, viiva) ei löydy yhtään sävyä väliltä 18°–70° (oranssi–keltainen–ruskea) kummassakaan teemassa eikä yhdessäkään suunnassa.

| # | Suunta | Väri (Päivä / Yö) | Kontrasti palkin taustaan | Mistä erottuu / heikkous |
| --- | --- | --- | --- | --- |
| 1 | Indigo | #5a49d1 / #a99dff | 5,6 : 1 / 8,2 : 1 | Kauimpana vihreästä ja sinivihreästä. Rauhallisin. Lähin naapuri on koodin violetti, jota palkissa ei ole. |
| 2 | Korali | #d0405f / #ff8da6 | 4,0 : 1 / 8,8 : 1 | Ainoa lämmin, mutta punaisen puolella eikä oranssin. Lähellä virheen tiiltä (#a3412b), joka voi tulla viereen virheilmoituksissa. Vaalean teeman kontrasti on matalin kolmesta lämpimästä. |
| 3 | Taivas | #1a78dc / #62b8ff | 3,9 : 1 / 9,0 : 1 | Heikoin: lähimpänä valmiin sinivihreää (#0f6f78), ero näkyy vierekkäin mutta ei yksinään. |
| 4 | Magenta | #b3249e / #f58ae2 | 5,1 : 1 / 8,9 : 1 | Erottuu selvimmin kaikista muista palkin merkeistä ja on tuotteessa muuten vapaa. Äänekkäin. |

Kulmakiekko: jokaisessa suunnassa se on sama väri kuin sinun vuorosi, ja ero merkkiin tulee muodosta (täysi kiekko ja kuvake merkin kulmassa), kuten Merkki-kierroksella. Vertailussa Kysyy lupaa (avain) ja Kysyy sinulta (kysymysmerkki) ovat kummatkin sarakkeina. Yksikään suunta ei tarvinnut kiekolle omaa sävyä.

Suositus: **1 Indigo.** Se on rauhallisin, erottuu työn vihreästä ja valmiin sinivihreästä selvimmin kolmesta viileästä ja täyttää kontrastin hyvin molemmissa teemoissa. Jos haluat vielä äänekkäämmän, 4 Magenta erottuu eniten; Taivas ja Korali ovat huonommat (sinivihreän ja virheen viereisyys).

Lähde: `design-system/prototypes/rounds/2026-12-11-tilamerkit-odotus-3/`.
Rakennettu näkymä (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-11-tilamerkit-odotus-3/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-3`;
kopio `/var/tmp/agent-keep/proto-status-marks-odotus-3/offline.html`). Yksi
tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Tarkistettu
`check-round.mjs`:llä (68 kuvaa, ei konsolivirheitä). Kuvat:
`/var/tmp/agent-keep/proto-status-marks-odotus-3/check/` sekä `cmp-*.png` ja
`rails-*.png` (vertailu ja palkit vaaleana ja tummana).

Sivulla ylimpänä Tokenit ja kontrasti (hex ja suhde palkin taustaan Päivä/Yö), sen alla *Vierekkäin*: neljä suuntaa, kullakin Työskentelee, Odottaa muuta, Uusi vastaus, Worker odottaa sinua, Kysyy lupaa, Kysyy sinulta, Luettu ja Valmis rivikoossa, kolminkertaisena ja kapean palkin renkaana. Sen alla jokaisen suunnan 12 tilan rivi ja valitsimen suunnalla leveä palkki työtilariveineen, kapea palkki ja puhelin. Päivä ja Yö vaihtuvat Teema-valitsimesta.

## Mitä näkymä olettaa hostilta

Ei mitään uutta, kuten kierroksilla F ja F2.

## Kysymykset Jarille

1. Indigo (1), Korali (2), Taivas (3) vai Magenta (4)? Suositus on 1.
2. Kelpaako, että kiekko ja sinun vuorosi ovat samaa väriä ja ero on muodossa?
3. Jos mikään ei tunnu oikealta: mihin suuntaan väriympyrällä (violetin ja magentan välissä, syaanin puolella) haetaan?

## Ehdotus seuraavaksi

Kun väri on valittu: tuotantoon vain yksi token (`--ah-turn` ja sen viiva ja pehmeä täyttö) Päivä-, Yö- ja Korkea kontrasti -teemoille; Korkea kontrasti -arvoa ei ole tässä kierroksessa, joten se mitataan valitulle sävylle erikseen. Sen jälkeen Hiljaa kotona toteutetaan merkin tilamalliin (preparation voidaan merkitä valmiiksi vasta valinnan jälkeen).

## Päätökset myöhempää tarkistusta varten

- **Väri on `--ah-turn`-tokenin korvaus alueella, ei erillinen väri.** Vaihtoehto: kierroksen oma väri vain merkille ja kiekolle. Syy: näin pois menee myös palkin muu keltainen (merkki työtilarivillä, ilmoitukset) ja ehdotus on suoraan tuotannon token.
- **Neljä suuntaa**, ei kolme: Magenta lisätty, koska se on tuotteessa muuten vapaa ja erottuu kaikista.
- **Kiekko samaa väriä kuin sinun vuorosi** kaikissa suunnissa (ks. yllä).
- **Kontrasti mitattu vain palkin taustaa vasten** (Päivä #eef2e8, Yö #0a0f0d), ei Korkea kontrasti -teemassa. Vähintään 3 : 1 täyttyy kaikilla; Taivas Päivässä (3,9) ja Korali Päivässä (4,0) ovat tiukimmat.
- **Vertailu keltaiseen poistettu kokonaan**, ei edes pienenä värinäytteenä: keltaista ei ole sivulla.
- **Sävyt on valittu käsin ja mitattu OKLab-etäisyydellä** vihreästä (#2c6e3f), sinivihreästä (#0f6f78) ja virheen tiilestä; ne eivät ole vielä design-system-tokeneita.

# Kierros Aalto 3: Harjat ja korkeus kohtaavat Kehrän (11.12.)

## Lyhyesti Jarille

Valitsit aaltokierrokselta suunnan 2 *Harjat ja korkeus* ja kierrokselta E
suunnan 2 *Kehrä*. Ne tulevat samaan merkkiin, ja molemmat haluavat
asukkaan ympäristön. Sivu näyttää ne yhdessä sellaisenaan ja kolmella
tavalla sovitettuna; nauhoissa 0, 1, 3, 8, 16 ja 32 workeria ja 0, 1, 2 ja
4 prosessia, viidessä tilassa, rivikoossa ja kolminkertaisena.

Missä ne törmäävät: Kehrä kiertää asukasta 3,2 yksikön säteellä (merkin
koko on 24 yksikköä), ja aallon kolmas rata tulee 32 workerilla säteelle
3,35, eli samalle viivalle. Muualla ne mahtuvat: 8 workerilla pisteet ja
niitä yhdistävä lanka kulkevat säteellä 5,4, ja 16:lla aallon sisin kohta
on 4,4, joten kehrä jää niiden sisään. 20 px koossa ero on kuitenkin
pieni: 16 ja 32 workerilla aalto on jo tiheä rengas, ja kehrän kaaria
erottaa vain kun tietää etsiä niitä. Kolminkertaisena kehrä näkyy 0–8 workerilla selvästi, 16:lla heikosti
ja 32:lla ei lainkaan, koska aallon kolmas rata sotkee sen.

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 0 | Ei sovitusta (vertailu) | Aalto ja Kehrä sellaisenaan. | Näyttää törmäyksen. | 32:lla kehrä ja kolmas rata menevät päällekkäin. |
| 1 | Aallossa | 8 workerista alkaen prosessit ovat ensimmäiseen aaltoon leikattuja kaaria, yksi kutakin prosessia kohti; kehrärengasta ei piirretä. Alle kahdeksalla workerilla kehrä on kuten E:ssä. | Kun merkki halutaan puhtaaksi ja sisäradat vapaiksi. | Aallon katkos on harvoin luettavissa 16:sta ylöspäin (tiheä aalto syö lovet), ja prosessit saavat workerien värin, koska ne ovat aallon osia. Kehrän ja aallon välillä on äkillinen vaihto 7 → 8. |
| 2 | Sisärata | Kehrä pitää sisimmän radan. Kun prosesseja on, aallon kolmas rata (24 ja 32) väistyy sen tieltä. | Kun molempien pitää näkyä omina viivoinaan koko matkan. | Prosessin käydessä 24 ja 32 workeria erottuvat toisistaan vain ensimmäisen aallon harjoilla ja korkeudella (18 → 20 harjaa, 1,08 → 1,18), ei kolmannella radalla. |
| 3 | Himmeänä | Kehrä pysyy paikallaan mutta himmenee 45 %:iin, kun aalto kiertää (8 workerista alkaen). Kaikki radat piirretään. | Kun prosessi saa jäädä taustalle ja workerien määrä on pääasia. | Prosessi on juuri silloin heikko, kun workereita on paljon. 32:lla kolmas rata kulkee yhä kehrän päällä. |

Suositus: **2 Sisärata.**

- Se on ainoa, jossa sekä Kehrä että aalto ovat täysiä omia viivojaan
  kaikissa määrissä (1 ja 3 heikentävät toisen), ja se poistaa vain sen
  aallon osan, joka törmäsi: kolmannen radan prosessin käydessä.
- Kolmas rata oli aalto 2:ssa lisämerkki 24:n ja 32:n erottamiseen, ja
  suunnan 2 korkeus ja harjat erottavat ne jo ilman sitä (rivikoossa
  korkeus on se, joka luki).
- Suunnan 1 katkos on kaunis ajatus mutta ei lukeudu 20 px koossa 16:sta
  ylöspäin, jossa prosessit ovat tärkeimmillään.

Lähde: `design-system/prototypes/rounds/2026-12-11-tilamerkit-aalto-3/`.
Rakennettu näkymä (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-11-tilamerkit-aalto-3/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-aalto-3`;
kopio `/var/tmp/agent-keep/proto-status-marks-aalto-3/offline.html`). Yksi
tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Tarkistettu
`check-round.mjs`:llä (72 kuvaa, ei konsolivirheitä). Kuvat:
`/var/tmp/agent-keep/proto-status-marks-aalto-3/check/`. Sivu liikuttaa
vain yhtä näytettä (aalto 2:n korjaus): mitattuna joka ruutu 16,7 ms,
1 186 merkkiä ja kahdeksan animaatiota (elävä näyte ja sen rivikopio).

Sivulla: yläpalkissa elävä näyte (oletus 32 workeria, 2 prosessia),
valitsimessa Aallossa, Sisärata ja Himmeänä; vertailu (Ei sovitusta) ja
jokainen suunta omana nauhanaan, kolminkertainen kuva valitusta tilasta,
Kaikki neljä näytteen kuormalla, ja leveä palkki, kapea palkki ja puhelin
valitulla suunnalla.

## Mitä näkymä olettaa hostilta

Ei mitään uutta: workerit (`spinoffs_working`, `spinoffs_idle`) ja
prosessien määrä kuten aiemmissa kierroksissa.

## Kysymykset Jarille

1. Sisärata (2), Aallossa (1) vai Himmeänä (3)? Suositus on 2.
2. Saako kolmas rata kadota, kun prosessi käy (2), vai pitääkö 24:n ja
   32:n erota myös silloin ratojen määrästä?
3. Ovatko kehrän kaaret riittävän näkyviä 20 px koossa 16 ja 32 workerilla,
   vai pitääkö kehrästä tehdä paksumpi tai kirkkaampi, kun aalto kiertää?

## Päätökset myöhempää tarkistusta varten

- **Aaltotaulukko on aalto 2:n suunnan 2 sellaisenaan** (harjat 8 → 20,
  korkeus 0,42 → 1,18, kolmas rata 32:lla). Vaihtoehto: kolmas rata jo
  24:llä (suunta 3). Syy: valitsit suunnan 2.
- **Kehrän geometria on kierroksen E:n**: sama säde (3,2; kapeassa 5,3),
  sama kaarijako ja 10 s kierto; asukas pienenee 1,75:een kehrän kanssa.
  Enintään kahdeksan kaarta.
- **Kehrä on edelleen tilan värinen**, paitsi suunnassa 1, jossa kaaret
  ovat osa aaltoa ja saavat workerien värin. Vaihtoehto: kaaret tilan
  värisinä aallon päällä. Syy: aallon päälle piirretty toinen viiva
  samalla radalla olisi sotkenut juuri sen, mitä yritettiin selkeyttää.
- **Suunta 3 himmentää 8 workerista alkaen**, siis heti kun aalto syntyy,
  ei vasta 16:sta. Syy: 8:ssa langan ja helmien alla kehrä on jo
  häiritsevä.
- **Ei sovitusta on vertailu, ei valittavissa oleva suunta** (valitsimessa
  vain kolme suuntaa, nauhoissa ja näytteessä neljä).
- **Vain Työskentelee-tilan kolminkertainen kuva on kerrallaan**, kuten aalto
  2:ssa; tila vaihdetaan yläpalkista.

# Kierros F2: Hiljaa kotona rauhallisemmalla värillä (11.12.)

## Lyhyesti Jarille

*Hiljaa kotona* pysyy sellaisenaan: ei liikettä, asukas pysyy kotona,
sinun vuorosi on merkin väri ja asukkaan koko, vuoron tullessa asukas
paisahtaa kerran, luettu on pieni asukas, odottaa muuta on korostusväri ja
himmeä asukas. Vaihtuu vain keltainen. Merkin kulmakiekko (avain,
kysymysmerkki) pysyy keltaisena kaikissa, koska se kertoo, että jotain
pyydetään. Kysyy lupaa -tilassa merkki on siis uuden sävyn värinen ja
kiekko keltainen.

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Sävy | Sinun vuorosi on syntaksin sininen (`--ah-syntax-title`, vaalea #185e87). Sinua odottava worker on samaa sinistä. | Kun halutaan rauhallinen oma väri, joka ei ole työn vihreä, valmiin sinivihreä eikä kiekon keltainen. | Vaalessa teemassa sininen on lähellä valmiin sinivihreää (#0f6f78); ne erottuvat 20 px koossa vain vierekkäin ja kapeassa palkissa heikosti. Sävy ei ole vielä tokenina oikeassa tehtävässä. |
| 2 | Muste ja muoto | Ei sävyä: merkki on musteen väri, ja sinun vuorosi on umpinainen kiekko, josta asukas on leikattu pois; luettu on mustekehä ja pieni asukas. Sinua odottava worker on reikä kiekossa. | Kun väriä ei haluta lisätä lainkaan. | Umpinainen musta kiekko on palkin raskain asia: neljä sinun vuorosi -riviä on neljä mustaa läikkää. Sinun vuorosi ja avainkiekko kilpailevat huomiosta. Kapeassa palkissa kiekko on pelkkä musta rengas. |
| 3 | Hillitty korostus | Korostusväri vedettynä kohti himmeää mustetta (38 % korostusta): sama perhe kuin työ ja odottaa muuta, hiljaisempi. | Kun palkkiin ei haluta uutta sävyä. | Sinun vuorosi on harmaanvihreä rengas, joka on työn vihreän ja odottaa muuta -merkin vieressä lähellä niitä 20 px koossa, ja ero jää asukkaan kokoon ja värin harmaampaan sävyyn. Tummassa teemassa pastelli. |

Suositus: **1 Sävy.**

- Ainoa, jossa sinun vuorosi on oma värinsä, joka erottuu työstä,
  odottamisesta ja avainkiekosta yhdellä silmäyksellä myös 20 px koossa.
  Ero keltaiseen: sininen ei kuulosta varoitukselta.
- Kolmessa muussa merkissä (työ vihreä, valmis sinivihreä, odottaa
  korostusvärillä) sinun vuorosi ei kilpaile uudella neutraalilla, ja
  kiekon keltainen kertoo edelleen "sinulta pyydetään jotain".
- 2:n muoto on selvin liikkeettä, mutta se maksaa palkin hiljaisuuden;
  3 ei erotu naapureistaan.

Heikkous, jonka voi korjata ilman uutta kierrosta: jos sininen ja valmis
sekoittuvat vaalessa, sävyksi voi vaihtaa syntaksin violetin
(`--ah-syntax-keyword`) ilman muita muutoksia.

Lähde: `design-system/prototypes/rounds/2026-12-11-tilamerkit-odotus-2/`.
Rakennettu näkymä (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-11-tilamerkit-odotus-2/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-2`;
kopio `/var/tmp/agent-keep/proto-status-marks-odotus-2/offline.html`). Yksi
tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Tarkistettu
`check-round.mjs`:llä (52 kuvaa, ei konsolivirheitä). Kuvat:
`/var/tmp/agent-keep/proto-status-marks-odotus-2/` (`check/` suunnat
vaaleana ja tummana, 1440 ja 390 px, sekä vertailu ja palkki).

Sivulla ylimpänä *Vierekkäin*: kierroksen F keltainen vertailukohtana ja
kolme sävyä, kullakin Työskentelee, Odottaa muuta, Uusi vastaus, Worker
odottaa sinua, Kysyy lupaa, Luettu ja Valmis rivikoossa, kolminkertaisena ja
kapean palkin renkaana. Sen alla tuotannon nykytila, kunkin suunnan 12 tilan
rivi ja valitsimen suunnalla leveä palkki työtilariveineen, kapea palkki ja
puhelin. Päivä ja Yö vaihtuvat Teema-valitsimesta.

## Mitä näkymä olettaa hostilta

Ei mitään uutta, kuten kierroksella F.

## Kysymykset Jarille

1. Sävy (1), Muste ja muoto (2) vai Hillitty korostus (3)? Suositus on 1.
2. Jos Sävy: sininen vai violetti?
3. Saako sinua odottava worker olla samaa sävyä kuin merkki (näin
   kierroksella), vai pitääkö sen pysyä keltaisena, kuten kiekko?

## Päätökset myöhempää tarkistusta varten

- **Kysyy lupaa: merkki uuden sävyn värinen, vain kiekko keltainen.**
  Vaihtoehto: koko merkki keltaisena luvan kysyessä. Syy: kiekko on se, mikä
  kertoo kysymisestä (kierros lupa-palkissa), ja koko merkin pitäminen
  keltaisena olisi tuonut varoitusvärin takaisin rivin merkkiin.
- **Sinua odottava worker saa suunnan sävyn** (muste: reikä kiekossa).
  Vaihtoehto: keltainen piste. Syy: pisteen väri kertoo, kenen vuoro on,
  eikä sen pidä olla eri väri kuin merkin, jonka päällä se kiertää.
- **Kierroksen F keltainen on vertailukohtana taulukossa** eikä valittavissa
  oleva suunta; muoto on kaikissa sama (Hiljaa kotona).
- **Muste: umpinainen kiekko on muotovihje.** Vaihtoehto: paksumpi rengas
  tai suurempi asukas. Syy: pelkkä asukkaan koko ei erottunut 20 px koossa
  luetusta.
- **Hillitty korostus lasketaan `color-mix(in oklch, …)`:lla** (38 %
  korostusta, 62 % himmeää). Prototyypin arvo, ei token; toteutus
  tarvitsisi omat arvot jokaiselle teemalle.


# Kierros Aalto 2: Sisäkkäin, energia kasvaa määrän mukana (10.12.)

## Lyhyesti Jarille

Pohja on valitsemasi Sisäkkäin, ja korjaus on tehty: **mitä enemmän
workereita, sitä lyhyempi aallonpituus**, eli harjoja tulee lisää jokaisella
askeleella. Kierros 1 teki päinvastoin 12:lla ja 24:llä (8 harjaa → 4).
Kaikissa suunnissa sama runko:

| Workereita | Mitä merkissä on |
| --- | --- |
| 1–7 | pisteet omissa väreissään, kuten tuotannossa |
| 8 | pisteet saavat langan: aalto syntyy pisteiden radalle ohuena, harja kutakin workeria kohti, ja pisteet ratsastavat harjoilla täysikokoisina helminä samassa tahdissa |
| 10, 12 | 10 ja 12 harjaa, lanka paksunee ja helmet pienenevät |
| 16 | helmet ovat sulaneet aaltoon (14 harjaa); toinen aalto renkaan vieressä vastakkaiseen suuntaan (10 harjaa) |
| 20, 24 | molemmat aallot tihenevät (16+13, 18+16) |
| 32 | 20+20 harjaa, ja kolmas aalto asukkaan ympärillä (7 harjaa) |

Jokainen sarja (harjat, korkeus, nopeus) nousee tai pysyy askeleelta
toiselle, eikä mikään askel ole näkymätön: sivu tarkistaa tämän
latautuessaan ja kirjoittaa virheen konsoliin, jos taulukko rikkoo sen,
jolloin `check-round` hylkää sivun. 7 → 8 lukee jatkuvana, koska aalto
syntyy pisteistä eikä niiden tilalle: sama säde, sama tahti (16 s), sama
väri, ja kahdeksan harjaa on siinä, missä kahdeksan pistettä olisi.
Kiertoryhmän vaihe seuraa sivun kelloa, joten pisteet eivät hyppää alkuun,
kun ne vaihtuvat aalloksi.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-aalto-2/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-aalto-2/offline.html`
  (`node build-round.mjs rounds/2026-12-10-tilamerkit-aalto-2` hakemistossa
  `design-system/prototypes`; kopio
  `/var/tmp/agent-keep/proto-status-marks-aalto-2/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
  Tarkistettu `check-round.mjs`:llä (60 kuvaa, ei konsolivirheitä).
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-aalto-2/check/` (suunnat
  vaaleana ja tummana, 1440 ja 390 px, liikkeettömänä, jokaisen klikkauksen
  jälkeen) ja `/var/tmp/agent-keep/proto-status-marks-aalto-2/zoom/`
  (nauhat, Kokeile ja palkit 2× tarkkuudella, vaalea liikkeettömänä ja
  tumma liikkeessä).

Sivulla, oletusnäkymässä: yläreunassa kunkin suunnan yksi rivi
(suositus merkittynä), sitten kunkin suunnan **nauha** 0, 1, 3, 5, 7, 8,
10, 12, 16, 20, 24 ja 32 workeria tiloissa Työskentelee, Uusi vastaus,
Worker odottaa sinua, Luettu ei vastattu ja Kysyy lupaa (avainkiekko),
kukin ilman prosesseja ja kahden kanssa, rivin oikeassa koossa 20 px ja
liikkeessä. Saman suunnan vieressä on valitun tilan nauha
kolminkertaisena, **energiataulukko** (harjat yhteensä, korkein harja,
nopein kierros, ratojen määrä joka askeleella) ja **itsestään askeltava
merkki** 20 px ja 80 px koossa (3 → 32, 1,8 s askel), josta 7 → 8 ja
jokainen myöhempi askel näkyy paikallaan. Yläpalkin **Liike pois**
näyttää vähennetyn liikkeen kuvan vaihtamatta laitteen asetusta (laitteen
asetus pysäyttää myös). Teema vaihtaa Päivän ja Yön. Alempana Kokeile
(kaikki kolme rinnakkain) ja valitun suunnan leveä palkki, kapea palkki ja
puhelin.

Akseli: **mikä muu kuin harjojen määrä kantaa energiaa.**

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Harjat | Vain harjat lisääntyvät; korkeus (0,6) ja tahti (16 s) pysyvät pisteiden. | Kun merkin halutaan pysyvän rauhallisena myös 32 workerilla ja määrä saa lukea tiheydestä. | 20 px koossa 16:sta ylöspäin tiheät harjat sulavat nauhaksi: 16 → 20 → 24 erottuu lähinnä suurennettuna. |
| 2 | Harjat ja korkeus | Harjat lisääntyvät ja kasvavat korkeammiksi (ensimmäinen aalto 0,42 → 1,18, toinen 0,24 → 0,48); tahti pysyy. | Kun jokaisen askeleen pitää näkyä rivikoossa ja vähennetyssä liikkeessä. | 32:lla aallot ovat lähellä toisiaan ja hipaisevat vastakkain kiertäessään; merkki on täysi ja "kuohuva". |
| 3 | Harjat, vauhti ja sisärata | Harjat lisääntyvät, kaikki radat kiertävät nopeammin (16 s → 4,6 s), ja kolmas rata asukkaan ympärillä tulee jo 24:llä. | Kun energia halutaan tuntea liikkeenä, ja 24 ja 32 pitää erottaa ratojen määrästä. | Nopeus katoaa vähennetyssä liikkeessä ja pysäytyskuvassa. Nopeasti kiertävä merkki rivissä on levoton, ja pitkässä listassa monta nopeaa merkkiä kilpailee keltaisten tilojen kanssa. |

Suositus: **2 Harjat ja korkeus.**

- Se on ainoa, jossa jokainen askel 8:sta 32:een näkyy 20 px rivissä
  ilman liikettä: korkeus kasvaa joka askeleella, ja se erottuu silloinkin,
  kun harjat ovat liian tiheitä erottuakseen yksitellen. Harjoissa (1)
  16, 20 ja 24 näyttävät rivikoossa melkein samalta.
- Se säilyy vähennetyssä liikkeessä kokonaan, koska kaikki sen kanavat
  ovat muotoa. Suunnan 3 nopeus on poissa juuri silloin, kun liikettä ei
  ole.
- Merkin tahti pysyy tuotannon pisteiden 16 sekunnissa, joten palkki ei
  muutu levottomaksi, kun moni keskustelu ajaa monta workeria. Kolmas
  rata 24:llä (suunta 3) on hyvä ajatus, ja sen voi ottaa mukaan myös
  suuntaan 2, jos 24 ja 32 halutaan erottaa ratojen määrästä
  (kysymys 2).

### Sivu korjattu 11.12.: yksi liikkuva näyte

Sivu nyki, koska jokainen merkki liikkui: 491 merkkiä ja noin 3 400
animaatiota yhtä aikaa, noin 10 ruutua sekunnissa. Design on ennallaan
(kolme suuntaa, nauha 0–32 ja tilat); vain sivu muuttui:

- Kaikki nauhojen, vertailun ja palkkien merkit ovat pysäytettyinä, samassa
  muodossa kuin vähennetyssä liikkeessä tuotannossa (asukas ovella tai
  pienempänä, kiertäjät alkuasennossa).
- Yläpalkissa on **elävä näyte**: valittu suunta, tila ja määrä 120 px
  koossa ja vieressä samana 20 px rivikoossa. Se on sivun ainoa
  liikkuva merkki toisen kanssa. Valitse näyte klikkaamalla mitä tahansa
  nauhan merkkiä tai liiku nauhalla nuolinäppäimillä. Näytteessä on
  suunta 1/2/3, workerit, joista odottaa sinua, prosessit ja Askella
  itsestään 3 → 32 (aiempi itsestään askeltava merkki). Kaikki kolme
  rinnakkain -vertailu näyttää näytteen kuorman pysäytettynä.
- Näyte pysähtyy, kun se ei ole näkyvissä; puhelinleveydessä se pysyy
  ruudun yläreunassa.

Mitattu Playwrightilla Chromiumissa, 1440 px: ennen keskimäärin 100 ms
ruutu (kaikki ruudut yli 33 ms), nyt joka ruutu 16,7 ms paikallaan,
koko sivua vierittäessä ja askellettaessa (ei yhtään pitkää tehtävää);
390 px samoin. Pysäytetyt merkit ovat pikseleittäin samat kuin laitteen
vähennetyn liikkeen asetuksella. `check-round` läpi (72 kuvaa, ei
konsolivirheitä). Mittaukset, kuvat ja rakennettu sivu:
`/var/tmp/agent-keep/proto-status-marks-aalto-2-perf/`.

## Mitä näkymä olettaa hostilta

- Workerit: ei mitään uutta (`spinoffs_working`, `spinoffs_idle`).
- Prosessien määrä riville kuten aiemmissa kierroksissa: lasketaan
  listoista, joista rivimalli jo tietää palvelut; snapshotiin ei tarvita
  uutta kenttää.

## Kysymykset Jarille

1. Harjat (1), Harjat ja korkeus (2) vai Harjat, vauhti ja sisärata (3)?
   Suositus on 2.
2. Tuleeko kolmas rata 32:lla (1 ja 2) vai jo 24:llä (3)? Jälkimmäinen
   erottaa 24:n ja 32:n toisistaan ratojen määrästä, mutta täyttää
   asukkaan ympäryksen aiemmin.
3. Riittääkö, että helmet sulavat 8 → 16, vai pitäisikö niiden kadota jo
   12:ssa, jolloin aalto on "puhdas" aiemmin?

## Päätökset myöhempää tarkistusta varten

- **Askella itsestään toimii myös vähennetyssä liikkeessä.** Vaihtoehto
  oli poistaa se käytöstä kuten aiemman itsestään askeltavan merkin.
  Nyt sen käynnistää lukija itse, ja se vaihtaa määrää paikallaan
  liikuttamatta mitään, joten se on hyödyllinen myös pysäytettynä.
- **Elävän näytteen toinen liikkuva merkki on sen 20 px rivikopio.**
  Vaihtoehto oli liikuttaa osoitettua nauhan merkkiä; rivikoko näytteen
  vieressä näyttää saman asian ilman, että liike hyppii sivulla.
- **Tilan valitsimet koskevat näytettä ja suurennosta yhdessä**, kuten
  ennen Kokeile-paneelia. "Worker odottaa sinua" ilman workereita
  näyttää näytteessä tilan ilman odottavaa workeria, kunnes määrää
  muutetaan tai nauhalta valitaan merkki.

- **Harjoja on 8:sta 12:een yksi kutakin workeria kohti**, ja sen jälkeen
  ensimmäinen aalto saa kaksi harjaa askeleelta ja uusi rata kantaa loput.
  Vaihtoehto: harjat = workerit loppuun asti. Syy: 32 harjaa yhdellä
  radalla on 20 px koossa alle pikselin aallonpituus, eli pelkkä paksu
  rengas.
- **7 → 8 helmillä ja langalla.** Aalto syntyy ohuena (0,5) ja paksunee
  12:een mennessä (0,92 → 1,1), ja harjoilla on helmet, jotka ovat 8:lla
  7:n pisteiden kokoisia ja sulavat 16:een mennessä. Vaihtoehto: aalto
  heti täysi. Syy: täysi aalto 8:lla näytti hammasrattaalta, eikä
  pisteiden muuttumista siksi lukenut; helmet tekevät siirtymästä
  jatkuvan.
- **Energiasarjat ovat taulukko askelille 8, 10, 12, 16, 20, 24 ja 32**,
  välit interpoloidaan ja yli 32 pysyy 32:ssa. Vaihtoehto: kaava. Syy:
  taulukosta näkee ja tarkistaa jokaisen askeleen suunnan, mikä oli tämän
  kierroksen korjaus; sivu tarkistaa sen latautuessaan.
- **Askeleen havaittavuuden raja** on vähintään kaksi harjaa lisää, harja
  vähintään 0,08 yksikköä korkeampi tai kierros vähintään 15 % nopeampi.
  Syy: pienempi muutos ei näkynyt suurennoksessakaan.
- **Kiertoryhmien vaihe seuraa sivun kelloa** (negatiivinen viive
  syntyhetkellä), jotta pisteiden vaihtuminen aalloksi samassa tahdissa
  jatkuu samasta kulmasta. Toteutus tarvitsee saman, kun merkki
  vaihtaa ryhmää kesken kierron.
- **Toinen aalto on renkaan vieressä (säde 7,35) ja ohuempi (0,85)**,
  kolmas asukkaan ympärillä (3,35); sijainnit kierroksen 1 Sisäkkäin
  -suunnasta.
- **Aalto, helmet ja prosessiviivat ovat korostusvärisiä myös
  keltaisessa merkissä**, ja sinua odottavat workerit ratsastavat
  ensimmäisellä aallolla keltaisina pisteinä (enintään kolme); kaikki
  kierroksen 1 päätöksinä sellaisinaan. Prosessit ovat yhä viivoja merkin
  alla, koska kierroksen E paikkaa (ikkunat) ei ole vielä valittu.
- **Itsestään askeltava merkki pysähtyy 8:aan liikkeettömänä**, koska
  sulautuminen on kohta, jonka pysäytyskuvan pitää näyttää.
- **Puhelinleveydessä suuntien rivit ovat vain nauhojen otsikoissa**, ei
  yläpalkissa (kuten kierroksessa 1), jotta yläpalkki mahtuu.

## Seuraava kierros

Ehdotus: **vedos.** Kun suunta on valittu, Sisäkkäin-aalto valitulla
energialla on valmis `drafts/`-vedokseksi yhdessä valitun prosessikanavan
(kierros E), odotustilan (F) ja moninpelin (C2) kanssa: yksi sivu, jossa
kaikki tilat, 0–32 workeria ja prosessit samassa merkissä. Sen jälkeen
toteutus (`HabitatMark`-kerros, aaltotaulukko ja rivimallin
prosessiluku).

# Kierros C2: moninpeli rivissä, uudet keinot (10.12.)

## Lyhyesti Jarille

Kierros C toi ihmiset merkkiin toisena kiekkona, toisena ovena tai kehänä,
ja hylkäsit kaikki kolme. Tämä kierros ei lisää merkkiin pistettä eikä
rengasta. Kaksi suuntaa jättää merkin kokonaan agentille, workereille ja
keltaiselle kulmakiekolle ja tuo ihmiset riviin: nimikirjaimina rivin
loppuun (1) tai omaksi rivikseen otsikon alle (2). Kolmas muuttaa jaetun
keskustelun merkin *muodon* puhekuplaksi (3). Joku paikalla on kaikissa
ihmisten sirun vihreä piste (`--ah-ok`), sama kuin kentän yllä olevassa
Merkki-sirussa.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-moninpeli-2/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-moninpeli-2/offline.html`
  (`node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-moninpeli-2`;
  kopio `/var/tmp/agent-keep/proto-status-marks-c2/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
  Tarkistettu `check-round.mjs`:llä (64 kuvaa, ei konsolivirheitä, ei
  vaakavieritystä 390 px:ssä).
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-c2/check/` (suunnat
  vaaleana ja tummana, 1440 ja 390 px, jokaisen klikkauksen jälkeen) ja
  `/var/tmp/agent-keep/proto-status-marks-c2/look2/` (palkit, kapea palkki
  ja selite 2–3-kertaisena).

Sivulla, oletusnäkymässä, kunkin suunnan yksi rivi ylhäällä. Rinnakkain:
kaikki yhdistelmät leveänä ja kapeana palkkina (rivin nimi on tila), Ainon
ilta leveänä työtiloineen ja kapeana, puhelin valikko auki ja selite:
tuotannon merkki rivin koossa (20 px) ja sama kolminkertaisena.
Tapahtumat: *Eero alkaa kirjoittaa*, *Galleria kysyy lupaa*, *Ville
kirjoittaa retkelle*, *Kaisa liittyy nuotteihin* (kutsu muuttuu
läsnäoloksi), *Alusta*.

## Luonnokset (laajasti ensin)

1. **Kasvot.** Paikalla olevat ihmiset nimikirjaimina rivin lopussa ajan
   edessä, kuten dokumenttityökaluissa; merkkiin ei kosketa. *Rakennettu (1).*
2. **Toinen rivi.** Jaetulla rivillä on toinen rivi, joka sanoo ihmisten
   tilan sanoin ja näyttää ihmisen viimeisen viestin. *Rakennettu (2).*
3. **Puhekupla.** Jaetun keskustelun merkki saa puhekuplan hännän; hännän
   täyttö kertoo, onko joku paikalla tai onko uutta. *Rakennettu (3).*
4. **Rivitalo.** Jaetun keskustelun merkki kahdentuu: agentin talon taakse
   piirtyy toinen, pienempi talo, jonka asukas on ihminen. Hylätty: 20 px:ssä
   se on kierroksen C toinen kiekko eri muodossa ja vie workerien tilan.
5. **Kaksoisviiva (materiaali).** Jaetun merkin rengas piirretään
   kaksoisviivana, ja viivojen väli täyttyy vihreällä, kun joku on paikalla.
   Hylätty: kierros C:n kehä osoitti, että kaksi sisäkkäistä ääriviivaa
   lukee 20 px:ssä yhtenä paksuna renkaana.
6. **Talon väri.** Koko merkki vaihtaa väriä ihmisten mukaan. Hylätty:
   väri kertoo jo agentin tilan (keltainen = sinun vuorosi, vihreä =
   valmis), ja kaksi merkitystä samassa värissä rikkoisi Merkin.
7. **Lanka rivin reunassa.** Jaetulla rivillä on ohut pystyviiva rivin
   vasemmassa reunassa: himmeä = jaettu, vihreä = paikalla, sykkii =
   kirjoittaa. Hylätty rakennettavista: valitun rivin korostus ja
   työtilaryhmät käyttävät jo reunaa, eikä viiva kanna lukua eikä nimeä.
8. **Otsikon alleviivaus.** Jaetun keskustelun otsikko alleviivataan
   katkoviivalla, ja viiva muuttuu vihreäksi, kun joku on paikalla. Hylätty:
   alleviivaus lukee linkkinä, ja lihava otsikko on jo varattu
   lukemattomalle.
9. **Työtilakuvake ihmisiksi.** Jaetun rivin työtilakuvake vaihtuu
   paikalla olevan ihmisen nimikirjaimeksi. Hylätty: rivi menettää tiedon
   siitä, missä työtilassa keskustelu on, ja kuvake on monella rivillä
   piilossa (työtilaotsikon alla).

## Suunnat

Akseli: **missä ihmiset asuvat: rivin lopussa, omalla rivillään vai
merkin muodossa.** Kaikissa sama: merkki kertoo agentin tilan ja workerit
kuten tuotannossa, keltainen kulmakiekko (avain, kysymysmerkki) pysyy
oikeassa alakulmassa, lihava otsikko = jotain lukematonta sinulle, ja
työtilarivillä on vihreä piste, kun joku on paikalla jossakin sen
aktiivisessa keskustelussa.

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Kasvot | Ihmiset nimikirjaimina rivin lopussa ajan edessä, enintään kolme (sitten +n). Täysi kasvo ja vihreä piste = paikalla, kasvossa … = kirjoittaa, ontto kasvo = jaettu, kukaan ei paikalla, katkoviivakasvo = kutsu odottaa, tumma luku kasvojen edessä = uusia viestejä ihmisiltä. Kapeassa palkissa yksi kasvo (tai luku) solun vasemmassa yläkulmassa. | Kun halutaan nähdä *ketkä* ovat paikalla ja merkki pidetään kokonaan agentille. | Rivin loppu täyttyy: Hiljaisissa työtilan nimi, luku, kasvot ja aika vievät otsikolta tilaa. Kapeassa palkissa kasvo on samassa kulmassa kuin kierros C:n kiekko. |
| 2 | Toinen rivi | Jaetulla rivillä on toinen rivi otsikon alla: vihreä piste ja ”Eero kirjoittaa…” tai ”Eero paikalla”, ihmisen viimeinen viesti (”**Ville:** Varataanko bussi?”) ja luku, jos viestejä on useampi, ”Kaisa kutsuttu, ei vielä liittynyt”, muuten osallistujat himmeinä. Kapeassa palkissa rivi tiivistyy lyhyeksi palkiksi merkin alle. | Kun ihmisten sanoma on tärkein tieto: viesti näkyy avaamatta keskustelua. | Jaettu rivi on kaksi kertaa korkeampi, joten palkkiin mahtuu vähemmän keskusteluja ja korkeus vaihtelee riveittäin. Kapean palkin viiva on pieni eikä kerro nimeä. |
| 3 | Puhekupla | Jaetun keskustelun merkillä on puhekuplan häntä vasemmassa alakulmassa, merkin omassa värissä. Ontto häntä = jaettu, katkoviiva = kutsu odottaa, vihreä häntä = joku paikalla, vihreä häntä ja kolme pistettä sen vieressä = kirjoittaa, tumma häntä = uusia viestejä. | Kun jaettu keskustelu pitää tunnistaa siluetista yhdellä silmäyksellä ja palkki halutaan pitää yksirivisenä ja tyhjänä lopusta. | Viestien määrä ja nimet puuttuvat. Yöteemassa vihreä häntä on lähellä työskentelevän merkin väriä, ja valmiin (vihreän) merkin päällä vihreä erottuu vain täyttönä. Se on edelleen merkissä, jota kierros C kokeili. |

Suositus: **1 Kasvot.**

- Se näyttää ihmiset ihmisinä: nimikirjain kertoo *kuka*, ja vihreä piste
  on sama kuin kentän yllä olevassa ihmisten sirussa, joten palkki ja
  keskustelu puhuvat samaa kieltä.
- Merkki jää kokonaan agentille: workerien kiertolaiset ja kehät
  (kierrokset A ja D) ja keltainen kulmakiekko eivät jaa tilaa kenenkään
  kanssa, joten C2 ei rajoita niiden jatkoa.
- Se kantaa kaikki viisi tilaa ja luvut (paikalla, viestit, kutsut)
  rivin korkeutta muuttamatta, ja se on muodoltaan tuttu.
- Heikkous on rivin lopun tungos Hiljaisissa (työtilan nimi + kasvot).
  Siksi kysymys 2.

Etusijasääntö suunnassa 1:

1. **Merkki** kertoo agentin tilan ja workerit (`agentMark`), kuten tänään.
2. **Oikea alakulma** näyttää kysymisen (avain › kysymysmerkki).
3. **Kasvot** järjestyksessä: kirjoittaja, paikalla olevat, kutsutut;
   jos kukaan ei ole paikalla eikä kutsuttu, osallistujat onttoina.
4. **Luku** kasvojen edessä = uudet viestit ihmisiltä; lihava otsikko
   kertoo, että sinulle on jotain lukematonta.
5. **Työtilarivi**: vihreä piste, jos joku on paikalla jossakin työtilan
   aktiivisessa keskustelussa (sama kaikissa suunnissa).
6. **Puhelimen valikkomerkki**: ei ihmisiä (kierroksen 1 päätös).

## Mitä näkymä olettaa hostilta

- Osallistujat (nimet), läsnäolo, kirjoittaminen, lukemattomien
  ihmisviestien määrä ja omistajan lähettämät, vastaamattomat kutsut
  palkin rivimallissa, kuten kierroksissa 1 ja C. Ne ovat moninpelin
  suunnitelmaa, eivät vielä snapshotia.
- Suunta 2 olettaa lisäksi uusimman lukemattoman ihmisviestin lähettäjän ja
  alun rivimalliin.
- Nimikirjaimen väri lasketaan selaimessa nimestä, ei hostin tieto.

## Kysymykset Jarille

1. Kasvot (1), toinen rivi (2) vai puhekupla (3)? Suositus on 1.
2. Jos Kasvot: saako ihmisen viimeinen viesti silti näkyä toisena rivinä
   vain silloin, kun on uusia viestejä (suunnan 2 paras osa), vai riittääkö
   luku?
3. Näytetäänkö ontot kasvot (jaettu, kukaan ei paikalla), vai riittääkö,
   että jaettu keskustelu näkyy vasta, kun joku on paikalla, kutsu odottaa
   tai viestejä on tullut? Ilman niitä palkki on rauhallisempi, mutta
   jaettua keskustelua ei erota yksityisestä.

## Päätökset myöhempää tarkistusta varten

- **Paikalla = vihreä piste (`--ah-ok`)** kaikissa suunnissa. Vaihtoehto:
  kierros C:n sininen (`--ah-glyph-1`). Syy: sama piste on jo ihmisten
  sirussa kentän yllä, ja kasvoissa ja toisella rivillä piste on merkin
  ulkopuolella, joten se ei sekoitu valmiin merkin vihreään. Puhekuplassa
  se sekoittuu (hinta-sarake).
- **Kasvojen värit ovat paletin sininen, violetti, luumu ja liuskekivi**
  (`--ah-glyph-1`, `-2`, `-5`, `-6`) nimen mukaan. Syy: korostusväri on
  agentin, vihreä on läsnäolo ja oranssi on liian lähellä sinun vuorosi
  keltaista. Kaksi ihmistä voi saada saman värin; nimikirjain erottaa.
- **Uusien viestien luku on neutraalin tumma**, kuten kierroksissa 1 ja C:
  viesti on uutinen sinulle, ei paikalla oleva ihminen.
- **Kirjoittava korvaa paikalla olevan saman ihmisen kohdalla** (kasvossa
  … ja vihreä piste).
- **Kutsu näkyy vain omistajalle** (kuten kierros C), ja suunnassa 1 se
  näkyy myös silloin, kun joku muu on paikalla: kasvoille on tilaa.
- **Suunnan 1 kapeassa palkissa ei näytetä ”jaettu, kukaan ei paikalla”
  -tilaa** (suunta 2 näyttää siitä himmeän viivan, suunta 3 ontto hännän).
  Syy: 40 px solun kulmaan mahtuu yksi kasvo, ja tieto on rivin kuvauksessa.
- **Työtilarivin ihmismerkki on sama kaikissa suunnissa** (vihreä piste).
  Syy: kierroksen akseli on keskustelurivi.

## Seuraava kierros

Ehdotus: **kun suunta on valittu, yhdistä se A:n kiertolaisiin ja D:n
kehiin yhdeksi riviksi**, ja tee palkista ilta, jossa on yhtä aikaa
paljon workereita, prosesseja, sinun vuorosi ja ihmisiä. Jos valitset
Kasvot, seuraava kierros ratkaisee rivin lopun järjestyksen ja tilan
(työtilan nimi, kasvot, luku, aika, herätys) Hiljaisissa ja kapean
palkin kasvon paikan suhteessa workerien kehiin. Rinnakkaiset kierrokset
E (prosessit) ja F (odottamisen tila) eivät riipu tästä, koska C2 ei
käytä merkkiä (suunnat 1 ja 2).

# Kierros E: prosessit merkissä, uudelleen (10.12.)

## Lyhyesti Jarille

Kierros D:n Kehät jää workereiden asteikoksi sellaisenaan, ja ne näkyvät
Kiertolaisten väreissä: työskentelevä worker on korostusvärinen, sinua
odottava keltainen. Tällä kierroksella vaihtuu vain se, missä prosessit
ovat. Prosessit ovat agentin omia taustakomentoja (palvelin, vahti, pitkä
käännös), joten ne piirretään merkin tilan värillä: keltaisena sinun
vuorollasi ja vihreänä, kun agentti on valmis. Workerit ovat muita
agentteja ja pitävät oman värinsä. D:n perustusviivat ovat poissa. Poissa
ovat myös tuotannon ajelehtiva ovi ja erillinen palvelupiste rivin
lopussa, joten ovi kertoo vain agentin tilan.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-prosessit-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-prosessit-1/offline.html`
  (`node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-prosessit-1`;
  kopio `/var/tmp/agent-keep/proto-status-marks-e/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
  Tarkistettu `check-round.mjs`:llä (60 kuvaa, ei konsolivirheitä).
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-e/check/` (kaikki suunnat
  vaaleana ja tummana, 1440 ja 390 px, liikkeettömänä) ja
  `/var/tmp/agent-keep/proto-status-marks-e/sections/` (kunkin suunnan
  asteikko ja palkit, 2× tarkkuudella, tumma liikkeessä).

Sivun yläpalkissa kunkin suunnan kuvaus on yhdellä rivillä. Pääagentin
tilan (työskentelee, odottaa taustatyötä, valmis, uusi vastaus, luettu) ja
liikkeen (päällä, tai pois kuten vähennetyssä liikkeessä) voi vaihtaa.
Oletusnäkymässä ovat kaikkien kolmen suunnan **matriisit** päällekkäin:
0, 1, 2, 4 ja 6 prosessia, kukin ilman workereita sekä 1, 8 ja 24 workerin
kanssa, rivin oikeassa koossa 20 px ja kolminkertaisena. Niiden vieressä
ovat **vuoron tilat** kolmella kuormalla. Alempana on **Kokeile**, jossa
workereiden, sinua odottavien workereiden ja prosessien määrää voi muuttaa
yksi kerrallaan, kaikki kolme suuntaa rinnakkain. Valitsin vaihtaa
suunnan, jolla piirretään leveä palkki työtilariveineen, kapea palkki ja
puhelin.

Akseli: **missä prosessit asuvat suhteessa taloon**: seinässä, asukkaan
luona vai talon ulkopuolella.

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Ikkunat | Jokainen prosessi on valaistu ikkuna talon seinässä: taustan värinen kehys katkaisee seinän, ja ikkunan valo sykkii vuorotellen. Ikkunat lisätään vasemman seinän keskeltä molempiin suuntiin (enintään kuusi), joten ovi ja avaimen kulma (oikea alakulma) jäävät vapaiksi. | Kun prosessit halutaan talon osaksi ja rauhallisiksi. Valmis talo, jonka ikkunoissa palaa valo, on suora kuva siitä, että agentti on valmis mutta sen palvelin pyörii. | Ikkuna on 20 px koossa noin 2,7 px rengas. 1–3 ikkunaa lasketaan helposti, 4 ja 6 näkyvät lähinnä "paljon". Työskentelevän merkin ovi kiertää ikkunoiden ohi, ja liikkeettömänä se pysähtyy vasempaan alakulmaan ikkunoiden viereen. |
| 2 | Kehrä | Prosessit ovat agentin omia käsiä: ohut kehrä asukkaan ympärillä, yksi kaari kutakin prosessia kohti (yksi = pitkä kaari yhdellä raolla), pyörii hitaasti. Asukas pienenee hieman, ja workerit kiertävät ulompana. | Kun ero "agentin omat komennot" ja "muut agentit" halutaan näkyviin paikkana: omat lähellä, muut kauempana. Merkin ulkoreuna ja seinä pysyvät tuotannon kaltaisina. | Kehän säde on 20 px rivissä vain noin 2,7 px. 2, 4 ja 6 kaarta erottuvat suurennettuna mutta rivikoossa lukevat "renkaana asukkaan ympärillä". 24 workerin kanssa sisäosa on täynnä. Kapeassa palkissa kehrä kiertää kirjaimia ja koskettaa niitä. |
| 3 | Vartijat | Jokainen prosessi on lyhyt viiva radalla kaksi yksikköä renkaan ulkopuolella, ja viivat kiertävät taloa hitaasti (22 s kierros). Liikkeettömänä ensimmäinen seisoo vasemmalla seinällä. | Kun talon sisäosa ja seinä varataan kokonaan tilalle ja workereille ja prosessien halutaan näkyvän muodosta. | Merkki näyttää rivissä hieman isommalta ja levottomammalta. 4 ja 6 viivaa lukevat 20 px koossa kaksinkertaisena katkoviivarenkaana, joka muistuttaa kapean palkin luettu-tilan katkoviivaa. Ulkokehä oli myös hylätyn kierros C:n ihmisten paikka. |

Suositus: **1 Ikkunat.**

- Se on ainoa, jossa prosessin määrä luetaan 20 px rivissä ilman
  suurennusta ainakin kolmeen asti. Kehrän kaaret sulautuvat yhdeksi
  renkaaksi, ja vartijoiden viivat näyttävät katkoviivalta.
- Se pitää kerrokset erillään ja lisäävinä niin kuin pyysit: sisäosa on
  workereiden (Kehät), seinä on agentin omien prosessien, ja ovi ja väri
  kertovat tilan. Kehrä tunkee sisäosaan, jonka 24 workeria jo täyttää.
  Vartijat vievät ulkopuolen, jonka tuleva moninpeli (C2) tai kierros A:n
  Ulkokehä saattaa tarvita.
- Valo on ikkunassa ilman liikettäkin: liikkeettömänä ikkuna on täysi
  piste renkaan sisällä, joten vähennetty liike ei hukkaa mitään.
  Vartijoiden viesti on liike.
- Heikkous on työskentelevän merkin ovi, joka kulkee ikkunoiden ohi.
  Liikkeessä se on lyhyt hetki kierrossa, mutta liikkeettömänä ovi on
  aina vasemmassa alakulmassa (tuotannon pysäytyskohta). Jos se häiritsee,
  ikkunat voi aloittaa yläseinältä (kysymys 2).

## Mitä näkymä olettaa hostilta

- Workerit: ei mitään uutta (`spinoffs_working`, `spinoffs_idle`).
- Prosessien **määrä** riville, kuten kierroksessa D: määrä lasketaan
  `waiting_on`- ja `non_waking_processes`-listoista, joten snapshotiin ei
  tarvita uutta kenttää, vain `railNow`in rivimalliin luku. Tieto siitä,
  että prosessi käy, jää kuvaukseen ja työkaluvihjeeseen sanoin.
- Työtilarivin summat lasketaan selaimessa sen keskustelujen riveistä.

## Kysymykset Jarille

1. Mikä paikka: seinässä (1 Ikkunat), asukkaan ympärillä (2 Kehrä) vai
   talon ulkopuolella (3 Vartijat)? Suositus on 1.
2. Jos Ikkunat: aloitetaanko vasemman seinän keskeltä (nyt) vai
   yläseinältä vasemmalle? Yläseinä on kauempana tuotannon pysäytetystä
   ovesta, mutta lähempänä ovea, johon asukas koputtaa.
3. Riittääkö "1, 2, 3, useita" prosesseille, vai pitääkö 4 ja 6 erottaa
   rivikoossa? Tarkkaan lukuun tarvittaisiin sana kuvaukseen, ei merkkiin.

## Päätökset myöhempää tarkistusta varten

- **Prosessit ovat tilan värisiä, workerit omissa väreissään
  (Kiertolaiset).** Vaihtoehto: prosessit neutraalin värisiä. Syy:
  prosessit ovat agentin omia ja kuuluvat sen tilaan; neutraali väri olisi
  kolmas väri jo valmiiksi kirjavassa merkissä.
- **Ovi ei ajelehdi prosessien takia, eikä rivin lopussa ole
  palvelupistettä.** Syy: prosessit ovat omassa kanavassaan, ja ovi kertoo
  vain tilan (sama kuin kierroksen D suunnissa 2 ja 3).
- **Enintään kuusi prosessia näkyy.** Enemmän näyttää kuudelta. Syy: tila
  loppuu, ja kuusi käynnissä olevaa prosessia on jo poikkeus.
- **Kapea palkki:** ikkunat ja vartijat ovat samoissa paikoissa
  ohuempina. Kehrä kiertää kirjaimia säteellä 5,3, koska keskellä on
  työtilan kirjaimet eikä asukasta. Vaihtoehto: kehrä pois kapeasta
  palkista. Syy: sama merkki molemmissa palkeissa.
- **Liike pois -painike** toistaa tuotannon vähennetyn liikkeen
  pysäytyskuvan sivulla (asukas ovella sinun vuorollasi ja luettuna), jotta
  pysäytyskuvan voi arvioida vaihtamatta laitteen asetusta.
- **Vuoron tiloissa on mukana "odottaa taustatyötä"** (tuotannon
  `background`: himmeä asukas, hitaasti kiertävä ovi), koska se on tila,
  jossa agentti odottaa juuri omia prosessejaan.

## Seuraava kierros

Ehdotus: kun paikka on valittu, **koko merkki yhdellä sivulla**: Kehät ja
Kiertolaiset (tai rinnakkaisen kierroksen aaltoversio), valittu
prosessikanava, kierroksen F odotustila ja C2:n moninpeli samassa
matriisissa kaikkine tiloineen. Siitä nähdään, mahtuvatko kanavat toisiinsa
20 px koossa, ennen kuin merkistä tehdään vedos ja toteutus
(`HabitatMark`-kerros ja rivimallin prosessiluku).

# Kierros F: odottaminen rauhallisesti (10.12.)

## Lyhyesti Jarille

Kaksi merkkiä, jotka nimesit, ovat koodissa **sinun vuorosi** -tiloja eivätkä
"agentti odottaa jotain muuta" -tiloja. Pallo, joka pomppii numeroon, on
`waiting`-tilan koputus: asukas kulkee ovelle oikeaan yläkulmaan ja pomppii
siellä kolme kertaa 2,6 sekunnin välein. Kun workereita on yli kolme, luku
on merkin vieressä juuri oven puolella, joten pallo pomppii luvun päälle.
Tyhjä rengas nurkassa on `read`-tila: ontto asukas seisoo ovella. Kapeassa
palkissa sama koputus ja sama ontto ovipiste piirretään renkaan kulmaan.
Varsinaiset "odottaa muuta" -tilat näkyvät tänään sekalaisesti: workereita
odottava agentti näyttää työskentelevältä, taustatyötä odottava ajelehtii
ja ajastettua herätystä odottava näyttää valmiilta.

Kierros korvaa koko odottamisen perheen yhdellä säännöllä, joka on sama
kaikissa suunnissa: asukas pysyy kotona, odottaminen on paikallaan, vain työ
liikkuu, keltainen tarkoittaa aina sinun vuoroasi ja Merkin keltainen kiekko
kertoo kysymisestä. Workerit ovat Kiertolaisia (1–7 pistettä omissa
väreissään) ja Kehiä (8 tai enemmän). Sinua odottava worker on tasainen
keltainen piste, joka ei vilku.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-odotus-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-odotus-1/offline.html`
  (`node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-odotus-1`;
  kopio `/var/tmp/agent-keep/proto-status-marks-f/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
  Tarkistettu `check-round.mjs`:llä (52 kuvaa, ei konsolivirheitä).
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-f/check/` (suunnat
  vaaleana ja tummana, 1440 ja 390 px, jokaisen klikkauksen jälkeen) ja
  `/var/tmp/agent-keep/proto-status-marks-f/zoom/` (tilarivit ja palkit
  2× tarkkuudella).

Sivulla, oletusnäkymässä: ensin **tuotannon nykytila** vertailukohtana,
sitten kunkin kolmen suunnan **tilarivi** yhden rivin kuvauksella. Tilarivillä
on 12 tilaa: työskentelee, työskentelee ja 3 workeria, odottaa workereitaan
(3 ja 12), odottaa taustatyötä, herätys ajastettu, uusi vastaus, worker
odottaa sinua, kysyy lupaa (kiekko), luettu, luettu ja 5 workeria sekä
valmis. Jokainen tila on rivikoossa 20 px, kolminkertaisena ja kapean palkin
renkaana 40 px, liikkeessä kuten tuotannossa. Valinta Liike: vähennetty
näyttää liikkeettömän version ilman laitteen asetusta, ja laitteen
vähennetty liike toimii sellaisenaan. Valitsimen suunnalla piirretään leveä
palkki työtilariveineen, kapea palkki ja puhelin. Tapahtumat: *Haku vastaa*
(työstä sinun vuoroosi), *Luet haun vastauksen*, *Ohjeiden worker pysähtyy*
(odottaa workereita → worker odottaa sinua), *Toista vuoron saapuminen*
(kerran soiva saapumisliike), *Alusta*.

## Odottamisen tilat tuotannossa (koodista)

| Tila | Mistä se tulee | Mitä se tarkoittaa | Miltä se näyttää tänään |
| --- | --- | --- | --- |
| Uusi vastaus | `attentionLabel` → `agentMark` = `waiting` | Agentti vastasi, sinä et ole lukenut | Keltainen merkki, asukas koputtaa ovella (`oh-knock`: keskeltä oikeaan yläkulmaan, kolme pomppua, 2,6 s). Luku merkin vieressä yli kolmella workerilla → pallo pomppii luvun päälle. Kapea: keltainen rengas, ovipiste koputtaa kulmassa. |
| Kysyy (kysymys, työkalulupa) | `question` / `attentionLabel` → `waiting` | Agentti odottaa vastaustasi tai lupaa | Sama koputus. |
| Worker odottaa sinua | `spinoffIdle` → `waiting`, alipiste `waiting` | Agentin oma worker odottaa omassa kehotteessaan | Sama koputus ja lisäksi keltainen alipiste, joka vilkkuu kovasti (`oh-blink`, 1,2 s portaittain). Jos saman agentin muita workereita vielä työskentelee, `spinoffWorking` voittaa ja merkki näyttää työskentelevältä. |
| Luettu, ei vastattu | `turnMark: "read"` → `read` | Olet lukenut vastauksen etkä ole vastannut | Keltainen merkki, ontto asukas paikallaan oven kulmassa = tyhjä rengas nurkassa. Kapea: katkoviivarengas ja ontto ovipiste kulmassa. |
| Odottaa taustatyötä | `activity: waiting_background` → `background` | Vuoro päättyi, agentti odottaa prosessia, joka herättää sen | Himmeä asukas, ovi ajelehtii hitaasti (6 s). |
| Odottaa workereitaan | `activity: waiting` + `spinoffWorking` → `working` | Agentti ei itse tee mitään, sen workerit tekevät | Täsmälleen kuin agentti itse työskentelisi: ovi kiertää 1,7 s välein. |
| Herätys ajastettu | `wakeAt` | Agentti herää itse sovittuna aikana | Merkki on valmis (vihreä, ovi kiinni); rivin lopussa kello ja aika iän paikalla. |
| Worker odottaa pääagenttia | `workerMark("waiting_parent")` → `idle` (`awaited`, jos pääagentti odottaa sitä) | Worker odottaa pääagenttiaan | Workerin omassa näkymässä logo paikallaan; odotettu worker kiertää ja hengittää. |
| Prosessi käynnissä | `backgroundRunning` → `markDrifts` | Prosessi käy valmiin tai luetun rivin takana | Ovi ajelehtii, valmiin rivin ovi on raollaan. (Kierros E.) |

## Suunnat

Akseli: **mikä kantaa odottamisen merkissä.** Kaikissa suunnissa sama:
työskentely on tuotannon kiertävä ovi, valmis on vihreä ja kiinni, ja
keltainen tarkoittaa sinun vuoroasi. Agentti, joka odottaa jotain muuta kuin
sinua (workereita, taustatyötä tai herätystä), saa yhden yhteisen
*odottaa*-merkin: korostusväri, paikallaan oleva ovi ja himmeä asukas.
Sen, mitä se odottaa, kertovat workerien kerros, rivin kello ja rivin sanat.

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Hiljaa kotona | Ei liikettä. Sinun vuorosi = logo keltaisena, asukas täytenä keskellä; vuoron tullessa asukas paisahtaa kerran. Luettu = keltainen rengas ja pieni asukas. Odottaa muuta = korostusväri ja himmeä asukas. Kapea: luettu ja odottaa ovat himmeämpiä renkaita. | Kun palkin pitää olla mahdollisimman hiljainen, ja kun osio, lihavoitu otsikko ja kiekko kantavat huomion. | Uusi ja luettu eroavat vain asukkaan koosta, 20 px:ssä noin 2 px. Kapeassa palkissa ero on pelkkä himmeys. |
| 2 | Ovi auki | Oven leveys on mittari: valmis = kiinni, odottaa muuta = raollaan, luettu = tavallinen ovi, sinun vuorosi = ovi selällään keltaisena (aukeaa kerran 0,9 s). Asukas ei koskaan liiku. Kapea: samat ovet renkaassa. | Kun merkin oma kieli (rengas, ovi, asukas) halutaan pitää ainoana keinona ja yhdellä akselilla. | Raollaan oleva ovi (10 %) on 20 px:ssä noin 1 px rako pyöristettyjen päiden takia. Sinun vuorosi ja luettu eroavat vain oven leveydellä. Liikkumaton leveä ovi muistuttaa työskentelyn pysäytyskuvaa. |
| 3 | Valo ikkunassa | Sinun vuorosi = keltainen valo täyttää talon: syttyy 1,6 s ja hehkuu sitten hyvin hitaasti (7 s, vain värin voimakkuus). Luettu = valo sammuu ja keltainen rengas jää. Odottaa muuta = himmeä yövalo korostusvärissä ja himmeä asukas. Kapea: sama valo renkaan sisällä kuvakkeen takana. | Kun sinun vuorosi pitää erottua luetusta ja työstä yhdellä silmäyksellä myös 20 px:ssä, kapeassa palkissa ja liikkeettä. | Täytetty keltainen neliö on suunnista näkyvin, ja usea sinun vuorosi -rivi tekee palkista keltaisen. Kapeassa palkissa valo värjää kuvakkeen pohjan. Yövalo ja ei valoa eroavat vähän, mutta työ liikkuu, joten ero ei jää sen varaan. |

Suositus: **3 Valo ikkunassa.**

- Se on ainoa suunta, jossa jokainen kolmesta erosta näkyy muodosta myös
  liikkeettä ja 20 px:ssä. Sinun vuorosi on täytetty ja luettu ontto.
  Odottaminen on paikallaan, työ liikkuu. Ykkösessä ero on 2 px asukas,
  kakkosessa oven leveys.
- Liike on rauhallista: valo syttyy kerran ja hehkuu sitten niin hitaasti,
  että sen huomaa vasta katsoessaan. Mikään ei kulje paikasta toiseen, joten
  mikään ei pompi luvun eikä kiekon päälle.
- Se sopii yhteen Kiertolaisten ja Kehien kanssa: pisteet ja aallot
  kiertävät valon päällä omissa väreissään, ja sinua odottava keltainen
  worker erottuu reunuksellaan. Merkin keltainen kiekko pysyy oikeassa
  alakulmassa valon reunalla.

## Mitä näkymä olettaa hostilta

Ei mitään uutta. Kaikki tilat tulevat nykyisistä kentistä (`activity`,
`attentionLabel`, `question`, `turnMark`, `spinoffs_working`,
`spinoffs_idle`, `wakeAt`, prosessit). Muutos on selaimessa: `agentMark`
saa uuden tilan, joka tarkoittaa "odottaa muuta kuin sinua" (`hold`).
Siihen kuuluvat `waiting_background`, `waiting` + työskentelevät workerit ja
odottava herätys.

## Kysymykset Jarille

1. Kumpi: Valo ikkunassa (3) vai Ovi auki (2)? Suositus on 3. Riittääkö
   valon hidas hehku, vai pitääkö sinun vuorosi olla täysin paikallaan
   syttymisen jälkeen?
2. Saako workereitaan odottava agentti oman *odottaa*-merkkinsä (paikallaan,
   workerit kiertävät), vai pitääkö sen näyttää edelleen työskentelevältä
   kuten tänään?
3. Kuuluuko ajastettua herätystä odottava keskustelu *odottaa*-merkkiin
   (kierros), vai pysyykö se valmiina ja kello rivin lopussa kertoo
   herätyksestä (tänään)?

## Päätökset myöhempää tarkistusta varten

- **Asukas ei liiku missään odottamisen tilassa.** Koputus ja ovella
  seisominen poistuvat. Vaihtoehto: hitaampi koputus. Syy: juuri liike
  paikasta toiseen törmäsi lukuun ja kiekkoon ja tuntui levottomalta.
- **Saapuminen soi kerran** (asukkaan paisahdus, oven aukeaminen tai valon
  syttyminen), jatkuva liike ei. Vaihtoehto: ei mitään liikettä. Syy:
  äänen ohella näkyvä kerran soiva muutos kertoo, mikä rivi juuri muuttui.
- **Odottava worker on tasainen keltainen piste** eikä vilku. Syy: vilkkuva
  piste oli palkin levottomin asia, ja keltainen väri riittää.
- **Worker odottaa sinua voittaa workereiden työskentelyn.** Rivi on
  keltainen, ja muut workerit kiertävät sen päällä (sama kuin kierroksen A
  ehdotus). Tänään työskentely voittaa.
- **Odottaa muuta on yksi merkki** workereille, taustatyölle ja herätykselle.
  Vaihtoehto: oma muoto kullekin. Syy: merkki kertoo, odottaako agentti
  sinua, tekeekö se itse vai odottaako se muuta. Sen, mitä se odottaa,
  kertovat workerien kerros, kello, rivin sanat ja kierroksen E
  prosessikanava. Kierros ei piirrä prosesseja merkkiin, koska kierros E
  päättää niistä.
- **Kapean palkin ovipiste poistuu** kaikissa suunnissa. Rengas kantaa tilan
  värillä (ja suunnasta riippuen himmeydellä, ovella tai valolla).
- **Luku merkin vieressä poistuu**, koska workerit ovat Kiertolaisia ja Kehiä
  (kierrokset A ja D).

## Seuraava kierros

Ehdotus: **yhdistä A, D, E ja F yhdeksi merkiksi vedokseksi.** Kun odottamisen
suunta (kysymys 1) ja kierroksen E prosessikanava on valittu, seuraava
kierros piirtää koko tilajoukon yhdellä sivulla yhdellä merkillä:
Kiertolaiset ja aalto (A ja D), prosessit (E), valo tai ovi (F), Merkin
kiekko ja moninpelin ovi (C). Siitä merkki siirtyy `lib/`-vedokseksi ja
toteutukseen (`agentMark`-tila `hold`, `HabitatMark`-tilojen CSS ja
alipisteiden värit).

# Kierros Aalto: Kiertolaiset kasvavat kiertäväksi aalloksi (10.12.)

## Lyhyesti Jarille

Pohja on valitsemasi Kiertolaiset (kierros A, suunta 1): 1–7 workeria
kiertää merkissä tuotannon pisteinä omissa väreissään, työskentelevä
korostusvärinen ja sinua odottava keltainen. 8:sta alkaen pisteet
sulautuvat yhdeksi merkkiä kiertäväksi aalloksi, ja määrän kasvaessa
mitään ei poisteta, vaan lisää tulee aina päälle. Kielioppi on kaikissa
kolmessa suunnassa sama:

| Workereita | Mitä merkissä on |
| --- | --- |
| 1–7 | pisteet (kahdeksan pistettä = kahdeksan harjaa) |
| 8–11 | yksi aalto, lyhyt aallonpituus (8 harjaa) |
| 12–15 | sama aalto, aallonpituus kasvaa (4 korkeampaa harjaa) |
| 16–23 | toinen aalto ilmestyy, lyhyt |
| 24–31 | toisen aallonpituus kasvaa |
| 32– | kolmas aalto ilmestyy (48:sta sen aallonpituus kasvaa) |

Sinua odottavat workerit ratsastavat ensimmäisellä aallolla keltaisina
pisteinä (enintään kolme). Prosessit ovat kierros D:n suosituksen mukaan
viivoja merkin alla, yksi kutakin. Suunnat eroavat yhdessä asiassa:
**mihin uusi aalto tulee.**

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-aalto-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-aalto-1/offline.html`
  (`node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-aalto-1`;
  kopio `/var/tmp/agent-keep/proto-status-marks-aalto/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
  Tarkistettu `check-round.mjs`:llä (60 kuvaa, ei konsolivirheitä).
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-aalto/check/` (suunnat
  vaaleana ja tummana, 1440 ja 390 px, liikkeettömänä, jokaisen
  klikkauksen jälkeen) ja `/var/tmp/agent-keep/proto-status-marks-aalto/zoom/`
  (nauhat ja palkit 2× tarkkuudella).

Sivulla, oletusnäkymässä: yläreunassa kunkin suunnan yksi rivi
(suositus merkittynä), sitten kaikkien kolmen **nauha** 0, 1, 2, 3, 5, 7,
8, 12, 16, 24 ja 32 workeria. Jokaisessa nauhassa viisi tilaa
(Työskentelee, Uusi vastaus, Worker odottaa sinua, Luettu ei vastattu,
Kysyy lupaa avainkiekolla), kukin ilman prosesseja ja kahden prosessin
kanssa, rivin oikeassa koossa 20 px. Yläpalkin tilapainike valitsee,
mikä tila näkyy myös kolminkertaisena ja Kokeile-paneelissa (workerit,
sinua odottavat ja prosessit yksi kerrallaan, kaikki kolme rinnakkain).
Liike on tuotannon (kierto 16 s, työskentelevät pisteet hengittävät,
odottava vilkkuu); vähennetty liike pysäyttää kaiken. Valitsin vaihtaa
suunnan, jolla piirretään leveä palkki, kapea palkki ja puhelin (raskas
ilta: lupa ja 16 workeria, worker odottaa 3:n työskennellessä, uusi
vastaus 12 workerilla ja 2 prosessilla, 24 ja 32 workeria).

| # | Suunta | Mihin uusi aalto tulee | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Punos | Samalle radalle kuin ensimmäinen, eri tahtiin, puoli harjaa edellä; aallot punoutuvat. | Kun merkin koko ja sisäosa eivät saa muuttua lainkaan. | 20 px koossa 16, 24 ja 32 näyttävät kaikki samalta paksulta, sumealta renkaalta; portaat erottuvat vain suurennettuna ja liikkeessä. |
| 2 | Sisäkkäin | Oma rata renkaan sisällä: 16 renkaan viereen, 32 asukkaan ympärille, vastakkain kiertäen (kuin D:n Kehät). | Kun merkki ei saa kasvaa, mutta kerrokset pitää voida laskea. | Renkaan viereinen aalto sulautuu 20 px koossa renkaaseen, ja kolme rataa täyttää sisäosan niin, että asukas ja vuoron tila jäävät pieneen tilaan. |
| 3 | Ulospäin | Ensimmäinen aalto pysyy renkaan sisällä; 16:sta uusi aalto kiertää renkaan ulkopuolella kaarena yläkautta, 32:sta toinen sen ulkopuolella. Kaari ei ulotu avaimen kulmaan eikä prosessiviivoihin. | Kun portaiden pitää erottua oikeassa koossa ja vuoron tila halutaan pitää koskemattomana. | Merkki vie 16:sta ylöspäin enemmän tilaa (rivissä 3 px lisää vasemmalle), ja kaaren päät ovat suoria katkoja. |

Suositus: **3 Ulospäin.**

- Se on ainoa, jossa jokainen porras näkyy 20 px rivissä: 8 ja 12 eroavat
  harjojen koosta renkaan sisällä, 16 ja 32 näkyvät yhtenä tai kahtena
  ulkokaarena, ja 24 eroaa 16:sta ulkokaaren pidemmistä harjoista.
  Punoksessa (1) ja Sisäkkäin (2) yli 16 sulautuu tiheäksi kuvioksi.
- Merkin sisäosa pysyy sellaisena kuin Kiertolaisissa: yksi rata, ja
  vuoron tila (väri, asukas ovella, ontto luettu) jää näkyviin myös
  32:lla. Tämä on se, mikä kierros A:ssa oli tärkeintä kolmelle
  keltaiselle tilalle.
- Lisäys on näkyvästi additiivinen: uusi aalto ilmestyy, vanhat eivät
  muutu. Ja koska ulkokaari jättää alareunan ja oikean alakulman tyhjiksi,
  prosessiviivat ja avainkiekko eivät kilpaile sen kanssa.

## Mitä näkymä olettaa hostilta

- Workerit: ei mitään uutta (`spinoffs_working`, `spinoffs_idle`).
- Prosessien määrä riville, kuten kierros D: saadaan laskemalla samoista
  listoista, joista rivimalli jo tietää palvelut; snapshotiin ei tarvita
  uutta kenttää.

## Kysymykset Jarille

1. Ulospäin (3), vai pitääkö merkin pysyä nykyisen kokoisena (1 tai 2)?
   Suositus on 3.
2. Tulkitsin "aallonpituus kasvaa" kirjaimellisesti: harjat pitenevät ja
   korkenevat (8 lyhyttä → 4 pitkää). Toinen tulkinta olisi, että aalto
   on aluksi lyhyt pätkä radalla ja pitenee, kunnes se kiertää koko
   radan (8 = puoli rataa, 16 = koko rata). Kumpaa tarkoitit?
3. Riittääkö kolmas aalto 32:lle, vai pitääkö 64:n näyttää vielä
   neljäs? Kielioppi jatkuu, mutta suunnassa 3 neljäs kaari veisi
   rivissä jo selvästi tilaa.

## Päätökset myöhempää tarkistusta varten

- **Portaat ovat tuplauksia: 8, 16, 32 tuovat uuden aallon, 12, 24, 48
  pidentävät uusimman aallonpituuden.** Vaihtoehto: D:n portaat sellaisinaan
  tai jatkuva muutos. Syy: pyysit lisäävää kielioppia, jossa uusi tulee
  päälle; tuplaus antaa kertaluokan ja puoliväli sen tarkennuksen.
- **Aalto on korostusvärinen**, kuten työskentelevät pisteet, myös
  keltaisessa merkissä. Syy: Kiertolaisten sääntö (worker omassa
  värissään), ja keltainen aalto keltaisessa merkissä näyttäisi sinua
  odottavalta.
- **Prosessiviivat ovat korostusvärisiä** (D:ssä merkin värisiä).
  Vaihtoehto: merkin väri. Syy: keltaisessa tilassa keltaiset viivat
  näyttivät osalta vuoron merkkiä; käynnissä oleva työ on korostusväriä.
- **Avainkiekon kanssa prosessiviivat siirtyvät vasemmalle**, jotta
  kiekko ei peitä niitä (kuusi viivaa ulottuisi kiekon alle).
- **Ensimmäinen piste on puoli askelta oven ohi**, ei ovea kohti kuten
  tuotannossa. Syy: keltaisissa tiloissa asukas on ovella, ja tuotannon
  ensimmäinen piste jäi liikkeettömänä sen alle.
- **Ulkokaaren harjat harvenevat säteen neliöjuuren mukaan**, ei säteen.
  Syy: vakio aallonpituus antoi ulkokaarelle 18 harjaa, mikä näytti
  20 px koossa nukalta.
- **Worker odottaa sinua: asukas pysyy kotona ja rivi on sinun vuorosi,
  vaikka muut workerit työskentelevät** (kierros A:n päätökset
  sellaisinaan). Nauhassa yksi workereista odottaa, muut työskentelevät;
  nollan sarakkeessa ei ole mitään näytettävää.
- **Työtilarivi ei näytä workereita eikä prosesseja** (kierros A:n
  päätös), joten kierros D:n kysymys 3 jää sen mukaiseksi.
- **Erillinen prosessipiste rivin lopussa ja oven ajelehtiminen
  prosessien takia ovat poissa** (kierros D:n suunnan 2 päätökset).

## Seuraava kierros

Ehdotus: **vedos.** Kun suunta ja kysymys 2 on päätetty, merkki on valmis
jäädytettäväksi `drafts/`-vedokseksi yhdessä kierros C:n toisen oven
kanssa: yksi sivu, jossa kaikki tilat, 0–32 workeria, prosessit ja
moninpeli samassa merkissä. Sen jälkeen toteutus (`HabitatMark`-kerros,
`markState`-portaat ja rivimallin prosessiluku).

# Kierros D (ja B): paljon workereita ja prosesseja merkissä (10.12.)

## Lyhyesti Jarille

Tänään tuotannon merkki näyttää 20 px rivissä enintään kolme kiertävää
workeripistettä; neljästä ylöspäin pisteet vaihtuvat luvuksi merkin
viereen, ja kapean palkin renkaassa workereita ei näy lainkaan. Käynnissä
oleva prosessi näkyy kahdesti: oven hidas ajelehtiminen merkissä ja
erillinen pieni piste rivin lopussa (`.ah-nav-service`). Kierros vie
prosessit merkkiin ja antaa workereille asteikon nollasta vähintään
32:een. Erillinen prosessipiste on poissa kaikissa suunnissa.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-paljon-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-paljon-1/offline.html`
  (`node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-paljon-1`;
  kopio `/var/tmp/agent-keep/proto-status-marks-d/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
  Tarkistettu `check-round.mjs`:llä (60 kuvaa, ei konsolivirheitä).
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-d/check/` (suunnat
  vaaleana ja tummana, 1440 ja 390 px, liikkeettömänä, jokaisen
  klikkauksen jälkeen).

Sivulla, oletusnäkymässä: kaikkien kolmen suunnan **asteikko** päällekkäin,
kukin yhden rivin kuvauksella: 0, 1, 2, 3, 5, 7, 8, 12, 16, 24 ja 32
workeria ilman prosesseja ja kahden prosessin kanssa, rivin oikeassa
koossa 20 px ja kolminkertaisena, liikkeessä kuten tuotannossa (ja
liikkeettömänä, kun laite pyytää vähennettyä liikettä). **Kokeile**:
workerit, sinua odottavat workerit ja prosessit yksi kerrallaan, kaikki
kolme suuntaa rinnakkain. **Pääagentti**: työskentelee, valmis, sinun
vuorosi tai luettu, jotta näkyy, että kerros toimii jokaisen tilan päällä.
Valitsin vaihtaa suunnan, jolla piirretään leveä palkki työtilariveineen,
kapea palkki ja puhelin (raskas ilta: 22 + 2 workeria, 32 workeria ja
prosessi, 12 workeria ja 3 prosessia, kehityspalvelin hiljaisissa).

Akseli: **mikä ominaisuus kantaa määrän, kun yksittäisiä pisteitä on
liikaa, ja missä prosessit ovat.** Kaikissa sama: 1–7 workeria ovat
erillisiä kiertäviä pisteitä (tuotannon kierto, sinua odottava
keltaisena), merkin väri, asukas ja ovi kertovat edelleen agentin tilan,
ja sinua odottavat workerit näkyvät keltaisina pisteinä (enintään kolme)
määrästä riippumatta.

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Aalto | 8:sta alkaen pisteet sulautuvat yhdeksi aalloksi; jokainen porras (8, 12, 16, 24, 32) nostaa aaltoa, tihentää harjoja ja nopeuttaa kiertoa. Prosessit: jokainen avaa renkaaseen oman ajelehtivan oven (yksi = tuotannon nykyinen ovi, 2–6 = niin monta ovea). | Kun halutaan yksi kanava workereille ja prosessit mahdollisimman lähellä tuotantoa. | 24 ja 32 eroavat 20 px koossa vain vähän (tiheämpi siksak). Ovet muuttavat renkaan, jonka muoto kertoo jo tilan (valmis = kiinni, työskentelee = kiertävä ovi): kaksi prosessia valmiissa merkissä näyttää rikkinäiseltä renkaalta. |
| 2 | Kehät | 8:sta alkaen aalto, ja jokainen tuplaus lisää samankeskisen kehän: 8–15 yksi, 16–31 kaksi vastakkain kiertävää, 32+ kolme; korkea aalto on portaan yläpää (12, 24). Prosessit: viivoja merkin alareunassa kuin talon perustus, yksi kutakin (enintään kuusi), vuorotellen sykkien. | Kun portaiden pitää erottua yhdellä silmäyksellä rivikoossa ja ovi halutaan pitää vain tilalle. | Perustusviivat ovat 20 px koossa noin 1 px korkeita ja 2 px leveitä: ne näkyvät, mutta niiden määrää ei laske yli kolmen. Kolme kehää on merkin sisäosan raja; 64 tarvitsisi uuden keinon. |
| 3 | Parvi | Jokainen worker ja prosessi on oma hiukkasensa: pallo = worker, neliö = prosessi. Yli seitsemän hiukkasta jakautuu kolmelle radalle, jotka kiertävät eri suuntiin, ja hiukkaset kulkevat aaltona. Määrä on tiheys; uusi työn laji saisi oman muotonsa. | Kun halutaan yksi sääntö kaikelle työlle ja tarkka määrä säilyy (jokainen on oikeasti piirretty). | Yli 12 hiukkasta ovat 20 px koossa alle 1,5 px; 16, 24 ja 32 näyttävät kaikki tiheältä pölyltä, ja neliö erottuu pallosta vain suurennettuna. |

Suositus: **2 Kehät.**

- Se antaa eniten erottuvia portaita oikeassa koossa: 1–7 pistettä
  lasketaan, ja sen jälkeen kehien määrä (yksi, kaksi, kolme) ja aallon
  korkeus näkyvät 20 px rivissä ja kapeassa renkaassa. Aallossa (1) ja
  parvessa (3) suuret määrät sulautuvat toisiinsa.
- Se on lisäävä niin kuin pyysit: workerit lisäävät kehiä sisään,
  prosessit viivoja alle, ja tulevalle lajille jää oma paikkansa (esim.
  merkin yläpuoli) ilman että vanhat muuttuvat. Ovi ja rengas jäävät
  kertomaan vain agentin tilaa, joten valmis merkki pysyy kiinni-renkaana
  myös prosessien kanssa.
- Prosessien kanava on suunnan heikoin kohta. Jos perustusviivat ovat
  liian pienet, suunnan 1 ovet voi yhdistää kehiin (workerit kehinä,
  prosessit ovina); kysymys 2.

## Suhde kierrokseen A

Kierros A (rinnakkain) suosittaa workerit merkin *ulkopuolelle* kaarelle
(Ulkokehä) ja työskentelevät workerit korostusvärisinä, jotta ne eivät
sulaudu keltaiseen merkkiin. Tämä kierros piirtää workerit tuotannon
tapaan merkin sisään ja `currentColor`-värisinä, jotta asteikko on
verrattavissa tuotantoon. Portaat eivät riipu paikasta: jos Ulkokehä
valitaan, samat portaat (pisteet → aalto → kehä tuplausta kohti) siirtyvät
kaarelle, ja sisäosa jää vuorolle. Sinun vuorosi -tilassa (Pääagentti)
näkyy sama ongelma, jonka A nimeää: keltaiset aallot keltaisessa
merkissä.

## Suhde kierrokseen C

Kierros C (rinnakkain) suosittaa ihmisille toista ovea renkaan
vasempaan alakulmaan. Se on vielä yksi syy olla käyttämättä ovia
prosesseille (suunta 1): renkaassa olisi silloin agentin ovi, ihmisten
ovi ja prosessien ovet, ja niiden merkitys pitäisi erottaa sijainnista.
Suunnan 2 perustusviivat ovat alareunan keskellä; kolme viivaa jää
selvästi ihmisten oven oikealle puolelle, kuusi ulottuu sen kohdalle.

## Mitä näkymä olettaa hostilta

- Workerit: ei mitään uutta (`spinoffs_working`, `spinoffs_idle`).
- Prosessien **määrä** riville. Tänään rivimalli tietää vain, että jokin
  käy (`backgroundRunning` ja palveluiden nimet `waiting_on`- ja
  `non_waking_processes`-listoista); määrä saadaan samoista listoista
  laskemalla, joten snapshotiin ei tarvita uutta kenttää, vain
  `railNow`in rivimalliin luku.
- Työtilarivin summat lasketaan selaimessa sen keskustelujen riveistä.

## Kysymykset Jarille

1. Kumpi asteikko: Kehät (2) vai Aalto (1)? Suositus on 2. Riittääkö
   portaiksi 8, 16 ja 32 (kehien määrä), vai pitääkö myös 12 ja 24 erottua
   varmasti (nyt korkeampi aalto)?
2. Prosessit: perustusviivat (2), ovet renkaassa (1) vai neliöt
   hiukkasina (3)? Ovet ovat lähimpänä tuotantoa (yksi prosessi näyttää
   täsmälleen samalta kuin tänään), mutta ne avaavat valmiin merkin
   renkaan.
3. Näytetäänkö työtilarivillä sen keskustelujen workerit ja prosessit
   yhteensä (kierros piirtää ne), vai kertooko työtilarivi edelleen vain
   odottaako vai työskenteleekö jokin, kuten kierros A esittää?

## Päätökset myöhempää tarkistusta varten

- **Erillinen prosessipiste rivin lopussa poistuu kaikissa suunnissa.**
  Palvelun nimi jää rivin kuvaukseen ja työkaluvihjeeseen. Syy: pyysit
  prosessit merkkiin; kaksi merkkiä samasta asiasta oli juuri se, mikä
  tuntui väärältä.
- **Suunnissa 2 ja 3 ovi ei ajelehdi prosessien takia.** Vaihtoehto: pitää
  tuotannon ajelehtiminen oman prosessimerkin rinnalla. Syy: sama asia
  kahdesti; ovi kertoo agentin tilan.
- **Sinua odottavat workerit pysyvät keltaisina pisteinä aallon päällä,
  enintään kolme.** Vaihtoehto: ne sulautuvat aaltoon. Syy: odottava
  worker vaatii toimia, joten sitä ei saa hukata määrään.
- **Portaat ovat 8–11, 12–15, 16–23, 24–31 ja 32+.** Vaihtoehto: jatkuva
  muutos jokaisella lisäworkerilla. Syy: jatkuva muutos ei erotu 20 px
  koossa; portaat erottuvat ja kertovat kertaluokan.
- **Prosessien näkyvä määrä on enintään kuusi** (ovia tai viivoja);
  enemmän näyttää kuudelta. Syy: tila loppuu, ja kuusi käynnissä olevaa
  prosessia on jo poikkeus.
- **Kapeassa renkaassa kerros on kirjainten ja renkaan välissä**
  matalampana aaltona. Vaihtoehto: renkaan ulkopuolella (kierros A:n
  tapaan). Syy: 40 px solussa ei ole ulkopuolella tilaa kolmelle kehälle.
- **Työtilarivin oma merkki korvaa tuotannon työskentelee-vihjeen**
  (`◌`); Sinun vuorosi -luku jää. Syy: kaksi työmerkkiä samalla rivillä.

## Seuraava kierros

Ehdotus: **yhdistä A:n ja D:n valinnat yhdeksi merkiksi.** Kun asteikko
(kysymys 1) ja prosessien paikka (kysymys 2) on valittu ja kierros A:n
suunta on päätetty, seuraava kierros piirtää yhden merkin, jossa A:n
matriisi (kolme keltaista tilaa ja avain) ja tämän kierroksen asteikko
ovat samalla sivulla, kahdella värivaihtoehdolla workereille
(`currentColor` vai korostusväri). Sen jälkeen merkki on valmis
vedokseksi ja toteutukseen (`HabitatMark`-kerros ja rivimallin
prosessiluku).

# Kierros C: moninpeli samassa merkissä (10.12.)

## Lyhyesti Jarille

Ihmiskuvake otsikon edestä on poistettu. Jaettu, joku paikalla, joku
kirjoittaa, uusia viestejä ihmisiltä ja kutsuttu mutta ei liittynyt
näkyvät nyt rivin omassa merkissä. Mukana ovat sellaisinaan Merkin
keltainen kulmakiekko (avain, kysymysmerkki) ja workerien pisteet tai
luku. Vasemmalla jokainen yhdistelmä on omana rivinään (rivin nimi on tila),
oikealla on Ainon ilta.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-moninpeli-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-moninpeli-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-status-marks-c/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-c/check/` (kaikki suunnat
  vaaleana ja tummana, 1440 ja 390 px, jokaisen klikkauksen jälkeen) ja
  `/var/tmp/agent-keep/proto-status-marks-c/zoom/` (palkit ja selite
  kolminkertaisena).

Sivulla rinnakkain: kaikki yhdistelmät leveänä ja kapeana palkkina, ilta
leveänä (työtilarivit mukana) ja kapeana, selite tuotannon merkillä
(myös lupa + paikalla ja 2 workeria + kirjoittaa) sekä puhelin valikko
auki. Yläpalkin tapahtumat: *Eero alkaa kirjoittaa*, *Galleria kysyy lupaa*,
*Ville kirjoittaa retkelle*, *Kaisa liittyy nuotteihin* (kutsu muuttuu
läsnäoloksi), *Alusta*. Kunkin suunnan yksi rivi näkyy sivun yläreunassa.

Akseli: **kuinka tiiviisti ihmiset piirretään merkkiin.**

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Toinen kiekko | Ihmisillä on oma kiekko merkin vasemmassa yläkulmassa, vastapäätä keltaista. Ontto = jaettu, katkoviiva = kutsu odottaa, sininen = paikalla (luku, jos useampi), sininen … = kirjoittaa, tumma luku = uusia viestejä (sininen reunus, jos joku on myös paikalla). | Kun ihmisten tila pitää lukea yhdellä silmäyksellä ja luvut (paikalla, viestit) halutaan näkyviin. | Raskain: jokaisella jaetulla rivillä on kiekko, myös silloin kun ketään ei ole paikalla. Kahden kiekon merkki on vilkas, ja yksi kiekko näyttää vain yhden ihmisten tilan (kirjoittaa › viestit › paikalla › kutsu › jaettu). |
| 2 | Toinen ovi | Ihmiset tulevat merkkiin omasta ovestaan renkaan vasemmassa alakulmassa. Aukko = jaettu, ontto piste oven ulkopuolella = kutsu odottaa, sininen piste ovella = paikalla, toinen piste ulkoseinällä = useampi, piste koputtaa = kirjoittaa, tumma piste oven edessä = uusia viestejä. | Kun palkin pitää pysyä rauhallisena ja merkin kieli (rengas = koti, piste = asukas, ovi, koputus) halutaan yhtenäisenä. | Hienovaraisin: tumma "kirje" oven edessä on 20 px:ssä pieni, ja luku puuttuu (montako viestiä, montako paikalla). Kirjoittaminen näkyy vain liikkeenä tai liikkeettä pisteen paikkana. |
| 3 | Kehä | Ihmiset kiertävät merkkiä kehänä renkaan ulkopuolella. Himmeä kehä = jaettu, katkoviiva = kutsu odottaa, yksi sininen kaari kutakin paikalla olevaa kohti, kaaret sykkivät = kirjoittaa, tumma luku kehällä = uusia viestejä. | Kun läsnäolo on tärkein tieto ja ihmisten määrä halutaan nähdä muodosta. | Kehä sulautuu renkaaseen: 20 px:ssä kaksi sisäkkäistä ääriviivaa lukee paksuna renkaana, ja kaarten välit (1, 2, 3 ihmistä) erottuvat heikosti. Viesteille tarvitaan silti kiekko. |

Suositus: **2 Toinen ovi.**

- Se ei tuo merkkiin uutta muotoa vaan uuden oven: ihmiset käyttävät samaa
  kieltä kuin agentti. Asukas koputtaa ovelle, kun on sinun vuorosi;
  ihminen koputtaa omalle ovelleen, kun hän kirjoittaa. Agentin ovi on
  oikealla ylhäällä, ihmisten vasemmalla alhaalla, ja Merkin keltainen
  kiekko pysyy oikeassa alakulmassa, joten mikään ei peitä mitään.
- Palkki pysyy rauhallisena. Useimmilla jaetuilla riveillä ei ole ketään
  paikalla, ja niissä näkyy vain pieni aukko renkaassa. Sininen piste
  ilmestyy vain, kun joku on oikeasti paikalla.
- Workerit (pisteet renkaan sisällä tai luku merkin oikealla) ja lupa
  (oikea alakulma) eivät kilpaile oven kanssa paikasta. Tämä näkyy rivillä
  *Lupa, 2 workeria, kaksi paikalla*.
- Heikkous on uusien viestien merkki. Siksi kysymys 1.

Etusijasääntö suunnassa 2:

1. **Merkki itse** (HabitatMark) kertoo agentin tilan sen omalla
   järjestyksellä (`agentMark`), eikä ovi muuta sitä.
2. **Oikea alakulma** näyttää kysymisen (avain › kysymysmerkki) kuten Merkissä.
3. **Ihmisten ovi** näyttää rinnakkain kaksi asiaa: ovella paikalla oleva
   (koputtaa, jos kirjoittaa) ja oven edessä kirjeen, jos on lukemattomia
   viestejä. Kutsu näkyy vain, kun ketään ei ole paikalla eikä kirjettä ole.
4. **Lihava otsikko** = jotain lukematonta sinulle (kierroksen 1 sääntö).
5. **Työtilarivi**: sininen piste, jos joku on paikalla jossakin työtilan
   aktiivisessa keskustelussa.
6. **Puhelimen valikkomerkki**: ei ihmisiä (kierroksen 1 päätös).

## Mitä näkymä olettaa hostilta

- Moninpelin läsnäolo (ketkä paikalla), kirjoittaminen, lukemattomien
  ihmisviestien määrä ja omistajan lähettämät, vastaamattomat kutsut ovat
  palkin rivimallissa. Ne ovat moninpelin suunnitelmaa, eivät vielä
  snapshotia, kuten kierroksessa 1.
- Työkalun lupa ja agentin kysymys on erotettu toisistaan (kuten kierroksessa 1).

## Kysymykset Jarille

1. Riittääkö suunnassa 2 viestien merkiksi tumma piste oven edessä, vai
   näytetäänkö viestien määrä luvulla (lihavan otsikon lisäksi)? Luku
   tarkoittaisi suunnan 1 kiekkoa tai luvun omaa paikkaa rivillä.
2. Pitääkö useampi paikalla oleva ihminen näkyä merkissä määränä
   (1 tai useampi riittää nyt), vai riittääkö ihmisten valikko?
3. Saako ihmisillä olla oma väri (nyt sininen, työtilan kirjainmerkkien
   sävy)? Tuotannossa tarvitaan silloin oma token, esimerkiksi
   `--ah-people`.

## Päätökset myöhempää tarkistusta varten

- **Ihmisten väri sininen (`--ah-glyph-1`).** Vaihtoehdot: kierroksen 1
  vihreä (`--ah-ok`) tai korostusväri. Syy: vihreä on valmiin merkin väri
  ja korostusväri työskentelevän, joten ihmisen piste katosi niiden
  päälle. Sininen on paletin sävy, jota mikään tila ei käytä.
- **Viestit neutraalin tummina.** Syy: kuten kierroksessa 1. Viesti on
  uutinen sinulle, ei paikalla oleva ihminen.
- **Kirjoittaminen voittaa paikalla olon** (kirjoittava on paikalla), ja
  liikkeettömänä kirjoittava piste seisoo kynnyksen sisäpuolella.
- **Kutsu näkyy vain omistajalle ja vain, kun ketään ei ole paikalla.**
  Syy: kutsun saanut osallistuja näkee lihavan rivin (päätetty aiemmin), ja
  paikalla oleva ihminen on tärkeämpi kuin odottava kutsu.
- **Suunnan 2 ovi on CSS-maski tuotannon merkin päällä**, ei uusi
  merkki. Toteutuksessa ovi kuuluu `HabitatMark`iin omana vaihtoehtonaan.

## Seuraava kierros

Ehdotus: **yhdistä C kierrosten A ja B/D kanssa yhdeksi merkiksi.**
Kierros A suosittaa Ulkokehää: workerit pisteinä merkin ulkopuolella
kaarella, joka alkaa ylhäältä ja kiertää vasemmalle. Se on samassa
tilassa kuin tämän kierroksen ihmiset: suunnan 3 kehä on sama
ulkopuoli, ja suunnan 2 ovi on vasemmassa alakulmassa, johon pitkä
workerkaari ulottuu. Seuraava kierros piirtää valitut yhdessä 20 px ja
40 px koossa, ja siinä ratkaistaan kaksi asiaa: pysähtyykö workerien
kaari ennen ihmisten ovea (vai siirtyykö ovi), ja missä viestien luku
asuu (kysymys 1). Workerien aalto (D) ja prosessit merkissä (B) tulevat
samaan piirrokseen.

# Kierros A: vuoro ja workerien luku samassa merkissä (10.12.)

## Lyhyesti Jarille

*Uusi vastaus*, *Worker odottaa sinua* ja *Luettu, ei vastattu* ovat kaikki
keltaisia, ja tuotannon merkissä niille ja workerien luvulle tulee kolme
ongelmaa. Keltaisen merkin kiertävät pisteet ovat nekin keltaisia
(`currentColor`), joten työskentelevät workerit sulautuvat vuoron väriin ja
sinua odottava keltainen alipiste katoaa keltaiseen renkaaseen. Yli kolmen
workerin luku piirtyy merkin viereen samaan kohtaan, jossa Merkin
avainkiekko on. Lisäksi kapean palkin renkaassa workereita ei näy lainkaan.
Kierros näyttää kolme tapaa jakaa merkki vuoron tilan ja luvun kesken.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-a-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-a-1/offline.html`
  (`node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-a-1`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
  Tarkistettu `check-round.mjs`:llä (52 kuvaa, ei konsolivirheitä).
- Kuvat: `/var/tmp/agent-keep/proto-status-marks-a/check/` (suunnat
  vaaleana ja tummana, 1440 ja 390 px, jokaisen klikkauksen jälkeen) ja
  `/var/tmp/agent-keep/proto-status-marks-a/zoom/` (matriisi, ilta ja kapea
  palkki 2× tarkkuudella).

Sivulla: **matriisi**, jossa jokainen kolmesta tilasta on 0, 1, 3 ja 6
käynnissä olevan workerin kanssa, ilman avainta ja avaimen kanssa, sekä
vertailurivi *Työskentelee*. Jokaisessa solussa on rivikoko 20 px, sama
kaksinkertaisena ja kapean palkin rengas 40 px. Lisäksi Ainon ilta leveänä
työtilariveineen ja kapeana, puhelin valikko auki ja kaikki yhdistelmät
oikeina palkkeina. Tapahtumat: *Käännösten worker pysähtyy* (kolmesta
yksi jää odottamaan sinua, kaksi jatkaa, ja rivi siirtyy Sinun vuorosi
-osioon), *Galleria vastaa* (agentti vastaa kuuden workerin yhä
työskennellessä), *Luet reittikartan vastauksen*, *Alusta*. Kaikki kolme
suuntaa näkyvät oletusnäkymän yläreunassa yhden rivin kuvauksina.

Akseli: **miten vuoron tila ja workerien luku jakavat merkin.** Kaikissa
suunnissa sama: merkin väri ja asukas kertovat vuoron tilan (koputtava =
uusi vastaus, ontto ovella = luettu), avain on oikeassa alakulmassa
(Merkki), ja Worker odottaa sinua -rivillä agentin oma asukas pysyy
kotona, koska ovella on worker eikä agentti.

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Kiertolaiset | Tuotannon kiertävät pisteet, mutta omassa värissään: työskentelevä korostusvärinen, sinua odottava keltainen reunuksella oven puolella. Yli kolme → luku oikeaan yläkulmaan (pois avaimen paikalta). Kapeassa renkaassa samat pisteet helminä renkaan vasemmalla reunalla. | Kun halutaan pienin muutos tuotantoon. | 20 px merkissä pisteet ovat noin 2 px; vihreä piste keltaisen sisällä erottuu heikosti, erityisesti tummassa. Neljästä ylöspäin pisteet vaihtuvat luvuksi, joten sama asia näyttää kahdelta eri merkiltä. |
| 2 | Luku kulmassa | Ei kiertoa. Merkki kertoo vain vuoron tilan; workerit ovat aina luku vasemmassa yläkulmassa, keltainen osa = odottaa sinua, korostusvärinen osa = työskentelee (esim. `1│3`). Ovi (oikea yläkulma) jää näkyviin, avain oikeaan alakulmaan. | Kun luku on tärkeämpi kuin liike, ja kun workereita voi olla paljon. | Merkkiin tulee teksti, joka on 20 px koossa 9 px numero. Kaksi kulmaa täynnä, ja luku muistuttaa osion lukua (*Sinun vuorosi 5*), vaikka tarkoittaa eri asiaa. |
| 3 | Ulkokehä | Workerit pisteinä merkin ulkopuolella kaarella, joka alkaa ylhäältä ja kiertää vasemmalle eikä koskaan ulotu avaimen kulmaan; kahdeksaan asti jokainen erikseen. Sinua odottava on isompi keltainen piste erillään oven kohdalla. Kapeassa palkissa sama kaari renkaan ympärillä. | Kun merkin sisäosa varataan vuorolle ja määrän pitää näkyä yhdellä silmäyksellä ilman numeroa. | Merkki vie rivissä pari pikseliä enemmän tilaa vasemmalle. Yli kahdeksan tarvitsee oman muotonsa (kierros D). |

Suositus: **3 Ulkokehä.**

- Vuoro ja luku eivät jaa samaa pintaa: sisäosa (väri, asukas, ovi) on
  vuoron, ulkokehä workerien. Siksi Uusi vastaus ja Luettu näyttävät
  samalta 0, 1, 3 ja 6 workerin kanssa, ja sinua odottava worker erottuu
  keltaisena muusta kehästä, kun suunnassa 1 se katoaa keltaiseen
  renkaaseen.
- Sama merkki pysyy samana yhdestä kuuteen: ei vaihtoa pisteistä luvuksi
  kesken (1), eikä numeroa, joka sekoittuu osion lukuun (2). Kaari kasvaa
  vain pituuttaan, joten lisäys on additiivinen, ja kierros D voi jatkaa
  siitä aallolla yli 6–7 workerin.
- Kaari kiertää yläkautta vasemmalle, joten oikea alakulma jää aina
  avaimelle, ja kapea rengas saa workerit ensimmäistä kertaa näkyviin
  samalla säännöllä.

## Mitä näkymä olettaa hostilta

Ei mitään uutta. Snapshotissa ovat jo `spinoffs_working` ja `spinoffs_idle`
(`spinoffCounts`), joista kaikki kolme suuntaa piirtyvät. Ero tuotantoon on
vain `agentMark`-järjestyksessä (alla päätöksissä).

## Kysymykset Jarille

1. Kumpi: ulkokehä (3) vai luku kulmassa (2)? Suositus on 3. Suunta 1 on
   mukana tuotannon vertailukohtana.
2. Kuuluuko Worker odottaa sinua -rivi Sinun vuorosi -osioon silloinkin,
   kun saman agentin muut workerit vielä työskentelevät? Kierros sanoo
   kyllä; tuotanto antaa työskentelyn voittaa, ja rivi jää Käynnissä
   -osioon, vaikka worker odottaa sinua.
3. Riittääkö, että Worker odottaa sinua eroaa Uudesta vastauksesta
   asukkaalla, joka ei koputa (worker on ovella, agentti ei), vai pitääkö
   eron näkyä myös sanoin rivin kuvauksen ulkopuolella?

## Päätökset myöhempää tarkistusta varten

- **Worker odottaa sinua voittaa työskentelevät workerit.** Rivi on sinun
  vuorosi, ja sen merkki on keltainen, vaikka muita workereita on
  käynnissä (luku näkyy silti). Vaihtoehto: tuotannon järjestys
  (`agentMark`: `spinoffWorking` ennen `spinoffIdle`), jossa rivi näyttää
  työskentelevältä. Syy: worker odottaa ihmistä eikä etene ennen sitä, ja
  juuri silloin ihmisen pitää huomata se.
- **Worker odottaa sinua: agentin asukas pysyy kotona.** Rengas on
  keltainen, mutta asukas ei koputa eikä tule ovelle (ei myöskään
  liikkeettömänä). Vaihtoehto: tuotannon koputtava asukas, jolloin rivi
  näyttää samalta kuin Uusi vastaus. Syy: ovella on worker, ei agentti, ja
  kolmesta keltaisesta tilasta jokainen saa oman muotonsa.
- **Työskentelevän workerin väri on korostusväri, ei merkin väri.**
  Vaihtoehto: `currentColor` kuten tuotannossa. Syy: keltaisessa merkissä
  keltaiset workerit näyttäisivät sinua odottavilta.
- **Työtilarivi ei näytä workerien lukua.** Se kertoo edelleen vain,
  odottaako jokin (luku sisältää sinua odottavan workerin) vai
  työskenteleekö jokin. Syy: työtilarivi vastaa kysymykseen "missä
  tapahtuu", ja luku kuuluu keskusteluriville.
- **Puhelimen valikkomerkki ennallaan** (Sinun vuorosi -luku ja avain);
  sinua odottava worker sisältyy lukuun.
- **Avain uuden tai luetun vastauksen rivillä tarkoittaa osallistujan
  pyyntöä.** Työkalun lupa ja agentin kysymys ovat itse kysymistiloja,
  jolloin merkki on kysyvä eikä vastaustila (tuotannon `agentMark`).
  Matriisin avainrivit näyttävät siksi moninpelin pyynnön, joka voi tulla
  mille tahansa riville.

## Seuraava kierros

Ehdotus: **yhdistä valittu suunta kierroksiin B ja D.** Jos ulkokehä
valitaan, B (prosessit merkissä) ja D (paljon workereita, aalto yli 6–7)
rakentuvat suoraan sen päälle: kehä on se paikka, johon prosessit ja
lisää workereita lisätään, ja sisäosa jää vuorolle. Kierros A:n matriisi
kannattaa pitää mukana sellaisenaan, jotta näkyy, ettei B tai D riko
kolmea keltaista tilaa. Jos valitaan luku kulmassa, B ja D tarvitsevat
oman paikkansa luvun rinnalla, ja se kannattaa ratkaista ennen niitä.


# Kierros 1: keskustelujen ja agenttien tilamerkit yhtenä joukkona (10.12.)

## Lyhyesti Jarille

Kaikki tilat, joissa keskustelurivi voi olla, yhdessä näkymässä: vasemmalla
jokainen tila omana rivinään (rivin nimi on tila), oikealla Ainon
tavallinen ilta, jossa tilat yhdistyvät (työskentelee ja joku paikalla,
lupa odottaa ja jaettu, kysymys, uudet viestit ihmisiltä hiljaisissa).
Merkin keltainen kulmakiekko ja lihava otsikko ovat mukana kaikissa
suunnissa sellaisinaan. Suunnat vertaavat, miten muut lisämerkit,
käytännössä moninpelin ihmiset, asettuvat sen rinnalle.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-status-marks/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
- Kuvat: `/var/tmp/agent-keep/proto-status-marks/check/` (kaikki suunnat
  vaaleana ja tummana, 1440 ja 390 px, jokaisen klikkauksen jälkeen).

Sivulla rinnakkain: kaikki tilat leveänä ja kapeana palkkina, ilta leveänä
(työtilarivit mukana) ja kapeana sekä puhelin valikko auki. Yläpalkin
tapahtumat: *Eero alkaa kirjoittaa*, *Galleria kysyy lupaa* (työskentelevä,
jaettu rivi, jossa Eero on paikalla, siirtyy Sinun vuorosi -osioon),
*Ville kirjoittaa retkelle*, *Alusta*. Jokaisen suunnan alla on selite.

Akseli: **miten lisämerkit jakavat tilan, kun useampi on voimassa.**

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Yksi kulma | Merkin kulmassa yksi kiekko, tärkein voittaa: avain › kysymys › kirjoittaa (vihreä …) › uudet viestit ihmisiltä (luku) › joku paikalla (vihreä piste). Ihmiskuvake otsikon edessä kertoo vain, että keskustelu on jaettu. | Kun palkin pitää pysyä rauhallisena ja yksi asia kerrallaan riittää. | Lupaa odottava rivi kätkee sen, että Ville on paikalla tai että hän kirjoitti; vihreä piste vihreän työmerkin kulmassa erottuu heikosti. |
| 2 | Kaksi paikkaa | Kaksi paikkaa, jotka eivät kilpaile: kulma = odottaako agentti sinua (avain, kysymys); otsikon edessä ihmiskuvake = ihmiset (vihreä piste paikalla, luku uusista viesteistä, vihreä … kirjoittaa). Kapeassa palkissa kysyminen alakulmassa, ihmiset yläkulmassa. | Kun ”pitääkö minun toimia” ja ”kuka on täällä” ovat eri kysymyksiä, kuten moninpelissä ovat. | Kaksi katsottavaa paikkaa riviä kohti; kapeassa renkaassa on nyt kolme pientä asiaa (tuotannon oma piste mukaan lukien). |
| 3 | Perheet | Kaikki voimassa olevat lisämerkit samanlaisina kiekkoina pinona kulmassa; väri kertoo perheen (keltainen = sinun siirtosi, vihreä = ihmiset paikalla, neutraali tumma = uudet viestit ihmisiltä). | Kun halutaan yksi opittava sääntö, joka kestää uudet tilat. | Kolmen kiekon pino ei mahdu 20 px merkin kulmaan: se valuu otsikkoa kohti ja kapeassa palkissa kirjainten päälle. |

Suositus: **2 Kaksi paikkaa.**

- Se vastaa kahteen eri kysymykseen kahdessa paikassa. Kulma on jo
  valittu agentin kysymiselle (Merkki), ja ihmiskuvake on jo valittu
  moninpelin merkiksi (palkin kierros 2, A: kuvake ja luku). Suunta 2 vain
  antaa ihmiskuvakkeelle ihmisten tilat (Merkki-sirun vihreä piste), joten
  mitään uutta paikkaa ei synny.
- Mikään ei kätke mitään: lupaa odottava jaettu rivi näyttää samaan aikaan
  avaimen ja sen, että Ville on paikalla. Suunnassa 1 jompikumpi katoaa
  juuri silloin, kun omistajan pitäisi tietää, odottaako joku häntä.
- Vihreä piste ihmiskuvakkeessa on sama kuin ihmisten sirussa kentän
  yllä, joten palkin ja keskustelun merkit ovat yhtä ja samaa kieltä.

Etusijasääntö suunnassa 2, kun useampi tila on voimassa:

1. **Rivin merkki** (tuotannon HabitatMark) kertoo aina agentin oman tilan
   ja sen omalla järjestyksellä (`agentMark`): epäonnistui › kysyy tai uusi
   vastaus › luettu › työskentelee › odottaa taustatyötä › workerit › valmis.
   Lisämerkit eivät muuta sitä.
2. **Kulma** näyttää yhden: avain (työkalun lupa tai osallistujan pyyntö) ›
   kysymysmerkki. Kumpikin on keltainen, koska se on sinun siirtosi. Jos
   keskustelu odottaa sekä lupaa että vastausta kysymykseen, avain voittaa,
   koska agentti ei pääse eteenpäin ennen sitä.
3. **Ihmiskuvake** näyttää: kirjoittaa (vihreä … kuvakkeen paikalla) ›
   paikalla (vihreä piste kuvakkeen kulmassa); luku uusista viesteistä
   näkyy niiden rinnalla, ei niiden sijasta.
4. **Lihava otsikko** = jotain lukematonta sinulle (uusi vastaus, kysyminen,
   avaamaton kutsu, lukematon vastaus hiljaisissa, uusi viesti toiselta
   ihmiseltä). Luettu vastaus ei ole lihava.
5. **Työtilarivi**: avain luvun perässä, jos jokin työtilan keskustelu
   kysyy; ihmiskuvake vihreällä pisteellä, jos joku on paikalla jossakin
   työtilan aktiivisessa keskustelussa.
6. **Puhelimen valikkomerkki**: Sinun vuorosi -luku ja avain, jos jokin
   kysyy (Merkki sellaisenaan). Ihmisten läsnäolo ei ole syy avata
   valikkoa, joten se ei näy merkissä.

## Tilaluettelo

Lähteet: `web/src/app/railNow.ts` (osio ja tila), `web/src/components/markState.ts`
(`agentMark`, `markDrifts`), `web/src/components/Navigation.tsx`
(`AgentNavItem`, `NowDot`, `ballOf`, työtilarivin vihje), `web/src/text/status.ts`
(sanat) sekä moninpelin päätetyt suunnitelmat (`multiplayer-conversations-in-rail`
kierros 2 A, `proto-multiplayer-views` ihmisten siru Merkki, Kentässä, vaihe 8
Palkissa). Moninpelin tilat eivät ole vielä tuotannon palkissa; ne ovat
sovittuja suunnitelmia.

| Tila | Mistä se tulee | Osio | Merkki nyt | Voi yhdistyä |
| --- | --- | --- | --- | --- |
| Työskentelee | `activity === "working"` (ajossa oleva vuoro) | Käynnissä | liikkuva rengas | workerit, taustaprosessi, palvelu, jaettu, joku paikalla, kirjoittaa, uudet viestit, komento kesken |
| Odottaa omaa prosessiaan | `waiting_background`, `waiting_on` (prosessi tai worker, jota agentti odottaa) | Käynnissä | taustatyön rengas | workerit, jaettu, paikalla |
| Workerit työskentelevät vuoron jälkeen | `spinoffs_working > 0` | Käynnissä | työmerkki ja alipisteet | mikä tahansa agentin tila; workerit eivät pyyhi kaatumista |
| Palvelu jäi käyntiin | `non_waking_processes`, `backgroundServices` → `backgroundRunning` | pysyy omassa osiossaan | ovi ajelehtii (`markDrifts`) | valmis, luettu, uusi vastaus |
| Odottaa vain herätystä | `wakes[0]` ilman muuta elävää työtä | Hiljaiset (`wake-only-goes-quiet`; tänään vielä Käynnissä) | valmis; ajan paikalla kello ja kellonaika | jaettu; agentin oma `section update` ja Nosta voittavat |
| Uusi vastaus | `attention === "new"` | Sinun vuorosi | koputtava keltainen | jaettu, paikalla, uudet viestit, palvelu |
| Luettu, ei vastattu | `attention === "seen"` ja vastaus yhä olemassa | Sinun vuorosi | luettu (keltainen, rauhallinen) | jaettu, uudet viestit |
| Nostit itse | `turn_mark.state === "raised"` | Sinun vuorosi, kärkeen | agentin oma tila (nosto ei muuta merkkiä) | mikä tahansa |
| Uusi keskustelu, ei kirjoitettu | `history === "missing"`, ei vastausta | Sinun vuorosi | valmis | ei muuta |
| Agentti kysyy | `pending_question` ja Pi elossa | Sinun vuorosi | keltainen + **kysymysmerkki** (Merkki) | jaettu, paikalla, workerit |
| Työkalun lupa | tänään sama `pending_question`; erillinen laji tarvitaan | Sinun vuorosi | keltainen + **avain** | jaettu, paikalla, kirjoittaa |
| Osallistujan pyyntö odottaa omistajaa (omistaja) | moninpelin odottava pyyntö (Kentässä) | Sinun vuorosi | keltainen + **avain** | aina jaettu; pyytäjä yleensä paikalla |
| Pyyntösi odottaa omistajaa (osallistuja) | sama pyyntö toiselta puolelta | Käynnissä | taustatyön rengas | jaettu, omistaja paikalla tai ei |
| Omistaja päätti pyyntösi (osallistuja) | päätös + agentin vastaus | Sinun vuorosi | uusi vastaus | jaettu |
| Worker odottaa sinua | `spinoffs_idle > 0`, ei työskentelevää | Sinun vuorosi | keltainen + keltainen alipiste | jaettu |
| Worker epäonnistui | `failure === "worker_failed"` | Sinun vuorosi | punainen | jaettu |
| Pi kaatui | `rest.cause === "crash"` | Käynnissä | punainen | jaettu, workerit |
| Työ katkesi kesken | `interrupted_turn`, lepo ei henkilön | Käynnissä | punainen | jaettu |
| Vuoro päättyi virheeseen | `failure === "turn_error"` | Hiljaiset | punainen | jaettu, palvelu |
| Pysäytit itse | `rest.cause === "person"` | Hiljaiset | valmis | jaettu |
| Valmis, odottaa viestiä | ei mitään yllä olevista | Hiljaiset | valmis (vihreä) | jaettu, uudet viestit, palvelu |
| Lukematon vastaus hiljaisissa | agentin `section: quiet` -valinta pitää vastauksen pois Sinun vuorosi -osiosta | Hiljaiset | valmis; **tänään ei mitään lukematonta kertovaa** | jaettu |
| Komento kesken | `pendingLabel` (esim. Suljetaan…) | ennallaan | himmennetty | mikä tahansa |
| Yhteys poikki | `phase === "stale"` | ennallaan (viimeinen havainto) | tuntematon, katkoviiva | kaikki |
| Historia ei luettavissa | `historyLabel` | ennallaan | vain sanoin kuvauksessa | kaikki |
| Worktree / yhdistetty | `worktree` | ennallaan | vain sanoin kuvauksessa | kaikki |
| Selain työskentelee keskustelulle | `BrowserRowMarks` | ennallaan | selaimen merkki ajan paikalla | kaikki |
| Arkistoitu | `archive === "archived"` | ei palkissa (Arkisto-näkymä) | — | — |
| Jaettu (moninpeli) | moninpelikeskustelu | ennallaan | ihmiskuvake otsikon edessä (A) | kaikki |
| Joku muu paikalla | läsnäolo (Merkki-sirun vihreä piste) | ennallaan | uusi: ks. suunnat | kaikki |
| Joku kirjoittaa | läsnäolo (Palkissa: kirjoittajan nimi sirurivillä) | ennallaan | uusi: ks. suunnat | kaikki |
| Kutsuttu, ei liittynyt (osallistuja) | avaamaton kutsu | Sinun vuorosi | lihava rivi, ei omaa merkkiä (A) | — |
| Kutsuttu, ei liittynyt (omistaja) | kutsu lähetetty | ennallaan | vain ihmisten valikossa (katkoviivakasvo) | kaikki |
| Uusi viesti toiselta ihmiseltä | moninpelin lukematon viesti | ei siirrä osiota | luku (A) | kaikki |

Mikä voi esiintyä yhtä aikaa: agentin oma tila on aina yksi (merkin
järjestys yllä). Sen rinnalla voi olla yksi kysymisen laji (lupa, pyyntö,
kysymys), palvelu taustalla, workerien alipisteet, ja moninpelissä
jaettu + läsnäolo tai kirjoittaminen + lukemattomien luku. Yhdistelmät,
jotka eivät voi esiintyä: kysyminen ja virhe (kysyminen vaatii elävän
Pin), kysyminen ja Hiljaiset, herätys ja työskentely (herätys ilman
elävää työtä).

## Mitä näkymä olettaa hostilta

- Työkalun lupa ja agentin kysymys erotetaan toisistaan. Tänään molemmat
  saapuvat palkkiin samana `pending_question`-tietona, joten avain vs.
  kysymysmerkki vaatii hostilta kysymyksen lajin.
- Moninpelin läsnäolo (paikalla, kirjoittaa) ja lukemattomien viestien
  luku ovat palkin rivimallissa. Ne ovat vaiheen 8 suunnitelmaa, eivät vielä
  snapshotia.
- Lukematon vastaus hiljaisissa: rivimalli tietää, onko agentin hiljaisiin
  jättämä vastaus luettu (`attention` on olemassa, mutta `railNow` ei
  vie sitä riville, kun agentti on pitänyt vastauksen poissa).

## Kysymykset Jarille

1. Kumpi: kaksi paikkaa (2) vai yksi kulma etusijalla (1)? Suositus on 2.
2. Pitääkö lukemattoman vastauksen hiljaisissa näkyä muuten kuin lihavana
   otsikkona? Tänään se ei näy mitenkään; kierros näyttää lihavan otsikon.
3. Näytetäänkö kirjoittaminen palkissa lainkaan, vai riittääkö läsnäolo
   (vihreä piste) ja kirjoittaja vain sirurivillä, kuten vaiheessa 8?
   Kirjoittaminen on lyhytikäinen ja liikkuva merkki joka rivillä voi olla
   levoton.

## Päätökset myöhempää tarkistusta varten

- **Lihava otsikko yleissäännöksi = jotain lukematonta sinulle.** Merkki
  lihavoi kysyvät rivit; kierros laajentaa sen uuteen vastaukseen,
  avaamattomaan kutsuun, lukemattomaan hiljaisissa ja uuteen viestiin
  ihmiseltä. Vaihtoehto: lihavoida vain kysyminen. Syy: yksi sääntö, ja
  kutsu oli jo päätetty lihavaksi riviksi.
- **Uusien viestien luku neutraalin tummana, ei korostusvärisenä.** Tämän
  paletin korostusväri on vihreä, ja se luettiin läsnäoloksi. Vaihtoehto:
  korostusväri kuten osion luku. Syy: vihreä on varattu ihmisten
  läsnäololle.
- **Läsnäolo vain aktiivisissa osioissa työtilarivillä.** Hiljaisten
  keskustelujen läsnäolo ei sytytä työtilan pistettä. Syy: työtilarivi
  kertoo, missä tapahtuu nyt.
- **Puhelimen valikkomerkki ei näytä läsnäoloa.** Syy: merkki kertoo,
  odottaako jokin sinua; ihmisten läsnäolo ei vaadi toimia.
- **Avain voittaa kysymyksen samassa kulmassa.** Syy: lupa estää agentin
  etenemisen, kysymykseen voi vastata myöhemmin. Käytännössä Pi kysyy
  yhtä kerrallaan.
- **Kirjoittaa korvaa paikalla-pisteen** (kirjoittava on paikalla).
- **Kapeassa palkissa ihmiset vasempaan yläkulmaan.** Oikeassa yläkulmassa
  on tuotannon renkaan oma piste.

## Seuraava kierros

Ehdotus: **riffaa valittu suunta tilasiirtymiin.** Sama luettelo, mutta
nyt liikkeessä: mitä rivi tekee, kun tila vaihtuu (lupa saapuu
työskentelevään jaettuun riviin, päätös vie sen takaisin Käynnissä-osioon,
joku liittyy tai lähtee, kirjoittaminen alkaa ja loppuu), kolmella
siirtymätavalla (heti, lyhyt korostus, rivin siirtyminen näkyvästi).
Tämä yhdistyy olemassa olevaan `rail-state-change-visual`-työhön. Jos
kirjoittaminen jätetään palkista pois (kysymys 3), kierros pienenee
läsnäoloon ja kysymiseen.
