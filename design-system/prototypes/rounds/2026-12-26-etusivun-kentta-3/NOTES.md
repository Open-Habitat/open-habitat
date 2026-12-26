# Etusivun kenttä: mikä etusivu on, kun siihen voi kirjoittaa

Issue `first-conversation-hard-to-find`, kierros 3, säie A. Ylläpitäjä jakoi
asian kahtia: tässä on kenttä etusivulla, toisessa säikeessä plus vasemmalla.
Sivupalkissa ei siis ole täällä plussaa.

## Suunnat

| | 1 Sama kenttä | 2 Pelkkä rivi | 3 Kirjoita tai etsi |
| --- | --- | --- | --- |
| Etusivu on | Paikka, jossa keskustelun kenttä on jo valmiina | Yksi rivi, johon asian voi heittää | Lista, jota kirjoittaminen kaventaa |
| Kentän paikka | Alhaalla kuten keskustelussa | Ylhäällä otsikon tilalla | Ylhäällä, pysyy näkyvissä vierittäessä |
| Työtila | Viimeksi käytetty, lukee kentän yllä, vaihtuu painamalla | Kysytään, kun tekstiä on. Painallus lähettää. | Jokainen paikka on oma rivinsä |
| Enter | Lähettää siihen, mitä kentän yllä lukee | Vie paikkoihin, toinen Enter lähettää ensimmäiseen | Tekee sen, mitä kentän alla lukee |
| Lähetyksen jälkeen | Keskustelussa | Etusivulla. Vastauskin tulee siihen. | Keskustelussa |
| Liitteet ja sanelu | Heti, samoin komennot, tiedostot ja malli | Sanelu heti, liitteet ja malli tekstin jälkeen | Heti, mallia ei voi valita |

Lähetys menee joka suunnassa vain siihen työtilaan, jonka nimi on ruudulla.
Sanelun voi lähettää kesken puhumisen. Suunnissa 2 ja 3 teksti tulee silloin
ensin kenttään ja paikka näkyviin, koska paikkaa ei vielä ollut ruudulla.

### Mitä kukin maksaa

- **1 Sama kenttä.** Viimeksi käytetty työtila on arvaus, ja yksi Enter
  kiireessä vie viestin väärään paikkaan. Paikka lukee kentän yllä, ja viestissä
  mainittua työtilaa tarjotaan vaihdoksi, mutta kierros 2 näytti, että pieni
  nimi jää huomaamatta. Kenttä vie alhaalta aina 139 px (puhelimessa 151 px).
  Se voi myös näyttää vastaukselta johonkin yllä olevaan keskusteluun.
- **2 Pelkkä rivi.** Yksi painallus tai Enter lisää joka viestiin, kun
  työtiloja on useita. Kaksi Enteriä katsomatta vie viimeksi käytettyyn kuten
  suunnassa 1, mutta kysymys on silloin ollut edessä. Liitteestä ei voi aloittaa. Ensimmäistä kertaa käyttävä
  jää etusivulle, eikä keskustelu aukea itsestään. Kun paikat tulevat
  näkyviin, odottavat siirtyvät noin 110 px, puhelimessa noin 190 px.
- **3 Kirjoita tai etsi.** Enterillä on kaksi merkitystä. Kentän alla lukee
  kumpi, mutta se pitää lukea. Yhden sanan viesti on ensin haku. Kortit ovat
  vaihtuneet riveiksi, joten tilannekatsauksesta näkyy vain seuraava askel eikä
  keskustelua voi arkistoida etusivulta. Tuotteessa on jo keskustelujen haku
  (Ctrl+K), ja tämä olisi toinen.

### Milloin 3 hakee ja milloin lähettää

Sääntö on kiinteä eikä arvaa: enintään kolme sanaa, jotka kaikki löytyvät
samasta keskustelun otsikosta tai työtilan nimestä, on haku. Kaikki muu ja
kaikki, missä on liite, on uusi viesti. Vanhaa keskustelua tarjotaan pitkälle
viestille alimpana. Silloin viesti siirtyy sen kenttään mutta ei lähde.

## Mitä ratkaistiin joka suunnassa

- **Työtilan paikka.** Yhdellä työtilalla paikkaa ei näytetä. Neljästä
  näkyvät kaikki. Neljästäkymmenestä näkyvät neljä viimeksi käytettyä, ja loput
  löytyvät nimellä. Suunnissa 2 ja 3 viestissä kokonaan mainittu työtila nousee
  ensimmäiseksi. Muita sanoja ei tulkita eikä mallia käytetä.
