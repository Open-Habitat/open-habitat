# Selitän löytyminen 3: agentin avaama selitys pysyy

Kierros 2 valitsi suunnan *Kasvaa* ehdotetuilla ajoilla: nimi 250 ms, selitys
1100 ms. Se on tässä sellaisenaan kaikissa suunnissa. Kierroksessa 2 agentin
avaama kortti seurasi osoitinta ja vaihtui 32 pikselin päässä, eli heti kun
käsi lähti viestikentältä.

Hiirellä haettu selitys kuuluu hiirelle. Sanoilla pyydetty kuuluu kohdalleen.
Tämän kierroksen akseli on **mikä agentin avaaman selityksen pitää ja mikä sen
päästää**.

## Suunnat

| | 1 Kiinnitetty | 2 Osoitus | 3 Lukittu tila |
| --- | --- | --- | --- |
| Missä selitys on | laatikossa kohdan vieressä | agentin vastauksessa | selitystilan kortissa |
| Mitä näytöllä näkyy | kehys, laatikko ja viiva niiden välissä | kehys; viiva vastauksesta kohtaan 2 s | muu näyttö himmenee |
| Muut kohdat | vastaavat hiireen kuten aina | vastaavat hiireen kuten aina | eivät vastaa; painallus kysyy |
| Milloin sopii | luetaan ja kokeillaan samalla | haluttiin tietää, missä se on | halutaan kysellä lisää |
| Maksaa | laatikko, jota ei itse avattu, on suljettava | selitys ja kohta ovat eri paikoissa | keskeyttää muun, myös kirjoittamisen |

**1 Kiinnitetty.** Kasvun laatikko, mutta kehys on kohdan ympärillä, reuna on
samaa väriä ja kulmassa on rasti. Hiirellä haetussa ei ole näistä mitään.
Laatikko menee palkin ulkopuolelle, joten se ei peitä kohdan naapureita.
Maksaa: se peittää keskustelun yläosasta 290 × 140 pikseliä, kunnes sen
sulkee. Useimmiten seuraava teko sulkee sen itsestään.

**2 Osoitus.** Vastauksen rivillä on tuotteen oma selitysteksti. Viiva piirtyy
riviltä kohtaan (0,65 s), ja kehys jää. Hiiri rivin päällä piirtää viivan
uudelleen. Mitään ei tarvitse sulkea: kehys häviää, kun hiiri on ollut
kohdassa 0,3 s. Maksaa: viivan voi missata, ja puhelimen sivupalkissa
selitystä ei näe yhtä aikaa kohdan kanssa.

**3 Lukittu tila.** Selitystila aukeaa, ja kortti pysyy. Katkoviiva näyttää,
mitä painallus selittäisi. Sama kohta uudelleen tekee sen oman asian, ja tila
loppuu. Maksaa: tilassa ei voi lähettää viestiä, joten ensimmäinen kirjain
lopettaa sen. Avattua valikkoa ei voi kysellä, koska sen avaaminen lopettaa
tilan. Tilassa on nyt kaksi tapaa, lukittu ja hiirtä seuraava.

## Mikä sulkee ja mikä ei

| | 1 | 2 | 3 |
| --- | --- | --- | --- |
| Hiiren liike | ei | ei | ei |
| Vastaus kasvaa, minuutti kuluu | ei | ei | ei |
| Hiiri kohdan päällä | ei | **kyllä**, 0,3 s | ei |
| Oma painike | rasti, tai rivin *Sulje selitys* | ei ole | *Lopeta* |
| Esc | kyllä | kyllä | kyllä |
| Kohdan painallus; painike tekee myös omansa | kyllä | kyllä | kyllä |
| Muun kohdan painallus | ei | ei | lukitus siirtyy |
| Kirjoittaminen | **ei** | kyllä | kyllä |
| Viestin lähetys | kyllä | kyllä | kyllä |
| Kohta vierii pois näkyvistä | kyllä | kyllä | kortti häviää, tila jää |
| Sivu tai keskustelu vaihtuu | kyllä | kyllä | kyllä |
| Toisen kohdan *Näytä* | siirtyy | siirtyy | siirtyy |

