# Opasta vaihe kerrallaan · kierros 1

Missä ohje jatkuu painalluksen jälkeen? Kokeile ensin jakamista ja pysähdy juuri ennen **Jaa**-painiketta. Valitse sitten ylhäältä **Kysyn viikon päästä uudelleen**.

1. **Kohdassa** näyttää vain sen, mitä pitää tehdä nyt. Ei odotusta, mutta ei myöskään ohjetta, johon palata.
2. **Vastauksessa** jättää reitin luettavaksi. Osoituksen voi lopettaa ja tehdä työn listan varassa. **Suosittelen tätä:** jo ennen ensimmäistä painallusta näkee, missä vaiheessa toinen ihminen saa tiedoston.
3. **Mukana** vaihtaa ohjetta tilanteen mukaan. Kokeile avata itse tiedosto lukon sijaan. Jos odotat jokaista vastausta, pelkkään jakamiseen tulee tässä lähes kahdeksan sekuntia lisää.

Valittavana on, jääkö vastaukseen ohje ja riittääkö silloin selaimen tunnistama reitti ilman uutta mallivastausta joka välissä. Selain tuntee avoimen valikon ja oman luonnoksen. Palvelimelta tarvitaan tieto siitä, mikä on mahdollista ja onnistuiko jako, viestin lähetys tai mallinvaihto. Kolmas suunta vaatisi päätöksen myös siitä, saako agentti uusia tilatietoja ilman uutta kysymystä. Mitään näistä ei toteutettu tuotteeseen.

[Muistiinpanot, näppäimistö, videon tilakutsut ja tarkistukset](../../design-system/prototypes/rounds/2026-12-28-opasta-1/NOTES.md)

Rakennus repojuuresta: `node design-system/prototypes/build-round.mjs rounds/2026-12-28-opasta-1`. Avaa `design-system/prototypes/dist/2026-12-28-opasta-1/offline.html`. Suunnat vaihtuvat myös numeroilla 1–3, R aloittaa valitun tilanteen alusta.

Tarkistettu Chromiumissa eristetyssä näkymässä: 72 tehtävää loppuun, 216 vaihetta sekä käsin kulkien että suoraan avattuina, leveydet 390, 760, 900 ja 1280, vaalea ja tumma. Lisäksi poikkeustilanteet ja näppäimistöpolku. `check-round.mjs` ja `scripts/test-web-fast.sh` läpäisty. Synteettiset kuvat ovat gitin ulkopuolella hakemistossa `/var/tmp/agent-keep/guide-steps-1/pictures`.

## Toteutus: liite ja kysymys

**Kohdassa** on ensimmäisenä toteutettu liitetiedostolle. Kun *Agent can show places* on käytössä ja keskustelun omistaja kysyy, miten tiedosto lähetetään kysymyksen kanssa, agentti voi tarjota `send-attachment`-opastuksen. Selain osoittaa liitepainiketta, kirjoituskenttää ja lähetyspainiketta sitä mukaa kuin ne ovat tarpeen. Myös tiedoston pudottaminen toimii. Opastus ei siirrä kohdistusta eikä lähetä mitään; lopettaminen ei muuta luonnosta. Jos näyttötila ei riitä, ohje nousee kirjoitusalueen yläpuolelle ja kehys jää painikkeeseen. Vasta vahvistettu viesti liitteineen saa loppurivin. Suora vastaus opastuksen vuorossa ei sulje opastusta, erillinen viesti sulkee. Sivulta poistumisen tai uudelleenlatauksen jälkeen opastus ei aukea itsestään.

Tuotoksen jakaminen valitulle henkilölle jää seuraavaan osaan. Käynnissä olevan keskustelun mallille ei ole vaihtopainiketta: nykyisellä valitsimella valitaan uuden keskustelun malli. Agentin ohje kertoo nämä rajat. Ensimmäinen vaihe käyttää tavallista nostoa. Toisesta vaiheesta lähtien `TaskStepNote` näyttää lyhyen Rajauksen; liikkeen vähentämistä noudatetaan ja painikkeita voi käyttää odottamatta animaatiota.

Tarkistettu 1440 ja 390 pikselin näkymässä. Näppäimistö, tiedostonvalinnan peruminen, pudotus, Esc ja luonnoksen säilyminen, viivästetty hyväksyntä, hylkäyksen syy ja paluu ilman automaattista osoitusta. Yhdistetyssä `agent-show.spec.ts`-ajossa 19 tapausta meni läpi ja 12 vapaaehtoista kuvaotosta ohitettiin. Kaikki kolme opastustapausta menivät läpi erikseen myös Rajauksen kytkemisen jälkeen CPU-hidastuksella 2 ja vastausviiveen hajonnalla 200 ms. Testi varmistaa, että juuri siirtymät kirjoittamiseen ja lähettämiseen saavat lyhyen Rajauksen. Hidastetussa kokeessa natiivi viesti saattoi näkyä ennen lähetyksen kuittausta; yksikkötesti erottaa silloin täsmäävän uuden omistajan viestin samasta tekstistä agentin vastauksessa. Kohdistetut daemonin ja CLI:n Go-testit (`-race`), sopimus- ja viitetarkistukset sekä `scripts/test-web-fast.sh` (3 187 testiä) läpäisty. Ruudunlukijan ääntä tai asennettua palvelinta ei testattu.

## Changelog

- Behind **Agent can show places**, the agent can point out how to send a question with a file, one step at a time.
