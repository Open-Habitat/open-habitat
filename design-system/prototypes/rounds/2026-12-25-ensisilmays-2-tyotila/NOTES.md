# Ensisilmäys 2: mihin työtilaan uusi keskustelu menee

Issue `first-conversation-hard-to-find`. Ylläpitäjä kierroksesta 1: mietitään
plussan ja kentän väliltä, ja ongelma on, mihin työtilaan keskustelu menee.
Akseli: **miten oikea työtila löytyy**. Plus ja kenttä ovat valitsin, joka
toimii jokaisessa suunnassa.

Kierros 1 näytti viimeksi käytetyn työtilan pienenä kentän vieressä. Se
piilotti kysymyksen: väärän paikan huomaa vasta, kun agentti ei löydä mitään.

## Mitä selvisi

### Mitä työtila päättää

| Asia | Mistä se tulee | Jos paikka on väärä |
| --- | --- | --- |
| Hakemisto | Agentti käynnistyy työtilan kansiossa | Uudet tiedostot syntyvät väärään kansioon |
| Ohjeet | Kansion `AGENTS.md`. Omat yleiset ohjeet tulevat aina. | Agentti ei tunne projektin sääntöjä, ellei se itse lue niitä |
| Taidot, komennot, laajennukset ja MCP-palvelimet | Kansion `.agents` ja `.pi`, luetaan käynnistyksessä | Ne puuttuvat koko keskustelulta. Taidon tekstin agentti voi lukea, mutta `/`-valikkoon se ei tule. |
| Oletusmalli | Työtilan oma valinta, muuten henkilön | Voi olla väärä malli ja väärä lasku |
| Historia | Tallentuu kansion mukaan, ja jatkaminen avaa saman kansion | Keskustelu löytyy myöhemmin väärän otsikon alta |
| Worktreet ja aloitussivu | Kuuluvat työtilan Git-repoon | Uusi työhaara syntyy väärään repoon, ja ehdotetut tehtävät ovat väärät |

Työtila ei ole raja. Agentille on kerrottu, että muut repot ovat sen vieressä
kansiossa `~/src` ja että niillä on omat ohjeensa. Se voi lukea ja muokata
niitä, linkittää niiden tiedostoihin, luetella työtilat, avata toiseen
työtilaan uuden keskustelun ja käynnistää sinne työn. Työ käyttää silloin sen
työtilan oletusmallia, jossa se tehdään. Väärä paikka ei siis yleensä estä
työtä. Se tekee siitä huonompaa niin, ettei ihminen näe syytä.

### Milloin keskustelu sidotaan

Heti plussasta: selain pyytää keskustelun tiettyyn työtilaan, ja agentti
käynnistyy siellä ennen kuin mitään on kirjoitettu.

- **Ennen ensimmäistä viestiä** vaihto on halpa. Tyhjän keskustelun voi jo nyt
  sulkea, joten vaihto on sulkeminen ja uusi aloitus, ja teksti seuraa mukana.
  Toinen tapa on luoda keskustelu vasta lähetyksestä. Silloin agentin
  käynnistyminen, joka nyt tapahtuu kirjoittamisen aikana, jää odotettavaksi.
- **Ensimmäisen viestin jälkeen** kansiota ei voi vaihtaa, koska ohjeet ja
  taidot on luettu ja historia kuuluu kansioon. Siirto on uusi keskustelu
  oikeassa paikassa. Jos viestejä on yksi, sama viesti lähtee uudelleen. Jos
  työtä on tehty enemmän, uusi agentti tarvitsee yhteenvedon. Keskustelun
  vaihto uuteen (handoff) tekee juuri tämän, mutta se on kokeellinen ja
  vaatii nyt saman työtilan. Agentin jo tekemät tiedostot jäävät vanhaan
  paikkaan, ja se pitää sanoa.

### Miten ihmiset toimivat

- **Neljäkymmentä työtilaa:** ihminen tietää paikan ennen kuin aloittaa.
  Arvaus on hänelle hitaampi kuin nimi, ja väärä arvaus on tarkistettava.
- **Yksi työtila:** sanaa ei tarvitse opettaa. Kaikki suunnat ovat silloin
  samat eivätkä näytä paikkaa.
- **Pilottiasennuksen tiimi** aloittaa aina yhteisestä työtilasta, joka kertoo
  muista, ja agentti jatkaa siitä oikeaan paikkaan. Tämä toimii, koska
  yhteisen työtilan ohjeet on kirjoitettu sitä varten. Tavallinen kansio ei
  muutu sellaiseksi vain siitä, että sitä kutsutaan kodiksi.

## Suunnat

