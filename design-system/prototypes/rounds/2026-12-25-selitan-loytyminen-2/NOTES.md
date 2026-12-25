# Selitän löytyminen 2: miltä se tuntuu

Kierros 1 valitsi suunnan *Ihmetellessä*: tavallinen vihje jatkuu selitykseksi.
Tämän kierroksen akseli on **mikä tuo selityksen esiin: odottaminen, pyyntö
vai se, että on jo kyselemässä**. Suunnat eroavat ajoissa ja liikkeessä, joten
ne pitää kokeilla kädellä. Sivun oikeassa laidassa ovat ajat säätiminä, valmiit
arvot painikkeina, juuri mitattu viive ja arvot tekstinä kopioitavaksi.
Kapealla näytöllä ne avaa *Ajat*.

## Suunnat

| | 1 Kasvaa | 2 Pyydettäessä | 3 Lämpenee |
| --- | --- | --- | --- |
| Nimi | 250 ms (kuten nyt) | 100 ms, mukana `?` | 250 ms |
| Selitys | 1100 ms kohtaan tulosta | vasta `?`:stä | 1300 ms, sen jälkeen naapurit 60 ms |
| Pysyy, kun osoitin lähtee | 300 ms | 400 ms | 300 ms |
| Lämmin | ei | ei | 700 ms laatikon sulkeuduttua |
| Kasvu nimestä selitykseksi | 180 ms | 160 ms | 120 ms, lämpimänä ei liikettä |
| Pitkä painallus | nimi 500 ms, selitys 850 ms | selitys 500 ms | selitys 500 ms, sormi liukuu naapuriin |

**1 Kasvaa.** Nimi ei liiku, vaan laatikko kasvaa sen ympärille. Ikkunan
oikeassa reunassa se kasvaa vasemmalle, ja nimi pysyy silloinkin paikallaan.
Vain ylöspäin aukeavassa laatikossa (viestikentän painikkeet) nimi nousee
laatikon mukana.
Maksaa: jokaisesta kohdasta odotetaan sama sekunti, vaikka kyselisi viittä
peräkkäin. Se voi myös tulla, kun käsi vain lepää.

**2 Pyydettäessä.** Mitään ei tule pyytämättä. `?` on painike laatikossa ja
näppäin. Jos kohdan nimi lukee jo näytöllä, tulee 600 ms:n päästä pelkkä `?`.
Maksaa: ihmisen pitää huomata `?` ja viedä osoitin siihen. `?` on aina
mukana, joten jokainen vihje on vähän raskaampi. **Näppäin ei toimi
silloin, kun kirjoitusosoitin on viestikentässä**, ja siellä se keskustelussa
yleensä on: `?` kirjoittuu viestiin.

**3 Lämpenee (suositus).** Ensimmäinen selitys tulee hitaammin kuin 1:ssä,
joten vahinkoja on vähemmän. Sen jälkeen naapurit vastaavat heti, myös tutut.
Maksaa: kun yksi selitys on tullut vahingossa, seuraavatkin aukeavat, kunnes
osoitin on ollut 0,7 sekuntia poissa. Vaatii yhteisen muistin
lämpimyydestä; nimille React Aria pitää sellaista jo.

## Yhteiset säännöt

- **Mistä aika alkaa.** Kohtaan tulosta, vain osoittimen liikkeestä. Osoittimen
  alle vierinyt tai ilmestynyt kohta ei ala selittää. Selitys ei tule kesken
  liikkeen: osoittimen pitää olla ollut paikallaan 150 ms.
- **Laatikkoon pääsee.** Kun osoitin lähestyy laatikkoa, mikään ei sulkeudu, ja
  matkalla oleva toinen painike odottaa 120 ms. Laatikossa voi olla niin kauan
  kuin haluaa.
- **Kohdasta toiseen.** Uuden kohdan nimi korvaa edellisen heti (nimet ovat
  lämpimiä 500 ms, kuten nyt). Vanha laatikko ei jää: 100 ms.
- **Sulkee:** lähtö; Esc, joka menee silti perille myös sivulle; painallus;
  sen alueen vieritys, jossa kohta on (agentin vastauksen valuminen ei sulje
  yläpalkin selitystä); kirjoittaminen. Escin, painalluksen ja kirjoittamisen
  jälkeen kohta on hiljaa, kunnes osoitin käy muualla.
- **Painallus tekee aina heti painikkeen oman asian**, myös laatikon ollessa auki.
- **Näppäimistö.** Kohdistus näyttää nimen heti, kuten nyt, ja selitys tulee
  samalla viiveellä kuin osoittimella. Kohdistus ei siirry laatikkoon. `?`
  tekee saman kuin laatikon painike: 2:ssa ensin selitys, sitten selitystila.
  Kun kirjoitetaan, laatikko ei näytä `?`-näppäintä.
