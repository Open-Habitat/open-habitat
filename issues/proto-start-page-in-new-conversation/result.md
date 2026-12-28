# Kuinka paljon aloitussivua ennen ensimmäistä viestiä?

[Ensimmäinen kierros ja kokeiluohjeet](../../design-system/prototypes/rounds/2026-12-27-aloitussivu-1/NOTES.md) odottavat valintaa. Uuden keskustelun työtilanapit ja `#` toimivat entiseen tapaan.

1. **Tavoitteet** tuo valmiin viestin kenttään yhdellä painalluksella. Esittely jää työtilan omalle sivulle.
2. **Koko sivu** näyttää heti, mitä työtilassa tehdään. Pitkää sivua vieritetään kentän yläpuolella.
3. **Rivi** näyttää esittelyn alun ja aloitusten määrän. Avaaminen maksaa yhden painalluksen, mutta valinnan voi jättää voimaan juuri tässä työtilassa.
4. **Lähtökohta** jättää tilan tyhjäksi kuten nyt.

Suosittelen **riviä**. Useimmiten kirjoittaja tietää jo asiansa. Kun työtila on vieras, hän näkee silti heti, mistä apu löytyy. Kokeile hetkiä 1 ja 5 sekä oman tekstin suojaa hetkessä 6.

Missään ehdotuksessa tavoite ei lähetä viestiä. Jos olet jo kirjoittanut, saat lukea lisäyksen ja valita **Lisää loppuun** tai **Peru**. Kirjoittaminen supistaa aloitussivun. Jos työtilalla ei ole sivua, mitään ei tarjota.

**Valinta:** mikä neljästä? Käykö, että uuden keskustelun kentässä myös heti käynnistyväksi merkitty tavoite odottaa lähettämistä ja omaa tekstiä voi vain täydentää?

Toteutus tarvitsee nykyisen työtilakohtaisen aloitussivun ja tavoitteen tiedot. Suunnassa 3 tarvitaan lisäksi avausvalinta työtiloittain. Kierroksessa tiedot ovat esimerkkejä ja muisti kestää saman hetken ajan. Tuotetta ei muutettu.

`build-round.mjs` ja `check-round.mjs` läpäisty (96 kuvaa). Lisäksi katsottu neljä suuntaa × kymmenen hetkeä × 390, 760, 900 ja 1280 px × vaalea ja tumma Habitatin sisältörajauksilla eristetyssä Chromium-kehyksessä. Kokeiltu myös vähennetty liike, vaihto napilla ja `#`-valinnalla, kohdistus, painikkeiden ja kentän sijainti, pitkän sivun vieritys, rivin muisti sekä luonnoksen säilyminen. Kuvat jäivät tarkistusajon tilapäiseen `start.wPjhq7`-hakemistoon versionhallinnan ulkopuolelle.

Valittu suunta oli **Koko sivu** (2). Toteutus on @start-page-in-new-conversation; kierroksen kuvat ja havainnot jäivät sellaisenaan.
