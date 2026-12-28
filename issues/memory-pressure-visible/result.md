# Palvelin pääsisällössä · kierros 3

Paina **Palvelin** kesken viestin. Myös kentän varoitus vie samaan paikkaan. Palaa painamalla Palvelin uudestaan tai selaimen Takaisin. Luonnos säilyy.

1. **Yksi sivu** näyttää heti myös prosessit. Vertailu käy nopeasti, mutta pelkkää varoitusta selvittävä saa paljon luettavaa.
2. **Kasvava kortti** näyttää ensin keskustelut tai tilit. **Avaa seuranta** levittää taulukon samalle sivulle. Suosittelen tätä: työn tunnistaa keskustelun nimestä jo ennen ohjelman valintaa, myös puhelimessa.
3. **Rinnakkain** jättää keskustelun käyttöön. Kokeile vetää jakajaa vasemmalle. Kun tilaa ei riitä, esimerkiksi 900 pikselin ikkunassa, palvelin vie koko pääsisällön.

Valittavana on tietojen paikka. Kokeile vielä ylläpitäjänä *Kuorma muualla* ja avaa tilin alta ohjelma. Käyttäjä saa koneen lukemat, omat työt ja yhden muun käytön summan. Ylläpito tarvitsee rajatun lukulähteen tilien yli. Omaan työhön tarvitaan turvallinen tunnistus ja vahvistus pysäytyksestä. Tuote ei vielä mittaa eikä pysäytä mitään tämän kokeilun perusteella.

[Muistiinpanot](../../design-system/prototypes/rounds/2026-12-28-server-resources-3/NOTES.md) kuvaavat osoitteet, lukuoikeudet, säilytyksen, videon ohjauksen ja tarkistukset. Kierros käyttää toisen kierroksen mittausmallia ja tuotteen omaa keskustelua ja jaettavaa paneelia. Kuvat syntyvät hakemistoihin `$OUT/round` ja `$OUT/view`.

## Palvelimen tila · kierros 2

Palvelin on nyt omana kohtanaan vasemmassa reunassa. Mikä siitä aukeaa?

- **Kortti** näyttää samassa tilassa koneen, keskustelut ja niiden käytön. Prosessiin pääsee avaamalla keskustelun. Suosittelen tätä: syy ja mahdollinen apu löytyvät lähtemättä keskustelusta.
- **Työpuu** näyttää heti myös ohjelmat ja niiden lapset. Etenkin ylläpitäjällä muut tilit jäävät helposti ensimmäisen puun alle.
- **Seuranta** antaa haulle, lajittelulle ja vertailulle koko sivun. Reunasta sinne pääsee pienen yhteenvedon kautta.

Odota ensin 20 sekuntia. Avaa *Kuvien käsittely* ja `magick`, kokeile pysäytystä. Valitse sitten *Kuorma muualla* ja vaihda käyttäjästä ylläpitäjäksi. Avaa `havu`. Paina **Mt/s** nähdäksesi levyn käytön, **Tili** nimen mukaan. Vertaa vielä *Katko klo 13.46*.

Ylläpitäjä näkee tilit ja prosessit, muut vain omat työnsä ja muun käytön summan. Kokeilun yläpalkista voi verrata kahta väljempää rajaa: muiden komennot ja otsikot ylläpitäjälle tai tilisummat kaikille. En suosita kumpaakaan. Päättäkää myös, riittääkö vuorokausi koneen historiaa ja säilyykö se käynnistyksen yli.

Kierros tarvitsee yhteiset mittaukset, tilin ja prosessin turvallisen kohdistuksen sekä oman työn päättymisen kuittauksen. Se ei anna oikeuksia, käynnistä päätettä tai muuta tuotetta. [Kierroksen muistiinpanot](../../design-system/prototypes/rounds/2026-12-28-server-resources-2/NOTES.md) kuvaavat tietorajat, pisteen syttymisen ja poistumisen, videon ohjauksen ja kuvien tuottamisen (`$OUT/round`, `$OUT/view`). Kokeiltu molemmissa teemoissa eristetyssä näkymässä leveyksillä 390, 760, 900, 1280 ja 1600, myös liike vähennettynä.

## Kierros 1 · aiemmat vaihtoehdot ennen päätöstä paikasta ja ylläpidon näkyvyydestä

Missä muistin vähenemisen huomaa ja mistä katkon löytää myöhemmin?

- **Sivu** näyttää ylläpitäjälle tunnin ja vuorokauden. Käyttäjä saa ohjeen kirjoittaessaan. Lukujen tutkiminen vie pois keskustelusta.
- **Reuna** pitää tilanteen ja oman työn saatavilla, mutta vie tilaa myös tavallisena päivänä.
- **Keskustelu** säilyttää varoituksen työn kohdalla. Ylläpitäjä ei voi katsoa tilannetta ennakkoon.

Suosittelen Sivua ilman tilikohtaisia lukuja. Valitse ensin suunta ja sitten, saako ylläpitäjä nähdä tilien käytön. **Tileittäin** auttaa kysymään apua oikealta ihmiseltä, mutta kertoo samalla, milloin hän käyttää konetta. Kokeile käyttäjänä oman työn pysäytystä ja yhteyden paluuta. Ylläpitäjänä valitse *Mitä tapahtui klo 13.46?* ja paina kuvaajien alta **Katko**.

Kierros olettaa ajoitetut palvelimen lukemat, selaimen oman yhteyshavainnon ja vahvistuksen omasta työstä. Muistin loppumista ei päätellä katkosta. Tietorajat, säilytys, rakennus ja videon ohjaus ovat [kierroksen muistiinpanoissa](../../design-system/prototypes/rounds/2026-12-28-server-resources-1/NOTES.md).

Sulje ylläpito rastista nähdäksesi ylläpitäjän varoituksen keskustelussa. Takaisin pääsee varoituksesta tai tilivalikosta. Reunassa pieni merkki on tilin vieressä, puhelimessa valikon alalaidassa. Se avaa ikkunan siirtämättä keskusteluja.

Tarkistus: vertasin kaikkia kolmea suuntaa synteettisen labin ylläpitoon ja keskusteluun. Käytössä ovat tuotannon sovelluskehys, sivupalkki, keskustelun yläpalkki, viestit ja kirjoituskenttä. Ylläpidon valikko käyttää tuotannon osioita ja tyylejä; vain uusi sivu on kokeiltavissa. Lisäksi yhteinen kierrostesti sekä eristetty näkymä molemmissa teemoissa leveyksillä 390, 760, 900 ja 1280. Kuvat voi tuottaa uudelleen muistiinpanojen komennoilla hakemistoihin `$OUT/round` ja `$OUT/view`. Testit käyttävät keksittyjä tietoja. Tuote ei vielä mittaa eikä varoita tämän kierroksen perusteella.
