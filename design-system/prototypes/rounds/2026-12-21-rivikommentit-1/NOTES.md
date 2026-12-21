# Rivikommentit 1 · Diffissä, Kentässä vai Katselmoinnissa

1. **Diffissä**: kommentti kirjoitetaan rivin alle ja jää siihen. Muutokset-kortin alareunan palkki lähettää kaikki yhdellä viestillä.
2. **Kentässä**: rivin napautus lisää kohdan viestikenttään. Kommentit kirjoitetaan kentän listaan ja lähtevät tavallisella Lähetä-painikkeella.
3. **Katselmointi**: muutokset avautuvat keskustelun viereen omaan näkymään. Kommentit ovat rivien vieressä marginaalissa ja lähtevät näkymän alareunasta.

**Suositus: 2 Kentässä.** Kysymykset Jarille ovat lopussa.

Issue `feature-compare-collected-line-comments`, rajaus: vuoron näkyvän
muutoksen rivit. Akseli on se, **missä kommentteja kerätään ennen lähetystä**.
Diffin rivit, lähetetty viesti, muuttuneen rivin merkintä ja agentin saama
teksti ovat kaikissa suunnissa samat.

| Suunta | Milloin oikea | Hinta |
| --- | --- | --- |
| 1 Diffissä | Kommentti luetaan siinä, missä koodikin on. Kirjoittaessa katse pysyy rivissä. | Näkymässä on kaksi lähetyspaikkaa, palkki ja viestikenttä. Kun kortti vierii pois tai suljetaan, lähettämättömät kommentit eivät näy viestikentän luona. Puhelimella palkki ja viestikenttä vievät yhdessä ison osan ruudusta. Kommentit työntävät koodirivejä erilleen. |
| 2 Kentässä | Kaikki lähtevä on yhdessä paikassa, ja lähetys toimii kuten muutkin viestit. Kohdat näkyvät, vaikka keskustelua vierittää. Puhelimella kirjoitetaan siinä, mihin näppäimistö aukeaa. Kohdan voi lisätä ilman omaa kommenttia ja kirjoittaa yhden yhteisen viestin. | Kommentti ei ole rivin vieressä: yhteys on numerossa, ja listassa toistuu rivin koodi. Avattu kohta ja pitkä lista vievät tilaa keskustelulta, joten lista vierii noin kolmanneksen korkeudessa. |
| 3 Katselmointi | Muutos on iso ja se luetaan kokonaan läpi. Koodi ja kommentit näkyvät rinnakkain, eikä kumpikaan siirrä toista. | Uusi näkymä, joka kilpailee editorin ja selaimen kanssa samasta tilasta. Parin rivin kommentointiin se on raskas. Puhelimella näkymä peittää keskustelun ja näyttää yhden kommentin kerrallaan. |

## Tilat

Yläpalkista vaihdetaan tilaa; kaikki toimii myös käsin.

- **Alku**: rivejä voi kommentoida heti, erillistä tilaa ei ole. Kohteena on
  koko rivi, ja rivinumero on sama painike näppäimistölle. Myös muuttumatonta
  tai poistettua riviä voi kommentoida.
- **Ensimmäinen kommentti**, **Monta tiedostoa**, **Muokkaus**: kommentit
  numeroidaan lisäysjärjestyksessä. Poiston voi kumota. Jos napautus osui
  väärään riviin, toisen rivin napautus siirtää keskeneräisen tekstin sinne
  (suunnat 1 ja 3).
- **Rivi muuttui ennen lähetystä**: agentti teki välissä toisen vuoron.
  Kommentti 1:n rivi muuttui: vanha ja uusi näkyvät, ja *Siirrä nykyiseen
  riviin* vie kommentin uuteen muutokseen. Kommentti 2:n rivi on sama mutta
  siirtyi, joten siitä kerrotaan vain uusi numero. Kommentti 3:n rivi poistui.
  Vanhentunut kommentti ei estä lähetystä: agentti saa tiedon muutoksesta.
