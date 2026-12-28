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

Käynnissä olevan keskustelun mallille ei ole vaihtopainiketta: nykyisellä valitsimella valitaan uuden keskustelun malli. Agentin ohje kertoo nämä rajat. Ensimmäinen vaihe käyttää tavallista nostoa. Toisesta vaiheesta lähtien `TaskStepNote` näyttää lyhyen Rajauksen; liikkeen vähentämistä noudatetaan ja painikkeita voi käyttää odottamatta animaatiota.

Tarkistettu 1440 ja 390 pikselin näkymässä. Näppäimistö, tiedostonvalinnan peruminen, pudotus, Esc ja luonnoksen säilyminen, viivästetty hyväksyntä, hylkäyksen syy ja paluu ilman automaattista osoitusta. Yhdistetyssä `agent-show.spec.ts`-ajossa 19 tapausta meni läpi ja 12 vapaaehtoista kuvaotosta ohitettiin. Kaikki kolme opastustapausta menivät läpi erikseen myös Rajauksen kytkemisen jälkeen CPU-hidastuksella 2 ja vastausviiveen hajonnalla 200 ms. Testi varmistaa, että juuri siirtymät kirjoittamiseen ja lähettämiseen saavat lyhyen Rajauksen. Hidastetussa kokeessa natiivi viesti saattoi näkyä ennen lähetyksen kuittausta; yksikkötesti erottaa silloin täsmäävän uuden omistajan viestin samasta tekstistä agentin vastauksessa. Kohdistetut daemonin ja CLI:n Go-testit (`-race`), sopimus- ja viitetarkistukset sekä `scripts/test-web-fast.sh` (3 187 testiä) läpäisty. Ruudunlukijan ääntä tai asennettua palvelinta ei testattu.

## Toteutus: tuotos valitulle henkilölle

Saman kokeilun toinen opastus alkaa tuotoksen jakovalikosta. Agentti nimeää
`share-output`-tehtävän ja tässä keskustelussa tarjoamansa tuotoksen tunnisteen.
Henkilö avaa **Valitut henkilöt**, valitsee nimen ja vahvistaa jaon itse. Osoitus
siirtyy kortista esikatseluun, jos henkilö avaa tuotoksen, ja palaa avaajaan, jos
valikko suljetaan. Piiloon vierineen kohdan voi tuoda takaisin **Näytä kohta**
-painikkeesta. Opastus ei avaa valikkoa, valitse henkilöä eikä jaa mitään.

Viimeinen ohje alkaa valittujen henkilöiden nimillä ja kertoo, minkä tuotoksen
he näkevät painalluksen jälkeen. Uudet versiot mainitaan vain, jos jaon tiedetään
seuraavan niitä. Jos julkinen linkki on käytössä, ohje kertoo erikseen, että
kuka tahansa linkin saanut näkee tuotoksen.
Julkinen jako ei vie opastusta valmiiksi. Valmis ilmoitetaan vahvistetusta
nimetystä jaosta; kielto, tyhjä henkilöluettelo, omistajuuden puuttuminen ja
jaon hylkäys kerrotaan syynä. Keskeytys ei peru jo painettua jakoa eikä myöhäinen
kuittaus herätä opastusta. Käynnissä olevan keskustelun mallia ei voi vaihtaa.

Chromiumissa tarkistettiin 1440 px:n tuotoskortti ja 390 px:n tiedoston
esikatselu. Kummastakin otettiin kuvat neljästä vaiheesta ja vahvistuksesta.
Toinen kirjautunut selainistunto näki tuotoksen vasta jaon vahvistamisen
jälkeen. Testit kattavat myös valinnan perumisen, suljetun valikon, julkisen
linkin, hylkäyksen syyn ja opastuksen lopettamisen kesken jaon. Työpöydällä
valintaohje on valikon vieressä osoitetun kohdan korkeudella, kun siinä on tilaa.
Puhelimessa ohje nousee arkin yläpuolelle, jotta nimet jäävät näkyviin.

Kohdistetussa selainajossa läpäistiin 12 jakamis- tai liiteopastuksen tapausta.
Viisi jakamisopastuksen tapausta läpäistiin lisäksi kahdesti eri siemenillä,
CPU-hidastuksella 2 ja 200 ms:n vastausviiveen hajonnalla. Siirtymät käyttävät
lyhyttä Rajausta; opastuksen saa lopettaa myös jaon hyväksyntää odottaessa.
Loppuviimeistelyn jälkeen kaikki seitsemän jakamistapausta läpäistiin uudelleen.
Viisi jakamis- ja kolme liiteopastuksen tapausta läpäistiin myös samalla
CPU-hidastuksella ja vastausviiveellä.

Daemonin ja CLI:n kohdistetut Go-testit (`-race`), sopimus- ja viitetarkistukset,
käännösten kattavuus sekä `scripts/test-web-fast.sh` (3 191 testiä) läpäistiin.
Oikeaa asennusta tai ruudunlukijan ääntä ei testattu.

## Pienet korjaukset jakamisen opastukseen

Jakovalikon viimeinen ohje lisää "Myös uudet versiot." vain, kun painallus
todella jättää uudet versiot jakoon: ensimmäinen jako ja tiedostotarjous
seuraavat, kun palvelin pystyy nimeämään tuotoksen; jäädytetty jako ei muutu
seuraavaksi eikä pysäytetty jako lupaa automaattista päivitystä. Päätös seuraa
palvelimen `startFollow`-sääntöä ja välittää tarjouksen tietolähteen
`ViewHost`- ja `SharesPage`-kutsupisteistä.

Tehtävän valmis tulos asettuu omalle rivilleen kaikilla leveydillä sekä
liite- että jakamistehtävässä, joten otsikko ja tulos eivät enää liity
toisiinsa ilman välimerkkiä tai rivinvaihtoa.

Kohdistetut yksikkötestit (`internalShares.test.tsx`,
`ViewSharingMenu.test.tsx`) ja selainajot (`guide-share.spec.ts` 7 tapausta,
`agent-show.spec.ts` 26 tapausta joista 12 vapaaehtoista kuvaotosta ohitettiin)
läpäistiin. `scripts/test-web-fast.sh` (3 194 testiä) sekä
`python3 scripts/generate-ui-reference.py --check` ja
`bash scripts/check-generated.sh` läpäistiin. Go- tai sopimuskoodia ei muutettu.

## Changelog

- Behind **Agent can show places**, the agent can point out how to send a question with a file, one step at a time.
- Behind the same experiment, the agent can guide the owner through sharing a conversation output with a chosen person, with a consequence note before the final press.
- Behind the same experiment, the sharing guide says when new versions are shared too, and task results sit on their own line.
