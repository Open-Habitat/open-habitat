# Jatka uudessa keskustelussa

Vertailun kysymys: **missä kohdassa haluat päättää siirrosta?** Reittisivun
runko on valmis. Kaksi työntekijää viimeistelee karttaa ja kuvia. Agentti on
kirjoittanut seuraavan aloitusviestin. Uusi keskustelu alkaa siitä samassa
työtilassa, ei vanhan historian kopiosta. Aloite tulee ennen arkistointia,
ei arkistossa olevan keskustelun työntekijäluettelosta.

Valitse alhaalta suunta (myös 1–3 tai nuolinäppäimet). Valitse ylhäältä
**Onnistuu**, **Ei käynnisty** tai **Kartta kysyy**. Suunnan tai tilanteen
vaihto aloittaa kokeen alusta, samoin **Alusta** tai R kentän ulkopuolella.

- **Suoraan**: päätös ehdotuksen perusteella. Voit katsoa viestin, mutta
  yhdellä painalluksella pääset uuteen keskusteluun. Nopein tutussa työssä;
  väärä rajaus näkyy helposti vasta siirron jälkeen.
- **Tarkista**: päätös ennen lähetystä. Muokkaa viestiä ja kokeile jättää
  Kuvat pois. Sen merkki ja vastausvastuu jäävät vanhaan keskusteluun, joka
  pysyy käytössä. Täydellä valinnalla vanha arkistoituu. Paras rajauksen
  vaihtuessa, mutta työlista vaatii huomiota myös rutiinisiirrossa.
- **Kuittaa**: päätös vasta kun uusi agentti on kertonut, mitä ymmärsi ja
  mitkä työt se ottaisi vastuulleen. Se vain lukee, kunnes hyväksyt. Voit
  kieltäytyä ja jatkaa alkuperäisessä. Väärä tulkinta ehtii näkyä ennen työtä,
  mutta kuittausta pitää odottaa ja se vaatii toisen painalluksen.

**Suositus: Suoraan** tavalliseen vaihdokseen. Kun tavoite ja tekijät
pysyvät samoina, kiinnostavin tieto on ensimmäinen vastaus eikä uusi
hyväksyntä. Jos työn rajaus samalla muuttuu, Tarkista antaa ihmiselle
mahdollisuuden korjata sen ennen lähetystä. Tämä on arvio, ei päätös.

## Mitä kokeilu olettaa

Kokeile kirjoittaa luonnos ennen vaihtoa. Se seuraa kirjoituskenttään
lähettämättä, jos alkuperäinen arkistoituu, ja jää muuten alkuperäiseen.
Aloitusviesti on siitä erillinen. Epäonnistuminen tapahtuu kerran ennen
vastuun vaihtoa. Uusinta jatkaa samalla viestillä ja valinnalla. Vain yksi
jatko voi ilmestyä. Kysymys pysäyttää siirron: vanha keskustelu välittää
valitun vastauksen, uusi näkee ratkaisun eikä kysy uudestaan. Avaa merkit
kentän yltä ja käy lukemassa vanhat viestit myös siirron jälkeen.

**Nykyinen toiminto ei riitä tähän.** Habitatin ajon päivitys voi siirtää
ajon näkyvyyden alarivillä. Se ei siirrä käynnissä olevia odotuksia eikä
estä vanhaa pääagenttia vastaamasta työntekijälle. Tässä esitetty yksi
vastaaja, odotusten jatkuminen, turvallinen uusinta, lukukuittaus ja
arkistointi vasta onnistuneen vastaanoton jälkeen ovat simulaation oletuksia.
Kierros ei ratkaise niiden toteutusta tai todista kilpatilanteiden turvallisuutta.

Selain näyttää synteettistä keskustelua tuotannon kehyksessä, aikajanalla,
sivupalkissa ja kirjoituskentässä. Työntekijärivi käyttää tuotannon merkkejä
ja tyylejä paikallisella tilalla. Muu navigointi ja palvelutoiminnot eivät
kuulu kokeeseen. Vastaukset ovat käsikirjoitettuja, myös vapaaseen tekstiin.
Mitään ei lähetetä, ajeta tai tallenneta palvelimelle.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-14-vaihda-keskustelua-1
node design-system/prototypes/check-round.mjs rounds/2026-12-14-vaihda-keskustelua-1 --out "$TMPDIR/kuvat"
```
