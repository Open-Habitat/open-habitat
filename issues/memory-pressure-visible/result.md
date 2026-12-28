# Palvelimen tila · kierros 1

Missä muistin vähenemisen huomaa ja mistä katkon löytää myöhemmin?

- **Sivu** näyttää ylläpitäjälle tunnin ja vuorokauden. Käyttäjä saa ohjeen kirjoittaessaan. Lukujen tutkiminen vie pois keskustelusta.
- **Reuna** pitää tilanteen ja oman työn saatavilla, mutta vie tilaa myös tavallisena päivänä.
- **Keskustelu** säilyttää varoituksen työn kohdalla. Ylläpitäjä ei voi katsoa tilannetta ennakkoon.

Suosittelen Sivua ilman tilikohtaisia lukuja. Valitse ensin suunta ja sitten, saako ylläpitäjä nähdä tilien käytön. **Tileittäin** auttaa kysymään apua oikealta ihmiseltä, mutta kertoo samalla, milloin hän käyttää konetta. Kokeile käyttäjänä oman työn pysäytystä ja yhteyden paluuta. Ylläpitäjänä valitse *Mitä tapahtui klo 13.46?* ja paina kuvaajien alta **Katko**.

Kierros olettaa ajoitetut palvelimen lukemat, selaimen oman yhteyshavainnon ja vahvistuksen omasta työstä. Muistin loppumista ei päätellä katkosta. Tietorajat, säilytys, rakennus ja videon ohjaus ovat [kierroksen muistiinpanoissa](../../design-system/prototypes/rounds/2026-12-28-server-resources-1/NOTES.md).

Sulje ylläpito rastista nähdäksesi ylläpitäjän varoituksen keskustelussa. Takaisin pääsee varoituksesta tai tilivalikosta. Reunassa pieni merkki on tilin vieressä, puhelimessa valikon alalaidassa. Se avaa ikkunan siirtämättä keskusteluja.

Tarkistus: vertasin kaikkia kolmea suuntaa synteettisen labin ylläpitoon ja keskusteluun. Käytössä ovat tuotannon sovelluskehys, sivupalkki, keskustelun yläpalkki, viestit ja kirjoituskenttä. Ylläpidon valikko käyttää tuotannon osioita ja tyylejä; vain uusi sivu on kokeiltavissa. Lisäksi yhteinen kierrostesti sekä eristetty näkymä molemmissa teemoissa leveyksillä 390, 760, 900 ja 1280. Kuvat voi tuottaa uudelleen muistiinpanojen komennoilla hakemistoihin `$OUT/round` ja `$OUT/view`. Testit käyttävät keksittyjä tietoja. Tuote ei vielä mittaa eikä varoita tämän kierroksen perusteella.
