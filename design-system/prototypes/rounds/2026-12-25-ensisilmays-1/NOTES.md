# Ensisilmäys 1

Issuet `first-conversation-hard-to-find`, `server-browser-hard-to-find` ja
`explain-mode-unnoticed`. Akseli: **mitä ruutu sanoo ensimmäisenä**.

## Mitä uusi ihminen näkee tänään

Avasin tuotteen labissa ilman keskusteluja, yhdellä ja kahdella työtilalla,
koossa 1280 × 800 ja 390 × 844. Kirjasin, miltä kukin kohta näyttää ennen kuin
tietää, mitä se tekee.

| Ruudulla | Miltä se näyttää |
| --- | --- |
| Vihreä **Uusi työtila** | Tästä aloitetaan. Se on etusivun ainoa täytetty painike. |
| Otsikko *Työtilat*, sen alla *Ei avointa työtä* | Täällä ei ole minulle mitään, joten pitää luoda jotain. |
| Pieni **+** työtilan rivin lopussa | Lisää jotain työtilaan, ehkä tiedoston. Tämä on etusivun ainoa keskustelun aloitus, eikä siinä lue mitään. |
| *Git-tila ei tiedossa* | Jokin on rikki. |
| *Sinun vuorosi, Käynnissä, Hiljaiset: ei mitään* | Kolme tyhjää luetteloa, joiden nimet eivät kerro, mitä niihin tulee. |
| **+ Lisää työtiloja** sivupalkissa | Ainoa plus, jonka vieressä on sanat. Sekin tekee työtilan. |
| *Oma selain · ei auki* | Selain, jota käytän juuri nyt, tai jokin, mikä ei toimi. |
| Oma nimi alhaalla | Omat tiedot ja uloskirjautuminen. Selitä on tämän takana, kun ollaan muualla kuin keskustelussa. |
| Puhelin: ☰ | Kaikki yllä oleva sivupalkista on piilossa. Näkyvissä on vain Uusi työtila ja pieni +. |
| Työtilan sivun ensimmäinen tekstikenttä | Kirjoitan tähän asiani. Kenttä kysyy kuitenkin työtilan kuvaketta. |

Kaksi syytä siihen, että selain katoaa myös tutulta käyttäjältä:

- Sen muoto vaihtuu ikkunan korkeuden mukaan: rivi, ruutu tai pelkkä kuvake.
  Matalassa ikkunassa se on nuoli ilman nimeä.
- Kuvakkeina ja ruutuina se on ainoa, jolta puuttuu vaalea pohja, joten se
  näyttää pois käytöstä otetulta. Tämä on virhe, ja se on kirjattu erikseen
  (`rail-browser-tile-looks-disabled`).

## Suunnat

| | 1 Plus | 2 Kenttä | 3 Järjestys |
| --- | --- | --- | --- |
| Ruutu sanoo ensin | Aloita keskustelu | Kirjoita | Tässä ovat työtilasi |
| Aloitus | Iso plus, työpöydällä sivupalkin yläreunassa ja puhelimessa oikeassa yläkulmassa, myös keskustelussa | Viestikenttä etusivulla, lähetys aloittaa | Nimetty Uusi keskustelu -painike jokaisessa työtilassa |
| Työtila | Se, jossa olet, muuten viimeksi käytetty. Näkyy kentän yllä ja vaihtuu siitä ennen ensimmäistä viestiä. | Viimeksi käytetty. Näkyy kentän alla ja vaihtuu siitä. | Valitaan samalla painalluksella |
| Oma selain | Plussan vieressä, aina nimellä ja samassa muodossa | Kentän alla *Kirjaudu verkkosivulle*, sivupalkissa kuten nyt | Oma rivi, jossa lukee *kirjaudu sivustoille*, ja kortti etusivun lopussa |
| Selitä | Sivupalkin alareunassa oman nimen vieressä, puhelimessa valikossa | Kentän alla *Selitä tämä näyttö* | Oikeassa yläkulmassa joka sivulla, kuten jo keskustelussa |
| Selaimeen keskustelusta | 1 painallus, puhelimessa 2 | 1 (sivupalkin kuvake), puhelimessa 2 | 1, puhelimessa 2 |

Kaikissa kolmessa pelkkä plus aloittaa aina keskustelun. Työtilan lisääminen on
kansio, jossa on plus, sanoilla *Lisää työtila* ja listan lopussa. Kun
keskusteluja ei ole, kolmen tyhjän otsikon paikalla lukee *Keskustelusi tulevat
tähän*. Jos työtiloja on yksi, työtilaa ei kysytä eikä näytetä.

