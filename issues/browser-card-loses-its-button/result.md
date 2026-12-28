# Mihin painike jää, kun keskustelu jatkuu?

[Kierros 1 ja toteutusrajat](../../design-system/prototypes/rounds/2026-12-28-tie-selaimeen-1/NOTES.md). Paina **Jatka keskustelua** kolmesti ja etsi lautan aikataulu selaimesta. Vaihda suuntaa alareunasta tai näppäimillä 1–3. Kokeile sitten valikosta viittä käyntiä.

1. **Kaikki:** jokaiselta kortilta pääsee sen vielä avoimelle sivulle. Viidessä käynnissä on viisi painiketta.
2. **Uusin:** yksi painike viimeisellä selainkortilla. Tavalliset jatkoviestit vievät sen ylös.
3. **Kenttä:** yksi painike näkyy viestikentässä, kun keskustelun sivu on auki. Jos sivu on poissa, uusin kortti tarjoaa nykyisen selaimen katselua tai käynnistystä.

**Valitaanko Kenttä?** Suosittelen sitä, koska kaikilla kokeilluilla leveyksillä kolme jatkoviestiä vei kortin näkyvistä. Kenttä ei vaadi tietyn välilehden nostamista eteen. Palvelin kertoo ikkunan tunnisteen, sivuston ja otsikon, ei sitä, onko alkuperäinen sivu yhä siinä. Suuntien 1 ja 2 sivukohtainen avaus on simuloitu. Kutsuttu ei saa reittiä omistajan selaimeen.

Kierros ei muuta tuotetta. Valinta ja toteutus odottavat. Rakennus repojuuresta: `node design-system/prototypes/build-round.mjs rounds/2026-12-28-tie-selaimeen-1`.

Tarkistettu `check-round.mjs`:llä ja kierroksen `check-view.mjs`:llä eristetyssä Habitat-kehyksessä molemmissa teemoissa (390, 760, 900 ja 1280 px). Esimerkkikuvat: `/var/tmp/agent-keep/browser-card-loses-its-button/round-1/`. Myös `scripts/test-web-fast.sh` ja `server-browser.spec.ts` (19 testiä) läpäisivät.

## Toteutus

Suunta 2, **Uusin**, on toteutettu. Keskustelun uusin selainkortti valitaan historian järjestyksessä, ei sen mukaan, missä järjestyksessä vieritys on kortit lukenut; lukematon myöhempi ehdokas estää vanhemman painikkeen, kunnes se on luettu. Valmiin käynnin kortti säilyttää painikkeen, joka avaa selaimen nykytilan (*Avaa selain*), käynnistää sen (*Käynnistä selain*), vain katsoo toisen keskustelun agentin käyttäessä sitä (*Katso selainta*) tai kertoo paneelin olevan auki (*Selain näkyvissä*). Käyttökiellon syy näytetään ilman painiketta. Tilanne luetaan uudelleen painalluksella; avaaminen ei ota ohjausta, keskeytä agenttia eikä lataa vanhaa osoitetta. Vanhemmat kortit ovat merkintöjä, ja vihreä kehys kuuluu enää pyynnölle ja ohjaukselle. Kutsuttu näkee edelleen vain yhteenvedon. Tekstit ovat kaikilla katalogikielillä, ja selityskortit sekä UI-viite päivitettiin.

Tarkistettu: `scripts/test-web-fast.sh` (357 testitiedostoa, 3174 testiä), `server-browser.spec.ts` (21 testiä, mukaan lukien uusi uusimman kortin, käyttökiellon, 390 px:n ja näppäimistön tapaus) sekä fokuksessa uusi selainkortin tilan uudelleenluku. Kuvat: `/var/tmp/agent-keep/browser-card-loses-its-button/implementation/`.

## Changelog

- Valmiin selainkäynnin uusin kortti säilyttää painikkeen, jolla selaimen avaa tai käynnistää; vanhemmat selainkortit jäävät merkinnöiksi eivätkä enää korosta valmista käyntiä.
