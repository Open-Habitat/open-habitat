# Mihin katsoa? · 1

Katso ensin viestikenttää. Kokeile samaa kysymystä kaikilla kolmella tavalla, ensin leveällä näytöllä ja sitten liitepainikkeen lyhyellä matkalla. Valinnassa **Mallista liitteeseen** vaihda mallia, niin näet, mistä seuraava osoitus lähtee.

**Mikä vie katseen vastauksesta painikkeeseen?** Matka kuljettaa laatikon, Rajaus sulkee kehyksen painikkeen ympärille, Jälki piirtää reitin ja kutsuu vielä, jos alku meni ohi. Suosittelen **Jälkeä** agentin näyttämiin kohtiin ja vaiheiden vaihtuessa. Ohjeen voi lukea heti eikä muu näkymä tummu. Samanvärinen nuoli ja paikasta kertova vastaus jäävät myös ilman liikettä. Riittääkö tämä, vai kaipaako silmä koko laatikon liikettä?

[Kierroksen muistiinpanot](../../design-system/prototypes/rounds/2026-12-28-katse-1/NOTES.md) kertovat ajat, toiston hinnan, avauskutsut, ruudunlukijan ilmoituksen ja toteutuksen rajauksen. Ei uutta host-tietoa: sijainti lasketaan näkyvästä painikkeesta. Vain kokeilu, ei tuotemuutoksia. Valinta ja havaittavuus ensikertalaisella ovat avoinna.

## Tarkistukset

- `node design-system/prototypes/build-round.mjs rounds/2026-12-28-katse-1` ja yhteinen `check-round.mjs` (56 kuvaa). Erillinen `check-view.mjs` ajoi kummankin teeman Habitatin sisältöpolitiikalla `sandbox="allow-scripts"`-kehyksessä leveyksillä 390, 700, 900, 1000, 1440 ja 2560. Kohteet, keskeytykset, kirjoittaminen, vaiheen vaihto ja vähennetty liike toimivat. Selainpainikkeen liikkeet katsottu 50 ms:n välein molemmissa teemoissa (208 kuvaa).
- 4× CPU-hidastus, selainpainike, 36 yhdistelmää. Viimeisessä ajossa 3 616 ruutunäytettä, pisin väli 16,8 ms. Edellisessä saman version ajossa kaksi noin 33 ms:n väliä (Rajaus 1440 ja Jälki 2560, vaalea). Kummassakaan ei muutoksia mitattujen elementtien sijainneissa liikkeen aikana. Yksittäistä ruudun väliin jäämistä ei voi sulkea pois. Kuvat ja mittauslokit: `/var/tmp/agent-keep/lead-eye-1-20261228/`.
- `scripts/test-web-fast.sh` (3 170 testiä) ja `scripts/test-focused.sh --area browser --spec agent-show.spec.ts` (7 testiä) läpi.
