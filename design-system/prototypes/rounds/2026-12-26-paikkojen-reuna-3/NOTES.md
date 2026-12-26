# Paikkojen oma reuna · kierros 3

Issue `server-browser-hard-to-find`. Ylläpitäjä valitsi kierroksen 2 suunnan
*Oma reuna* 26.12.2026. Reuna on siis päätetty, ja tämän kierroksen akseli on
**mitä varten reuna on**. Neljäs versio on kierroksen 2 reuna sellaisenaan.

## Versiot

**1 Kevyt.** Reunassa ovat vain paikat: ei viivaa, ei omaa taustaa, jokainen
nimi yhdellä rivillä ja rivit samankorkuisia. Luettelot saavat takaisin nykyisen
leveytensä. Reuna on 68 px leveä, ja kapeammaksi se ei mahdu: *Ajastukset*
täyttää sen reunasta reunaan 12 pikselin tekstillä.
Maksaa: leveys otetaan keskustelulta, 68 px nykyisestä. Tekstipalsta ei
kapene 1280 pikselin ikkunassa, vain sen reunukset. Matalassa ikkunassa
keskusteluja näkyy yhtä monta kuin edellisessä versiossa.

**2 Pysyvä.** Kaikki, mikä on samaa joka sivulla, on reunassa: paikat,
työtilat, Selitä ja oma valikko. Vieressä on vain keskusteluja koko ikkunan
korkeudella. Työtilan kuvake on myös keskustelun rivillä työtilan nimen
tilalla, joten otsikko saa tilaa, vaikka luettelo on kapeampi kuin nyt. Kun
luettelo on kiinni, työtilan kuvakkeessa näkyy, missä on sinun vuorosi.
Maksaa: työtiloja mahtuu reunaan 6 (ikkuna 800 px) tai 4 (680 px), loput ovat
*+n*-painikkeen takana. Työtilojen kuvakkeet ovat vielä kokeellinen
ominaisuus, ja tämä versio tarvitsee ne. *Yhdistetty* näkyy tavallisesti vain
oman valikon vihjeessä, joten katkenneelle yhteydelle tarvitaan oma näkyvä
paikka. Reunassa on enemmän katsottavaa kuin muissa.

**3 Kääntyvä.** Paikan painallus vaihtaa viereisen palstan sisällön, ja
keskustelu pysyy auki. Ajastukset, tuotokset ja haun osumat voi katsoa
kesken keskustelun. Sivulle pääsee palstan yläreunan *Avaa sivuna*
-painikkeesta.
Maksaa: kun palsta näyttää muuta, Käynnissä ja Hiljaiset ovat piilossa ja
*Sinun vuorosi* kutistuu palstan alareunaan: määrä ja kaksi keskustelua.
Takaisin pääsee *Keskustelut*-paikasta, alareunan painikkeesta ja Esc-näppäimellä.
Etusivu menettää paikkansa: sen tilalla on *Keskustelut*, ja Etusivu on palstan
yläreunassa. Selain on yhden painalluksen kauempana kuin muissa, ja sen palsta
on lähes tyhjä. Joka paikasta pitää suunnitella kaksi näkymää, palsta ja sivu.

**4 Edellinen.** Kierroksen 2 reuna, sen koodi ja tyylit muuttamatta. Se ei
näytä, että selain odottaa tai että jotain on uutta, koska kierros 2 näytti
vain, milloin ihminen itse ohjaa selainta.

*Vertaa: nyt* näyttää nykyisen sivupalkin samassa hetkessä.

## Luvut

Sivu mittaa luvut ruudulta. Kymmenen keskustelua ja neljä työtilaa.
Rivi lasketaan, kun se näkyy kokonaan.

