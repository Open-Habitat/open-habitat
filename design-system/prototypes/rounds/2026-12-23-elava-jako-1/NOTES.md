# Elävä jako, kierros 1

Jaettu tuotos seuraa agentin uusia versioita. Kun agentti tekee hinnastosta uuden version, saajat näkevät sen samasta jaosta.

**Akseli: kuinka paljon omistaja päättää yksittäisestä päivityksestä.**

| Suunta | Mitä uusi versio tekee | Milloin oikea | Hinta |
| --- | --- | --- | --- |
| 1 Seuraa aina | Näkyy saajille heti | Tuotos on seurantaa, ja tuorein on aina paras | Virhe näkyy saajille, kunnes agentti korjaa sen tai omistaja lopettaa jaon |
| 2 Voit palata | Näkyy saajille heti. Omistajan kortissa lukee *Meni jakoon klo 14.20* ja on *Palauta klo 13.02* | Jaon pitää pysyä ajan tasalla ilman vaivaa, mutta virheen pitää olla peruttavissa | Saaja voi ehtiä nähdä virheen ennen palautusta |
| 3 Agentti ehdottaa | Odottaa, kunnes omistaja painaa *Julkaise* | Saajat tekevät päätöksiä sisällön perusteella | Jako vanhenee, kun omistaja ei ole paikalla. Tämä on aiempi *Päivitä jako* yhdellä painalluksella |

**Suositus: 2 Voit palata.** Se toteuttaa ajatuksen, että agentti pitää jaon ajan tasalla, eikä omistajan tarvitse tehdä mitään, kun kaikki on kunnossa. Tilanne *Uudessa versiossa virhe* näyttää eron: suunnassa 1 virheelle ei ole omaa painiketta, suunnassa 3 myös hyvä versio jää odottamaan.

## Sivu

Lab-palkista valitaan, katsooko **Aino** (jakaa) vai **Matti** (saa), ja tilanne. *Agentti tekee uuden version* tuo seuraavan version kesken katselun, myös silloin kun Matti lukee. *Matti näkee aiemmat versiot* toimii kaikissa suunnissa. Palkin viimeinen rivi kertoo, minkä version kukin näkee.

Versiot: klo 13.02 ensimmäinen, klo 14.20 laukun hinta korjattu, klo 14.42 tuotekoodit lisätty mutta sadetakki pudonnut pois, klo 15.06 sadetakki takaisin.

## Mitä kierros ehdottaa kaikkiin suuntiin

- **Saaja näkee nykyisen version**, ajan (*Päivitetty klo 14.20*) ja agentin yhden rivin muutoksesta. Listalla ja sivupalkissa on merkintä, kunnes hän avaa sen. Monta päivitystä on yksi merkintä, eikä niistä tule ilmoitusta.
- **Sisältö ei vaihdu lukijan alta.** Avoimen tuotoksen ylle tulee rivi ja *Näytä nykyinen*.
- **Aiemmat versiot ovat saajalta oletuksena piilossa**, koska päivitys usein korjaa virheen. Jos ne näytetään, takaisin vedetty versio ei ole mukana.
- **Tuotoksen poisto päättää jaon.** Aiempi versio ei tule tilalle. Saajan listalla lukee *Tuotos poistettiin klo …* tai *Aino lopetti jaon klo …*, ja rivin voi poistaa.
- **Kortti kertoo, kuka näkee juuri sen version.** Vanhalla versiolla on lukko ja jaossa olevalla saajat.
- **Agentti kertoo jaosta vastauksessaan.** Se saa tiedon tarjouskomennon tuloksesta (rivin voi avata keskustelussa): tila ja saajien määrä, ei nimiä.

Suunnassa 2 palautus pysäyttää päivitykset, kunnes omistaja painaa *Jaa tämä ja jatka*. Muuten agentin seuraava versio voisi viedä saman virheen takaisin jakoon. Samalla tavalla jaon voi pitää yhdessä versiossa.

