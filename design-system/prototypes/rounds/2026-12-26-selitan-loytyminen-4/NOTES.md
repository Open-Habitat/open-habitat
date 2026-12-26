# Selitän löytyminen 4: kiinnitetty selitys yhtenä komponenttina

Kierros 3 valitsi suunnan *Kiinnitetty*. Se, mikä selityksen pitää ja mikä sen
päästää, on siis päätetty ja tuodaan sieltä. Tämän kierroksen kysymys on, miltä
se näyttää ja riittääkö yksi komponentti kaikkeen, mitä se voi osoittaa.

Riittää. `PinnedNote` toimii samana 37 paikassa: napeissa, riveissä, merkeissä,
kentässä, paneelissa, korteissa, valikoissa ja reunoissa. Akseli on **miten
laatikko ja kohta kuuluvat yhteen**.

## Suunnat

| | 1 Viiva | 2 Nokka | 3 Nosto |
| --- | --- | --- | --- |
| Mitä piirretään | kehys, viiva ja laatikko | laatikko, jonka kärki koskee kohtaa | yksi vihreä pinta kohdan ympärillä ja laatikkona |
| Näkyykö, mihin asti kohta ulottuu | kyllä | ei | kyllä |
| Voiko laatikko olla kauempana | kyllä | ei | ei |
| Vahvuus | sama kaikilla kohdilla | vähiten piirrettävää | näkyy ensimmäisellä vilkaisulla |
| Maksaa | kolme osaa; viiva voi ylittää naapurin | isossa kohdassa epäselvä; peittää viereiset | huutaa; vihreän napin vieressä kaksi vihreää |

**1 Viiva.** Laatikko voi mennä palkin tai valikon ulkopuolelle, ja viiva tuo
silmän takaisin. Viestikentän alarivillä laatikko nousee kentän yläpuolelle,
joten kirjoitettu teksti näkyy. Maksaa: ponnahdusikkunassa ja tilamerkissä
viiva kulkee naapurien ali tai rivin alareunaa pitkin.

**2 Nokka.** Tutuin muoto. Maksaa: kokonaisessa vastauksessa, palstassa ja
selaimen paneelissa kärki osuu reunaan eikä kerro, tarkoitetaanko kohtaa vai
jotain sen sisällä. Kentän alarivillä laatikko peittää osan kirjoitetusta
tekstistä. Se on myös lähimpänä hiirellä haettua laatikkoa: vain kärki, reunan
väri ja rasti erottavat ne.

**3 Nosto.** Kohtaa ei voi olla huomaamatta. Maksaa: vihreä tarkoittaa
tuotteessa ensisijaista toimintoa, ja iso vihreä pinta kilpailee sen kanssa.
Kentän alarivillä sekin peittää tekstiä.

## Suositus

**1 Viiva.** Se on ainoa, joka toimii samalla tavalla pienessä merkissä,
kokonaisessa vastauksessa ja kentän alarivissä. Se näyttää kohdan rajat, ei
peitä kirjoitettua eikä käytä ensisijaisen napin väriä pintana. Jos selitys
jää siinä huomaamatta, korjaisin liikettä ennen kuin vaihtaisin 3:een.

## Yhteiset säännöt

**Puolet kokeillaan järjestyksessä**, ja ensimmäinen, joka mahtuu peittämättä
naapureita, voittaa:

| Kohta | Järjestys | Miksi |
| --- | --- | --- |
| Tavallinen | alle, ylle, oikealle, vasemmalle | luetaan ylhäältä alas |
| Viestikenttä ja sen rivi | ylle, oikealle, vasemmalle, alle | alla on ruudun reuna |
| Sivupalkki, reuna, valikko, ikkuna | oikealle, vasemmalle, alle, ylle | naapurit ovat ylä- ja alapuolella |
| Korkea, kuten paneeli | vasemmalle, oikealle, alle, ylle | ylä- ja alapuolella ei ole tilaa |

Naapurin peittäminen maksaa enemmän kuin huonompi puoli, ja ensisijainen nappi
ja tekstikenttä painavat kolminkertaisesti. Puoli valitaan kerran: vierittäessä
laatikko seuraa kohtaa eikä hypi. Se valitaan uudelleen vain, jos laatikko
menisi ruudun ulkopuolelle tai jokin muuttaa kokoaan.