- **Vähennetty liike.** Kasvu ja häivytys jäävät pois; viiveet eivät muutu.
- **Tekstikentät eivät selitä itseään.** Osoitin lepää niiden päällä koko päivän.
- **Hiljenee kohdassa,** kun sen selitys on luettu kahdesti (vähintään sekunti
  auki) tai painiketta on painettu kolmesti: joka käyttää sitä, tuntee sen.
  Nimi näkyy yhä.
- **Hiljenee kokonaan,** kun viisi pyytämättä tullutta selitystä peräkkäin on
  ohitettu alle 0,7 sekunnissa. `?`, pitkä painallus ja Selitä toimivat yhä.
  *Selitä muutkin kohdat* jää pois, kun selitystilaa on käytetty kolmesti,
  paitsi pyydetystä selityksestä. Suunnassa 2 hiljenemistä ei tarvita.

## Puhelin

- Pitkä painallus on pyyntö, joten se vastaa aina eikä hiljene.
- Sormen ollessa alhaalla laatikko on kohdan yläpuolella, sormen peittämättä,
  eikä siinä ole painikkeita. Kun sormi nousee, laatikko jää paikalleen, ja
  siihen tulevat *Selitä muutkin kohdat* ja *Sulje*. Painike ei tee omaansa.
- Yli 10 pikselin liike ennen aukeamista on vieritystä. Napautus muualle sulkee
  ja tekee heti sen, mitä siellä on.
- Linkkien, viestien ja kentän pitkä painallus on puhelimen oma (avaa uuteen
  välilehteen, valitse teksti), eikä siihen kosketa. Tuotannossa ei ole nyt omaa
  pitkää painallusta. Siksi sivupalkin linkit eivät selity näin; niille
  on tilivalikon *Selitä tämä näkymä*. Valikon rivi *Mitä nämä tekevät?* on
  kierroksesta 1.
- Kokeiltu vain emuloidulla kosketuksella. iPhone ja Android pitää kokeilla.

## Askel selitystilaan

Muu näyttö himmenee 200 ms:ssa kohdan ympäriltä, palkki tulee ylös, ja laatikon
tilalle tulee saman kohdan täysi kortti. Palkki työntää sivua alaspäin; laatikko
kulkee kohtansa mukana siihen asti. Kortti ei vaihdu ennen kuin osoitin on
liikkunut 32 pikseliä, koska osoitin on askeleen hetkellä laatikon päällä.

Pois pääsee Escillä, Lopeta-painikkeella ja `?`:llä, kun ei kirjoiteta. Keskeneräinen viesti ja
kirjoituskohta säilyvät, eikä kohdistus lähde kentästä missään vaiheessa. Avoin
valikko pysyy auki, ja sen rivejäkin voi kysyä; Esc sulkee silloin ensin valikon.

Tuotannossa tarvitaan kaksi pientä muutosta: tilan pitää voida alkaa
annetusta kohdasta (`start(kohta)`), ja se saa ohittaa ensimmäiset pikselit.
Prototyyppi jäljittelee molempia omalla koodillaan.

## Agentilta kysyminen

Agentti vastaa sanoilla, ja vastauksessa on rivi **Oma selain · Sivupalkissa ·
Näytä**. Rivi jää keskusteluun ja toimii myöhemmin. Lisäksi kohta aukeaa itse,
jos ihminen selvästi yhä odottaa:

- viesti lähti tästä välilehdestä ja keskustelu on yhä näkyvissä
- mitään ei ole painettu, kirjoitettu eikä vieritetty lähetyksen jälkeen
- kohta on näkyvissä nyt, eikä sitä varten tarvitse vaihtaa sivua tai avata
  valikkoa tai puhelimen sivupalkkia
- kohtia on vain yksi.

Vastaus on ehtinyt näkyä 0,7 sekuntia ennen aukeamista.

| Tapaus | Mitä tapahtuu |
| --- | --- |
| Kohta on näytöllä | Selitystila aukeaa siihen, ja rivi jää: *Näytä uudelleen* |
| "Näytä selitykset" | Selitystila aukeaa koko näkymään |
| Kohta on toisella sivulla | Vain rivi: *Avaa sivu ja näytä*. Sivu ei vaihdu itsestään |
| Ihminen on muualla tai lukee puhelimella | Vain rivi. Puhelimessa *Näytä* avaa sivupalkin tai ⋯-valikon ja kohdan |
| Agentti ei ole varma | Se kysyy, kumpaa tarkoitit, ja antaa rivin molemmista |
| Kohtaa ei enää ole | *Kohta ei ole nyt näkyvissä*; sanallinen vastaus jää |

*Vain nappi* sivun yläosassa näyttää saman ilman itsestään aukeamista.

### Pienin lisäys

