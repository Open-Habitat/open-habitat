# Opasta vaihe kerrallaan · kierros 1

Missä ohje jatkuu painalluksen jälkeen? Kokeile ensin jakamista ja pysähdy juuri ennen **Jaa**-painiketta. Valitse sitten ylhäältä **Kysyn viikon päästä uudelleen**.

1. **Kohdassa** näyttää vain sen, mitä pitää tehdä nyt. Ei odotusta, mutta ei myöskään ohjetta, johon palata.
2. **Vastauksessa** jättää reitin luettavaksi. Osoituksen voi lopettaa ja tehdä työn listan varassa. **Suosittelen tätä:** jo ennen ensimmäistä painallusta näkee, missä vaiheessa toinen ihminen saa tiedoston.
3. **Mukana** vaihtaa ohjetta tilanteen mukaan. Kokeile avata itse tiedosto lukon sijaan. Jos odotat jokaista vastausta, pelkkään jakamiseen tulee tässä lähes kahdeksan sekuntia lisää.

Valittavana on, jääkö vastaukseen ohje ja riittääkö silloin selaimen tunnistama reitti ilman uutta mallivastausta joka välissä. Selain tuntee avoimen valikon ja oman luonnoksen. Palvelimelta tarvitaan tieto siitä, mikä on mahdollista ja onnistuiko jako, viestin lähetys tai mallinvaihto. Kolmas suunta vaatisi päätöksen myös siitä, saako agentti uusia tilatietoja ilman uutta kysymystä. Mitään näistä ei toteutettu tuotteeseen.

[Muistiinpanot, näppäimistö, videon tilakutsut ja tarkistukset](../../design-system/prototypes/rounds/2026-12-28-opasta-1/NOTES.md)

Rakennus repojuuresta: `node design-system/prototypes/build-round.mjs rounds/2026-12-28-opasta-1`. Avaa `design-system/prototypes/dist/2026-12-28-opasta-1/offline.html`. Suunnat vaihtuvat myös numeroilla 1–3, R aloittaa valitun tilanteen alusta.

Tarkistettu Chromiumissa eristetyssä näkymässä: 72 tehtävää loppuun, 216 vaihetta sekä käsin kulkien että suoraan avattuina, leveydet 390, 760, 900 ja 1280, vaalea ja tumma. Lisäksi poikkeustilanteet ja näppäimistöpolku. `check-round.mjs` ja `scripts/test-web-fast.sh` läpäisty. Synteettiset kuvat ovat gitin ulkopuolella hakemistossa `/var/tmp/agent-keep/guide-steps-1/pictures`.
