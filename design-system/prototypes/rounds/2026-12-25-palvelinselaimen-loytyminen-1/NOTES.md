# Palvelimen selaimen löytyminen · kierros 1

Issue `server-browser-hard-to-find`. Akseli: **mikä vie ihmisen palvelimen
selaimen luo**. Muu näyttö on nykyinen; ensinäkymästä tehdään oma kierros.

## Mikä painikkeen piilottaa nyt

Katsoin tuotetta labissa kymmenellä keskustelulla ja neljällä työtilalla,
1280 × 800 ja 390 × 844.

1. **Nimi katoaa juuri silloin, kun listat ovat pitkiä.** Sivupalkin paikat
   ovat rivejä, ruutuja tai pelkkiä kuvakkeita sen mukaan, paljonko tilaa jää.
   Kymmenellä keskustelulla jäljellä on kuvake ilman nimeä. Tuotetta eniten
   käyttävä näkee siis nimen harvimmin.
2. **Kuvake on hiiren osoitin.** Se ei kerro selaimesta. Kun nimi puuttuu,
   muuta vihjettä ei ole.
3. **Se on ainoa paikka, joka ei näytä painikkeelta.** Muilla neljällä on
   valkoinen pohja, selaimella ei: `button.sb-rail-item` poistaa pohjan. Tämä
   on virhe, ei valinta.
4. **Kapeassa sivupalkissa selainta ei ole lainkaan.** Neljä muuta paikkaa on.
   Sivupalkki kapenee myös itsestään, kun editori avataan.
5. **Puhelimessa painallus ei näytä tekevän mitään.** Selain aukeaa, mutta
   valikko jää sen päälle.
6. **Nimi *Oma selain* on epäselvä.** Oma selain on myös se, jolla ihminen
   katsoo Habitatia. Asetukset ja virhetekstit puhuvat jo palvelimen
   selaimesta. Tämä on oma arvioni; kukaan käyttäjä ei ole sanonut sitä.
7. **Haku ei auta.** Ctrl+K ja *selain* etsii vain keskusteluista.
8. **Tarve ei johda selaimeen, jos selain on kiinni.** Kun agentti pyytää apua
   avoimessa selaimessa, keskustelussa on kortti ja Ota ohjaus ja hoida. Kun
   agentti vain kertoo tarvitsevansa kirjautumisen, vastauksessa on pelkkää
   tekstiä.

Milloin rivi näkyy (`AdaptiveRailPlaces.tsx`, `useServerBrowserRail`): kun
selaimen tila on luettu eikä ylläpitäjä ole poistanut selainta käytöstä. Rivi
näkyy siis myös, kun selain on kiinni tai sitä ei ole asennettu. Ennen kuin
tila on luettu, riviä ei ole, ja kapeasta sivupalkista se puuttuu aina.

Kohdat 3, 4 ja 5 ovat virheitä, jotka kannattaa korjata suunnasta
riippumatta. Ne on kirjattu saapuviin (`exorbitantly-oceanic-oatmeal` ja
`nearly-like-mailbox`).

## Mitä marraskuun kierroksista pätee yhä

`server-browser-entry-points` ja `server-browser-places` ratkaisivat, missä
selaimen tila ja agentin pyyntö näkyvät: sivupalkin rivi, keskustelun merkki
ja kortti keskustelussa. Se pätee, samoin se, ettei selain näy keskustelussa,
joka ei käytä sitä. Suunta 2 poikkeaa jälkimmäisestä. Silloin sivupalkin
rivillä oli aina nimi, joten löytymistä ei kysytty. Osoitinkuvake valittiin
`rail-icons-tuotokset-oma-selain`-kierroksella. Suunta 1 ehdottaa sen tilalle
selainikkunaa, joten sen valinta muuttaisi tuota päätöstä.

## Suunnat