| | 1 Kevyt | 2 Pysyvä | 3 Kääntyvä | 4 Edellinen | Nyt |
| --- | --- | --- | --- | --- | --- |
| Reuna | 68 px | 76 px | 76 px | 80 px | – |
| Luettelot, 1280 × 800 | 356 × 698 | 300 × 800 | 320 × 751 | 284 × 698 | 356 × 655 |
| Keskustelulle, 1280 × 800 | 856 px | 904 px | 884 px | 916 px | 924 px |
| Tilaa otsikolle | 216 px | 188 px | 180 px | 144 px | 216 px |
| Katkenneita, tavalliset otsikot | 0/10 | 0/10 | 0/10 | 2/10 | 0/10 |
| Katkenneita, pitkät otsikot | 4/10 | 6/10 | 9/10 | 10/10 | 4/10 |
| Keskusteluja, 1280 × 680 | 7 | 10 | 8 | 7 | 6 |
| Työtiloja, 1280 × 680 | 3 | 4 | 4 | 3 | 3 |
| 1100 × 680: keskusteluja | 7 | 10 | 8 | 7 | 6 |
| 1100 × 680: katkenneita | 2/10 | 2/10 | 4/10 | 2/10 | 1/10 |
| 1100 × 680: keskustelulle | 748 px | 760 px | 752 px | 736 px | 804 px |
| Luettelot kiinni, reuna | 68 px | 76 px | 76 px | 80 px | 52 px |
| Ison plussan kanssa, 800 / 680 px | 9 / 5 | 10 / 10 | 10 / 8 | 9 / 5 | 8 / 4 |

Versiossa 2 kaikki työtilat näkyvät plussan kanssa 800 pikselin ikkunassa, 680:ssä kolme.

## Yhteistä versioille 1–3

- **Nimi on yksi sana koko nimestä**: *Selain*, *Käytössä*. Koko nimi on
  vihjeessä, ruudunlukijalla, sivun otsikossa ja puhelimessa. *Koko nimet*
  näyttää vaihtoehdon: nimet kahdella rivillä ja jokainen paikka 14 px korkeampi,
  myös ne, joiden nimi on lyhyt. Rytmi pysyy tasaisena molemmissa.
  *Käytössä* on yksinään heikko nimi; se kannattaa miettiä uudelleen.
- **Merkki kertoo, mitä paikassa tapahtuu**: täytetty luku odottaa ihmistä,
  ääriviivallinen luku on uutta, kaari on käynnissä. Sama asia on sanoina
  vihjeessä ja ruudunlukijalla. Uusi lakkaa olemasta uusi, kun sen on nähnyt.
- **Missä olen**: palkki reunassa (1), kehys (2) tai palstaan yhtyvä välilehti
  (3), aina myös vahvempi teksti.
- **Piilota ja näytä** on sama painike samassa kohdassa reunan alla, joten
  kaksi painallusta palauttaa alkutilan. Paikat eivät liiku.
- **Näppäimistö**: Tab kulkee kuten ennen, nuolet, Home ja End liikkuvat
  reunassa.
- **Kielet**: suomen, englannin ja japanin lyhyet nimet mahtuvat yhdelle
  riville. Pitkistä *Server browser* ja *Agent resources* menevät kahdelle.
  Japanin *エージェントの接続先* katkeaa keskeltä sanaa, joten japani tarvitsee
  lyhyen nimen. Sivulla vaihtuvat vain paikkojen nimet.
- **Estetty selain** puuttuu reunasta, ja muut siirtyvät ylös järjestyksessä.
- **Seitsemäs paikka** mahtuu kaikkiin myös 680 pikselin ikkunassa. Versiossa 2
  se vie tilaa työtiloilta.
- **Puhelin** pysyy ennallaan: valikossa on rivi ja nimi joka paikalle.
  Versioissa 1–3 rivillä lukee myös, mitä paikassa tapahtuu.

## Iso plus

Versiossa 1 plus on luetteloiden yllä, kuten kierroksessa 2, ja vie niiltä
53 px. Versioissa 2 ja 3 se on reunan ylimpänä: samassa kohdassa joka sivulla
eikä vie luetteloilta mitään, mutta siinä ei lue *Uusi keskustelu*.
Versiossa 2 se vie matalassa ikkunassa yhden työtilan paikan.