| | 1 Koti | 2 Lukee viestin | 3 Näet paikan |
| --- | --- | --- | --- |
| Kuka päättää paikan | Kerran tehty valinta | Sanat, ja sinä hyväksyt lähettämällä | Sinä, painamalla tai olemalla siellä |
| Tavallinen aamu | Ei kysymystä | Ehdotus ja syy nuolen vieressä | Yksi painallus, neljä viimeksi käytettyä |
| Neljäkymmentä | `@nimi` tai työtilan oma sivu | Nimi tai sana riittää usein | Neljä heti, loput haulla |
| Kesken toista | Kotiin, ja *Olit työtilassa… aloita siellä* | Sama paikka, elleivät sanat vie muualle | Sama paikka, joka lukee plussassa |
| Väärä paikka | Agentti ehdottaa siirtoa | Kentän yllä ehdotetaan siirtoa | Paikka ja *Vaihda työtilaa* kentän yllä |
| Ei löydy | Sanoo sen ja kysyy, missä aloitat | Sama | Paikka on himmeä, muut toimivat |
| Haetaan vielä | Viesti odottaa ja lähtee itse | Sama | Sama |

Missään suunnassa viesti ei lähde muualle kuin mitä ruudulla lukee.

### Mitä kukin maksaa

- **1 Koti.** Keskustelut kasautuvat yhteen työtilaan, joten etusivun ja
  sivupalkin jako työtiloihin lakkaa kertomasta, mitä missäkin tehdään. Tämä
  näkyy heti Aamu-hetkessä. Kodista käsin toisen työtilan taidot ja oletusmalli
  eivät ole käytössä. Kodin ohjeet pitää kirjoittaa, jotta agentti löytää
  muualle. Uusi asetus: kuka kodin valitsee ja mitä tapahtuu, kun se katoaa.
- **2 Lukee viestin.** Kohde vaihtuu kirjoittaessa, joten se pitää tarkistaa
  joka kerta juuri ennen lähetystä. Väärä arvaus näyttää yhtä varmalta kuin
  oikea. Agentti voi käynnistyä vasta lähetyksestä.
- **3 Näet paikan.** Yksi painallus lisää etusivulta. Uuden ihmisen, jolla on
  kaksi työtilaa, pitää tietää niiden ero. Kentässä lähetysnuolen tilalla ovat
  paikat, mikä on uusi tapa lähettää.

### Suunta 2: epävarma ja väärä

- **Varma:** paikka ja syy näkyvät, ja nuoli lähettää sinne.
- **Kaksi yhtä hyvää:** nuoli ei lähetä, vaan vie kohdistuksen kahteen
  painikkeeseen. Teksti pysyy kentässä.
- **Ei vihjettä:** viimeksi käytetty työtila, ja se sanotaan.
- **Oma valinta** voittaa aina, eikä teksti enää vaihda sitä.
- **Väärä:** hetkessä *40 työtilaa* painike *Arvaa väärin* näyttää sellaisen.
  Olohuoneen valot menevät työtilaan `valokuvat`.

**Mallia ei tarvita.** Prototyyppi vertaa sanoja oikeasti (`match.ts`):
työtilan nimi, aloitussivun kuvaus ja keskustelujen otsikot. Se tapahtuu
selaimessa joka näppäilyllä, ei maksa mitään eikä lähetä luonnosta minnekään.
Kolmellakymmenellä keksityllä viestillä ja neljälläkymmenellä keksityllä
työtilalla tulos oli:

| Tulos | Viestejä |
| --- | --- |
| Oikea paikka | 17 |
| Kysyy, ja oikea on toinen vaihtoehdoista | 3 |
| Ei vihjettä, vaikka paikka oli olemassa | 6 |
| Ei vihjettä, eikä paikkaa ollutkaan | 2 |
| Väärä paikka | 2 |

Viestit ja työtilat ovat saman tekijän keksimiä, joten luvut näyttävät
virheiden lajit eivätkä todellista osuvuutta. *Milloin ruusut pitää leikata*
ei löydä puutarhaa, koska sana ei esiinny siellä. Pieni malli löytäisi sen,
mutta silloin keskeneräinen viesti lähtisi mallille ennen Lähetä-painallusta,
jokainen aloitus maksaisi vähän ja ehdotus tulisi viiveellä. Viivettä en
mitannut.

## Plus vai kenttä

| | Plus | Kenttä |
| --- | --- | --- |
| 1 Koti | **Sopii.** Mitään ei kysytä, joten plus vie suoraan kirjoittamaan. | **Sopii.** Etusivun kenttä on koti. |
| 2 Lukee viestin | Heikko. Plus avaa tyhjän sivun, jolla ei ole vielä paikkaa eikä syytä. | **Sopii.** Kirjoittaminen on se, mistä paikka selviää. |
| 3 Näet paikan | **Sopii.** Plus kertoo paikan jo ennen painallusta. | Sopii etusivulla ja työtilan sivulla, ei muualla. |

