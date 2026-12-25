# Palvelimen selaimen löytyminen: kierros 1 odottaa valintaa

Kierros: `design-system/prototypes/rounds/2026-12-25-palvelinselaimen-loytyminen-1/`
(rakennus ja koko perustelu sen `NOTES.md`:ssä).
Akseli: mikä vie ihmisen palvelimen selaimen luo.

## Mikä sen piilottaa nyt

- Kymmenellä keskustelulla sivupalkissa on enää hiiren osoitin ilman nimeä.
- Se on ainoa paikka, jolla ei ole painikkeen pohjaa.
- Kapeassa sivupalkissa ja editorin rinnalla sitä ei ole lainkaan.
- Puhelimessa selain aukeaa valikon alle, joten painallus ei näytä tekevän mitään.
- Haku ei löydä sitä, ja nimi *Oma selain* voi tarkoittaa myös omaa selainta.

## Suunnat

1. **Sivupalkki** (suositus): oma rivi, jossa nimi *Palvelimen selain*,
   ikkunan kuva ja tila näkyvät aina. Vie tietokoneella 49 pikseliä listoilta,
   puhelimessa ei mitään.
2. **Keskustelu**: Selain-painike yläpalkissa. Tuo yhteisen selaimen jokaiseen
   keskusteluun ja kaventaa otsikkoa puhelimessa.
3. **Tarve**: painike agentin vastauksessa ja kentän yllä. Auttaa vain
   kirjautumisessa, ja kentän rivi kysyy joskus turhaan.

Suosittelen suuntaa 1 ja sen lisäksi suunnan 3 vastauskorttia omana työnään.

## Mitä näkymä olettaa hostilta

Suunnat 1 ja 2 käyttävät nykyistä selaimen tilaa. Suunnan 3 vastauskortti
vaatii uuden: agentin pyyntö ja sivuston osoite myös selaimen ollessa kiinni,
sekä selaimen avaaminen suoraan siihen osoitteeseen.

## Päätettävää

1. Mikä suunta?
2. Vaihtuuko nimi *Oma selain* nimeksi *Palvelimen selain*?
3. Saako osoitinkuvakkeen vaihtaa selainikkunaan? Osoitin on aiempi päätös.
4. Tehdäänkö suunnan 3 vastauskortti?

Suunnasta riippumattomat virheet ovat saapuvissa:
@nearly-like-mailbox (puhelimen valikko) ja @exorbitantly-oceanic-oatmeal
(kapea sivupalkki ja puuttuva pohja).