- **Kohdistus.** Tietokoneella kenttä on valmiina kirjoittamiseen, kun
  etusivu aukeaa. Haitta: välilyönti ja nuolet eivät silloin vieritä sivua, ja
  ruudunlukija alkaa kentästä eikä odottavista. Puhelimessa kenttä odottaa
  painallusta, koska näppäimistö peittäisi odottavat.
- **Puhelimen näppäimistö.** *Puhelin*-esikatselu piirtää sen. Suunnassa 1
  kenttä nousee näppäimistön päälle ja kaikki on näkyvissä. Suunnassa 2 rivi ja
  neljä paikkaa mahtuvat. Suunnassa 3 paikoista näkyy matalassa ikkunassa vain
  ensimmäinen.
- **Kesken jäänyt viesti** säilyy kentässä, ja kohdistin palaa sen loppuun
  (*Jätä kesken*). Suunta 3 näyttää silloin koko listan, ettei vanha viesti
  peitä odottavia. Ensimmäinen Enter näyttää paikat eikä lähetä.
- **Käynnistys kestää tai epäonnistuu.** Viesti näkyy heti lähetettynä ja
  sen vieressä lukee tilanne. Epäonnistuneen voi yrittää uudelleen tai ottaa
  takaisin kenttään. Suunnassa 2 tämä näkyy etusivulla, muissa keskustelussa.
- **Paljon odottavia tai ei mitään.** Kaksitoista odottavaa ei siirrä kenttää.
  Kun mikään ei odota, kenttä pysyy samassa kohdassa, ettei sitä tarvitse etsiä.
- **Ensimmäinen kerta.** Kenttä on otsikon alla keskellä kaikissa suunnissa,
  ja erot ovat pieniä. Valinta ei siis ratkea ensikerrasta.

## Kuinka paljon odottavat siirtyvät

Mitattu sovelluksen yläreunasta ensimmäiseen odottavaan keskusteluun,
työtiloja neljä, näkymä 1280 × 800 ja 390 × 844. Nykyinen etusivu on sama kuin
suunnan 1 yläosa.

| | Nyt | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| 1280 px | 187 px | 187 px | 182 px | 209 px |
| 390 px | 198 px | 198 px | 193 px | 192 px |
| Kokonaan näkyvissä, kun 3 odottaa (1280 / 390) | | 2 / 1 | 2 / 2 | 3 / 3 |
| Kokonaan näkyvissä, kun 12 odottaa (1280 / 390) | | 3 / 2 | 4 / 3 | 12 / 12 |

Kenttä mahtuu otsikon *Etusivu* tilalle, joten odottavien ei tarvitse
väistyä. Kierroksessa 2 ne siirtyivät noin 140 px, koska kentän yllä oli
otsikko ja alla rivi painikkeita. Se ei ole hintansa arvoista: odottava on
useammin syy tulla etusivulle kuin uusi asia. Tekstin otsikosta (*3 odottaa
sinua*) luovutaan suunnissa 2 ja 3, mutta sama luku on sivupalkissa ja
puhelimen valikossa.

## Suositus

**2 Pelkkä rivi.** Se ei siirrä odottavia, ei ehdota väärää paikkaa ja tekee
pienestä asiasta pienen: kysymys lähtee, vastaus tulee samaan kohtaan, ja
seuraavan voi kirjoittaa heti. Kahden asian lähettäminen peräkkäin onnistuu
vain siinä ilman paluuta etusivulle.

Lisäisin siihen suunnasta 1 liitteen painikkeen heti näkyviin, jos liitteestä
aloittaminen on tavallista. Suunnan 3 haku kannattaa jättää nykyiselle haulle.
Sen rivit ovat silti hyvä vastaus aamuun, jolloin odottavia on paljon, ja niitä
voi harkita erikseen.

## Mitä toteutus vaatii (suunta 2)

1. Etusivun oma luonnos. Keskustelun luonnos on nyt selaimen välilehden
   muistissa keskustelun tunnuksella, joten etusivu tarvitsee oman avaimen.
2. Keskustelun luonti ja ensimmäinen viesti yhtenä tekona niin, ettei selain
   siirry keskusteluun. Agentti käynnistyy vasta lähetyksestä, joten sen
   käynnistymistä odotetaan. Tilan pitää näkyä rivillä.
3. Epäonnistuneen lähetyksen viesti säilyy, kunnes ihminen yrittää uudelleen
   tai ottaa sen takaisin. Uudelleenlataus ei saa hukata eikä lähettää sitä
   kahdesti.
4. *Juuri lähetetyt* näyttää viimeisen vastauksen tekstin. Etusivun kortti
   lukee nyt vain tilannekatsauksen, joten vastaus on uusi luettava.
5. Vastauksen näkeminen etusivulla: onko se silloin luettu? Prototyypissä se
   jää kohtaan *Sinun vuorosi*, kunnes keskustelu avataan.