- **Esc kuuluu ensin selitykselle.** Sama näppäin pysäyttää agentin, ja
  vastaus on usein vielä kesken. Avoin valikko saa Escin ennen selitystä.
- **Kirjoittaminen ei sulje 1:tä,** koska jatkokysymys koskee usein juuri
  sitä, mitä laatikossa lukee. 2:ssa selitys jää vastaukseen joka tapauksessa.
- **Aika ei sulje mitään.** Lukemisen nopeutta ei voi arvata.
- Pieni vieritys ei sulje: laatikko ja kehys kulkevat kohdan mukana.

## Yhtä aikaa

- **Kiinnitetty ja hiirellä haettu.** Molemmat näkyvät. Kiinnitetty ei liiku;
  hiirellä haettu etsii vapaan paikan sen vierestä.
- **Sama kohta.** 1:ssä kiinnitetty on jo vastaus, joten hiiri ei tuo toista.
  2:ssa tavallinen selitys tulee ja kehys lähtee.
- **Laatikko vastauksen päällä.** Jos kohta on viestikentän painike, laatikko
  tulisi uusimpien sanojen päälle. Keskustelu väistyy silloin ylöspäin, kuten
  kentän kasvaessa.
- **Kaksi kohtaa samassa vastauksessa.** 1 ja 3 eivät avaa kumpaakaan
  itsestään, ja *Näytä* siirtää kiinnityksen. 2 näyttää molemmat numeroituina.
- **Näytä myöhemmin.** Täsmälleen samat ehdot kuin itsestään auenneella.
- **Voiko hiirellä haetun kiinnittää itse?** 1:ssä kyllä: paina laatikkoa.
  Koodia siihen ei juuri tarvita, mutta kukaan ei keksi sitä kertomatta.
  Kannattaa ottaa mukaan, mutta ei omaa painiketta jokaiseen laatikkoon.
  2:ssa sitä ei ole. 3:ssa *Selitä muutkin kohdat* tekee saman.

## Näppäimistö ja ruudunlukija

Kohdistus pysyy viestikentässä, ja kirjoittamista voi jatkaa. Ruudunlukija
kuulee avautumisen: 1:ssä nimen ja tekstin, 2:ssa merkityt kohdat, 3:ssa
kohdan ja Escin. 1:n laatikko on sarkainjärjestyksessä viestikentän
painikkeiden jälkeen, ja kun sen sulkee, kohdistus palaa. Ilman hiirtä
nopein tie on Esc tai rivin *Sulje selitys*. 2:ssa teksti on tavallista
vastausta, joten ruudunlukijalla se on suunnista helpoin.

## Puhelin

Osoitinta ei ole, joten mikään ei kulje pois vahingossa. Kysymys on vain, mikä
sulkee.

- **1:** laatikossa on iso *Sulje*. Myös napautus muualle sulkee, koska
  laatikko vie kolme neljäsosaa leveydestä.
- **2:** seuraava napautus vie kehyksen. Löytymistä ei muuten voi tietää.
- **3:** tuotannon nykyinen tapa: ensimmäinen napautus selittää, toinen painaa.
- **Kohta sivupalkissa tai ⋯-valikossa:** ei aukea itsestään. *Näytä* avaa
  sen ja kohdan. Kun selityksen sulkee, myös sivupalkki sulkeutuu ja vastaus
  on taas edessä (1 ja 3).
- Avattu valikko korostaa ensimmäisen rivinsä samannäköisesti kuin meidän
  kehyksemme. Siksi kohdistus viedään kysytylle riville.

## Muuttuvatko kierroksen 2 ehdot

Itsestään aukeamisen ehdot pysyvät: viesti lähti tästä välilehdestä,
keskustelu on näkyvissä, mihinkään ei ole koskettu, kohta on näytöllä, ja
kohtia on yksi. Hiiren liike ei ole koskemista. Komento agentille on sama
kaikissa, ja sen voi yhä jakaa *avaa selain näkyviin* -pyynnön kanssa.