- **Lähetetty**: viestissä ovat kohdat tiedostoittain (rivinumero, koodi,
  kommentti) ja niiden alla yhteinen viesti. Kohdan napautus vie riville.
- **Rivi muuttui lähetyksen jälkeen**: tämä on yleensä se, mitä pyydettiin,
  joten se ei ole varoitus. Kohdan alla lukee *Rivi muuttui klo 14.21 · Näytä
  muutos* tai *Rivi ei muuttunut*. Merkintä kertoo vain rivin muuttuneen, ei
  sitä, että agentti teki pyydetyn.
- **Agentin saama teksti** näyttää viestin sellaisena kuin agentti sen lukee.
  Se on tavallista tekstiä: polku ja rivinumero, rivin koodi ja kommentti.

## Suositus

**Kentässä.** Kommentit ovat osa seuraavaa viestiä, ja viesti kootaan jo nyt
kentässä: vastauksen lainaus on samassa paikassa. Näin ei synny toista
lähetyspaikkaa eikä lähettämätöntä kommenttia, jota ei näe. Katselmointi on
parempi, kun muutos on kymmeniä tiedostoja, ja sen voi lisätä myöhemmin saman
kohtalistan päälle. Diffissä on tutuin koodikatselmoinnista, mutta jättää
kommentit helposti lähettämättä pitkässä keskustelussa.

## Kysymykset Jarille

1. Riittääkö **yksi rivi** kohteeksi, vai pitääkö voida valita useita
   peräkkäisiä rivejä? Kierros näyttää vain yhden rivin.
2. Saako vanhentuneen kommentin **lähettää sellaisenaan**, kuten tässä, vai
   pitääkö muuttunut rivi ensin tarkistaa?
3. Säilyvätkö lähettämättömät kommentit **luonnoksen mukana**, kun keskustelun
   sulkee ja avaa uudelleen? Prototyyppi ei näytä tätä; ehdotus on kyllä.

## Mitä toteutus tarvitsisi

- Tuotannon diffissä ei ole rivinumeroita, ja `FileToolCard` pudottaa
  hunkkien otsikot. Numerot saa vuoron tilannekuvan diffistä. Muutoksissa,
  joista tunnetaan vain muokkaukset, rivin paikkaa ei tiedetä, joten niissä
  kommentti voi kantaa vain tiedoston ja rivin tekstin.
- Tuotanto näyttää pitkästä muutoksesta alun ja lopun. Kommentoitu rivi ei saa
  jäädä piiloon, joten tässä muutos on kokonaan auki ja rivitetty.
- Vanhentuminen lasketaan vertaamalla kommentin tiedostoversiota uusimpaan.
  Prototyyppi vertaa vuorojen lopputuloksia; ihmisen omat muokkaukset
  editorissa vaatisivat tiedoston lukemisen.
- Tuotannon viestikenttä ei lähetä tyhjää tekstiä. Pelkkien kohtien lähetys
  tarvitsee sille luvan. Prototyyppi kiertää tämän näkymättömällä merkillä.

Tuotannon osia ovat `ConversationFrame`, `ConversationTimeline`, `AgentTurn`,
`UserMessage`, `Composer` (`fieldQuote`), `AgentHeader`, `Surface`,
`ControlButton`, `Icon`, `SyntaxCode` ja `lineDiff`. Muutokset-kortti käyttää
tuotannon luokkia, mutta sen rivit on piirretty tässä; aikajana, kopiointi ja
muuttuneiden sanojen korostus puuttuvat. Sivupalkki on pelkkä leveyden malli.
Kommenttien lähetys agentin työskennellessä (ohjaa tai jonoon) ei ole mukana.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-21-rivikommentit-1
node design-system/prototypes/check-round.mjs rounds/2026-12-21-rivikommentit-1 --out <oma-hakemisto>
```
