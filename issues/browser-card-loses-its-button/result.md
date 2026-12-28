# Mihin painike jää, kun keskustelu jatkuu?

[Kierros 1 ja toteutusrajat](../../design-system/prototypes/rounds/2026-12-28-tie-selaimeen-1/NOTES.md). Paina **Jatka keskustelua** kolmesti ja etsi lautan aikataulu selaimesta. Vaihda suuntaa alareunasta tai näppäimillä 1–3. Kokeile sitten valikosta viittä käyntiä.

1. **Kaikki:** jokaiselta kortilta pääsee sen vielä avoimelle sivulle. Viidessä käynnissä on viisi painiketta.
2. **Uusin:** yksi painike viimeisellä selainkortilla. Tavalliset jatkoviestit vievät sen ylös.
3. **Kenttä:** yksi painike näkyy viestikentässä, kun keskustelun sivu on auki. Jos sivu on poissa, uusin kortti tarjoaa nykyisen selaimen katselua tai käynnistystä.

**Valitaanko Kenttä?** Suosittelen sitä, koska kaikilla kokeilluilla leveyksillä kolme jatkoviestiä vei kortin näkyvistä. Kenttä ei vaadi tietyn välilehden nostamista eteen. Palvelin kertoo ikkunan tunnisteen, sivuston ja otsikon, ei sitä, onko alkuperäinen sivu yhä siinä. Suuntien 1 ja 2 sivukohtainen avaus on simuloitu. Kutsuttu ei saa reittiä omistajan selaimeen.

Kierros ei muuta tuotetta. Valinta ja toteutus odottavat. Rakennus repojuuresta: `node design-system/prototypes/build-round.mjs rounds/2026-12-28-tie-selaimeen-1`.

Tarkistettu `check-round.mjs`:llä ja kierroksen `check-view.mjs`:llä eristetyssä Habitat-kehyksessä molemmissa teemoissa (390, 760, 900 ja 1280 px). Esimerkkikuvat: `/var/tmp/agent-keep/browser-card-loses-its-button/round-1/`. Myös `scripts/test-web-fast.sh` ja `server-browser.spec.ts` (19 testiä) läpäisivät.