### Mitä kukin maksaa

- **1 Plus:** sivupalkin yläosa kasvaa työpöydällä 53 px, eli noin puolitoista
  keskusteluriviä matalassa ikkunassa. Puhelimen keskustelussa otsikko
  kapenee 52 px. Ensimmäisellä kerralla tarvitaan yksi painallus ennen kuin
  pääsee kirjoittamaan.
- **2 Kenttä:** odottavat keskustelut siirtyvät etusivulla alemmas, puhelimessa
  noin 190 px. Keskustelusta uuteen pääsee vain etusivun kautta, eikä mikään
  kerro sitä. Selaimen ja Selitän uudet paikat näkyvät vain etusivulla.
- **3 Järjestys:** uuden ihmisen pitää ymmärtää työtila ennen ensimmäistä
  viestiä. Painikkeita on yhtä monta kuin työtiloja. Sivupalkki kasvaa
  työpöydällä 47 px. Puhelimen keskustelussa ei ole aloitusta eikä Selitää
  näkyvissä.

Puhelimen valikossa luettelot alkavat kaikissa suunnissa samasta kohdasta kuin
nyt (284 px, mitattu), joten niille annettu tila säilyy.

## Suositus

**1 Plus**, ja ensimmäiselle avaukselle suunnan 2 kenttä ison plussan tilalle.
Plus on ainoa, joka on samassa paikassa kaikkialla, joten sen löytää sekä
ensimmäisellä kerralla että viikkojen jälkeen. Sama koskee Omaa selainta sen
vieressä. Tyhjällä etusivulla plus vie kuitenkin vain kenttään, joten kentän
voi näyttää siinä heti.

## Mitä ylläpitäjä päättää

1. Suunta: 1, 2 vai 3, ja näytetäänkö suunnassa 1 ensimmäisellä kerralla kenttä.
2. Saako työtila valikoitua itse (nykyinen, muuten viimeksi käytetty) niin,
   että sen voi vaihtaa ennen ensimmäistä viestiä?
3. Pidetäänkö nimi *Oma selain*? Puhelimessa sen voi lukea puhelimen omaksi
   selaimeksi. Pelkkä *Selain* tai *Palvelimen selain* olisi vaihtoehto. Kierros
   käyttää nykyistä nimeä ja kuvaketta.

## Aiemmat päätökset

- Selain on vain sivupalkissa eikä jokaisen keskustelun kentän yllä
  (`server-browser-entry-points`). Tämä pätee kaikissa suunnissa. Etusivu ei
  ole keskustelu, joten suuntien 2 ja 3 etusivun ovi ei palauta sirua.
- Mukautuva sivupalkki (`rail-space-small-screens`) jää. Suunnat 1 ja 3 ottavat
  selaimen pois muotoaan vaihtavasta rivistä, koska juuri muodon vaihtuminen
  näyttää kadottavan sen.
- Kuvakkeet (`rail-icons-tuotokset-oma-selain`) ovat ennallaan.
- Puhelimen luetteloiden tila (`phone-rail-nav-crowds-lists`) on ennallaan.
- Työtilan sivun otsake ei kuulu kierrokseen, ja sivu on tässä lyhennetty.

## Mitä toteutus vaatii

Tuotteessa keskustelu syntyy työtilaan heti painalluksesta. Suunnissa 1 ja 2
työtilan pitää voida vaihtua ennen ensimmäistä viestiä, joten keskustelu
luodaan vasta lähetyksestä tai tyhjä keskustelu suljetaan vaihdettaessa.
Viimeksi käytetty työtila luetaan keskustelujen muutosajoista, joten uutta
tallennettavaa ei tule. Jos tekoälyä ei ole vielä yhdistetty, aloitus vie nyt
yhdistämiseen. Kierros ei muuta sitä.

## Kokeileminen

Valitsimessa on kolme suuntaa ja *Nyt* vertailuksi. Yläpalkissa ovat neljä
hetkeä, *Näytä paikka*, joka kehystää hetken vastauksen, ja *Puhelin*, joka
näyttää puhelimen asettelun leveässä ikkunassa. Selitystila, sivupalkki,
kortit, kenttä ja selaimen kehys ovat tuotannon komponentteja. Selaimen sivu,
haku ja asetukset ovat piirrettyjä tai kertovat, mitä tuotteessa aukeaisi.
Ihmiset, työtilat ja osoitteet ovat keksittyjä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-25-ensisilmays-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-25-ensisilmays-1 --out <kuvahakemisto>
```