Yksi poikkeus: **2 saa näyttää kaksi kohtaa kerralla**, koska se ei peitä
mitään. Komento ottaa silloin useamman osoitteen.

## Suositus

**1 Kiinnitetty.** Se on sama laatikko, jonka jo valitsit, joten opittavaa on
yksi asia: kehys tarkoittaa, että se pysyy. Se toimii samoin puhelimessa, ja
siinä selitys on kohdan vieressä. Sen hinta on pieni, koska lähetys ja kohdan
painallus sulkevat sen.

2 on kevyin, ja se on parempi, jos ihmiset kysyvät enemmän "missä" kuin
"mikä". 3:a en suosittele: yhdestä kysymyksestä koko näyttö vaihtaa tapaa.
1:stä pääsee selitystilaan *Selitä muutkin kohdat* -painikkeella.

## Mitä toteutus tarvitsee

1. Kasvun laatikolle toinen omistaja: hiiri tai kohta. Kiinnitettyjä on yksi
   kerrallaan, ja tieto on vain tässä välilehdessä.
2. Kohdan seuraaminen, kun sivu vierii tai muuttuu, ja tieto, milloin se ei
   enää näy.
3. Escin järjestys: valikko, selitys, agentin pysäytys.
4. Kierroksen 2 komento, historian merkintä ja vastauksen rivi. 2 tarvitsee
   lisäksi selitystekstin riville ja viivan.
5. 3 tarvitsisi tuotannon selitystilaan lukituksen ja painalluksen, joka kysyy.
6. Kasvun laatikko sivupalkin kuvakkeen **alle**, ei viereen. Kierroksessa 2
   se peitti seuraavan kuvakkeen, ja hiiri jäi laatikon päälle. Korjattu tässä.

## Ratkaistavaksi

1. Mikä suunta?
2. Saako agentti avata kohdan itse, kun ihminen juuri kysyi? Tämä on yhä auki
   kierroksesta 2. Se on uusi valta agentille ja siksi arkkitehtuuripäätös.
3. Jos 1: pysyykö laatikko, kun jatkat kirjoittamista, kuten nyt?

## Mitä kokeiltiin

Skripti lähetti kysymyksen ja vei osoittimen kentästä sivupalkin kuvakkeille
Habitatin sisältösäännöillä hiekkalaatikkokehyksessä. Se kirjasi, mitä oli auki.

| Osoitin | 1 | 2 | 3 |
| --- | --- | --- | --- |
| Lähtee kentästä | kiinnitetty | kehys | kortti |
| Lepää *Tuotokset*-kuvakkeella | kiinnitetty ja *Tuotokset* | kehys ja *Tuotokset* | sama kortti |
| Kohdan päällä | kiinnitetty | kehys lähtee, tavallinen selitys tulee | sama kortti |

1:n laatikko oli auki vielä minuutin päästä. Kohdistus pysyi kentässä kaikissa.
Kosketus on emuloitu; iPhonea ja Androidia ei ole kokeiltu, eikä oikeaa
ruudunlukijaa.

## Mitä sivussa on tuotantoa ja mitä ei

Näkymän osat ovat tuotannon komponentteja kuten kierroksessa 2, ja näyttämö,
tilivalikko ja perustyyli tuodaan sieltä. Vastaukset ovat valmiita. Kierroksen
2 hiljenemissäännöt on jätetty pois, jotta sama kohta vastaa joka kerta.
`wonder.tsx` on hiiren laatikko, `held.tsx` kiinnitys ja osoitus, `mode.ts`
lukittu tila ja `held-state.ts` syyt, joilla päästetään irti.

## Rakentaminen

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-26-selitan-loytyminen-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-26-selitan-loytyminen-3 --out <kuvahakemisto>
```

`?v=1|2|3`, `?at=one|write|two|page|later|hover`, `?device=phone` ja
`?theme=dark` valitsevat alkutilan.