**Koko.** Leveys on 290 pikseliä ja teksti enintään kuusi riviä. *Näytä loput*
avaa neljätoista riviä, ja sitä pidempi vierii. Jos mikään puoli ei riitä,
laatikko on tilavimman puolen korkuinen ja vierii. Tuotteen pisin selitys,
tilamerkki, mahtuu tavallisesti lähes kokonaan.

**Osittain näkyvä kohta.** Merkki piirretään näkyvän osan ympärille ja jää auki
katkaistulta sivulta. Kun alle puolet näkyy, selitys lähtee.

**Mistä sen erottaa**

| | Kohdassa | Laatikossa |
| --- | --- | --- |
| Hiirellä haettu | ei mitään | harmaa reuna, ei rastia |
| Näppäimistön kohdistus | tiivis kehys | ei laatikkoa |
| Kiinnitetty | yhtenäinen merkki, irti kohdasta | vihreä reuna tai pinta, rasti |
| Agentti selaimessa | **katkoviiva** sivun ympärillä | sana *Agentti ohjaa* palkissa |

Kohdistus ja kiinnitys ovat samaa vihreää. Ne erottaa väli ja laatikko, ei
väri, ja molemmat voivat näkyä yhtä aikaa.

**Väri.** Vain nykyisiä tokeneita. Kontrasti laskettiin tokeneista:

| | Päivä | Yö | Korkea kontrasti |
| --- | --- | --- | --- |
| Merkki pintoja vasten | 5,4–6,2 : 1 | 11,1–12,3 : 1 | 17 : 1 |
| Teksti vihreällä (3) | 6,2 : 1 | 11,5 : 1 | 17 : 1 |

Valmiiksi vihreän napin ja merkin väliin jää 1:ssä ja 3:ssa taustan värinen
rako, joten merkki ei sula nappiin.

**Liike.** Kohta ensin, sitten selitys. 1: viiva 120 ms ja laatikko 180 ms, valmis
0,3 sekunnissa. 2: kasvaa kärjestä 170 ms. 3: pinta leviää kohdasta 220 ms.
Kaikki häipyvät 110 millisekunnissa. Vähennetty liike poistaa nämä kaikki.

**Ruudunlukija** kuulee tilarivistä *Selitys avattu. Editori: Avaa työtilan
tiedostot… Esc sulkee.* Laatikko on `role="note"`, ja kohta viittaa siihen
`aria-details`-attribuutilla. Kohdistus ei siirry. Jos laatikon sulkee
näppäimistöllä, kohdistus palaa sinne, mistä se tuli.

**Puhelin.** Rastin tilalla on alarivin *Sulje*, joka on peukalolle isompi.
Painallus muualle sulkee myös.

## Komponentti

`PinnedNote` on kohta, nimi, teksti ja kolme piirrettyä osaa: merkki, side ja
laatikko. `look` valitsee ulkoasun; tuotantoon jää niistä yksi.

- **Vaiheittainen opastus jää mahdolliseksi**, mutta sitä ei ole suunniteltu
  (`guide-new-person-by-pointing`). `count` on paikka nimen vieressä ja `foot`
  tekstin alla, joten *2/4* ja *Seuraava* mahtuvat. Toinen laatikko voidaan
  antaa sijoittelulle väistettäväksi.
- **Hiirellä haetun kanssa yhteistä** ovat sisältö, leveys ja pinta. Ajoitus ja
  sulkeminen ovat eri asioita, joten ne pysyvät kahtena omistajana.
- **Selitystilan kanssa yhteistä** voisi olla sijoittelu (`place.ts`). Tilan
  himmennys ja kortti jäävät ennalleen.
- **Ei korvaa** valikoita, ilmoituksia eikä napin pikanimeä.

**Mihin se ei sovi**

- Kohta täyttää lähes koko ruudun: laatikko tulee sen sisään, ja 2:n kärki ei
  silloin kerro mitään.
- Etäselaimen sivun sisältö: tuote ei tiedä, missä sen napit ovat. Selitetään
  paneeli.
