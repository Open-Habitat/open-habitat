# Työtilat reunassa · kierros 4

Issue `server-browser-hard-to-find`. Ylläpitäjä valitsi kierroksen 3 version
*Kevyt* 26.12.2026 ja halusi kokeilla, että Työtilat on oma painikkeensa.
Reuna on kaikissa sama. Akseli on **mitä Työtilat-painallus tuo**.

## Suunnat

**1 Sivu.** Työtilat on sivu kuten Tuotokset. Ylhäällä ovat työtilat, joissa on
jotain kesken, keskusteluineen, ja alla muut nimen mukaan.
Maksaa: lähdet siitä, mitä luit. 900 pikselin ikkunassa sivulla näkyy vain 5
työtilaa 15:stä. Nykyinen etusivu on jo lähes tämä sivu, sen otsikkokin on
*Työtilat*. Suunta tarvitsee siis etusivulle uuden tehtävän.

**2 Lista (suositus).** Lista aukeaa napin viereen palstan päälle. Valitset tai
kirjoitat nimen alun, ja lista sulkeutuu. Sivu sen takana pysyy.
Maksaa: lista peittää keskustelut ollessaan auki. Se kertoo työtilasta vain,
odottaako tai toimiiko siellä jokin. Muu on työtilan sivulla.

**3 Rajaus.** Lista tulee palstan tilalle. Valittu työtila jää päälle, ja
palstassa on vain sen keskustelut. Reunassa lukee, mikä on valittuna.
Maksaa: rajaus unohtuu päälle, ja muiden työtilojen vastaukset jäävät silloin
näkemättä. Siksi sen alla lukee aina, montako muualla odottaa. Työtilan sivu on
yhden painalluksen kauempana. Palstan osioissa on jo omat työtilarajauksensa,
ja tämä korvaisi ne yhdellä.

*Vertaa: Kevyt* näyttää kierroksen 3 reunan, jossa luettelo on yhä palstassa.

## Painallukset

`check-view.mjs` painaa jokaisen reitin läpi. Alussa keskustelu on auki ja
luettelot näkyvissä.

| | Kevyt | 1 Sivu | 2 Lista | 3 Rajaus |
| --- | --- | --- | --- | --- |
| Uusi keskustelu työtilassa | 1 | 2 | 2 | 2 |
| Työtilan sivu | 1 | 2 | 2 | 3 |
| Työtilan keskustelut | 1 | 1, jos jotain on kesken, muuten 2 | 2 | 2 |
| Editori tai pääte | 3 | 4 | 4 | 4 |
| Lisää työtila | 1 | 2 | 2 | 2 |
| Palauta piilotettu | 2 | 3 | 3 | 3 |
| Päivitä luettelo | 1 | 2 | 2 | 2 |

Hinta on siis yksi painallus lisää. Kevyen luvuista puuttuu vieritys: siinä
näkyy 5 työtilaa 15:stä, joten muihin pitää ensin vierittää tai suodattaa.
Editori ja pääte avataan jo nyt vain keskustelusta, ja niin on tässäkin.

Mitään nykyisestä ei katoa: avaus, uusi keskustelu, suodatin, määrä, päivitys,
uusi työtila, piilotetut, kopioinnin eteneminen ja merkit ovat kaikissa.
Piilottaminen on työtilan sivulla kuten nyt.

## Mitä näkyy

Ikkuna 1280 px, 14 keskustelua, 15 työtilaa. Rivi lasketaan, kun se näkyy
kokonaan.

| | Kevyt | 1 Sivu | 2 Lista | 3 Rajaus |
| --- | --- | --- | --- | --- |
| Keskusteluja, korkeus 800 | 7 | 14 | 14 | 14 |
| Keskusteluja, korkeus 680 | 5 | 10 | 10 | 10 |
| Työtiloja painalluksen jälkeen, 800 | 5 heti | 14 | 15 | 15 |
| Työtiloja painalluksen jälkeen, 680 | 4 heti | 8 | 14 | 15 |
| Keskusteluja, iso plus, 800 / 680 | ei mitattu | 12 / 9 | 12 / 9 | 12 / 9 |

Suuntien keskustelumäärä on palstan oma. Suunnassa 2 avoin lista peittää niistä
osan ja suunnassa 3 kaikki, kunnes valitset. Suunnan 3 plusluku on suunnista 1
ja 2, koska palsta on ilman rajausta sama.

## Kun luettelo ei ole näkyvissä

- **Odottavat ja käynnissä olevat** ovat palstan alussa joka työtilasta, joten
  niistä ei menetä mitään. Napissa ei siksi ole niiden merkkiä: se toistaisi
  viereisen luvun. Kaari tulee nappiin, kun työtila kopioituu GitHubista,
  koska se ei näy muualla.
- **Keskustelun rivi ei kerro nyt tarpeeksi.** *Käynnissä* ryhmittelee työtilan
  mukaan ja *Hiljaiset* näyttää sen nimen, mutta *Sinun vuorosi* ei kerro
  työtilaa lainkaan. Lisäsin nimen siihen. Otsikko saa vähemmän tilaa: 900
  pikselin ikkunassa useimmat otsikot katkeavat.
- **Mitä työtiloja ylipäätään on**, näkyy vasta painalluksen jälkeen. Tämä on
  todellinen menetys kaikissa kolmessa.

## Ratkaisut

- **Paikka**: toisena, Etusivun alla. Lista aukeaa siitä palstan yläosaan, ja
  muut paikat pysyvät keskinäisessä järjestyksessään.
- **Kuvake**: kaksi kansiota. Työtila on tuotteessa kansio, mutta yksi kansio
  näyttäisi tiedostoilta ja pino Tuotoksilta.