## Suositus

**2 Pysyvä.** Se on ainoa, joka parantaa kaikkia kolmea: otsikko saa 44 px
enemmän tilaa kuin edellisessä versiossa, kaikki kymmenen keskustelua näkyvät
myös matalassa ikkunassa, ja keskustelu kapenee nykyisestä vain 20 px. Raja on
myös helppo muistaa: reunassa on se, mikä pysyy, vieressä se, mikä muuttuu.

Jos työtiloja on tavallisesti enemmän kuin kuusi tai kuvakkeita ei haluta
pysyviksi, valitsisin 1:n. Se on pienin muutos eikä riipu mistään
keskeneräisestä. 3:a en valitsisi kokonaan, koska Käynnissä ja Hiljaiset
katoavat silloin, kun niitä ei huomaa kaivata. Haku palstassa on siitä hyvä
osa, ja sen voi lisätä myöhemmin kumpaan tahansa.

## Mitä toteutus tarvitsee

Kaikki: reuna `WorkspaceRail`iin omana osanaan ja `railAllocation.ts` ilman
paikkojen kolmea kokoa; leveyden sääntö, jossa reuna lasketaan mukaan; lyhyt
nimi jokaiselle kielelle. *Uutta tuotoksissa* tarvitsee tiedon siitä, mitä
ihminen on jo nähnyt. Sitä ei nyt ole, joten se vaatii oman päätöksen; ilman
sitä merkki jätetään pois. Selaimen tila on jo sivupalkin tiedoissa.
Käynnissä oleva ajastus pitää tarkistaa hostin tiedoista.

- 2: työtilojen kuvakkeet pysyviksi; sääntö, mitkä työtilat näkyvät, kun kaikki
  eivät mahdu (sivulla aakkosten sijaan annettu järjestys); suodatin ja
  päivitys *Kaikki työtilat* -luetteloon; näkyvä paikka katkenneelle
  yhteydelle; Selitä pois keskustelun yläpalkista.
- 3: palstan tila, joka säilyy sivun vaihtuessa, ja kapea näkymä jokaiselle
  paikalle.

## Mitä ylläpitäjän pitää päättää

1. Versio: 1, 2 vai 3?
2. Lyhyet nimet (*Selain*, *Käytössä*) yhdellä rivillä vai koko nimet kahdella?
   Jos lyhyet, mikä on *Agentin käytössä* lyhyesti?
3. Jos 2: tulevatko työtilojen kuvakkeet kaikille, ja kuinka monta työtilaa
   ihmisillä tavallisesti on?
4. Halutaanko merkki uusista tuotoksista, vaikka se vaatii muistin nähdyistä?

## Mikä on tuotannosta

Kuori, luettelot ja niiden korkeuden sääntö, työtilan kuvake, vihjeet,
yläpalkki, keskustelu, kenttä ja selaimen kehys ovat tuotannon osia. Omia ovat
reuna, version 3 palsta, paikkojen sivut, oma valikko, plus, tuotoksen kuva ja
piirretty verkkosivu. Haku (1, 2 ja 4), Selitä, plus, uusi työtila ja viestin
lähetys vain kertovat, mitä ne tekisivät. Näyttämö on aina hetken kokoinen (1280 × 800, 1280 × 680 tai
1100 × 680), joten pienellä näytöllä se vierii. Sisältö on keksittyä.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-26-paikkojen-reuna-3
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto>
```

`check-view.mjs` avaa sivun eristetyssä kehyksessä Habitatin
sisältökäytännöllä, vaaleana ja tummana, 1280 ja 390 pikselin levyisenä. Se
käy hetket, nimet, näppäimistön ja vihjeet, painaa jokaista ohjainta ja
tulostaa mitatut luvut. `?v=2&at=busy` avaa yhden version yhdessä hetkessä
(`morning`, `busy`, `long`, `low`, `small`, `narrow`, `phone`).
