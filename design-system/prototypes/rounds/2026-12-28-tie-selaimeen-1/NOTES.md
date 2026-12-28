# Mistä pääsen takaisin selaimeen?

Paina **Jatka keskustelua** kolmesti. Etsi lautan aikataulu selaimesta. Vaihda alhaalta suuntaa (myös 1–3 tai nuolinäppäimet). Valitse sitten **Viisi selainkäyntiä** ja vieritä ensimmäiseen käyntiin. Sen sivulla lukee laiturin numero.

Sivu alkaa juuri vastauksen valmistuttua. **Keskustelun alku** näyttää, miten painike tuli keskusteluun: ensin kysymys, sitten *Selain nyt · Katso*, sitten valmis käynti. Ylävalikosta pääsee suoraan myös kirjautumiseen, puhelimeen ja tilanteisiin, joissa selain on jo muualla tai kiinni. Suorat osoitteet esimerkiksi `?v=1&at=five`, `?v=2&at=login` ja `?v=3&at=later`.

## Mihin painike jää?

| Suunta | Mitä sillä saa | Mitä se maksaa |
| --- | --- | --- |
| 1 Kaikki | Vanhan vastauksen vierestä pääsee juuri sen välilehteen, jos käyntisivu on yhä siellä. | Viisi avointa käyntiä, viisi painiketta. Kohde pitää tunnistaa ja nostaa eteen. Vanha käynti pitää etsiä vierittämällä. |
| 2 Uusin | Viimeisellä selainkortilla on yksi painike. Vanhemmista saa käynnin tiedot. | Painike siirtyy vain, kun agentti käyttää selainta uudestaan. Kolme tavallista vuoroa riitti vierittämään sen piiloon. |
| 3 Kenttä | Yksi *Selain* viestikentässä pysyy paikallaan, kun tätä keskustelua varten avattu sivu on tallella. | Vie tilaa kentän muilta painikkeilta. Kun sivu on poissa, jäljelle jää reitti nykyiseen selaimeen uusimmalla kortilla. |

**Suosittelen Kenttää.** Juuri silloin kun lautta-aikataulua tekee mieli verrata valmiiseen viestiin, vastaus on jo ylempänä. Kentästä selaimen saa auki kadottamatta lukukohtaa. Paikkojen reunaa ei tarvitse muuttaa. Jos tärkeintä on palata tiettyyn vanhaan välilehteen, sen osaa vain Kaikki.

## Mitä painallus tekee?

Kortin nuoli ja teksti avaavat käynnin tiedot. Erillinen painike avaa selaimen, ei tietoja. Vihreä kehys kuuluu kirjautumispyyntöön ja ohjauksen palautukseen, ei valmiiseen käyntiin.

- *Avaa sivu* näyttää käynnin yhä avoimen sivun. *Selain* näyttää selaimen nykytilan. Avoimessa paneelissa lukee painikkeen paikalla *Selain näkyvissä*. Toiselle avoimelle välilehdelle pääsee suunnassa 1 painamalla *Näytä sivu*.
- Kun agentti sulki välilehtensä tai itse siirryit muualle, *Avaa selain* näyttää sen, mitä selaimessa nyt on. Kun Chrome ei käy, *Käynnistä selain* avaa uuden välilehden. Kumpikaan ei lataa vanhaa osoitetta uudelleen.
- *Katso selainta* ei keskeytä toisen keskustelun agenttia. Kuvan painaminen kysyy ohjauksen ottamisesta. Kirjautumista voi kokeilla ilman tunnuksia. Puhelimessa paneeli peittää keskustelun.
- Käyttökiellon kohdalla on syy, ei toimintoa. Kutsuttu näkee vain yhteenvedon, ei edes omistajan selaimen tilaa.

## Toteutus yhdelle tekijälle: Kenttä

1. Käytä `TurnBrowserSource`n jo lukemia omistajan käyntejä ja `browserConversations`in ikkunatietoa. Valitse uusin tunnettu käynti historian järjestyksessä, ei sen mukaan, missä järjestyksessä vieritys toi kortit luettaviksi. Älä lue koko historiaa painiketta varten. Uudelleenladattaessa yhteys syntyy vasta, kun käynti on luettu.
2. Vertaa tunnisteita `useServerBrowserState`n avoimiin ikkunoihin. Näytä kentän painike vain omistajalle, kun yhteys on tiedossa eikä aktiivisella kortilla jo ole toimintoa. Muuten tarjoa viimeisellä käynnillä selaimen nykytilan mukainen toiminto. Tarkista tila uudelleen painettaessa. Käytä samaa katselua ja käynnistystä kuin paikkojen reunassa. Älä ota ohjausta, avaa osoitetta historiasta tai päättele toisen keskustelun nimeä.
3. `BrowserTurnCard`: huomio vain pyynnölle ja ohjaukselle, toiminto tietopainikkeen sisarukseksi. Testaa erityisesti vieritys, paneelin sulkeminen, kirjautuminen, käyttörajoitus ja kutsuttu. Tuotannossa tekstit molemmille kielille ja kentän painike mukaan puhelimen tilanjakoon.

Ikkunan tunniste, sivuston alkuperä ja otsikko eivät todista, että sama sivu on yhä auki. Siksi Kenttä ei lupaa tiettyä sivua. Suuntien 1 ja 2 *Avaa sivu* olettaa enemmän kuin nykyinen katselu tarjoaa: luotettavan tiedon sivun säilymisestä ja mahdollisuuden valita välilehti. Ilman niitä käytä *Avaa selain* vain kerran, uusimmalla kortilla.

## Kokeilun rajat ja tarkistus

Tuotannosta ovat viestit, selainkortti tietoineen, paneeli, kehys, painikkeet ja tyylit. Kentän työkalut ja paneelin yläpalkki on rajattu kokeiltaviin toimintoihin. Viestien kopiointi vie tekstin luonnokseen. Sivut, ikkunat ja agentin vastaukset ovat paikallisia esimerkkejä. Sivulla ei ole yhteyttä oikeaan selaimeen.

```sh
cd design-system/prototypes
r=2026-12-28-tie-selaimeen-1
node build-round.mjs rounds/$r
node check-round.mjs rounds/$r --out "$TMPDIR/check"
node rounds/$r/check-view.mjs dist/$r/offline.html "$TMPDIR/view"
```