Pelkkä kenttä ei riitä missään suunnassa: keskustelusta uuteen pääsee silloin
vain etusivun kautta. Pelkkä plus riittää suunnissa 1 ja 3. *Molemmat* näyttää
plussan joka sivulla ja kentän etusivulla ja työtilan sivulla.

Kenttä siirtää etusivulla ensimmäisiä keskusteluja alemmas (mitattu ylhäältä
ensimmäiseen työtilaan, neljä työtilaa ja viesti kirjoitettuna):

| | Ilman kenttää | 1 Koti | 2 Lukee viestin | 3 Näet paikan |
| --- | --- | --- | --- | --- |
| 1280 px | 130 px | 272 px | 272 px | 274 px |
| 390 px | 140 px | 286 px | 292 px | 334 px |

## Suositus

**3 Näet paikan, plus joka sivulla ja kenttä etusivulla (Molemmat).**

Väärässä paikassa alkanut keskustelu maksaa enemmän kuin yksi painallus, ja
ihminen tietää paikan paremmin kuin arvaus. Suunta 3 on ainoa, jossa paikan
näkee ennen aloitusta eikä sitä tarvitse tarkistaa jälkikäteen. Kesken toista
keskustelua se ei kysy mitään. Se on myös pienin muutos: plus tuntee paikan
painettaessa, joten agentti käynnistyy kuten nyt.

Tiimille se riittää ilman uutta asetusta: aina käytetty yhteinen työtila on
aina ensimmäisenä, yhden painalluksen päässä. Kodin voi lisätä myöhemmin, jos
sekin painallus on liikaa.

Suunnasta 2 kannattaa kokeilla myöhemmin yhtä asiaa: sanat saavat nostaa
paikan ensimmäiseksi painikkeeksi, mutta eivät valita sitä.

## Mitä toteutus vaatii (suunta 3)

1. Plus sivupalkkiin ja puhelimen yläkulmaan. Se ottaa paikan sivusta, jolla
   ollaan, ja muualla avaa neljä viimeksi käytettyä. Järjestys luetaan
   keskustelujen ajoista, joten uutta tallennettavaa ei ole.
2. Vaihto ennen ensimmäistä viestiä: tyhjä keskustelu suljetaan, uusi
   aloitetaan ja luonnos siirtyy mukana.
3. Etusivun kenttä luo keskustelun vasta, kun paikkaa painetaan. Viestin
   pitää säilyä, jos aloitus epäonnistuu.
4. Siirto ensimmäisen viestin jälkeen on oma työnsä. Yhden viestin siirto on
   uusi keskustelu ja vanhan arkistointi. Pidemmän siirto vaatii, että
   handoff sallii toisen työtilan. *Kumoa* palauttaa vanhan keskustelun mutta
   ei peru sitä, mitä uusi agentti ehti tehdä.
5. Puuttuva työtila on jo tiedossa tilannekuvassa. Haettavana oleva repo ei ole
   vielä työtila, joten odottava viesti olisi uutta. Aluksi riittää, että
   paikka näkyy himmeänä ja syy lukee siinä.

`icon-wish-looks-like-message-field` ratkeaa samalla, jos työtilan sivun
ensimmäinen kenttä on viestikenttä.

## Mitä ylläpitäjä päättää

1. Suunta: 1, 2 vai 3.
2. Plus, kenttä vai molemmat.
3. Tehdäänkö siirto ensimmäisen viestin jälkeen samaan aikaan vai myöhemmin?
   Suosittelen myöhemmin: ensin vaihto ennen viestiä.
4. Vain jos valinta on 1: saako ylläpitäjä osoittaa kodin muille? Se olisi
   uusi asetus, joka vaikuttaa toisten tileihin.

## Kokeileminen

Yläpalkissa ovat seitsemän hetkeä, *Plus / Kenttä / Molemmat*, *Puhelin* ja
*Yö*. *Kirjoita puolestani* kirjoittaa valmiin viestin sinne, mihin ihminen sen
kirjoittaisi. Omaa tekstiäkin voi kokeilla. Näppäimistöllä: Enter lähettää tai
vie paikan valintaan, nuolet liikkuvat paikoissa, 1–4 valitsee plussan
luettelosta ja Esc sulkee sen.

Sivupalkki, kortit, viestikenttä ja selitystila ovat tuotannon komponentteja,
ja muu ruutu on kierroksen 1 suunnasta 1. Agentin vastaukset ovat valmiita
tekstejä. Oma selain, haku ja asetukset vain kertovat, mitä aukeaisi. Ihmiset
ja työtilat ovat keksittyjä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-25-ensisilmays-2-tyotila
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-25-ensisilmays-2-tyotila --out <kuvahakemisto>
node --experimental-strip-types design-system/prototypes/rounds/2026-12-25-ensisilmays-2-tyotila/match-koe.ts
```