## Julkinen linkki

Suositus: pysyy jäädytettynä. Linkin avaajia ei tunneta, eikä heille voi kertoa palautuksesta. Uusimman version kortti sanoo *Julkinen linkki näyttää yhä version klo 13.02*, ja *Vie linkkiin* vaihtaa version samaan osoitteeseen. Tilanne *Myös julkinen linkki* näyttää tämän.

## Nykyinen lupaus jäädytetystä kopiosta

Elävä jako muuttaa lupauksen, joka on nyt kolmessa paikassa:

- Jakovalikko sanoo: ”Jaat tämän version. Uudet versiot eivät näy siinä.” Kierroksessa on uusi teksti jokaiselle suunnalle.
- Agentin ohje (`internal/daemon/host-context.md`) sanoo, että näkymä on jäädytetty kopio ja vain ihminen jakaa. Kopiot pysyvät jäädytettyinä, mutta agentin pitää tietää, että uusi tarjous voi päivittää jaon.
- ADR 0032 sanoo, ettei jako seuraa myöhempiä vientejä eikä agentilla ole jakamiseen toimintoa.

Suunnissa 1 ja 2 agentti saa uuden vallan: se voi vaihtaa sisällön, jonka muut jo näkevät. Harhaan johdettu agentti voisi siis lähettää sisältöä saajille. Saajia se ei voi lisätä, vaihtaa eikä poistaa, mutta tuotoksen poistaminen päättää jaon. Suunnassa 3 agentin valta ei kasva. Suunta 1 tai 2 vaatii ADR 0032:n muutoksen ennen toteutusta.

Vanhat jaot tehtiin jäädytetyn kopion lupauksella, joten niiden ei pidä alkaa seurata uusia versioita itsestään.

## Mitä näkymä olettaa hostilta

- Uusi versio on saman omistajan tarjous samasta lähdepolusta samassa keskustelussa. Polku on jo tarjouksen tiedoissa (`source`). Toisessa keskustelussa tehty versio ei päivitä jakoa.
- Gateway pitää jaon tuotoksella, ei yhdellä viennillä, ja kirjaa jokaisesta jaetusta versiosta tiivisteet kuten nyt. Se tietää nykyisen version, ajan ja omistajan pysäytyksen.
- Tarjouskomento saa valinnaisen yhden rivin muutostiedon (`--change`) ja palauttaa jaon tilan. Kumpaakaan ei ole vielä.
- Palautettava versio on yhä tallessa omistajan kotihakemistossa.
- Jo avattu sivu jää saajan ruudulle, kunnes hän lataa sen uudelleen tai vaihtaa version. Palautus ei pyyhi luettua.

Tiedostoryhmä toimii samoin. Matin listan *Messuosaston kuvat* näyttää, miten uudet tiedostot merkitään.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Saako agentti vaihtaa sisällön, jonka muut jo näkevät, ilman omistajan painallusta? (Suositus: kyllä nimetyille ihmisille samalla palvelimella. Jos ei, suunta on 3.)
3. Pysähtyvätkö päivitykset palautuksen jälkeen, kunnes omistaja jatkaa niitä? (Suositus: kyllä.)
4. Näkeekö saaja aiemmat versiot? (Suositus: ei.)
5. Pysyykö julkinen linkki jäädytettynä? (Suositus: kyllä, ja *Vie linkkiin* vaihtaa version.)

## Rakentaminen ja tarkistus

Tuotannon osia ovat sovelluskehys, OfferCard, OfferActions ja sen jakovalikko, ViewHeader, ViewSplit, keskustelu ja Tuotokset-sivun luokat. Kortin tilarivi, tuotoksen yllä oleva versiolista tai vertailu ja saajan päivitysrivit ovat kierroksen omia. Henkilöt ja sisältö ovat keksittyjä.

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-23-elava-jako-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-23-elava-jako-1 --out <kuvahakemisto>
```