| Suunta | Mitä muuttuu | Milloin oikea | Mitä maksaa |
| --- | --- | --- | --- |
| **1 Sivupalkki** | Selaimella on oma rivi kuvakkeiden alla. Nimi *Palvelimen selain*, ikkunan kuva, kehys ja tila näkyvät aina. Kapeassa sivupalkissa kuvake. Puhelimessa sama rivi kuin nyt, kehystettynä. | Ihminen tietää selaimen olevan olemassa ja etsii sitä. | Tietokoneella 49 pikseliä listojen tilaa eli noin puolitoista keskusteluriviä. Puhelimessa listat alkavat samasta kohdasta kuin nyt. Kapeassa sivupalkissa nimi on vain vihjeessä. Puhelimessa rivi on yhä valikon takana. |
| **2 Keskustelu** | Yläpalkissa Selain-painike, joka kertoo myös tilan. Sama painike avaa ja sulkee. | Selainta käytetään keskustelun rinnalla kuten editoria. | Yksi painike lisää jokaiseen keskusteluun, myös niihin, jotka eivät käytä selainta. Puhelimessa otsikko kaventuu kahdelle riville. Etusivulla painiketta ei ole. Selain on yhteinen kaikille keskusteluille, mutta painike näyttää keskustelun omalta. |
| **3 Tarve** | Vastauksessa kortti *energia.example vaatii kirjautumisen*. Kentän yllä kysymys, kun viestissä on sivuston osoite. Odotuksen ajaksi agentin pyyntö siirtyy kentän ylle. Painike avaa suoraan oikean sivun. | Ihminen ei tule ajatelleeksi selainta. | Selain ei löydy muuhun kuin kirjautumiseen. Kentän rivi kysyy myös turhaan, koska osoite ei kerro, vaatiiko sivu kirjautumisen. Kortti tarvitsee agentilta pyynnön, joka toimii myös selaimen ollessa kiinni. |

Kaikissa on samat hetket: Kiinni, Agentti käyttää ja Odottaa sinua, sekä
Puhelin. Nykyinen näyttää tuotteen samassa kohdassa. Kun selain on auki,
kokeile kirjautumista ja Valmis-painiketta: agentti jatkaa. Suunnissa 1 ja 2
kiinni ollut selain aukeaa tyhjälle välilehdelle, suunnassa 3 suoraan
kirjautumissivulle. Puhelimessa valikko on valmiiksi auki suunnassa 1 ja
Nykyisessä, koska rivi on siellä.

## Suositus

**Suunta 1.** Molemmat ihmiset tiesivät selaimesta ja etsivät sitä; heiltä
puuttui näkyvä nimi, ei uusi paikka. Suunta 1 korjaa juuri sen ja toimii joka
sivulla. Sen lisäksi ottaisin suunnasta 3 vastauksen kortin omana työnään,
koska puhelimessa sivupalkki on valikon takana ja kirjautumisen tarve syntyy
keskustelussa. Kentän yllä olevaa kysymystä en ottaisi: se kysyisi liian usein
turhaan. Suuntaa 2 en suosittele, koska se tuo yhteisen selaimen jokaiseen
keskusteluun.

## Mitä ylläpitäjän pitää päättää

1. Mikä suunta?
2. Vaihtuuko nimi *Oma selain* nimeksi *Palvelimen selain*? Nimi muuttuisi
   kaikkialla ja kaikilla kielillä.
3. Saako osoitinkuvakkeen vaihtaa selainikkunaan, vaikka osoitin on valittu
   aiemmin?
4. Tehdäänkö suunnan 3 vastauskortti lisäksi? Se vaatii, että agentti voi
   pyytää kirjautumista myös selaimen ollessa kiinni.

## Mikä on tuotannosta

Tuotannon osia ovat kuori, sivupalkki, yläpalkki, keskustelu, kenttä, selaimen
kortti, palkki ja kehys. Kierroksen omia ovat suuntien uudet osat, tilinappi
(tuotannon tilivalikko ei mahdu rakentajaan, `particularly-abstracted-rifle`)
ja piirretty verkkosivu. Puhelinkuva leveällä näytöllä ei ole upotettu sivu:
tuotannon mediakyselyihin vastataan 390 × 844 -näytön mukaan. Sisältö on
keksittyä.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-25-palvelinselaimen-loytyminen-1
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto>
```

`check-view.mjs` avaa sivun eristetyssä kehyksessä Habitatin
sisältökäytännöllä, vaaleana ja tummana, 1280 ja 390 pikselin levyisenä. Se
kulkee jokaisen suunnan tien selaimeen, kirjautuu, palauttaa ohjauksen ja
painaa jokaista ohjainta.