- Asetusrivit, joilla on jo oma selite: laatikko toistaisi sen. Niillä ei ole
  tuotteessakaan omaa selityskorttia.
- Kohta, jota ei näy: ensin avataan paikka, sitten kiinnitetään. Jos sitä ei saa
  esiin, agentti vastaa sanoilla.

## Mitä toteutus tarvitsee, kierrokset 1–4

1. Hiiren laatikko: nimi 250 ms, selitys 1100 ms, sekä kierroksen 2 säännöt
   sulkeutumisesta ja hiljenemisestä.
2. Askel laatikosta selitystilaan samaan kohtaan (*Selitä muutkin kohdat*).
3. Agentin komento, joka osoittaa yhden kohdan, ja sen rivi historiassa.
4. Kiinnityksen tila: yksi kerrallaan, vain tässä välilehdessä, ja kierroksen 3
   syyt päästää irti.
5. `PinnedNote` valitulla ulkoasulla ja sen sijoittelu puhtaana funktiona,
   jolla on omat yksikkötestit.
6. Kohdan seuraaminen vierityksessä ja tieto, milloin alle puolet näkyy.
7. Escin järjestys: valikko, selitys, agentin pysäytys.
8. Keskustelu nousee, kun selitys on kentän yläpuolella, jotta viimeinen
   vastaus jää näkyviin.
9. Paikka ylimpänä valikon ja ikkunan päällä niin, ettei painallus laatikossa
   sulje niitä.
10. Tekstit suomeksi ja englanniksi, ja katalogiin tilat pienestä, isosta,
    puolikkaasta ja vihreästä kohdasta.

## Ratkaistavaksi

1. Mikä ulkoasu: Viiva, Nokka vai Nosto?
2. Saako agentti avata selityksen itse, kun ihminen juuri kysyi? Auki
   kierroksesta 2. Se on agentille uusi valta.

## Mitä kokeiltiin

`check-view.mjs` avasi sivun hiekkalaatikkokehyksessä Habitatin sisältösäännöillä
ja mittasi jokaisen laatikon: onko se ruudulla, peittääkö se kohtansa ja osuuko
merkki siihen. Kaikki suunnat ja kohdat, vaalea ja tumma, 1280, 900, 760 ja
390 pikseliä: ei yhtään vikaa. Arvosteluarkin napit painettiin samoissa
leveyksissä ja teemoissa. Mittaukset tehtiin vähennetyllä liikkeellä.
Tavallinen liike, Esc, kohdistuksen paluu, kirjoittaminen ja *Pelkkä hiiri*
kokeiltiin erikseen 1280 pikselissä vaaleana.

Ei kokeiltu: oikeaa puhelinta (kosketus on emuloitu), oikeaa ruudunlukijaa,
Safaria eikä Firefoxia. Korkean kontrastin teema on vain laskettu.

*Sivu / Lähdekoodi* on tuotteessa valintapainike; tässä se on piirretty
välilehtenä, jotta välilehtikin on mukana.

Alle 1060 pikselin leveydessä työpöytänäkymä vierii sivulle, jotta sen
järjestys säilyy. Se on arvostelusivun ratkaisu, ei tuotteen.

## Videota varten

Jokaiseen suuntaan, kohtaan ja paikkaan pääsee osoitteella tai kutsulla:

```
?v=1|2|3&view=place&kind=send&device=phone&theme=dark&mode=hover
window.round4.show({v: 1, view: 'place', kind: 'send', phone: false, hover: false})
window.round4.kinds          // kohtien tunnukset ja se, missä laitteessa ne ovat
```

`view=sheet` on arkki. `#again` kiinnittää uudelleen ja toistaa liikkeen.
Selvimmin suunnat eroavat kohdissa `send`, `reply`, `mark`, `popover` ja
`primary`.

## Rakentaminen

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-26-selitan-loytyminen-4
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-26-selitan-loytyminen-4 --out <kuvahakemisto>
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/rounds/2026-12-26-selitan-loytyminen-4/check-view.mjs \
  design-system/prototypes/dist/2026-12-26-selitan-loytyminen-4/offline.html <uusi hakemisto> --lanes=3 [--press] [--shots] [--width=390] [--v=1]
```