6. Viimeksi käytetyt työtilat luetaan keskustelujen ajoista. Uutta
   tallennettavaa tai asetusta ei ole.
7. Viestikenttään tarvitaan tapa piilottaa alarivi tyhjänä. Prototyyppi tekee
   sen tyyleillä.

Suunta 1 tarvitsee lisäksi komennot ja tiedostot työtilasta, jossa ei ole
vielä keskustelua. Suunta 3 tarvitsee kentän lähetyspainikkeelle toisen nimen,
kun se avaa eikä lähetä.

## Mitä ylläpitäjä päättää

1. Suunta: 1, 2 vai 3.
2. Jäädäänkö lähetyksen jälkeen etusivulle vai mennäänkö keskusteluun?
   Suosittelen jäämistä. Vaihto on pieni ja sopii myös suuntaan 2.
3. Jos jäädään, aukeaako ihmisen kaikkien aikojen ensimmäinen keskustelu
   silti itsestään? Suosittelen, että aukeaa: hän näkee, mikä keskustelu on.
   Prototyyppi jää etusivulle myös silloin.
4. Onko kenttä valmiina kirjoittamiseen, kun etusivu aukeaa tietokoneella?
   Suosittelen kyllä.

## Yhdistämistä varten

Mitä suunnat olettavat plussasta:

- Kenttä on vain etusivulla. Keskustelusta uuteen pääsee täällä etusivun
  kautta, ja *Pikkuasia väliin* näyttää sen hinnan. Tämän aukon plus täyttää.
- Plus tietää, missä ollaan. Etusivun kenttä ei tiedä. Kysymys työtilasta on
  siksi eri, mutta järjestyksen pitää olla sama: viimeksi käytetyt ensin.
- Työtilan otsikon nykyinen plus asettaa suunnissa 1 ja 2 paikan ja vie
  kenttään.

Missä ne törmäävät:

- **Plus etusivulla.** Kaksi tapaa aloittaa samalla sivulla. Luontevinta on,
  että plus vie silloin kenttään eikä avaa toista tyhjää sivua.
- **Tyhjä keskustelu.** Jos plus avaa sellaisen, luonnoksia on kaksi: etusivun
  ja tyhjän keskustelun. Niiden pitäisi olla sama viesti.
- **Lähetyksen jälkeen.** Suunnassa 2 kenttä jättää etusivulle, mutta plussasta
  päätyy keskusteluun. Eron voi perustella, mutta se pitää valita.
- **Agentin käynnistys.** Plus voi käynnistää agentin heti, kenttä vasta
  lähetyksestä. Kentän ensimmäinen vastaus tulee siis hitaammin.
- **Korostus.** Näkymässä on yksi ensisijainen toiminto. Iso vihreä plus ja
  valmiiksi kohdistettu kenttä kilpailevat, varsinkin ensimmäisellä kerralla.
- **Toisen säikeen suositus** (plussasta heti kirjoittamaan, paikka
  ehdotettuna) kysyy työtilan ennen viestiä, tämän suositus sen jälkeen. Jos
  molemmat valitaan, toisen järjestys vaihtuu: joko uuden keskustelun sivu
  kysyy paikan vasta lähetettäessä tai etusivu ehdottaa sen valmiiksi.
- Suunta 1 ja plus ovat lähimpänä toisiaan: molemmat vievät samaan kenttään.
  Suunnassa 3 plus olisi turhin, koska kenttä on jo kaiken alku.

## Kokeileminen

Yläpalkissa ovat kuusi hetkeä, odottavien määrä, käynnistyksen onnistuminen,
*Puhelin* (seitsemäs hetki, toimii kaikkien kanssa) ja *Yö*. *Kirjoita
puolestani* kirjoittaa valmiin viestin. Sanelu kirjoittaa hetken ensimmäisen
viestin eikä käytä mikrofonia. Epäonnistunut käynnistys onnistuu toisella
yrityksellä.

Osoitteella pääsee suoraan hetkeen: `?v=2&m=5&n=1` on suunta 2, viides hetki ja
ensimmäinen viesti kirjoitettuna. `w=0|3|12` on odottavien määrä,
`a=ok|slow|fail` käynnistys ja `puhelin=1` esikatselu.

Sivupalkki, kortit, viestikenttä, liitteet ja sanelun näkymä ovat tuotannon
komponentteja. Agentin vastaukset ovat valmiita tekstejä. Oma selain, haku ja
asetukset vain kertovat, mitä aukeaisi. Ihmiset ja työtilat ovat keksittyjä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-26-etusivun-kentta-3
node design-system/prototypes/check-round.mjs rounds/2026-12-26-etusivun-kentta-3 --out <kuvahakemisto>
```