1. **Yksi komento agentille**, esimerkiksi
   `open-habitat agent screen show explain:B07`. Kohta on
   suljetun luettelon osoite. Selitettävillä kohdilla on jo tunnukset
   (`explainParts.ts`), ja agentti saa ne taidon viiteaineistossa. Pelkkä
   `explain` on koko näkymä.
2. **Yksi merkintä keskustelun omaan historiaan**, samaan tapaan kuin
   agentin tarjoamasta tiedostosta. Uutta tallennuspaikkaa ei tule.
3. **Rivi vastauksessa ja ehto selaimessa.** Selain tietää itse, lähtikö viesti
   siitä ja onko ihminen koskenut mihinkään. Palvelin ei saa tietää, mitä
   näytöllä on, eikä agentille kerrota, aukesiko kohta. Siksi agentti ei saa
   väittää avanneensa mitään; rivi sen kertoo.
4. **Kappale käyttöliittymätaitoon:** milloin näytetään, milloin kysytään
   kumpaa tarkoitettiin. Taito sanoo nyt, ettei agentti näe eikä paina
   ihmisen näytöllä mitään, ja se pitää yhä paikkansa: komento osoittaa,
   se ei paina.

Raja: komento avaa vain luettelon paikkoja, ei koskaan paina, lähetä tai muuta
mitään, ja aukeaa itse vain ihmisen omaan viestiin vastattaessa. Ajastettu ajo
tai toinen agentti saa vain rivin.

**Yhteinen palvelinselaimen kanssa.** "Avaa selain näkyviin" on sama komento
toisella osoitteella, esimerkiksi `screen show browser`: sama merkintä, sama rivi
ja samat ehdot. Ero on, että paneeli avautuu keskustelun viereen eikä
ihminen menetä paikkaansa, joten näkyvyysehtoa ei tarvita. Osoite
`explain:B07` kertoo painikkeesta, `browser` avaa selaimen.

## Suositus

**3 Lämpenee**, ja siihen 2:n `?` näppäimenä, kuten prototyypissä jo on.
Ihmettelevä kysyy harvoin vain yhtä kohtaa: outo kuvake on yleensä outojen
vieressä. Tavallisena päivänä 3 on yhtä hiljainen kuin 1, koska ensimmäinen
selitys vaatii pidemmän pysähdyksen. Jos naapurien heti aukeavat laatikot
tuntuvat levottomilta, 1 on sama ilman niitä.

Agentille kysymiseen suosittelen sekä riviä että itsestään aukeamista yllä
olevin ehdoin.

## Ratkaistavaksi

1. Mikä suunta ja millä ajoilla? *Kopioi arvot* antaa ne tekstinä.
2. Saavatko selitykset hiljentyä kokonaan viiden ohituksen jälkeen, vai riittääkö
   hiljeneminen kohta kerrallaan?
3. Saako agentti avata kohdan itse, kun ihminen juuri kysyi, vai aina vain
   rivi? Tämä on uusi valta agentille, joten se on arkkitehtuuripäätös
   ja koskee myös palvelinselainta.
4. Tarvitaanko näppäin, joka toimii myös viestikentässä? `?` ei toimi siellä.

## Mitä on mitattu

Osoitinta liikuttava skripti kirjasi hiekkalaatikkokehyksessä, milloin mikäkin
tuli näkyviin. Viiveet pitivät 10–40 ms:n tarkkuudella: 1 nimi 271 ja
selitys 1122 ms, 2 nimi 139 ms, 3 nimi 291, selitys 1335 ja lämmin naapuri
91 ms. Kuormitetulla koneella 3:n ensimmäinen nimi ja selitys tulivat
kerran 0,1–0,2 sekuntia myöhemmin. Nopea kulku yhdentoista kohdan yli ei tuonut
yhtään selitystä missään suunnassa.

## Mitä sivussa on tuotantoa ja mitä ei

Selitystila, kortit, sivupalkki, yläpalkki, keskustelu, kenttä ja valikot ovat
tuotannon komponentteja. Etusivu ja työtilan sivu on yksinkertaistettu, ja
agentin vastaukset ovat valmiita. Tilivalikko on piirretty tuotannon `Menu`lla
samasta syystä kuin kierroksessa 1. Muisti nollautuu, kun hetki tai suunta
vaihtuu tai painat *Alusta*. *Kysyn agentilta* -hetken keskustelu säilyy, kun
vaihdat tietokoneen puhelimeksi, jotta vastauksen voi lukea siellä.

`times.ts` sisältää ajat, `memory.ts` hiljenemisen, `wonder.tsx` laatikon ja
askeleen, `stage.ts` ikkunan (kierroksesta 1).

## Rakentaminen

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-25-selitan-loytyminen-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-25-selitan-loytyminen-2 --out <kuvahakemisto>
```

`?v=1|2|3` ja `?theme=dark` valitsevat alkutilan.