- **Nimi**: *Työtilat* mahtuu. *Workspaces* on 70 px ja *ワークスペース* 83 px, kun
  tilaa on 64. Lyhyet nimet ovat *Spaces* (41) ja *スペース* (48).
- **Järjestys**: listassa aakkoset kuten nyt, jotta jokainen pysyy paikallaan.
  Viimeksi käytetyt löytyvät jo keskusteluista. Sivulla kesken olevat ensin,
  koska sinne mennään katsomaan niitä.
- **Nimellä etsiminen** tulee, kun työtiloja on yli 12, kuten nyt. Kenttä on
  heti valmis. Enter valitsee ensimmäisen ja Vaihto+Enter aloittaa siinä uuden
  keskustelun. Nuolet kulkevat riveillä, Esc sulkee.
- **Yksi työtila**: nappi jää. Se on ainoa paikka, josta löytyy uuden
  lisääminen, eikä reuna muutu, kun työtiloja tulee toinen. Suunnassa 3 ainoa
  työtila avautuu, koska rajattavaa ei ole.
- **Ei yhtään**: sekä etusivulla että napin takana lukee, mikä työtila on, ja
  siinä on *Lisää ensimmäinen työtila*.
- **Reuna yksin**: 1 avaa sivun ja 2 listan sen päälle. 3 tuo palstan takaisin,
  koska rajaus näkyy vain siinä. Se vie keskustelulta 356 px.
- **Puhelin**: valikossa on Työtilat-rivi ja määrä. 1 avaa sivun, 2 ja 3 koko
  ruudun listan. 3 palaa valikkoon rajattuna. Rivi vie tilaa, mutta työtilojen
  luettelo lähtee valikon lopusta.

## Iso plus

- 1: ne eivät liity toisiinsa. Sivulla on oma plussa joka työtilalla.
- 2: sopii parhaiten. Plus aloittaa siinä, missä olet, ja lista muualla. Jos
  plussan kierroksessa valitaan *Paikka ensin*, se voi avata tämän saman listan.
- 3: rajaus kertoo plussalle paikan ilman arvausta, mutta vain kun se on päällä.

## Suositus

**2 Lista.** Se antaa palstan kokonaan keskusteluille, näyttää kaikki 15
työtilaa yhdellä painalluksella eikä vie pois siitä, mitä luit. Se toimii samoin,
kun vain reuna näkyy. 1 on hyvä vasta, jos etusivusta tulee jotain muuta kuin
työtilojen lista. 3 maksaa eniten silloin, kun sen unohtaa.

## Mitä toteutus tarvitsee

Kaikki: kierroksen 3 reuna; työtilojen osio pois palstasta ja sen korkeussääntö
`railAllocation.ts`:stä; työtilan nimi *Sinun vuorosi* -riville; lyhyt nimi joka
kielelle; kuvake. Hostilta ei tarvita uutta.

- 1: uusi sivu ja päätös etusivusta.
- 2: lista ponnahdusikkunana ja puhelimessa koko ruudun kokoisena. Etusivun
  otsikko *Työtilat* pitää vaihtaa, jottei nimi tarkoita kahta asiaa.
- 3: sama otsikon vaihto. Kolme tilin asetuksissa olevaa rajausta yhdeksi, ja
  päätös, seuraako rajaus laitteelta toiselle.

## Mitä ylläpitäjän pitää päättää

1. Suunta: 1, 2 vai 3?
2. Saako *Sinun vuorosi* näyttää työtilan nimen, vaikka otsikot lyhenevät?
3. Käykö lyhyt nimi englanniksi (*Spaces*) ja japaniksi (*スペース*)?

## Mikä on tuotannosta

Kuori, palsta osioineen ja rajauksineen, Kevyen työtilaluettelo, keskustelu,
kenttä, työtilan toiminnot, keskustelukortit ja nykyinen etusivu. Omia ovat
reuna, lista, Työtilat-sivu, rajauksen otsikko, lyhennetyt työtilan ja uuden
työtilan sivut sekä suunnan 1 etusivu. *Kuvakkeet* näyttää kokeelliset työtilojen
kuvakkeet. Haku ja tilivalikko vain kertovat, mitä ne tekisivät. Ikkuna on 900–1280
px leveä paneelin mukaan, ja kapeampi paneeli näyttää sen hieman pienempänä.
Sisältö on keksittyä.

## Hetken avaaminen, myös videota varten

Osoitteella `?v=2&at=day&step=1` tai sivulla kutsulla, joka valmistuu, kun hetki
on ruudulla:

```js
await round.show({v: 2, at: "day", step: 1, theme: "dark"});
round.next();                       // hetken seuraava painallus
await round.show({at: "day", compare: true});   // Kevyt
```

- `at`: `day`, `new`, `look`, `low`, `four`, `forty`, `one`, `none`, `narrow`,
  `phone`. `step` on tehtyjen painallusten määrä. Ilman sitä hetki avautuu
  tavalliseen kohtaansa. `plus` ja `icons` avaavat kytkimet.
- `step: 0` on tilanne ennen painallusta. Painallukset ovat `text.ts`:n
  `WALKS`-taulussa ja painallustaulukon reitit `TASKS`-taulussa.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-26-tyotilat-reunassa-4
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto> light 1280 2
```

`check-view.mjs` tarkistaa yhden suunnan yhdessä teemassa (`light`, `dark`) ja
leveydessä (1280, 900, 760, 390) Habitatin sisältökäytännöllä. Osat eivät riipu
toisistaan, joten ne voi ajaa rinnakkain. 760 px tarkistaa hetket, muut painavat
myös ohjaimet.
