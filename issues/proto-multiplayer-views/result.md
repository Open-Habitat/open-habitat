# Moninpeli kokonaisuutena, kierros 1

## Lyhyesti Jarille

Sivu näyttää koko moninpelin polun yhdeksänä ruutuna. Vasemmalla on
ruutulista. Kunkin ruudun sarakkeet ovat rinnakkain: ensin tuotanto tänään
(**Nyt**), sitten suunnitelmien suunnat. Valitsin vaihtaa kahden koko polun
suunnan välillä ja korostaa valitun sarakkeen jokaisessa ruudussa. Ruuduissa
2, 3 ja 6 on myös puhelinrivi, ja Suurenna-painike näyttää yhden sarakkeen
leveänä sivupalkin kanssa.

- Lähde: `design-system/prototypes/rounds/2026-12-08-moninpeli-kokonaisuus-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-08-moninpeli-kokonaisuus-1/offline.html`
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/` (yksi kuva kustakin
  ruudusta, joista yksi puhelinleveydellä)

Suositus: **1 · Paikat** useimmissa ruuduissa. Kaksi kohtaa suunnasta 2
kannattaa ottaa mukaan: kutsu Sinun vuorosi -osiossa (ruutu 1) ja tieto
siitä, kenelle agentti vastasi (ruutu 3, joko rivinä tai parina). Ruudun 6
avoin kohta on ainoa, joka vaatii uuden hostin tiedon.

## Suunnat

Akseli: **tuodaanko moninpelin hallinta keskustelussa yhteen paikkaan vai
pidetäänkö nykyiset osat ja korjataan aukot niiden kohdalla.**

- **1 · Paikat**: ihmisrivi, Kutsu, odotuskortti ja Täydet oikeudet pysyvät
  ennallaan. Kunkin suunnitelman aukko korjataan siinä, missä se on.
- **2 · Ihmiset yhdessä**: keskustelun oikeassa reunassa on Ihmiset-paneeli,
  jossa ovat kutsu (haku), ihmiset ja kolmiportainen oikeusvalinta (Vain
  teksti / Muistetut toimet / Täydet oikeudet). Osallistujan pyyntö ja
  agentin vastaus näkyvät parina.

| Ruutu | Nyt (tuotanto) | 1 · Paikat | 2 · Ihmiset yhdessä |
|---|---|---|---|
| 1 Kutsu | Kutsu ihmisriviltä missä tahansa keskustelussa. Kutsuttu näkee Jaettu kanssasi -osiossa omistajan nimen. Kutsusivun mukaan agentti käyttää omistajan mallia, kiintiötä ja yhteyksiä. | Kutsu on ennallaan, mutta vain moninpelissä, ja tekstin mukaan malli on palvelimen. Kutsusivu näyttää, ketkä ovat jo mukana, ja kutsun rivillä on keskustelun nimi. | Kutsu tehdään paneelista hakemalla. Kutsu on kutsutulle tehtävä, joten se näkyy Sinun vuorosi -osiossa, ja Jaettu kanssasi -osio poistuu. |
| 2 Liittyminen | Rivi jää Jaettu kanssasi -osioon, ja nauhassa lukee ”Vain teksti”. | Rivi siirtyy Hiljaiset- tai Käynnissä-osioon nimellä ja `users`-merkillä. Liittymisestä tulee rivi keskusteluun, ja nauha kertoo, ketkä näkevät viestit. | Otsakkeessa ovat ihmiset nimeltä ja omistaja merkittynä. Nauhan tilalla on kysymys ”Mitä agentti voi tehdä pyynnöstäsi?”. |
| 3 Monen kesken | Muiden viestit näkyvät vasemmalla nimen ja roolin kanssa. Agentin vastauksesta ei näe, kenelle se on tai että se on vain tekstiä. | Vastauksen yllä on rivi ”Vastaus: Ville · vain teksti”. | Pyyntö ja vastaus ovat parina pyytäjän värisen reunan kanssa, ja alla kerrotaan, mikä odottaa omistajaa. |
| 4 Hyväksyntä | Kortissa ovat Salli kaikki, Hyväksy yksitellen ja Älä salli. Pysyvä vaihtoehto on vain Täydet oikeudet. | Painike on ”Salli kaikki tälle pyynnölle”. Linkki ”Muista hyväksyntä henkilölle Ville…” avaa vahvistuksen, jossa valitaan rajatut toimet; valmiiksi ei ole valittu mitään. Muistettu hyväksyntä näkyy ihmisrivillä, ja käyttökerta kirjataan riviksi. | Kortissa on ”Salli aina henkilölle Ville: npm test”, ja paneelissa on kolmiportainen valinta. |
| 5 Täydet oikeudet | Vahvistus luettelee lainattavat asiat. Takaisinotto tapahtuu heti, ja kortti tarjoaa prosessien pysäyttämistä. Suunta 1 on sama. | (ennallaan) | Sama vahvistus ja kortti, mutta oikeudet valitaan paneelin portaista. |
| 6 Sivupalkki | Jaettu kanssasi -osiossa on omistajan nimi ilman otsikkoa ja tilaa. Ainon rivistä ei näe, että mukana on muita. | Vain kutsut ovat Jaettu kanssasi -osiossa. Liitytty keskustelu on Käynnissä- tai Hiljaiset-osiossa, ja omistajan odotus näkyy merkinnällä ”odottaa omistajaa”. Se ei ole koskaan Villen vuoro. | Kuten 1, mutta host antaa katsojakohtaisen tiedon ”vastaus sinulle”. Kun agentti vastaa Villen omaan viestiin, keskustelu on Villen vuoro. |
| 7 Aloitus ja malli | Moninpeli-painiketta ei ole. Kutsu toimii kaikkialla, ja osallistujan vuorot käyttävät omistajan tunnusta. | Moninpeli-painike avaa ikkunan, jossa valitaan kutsuttavat ja malli. Mallit ovat ylläpitäjän sallimia, ja oletus on valmiiksi valittu. | Moninpeli-painike avaa ikkunan, jossa valitaan vain kutsuttavat. Malli on ylläpitäjän kiinnittämä, ja se näkyy lukon kanssa. |
| 8 Kuvakaappaus | Osallistujan kenttä on pelkkää tekstiä. | (1 ja 2) Kuvakaappaus-painike, liittäminen, esikatselu, jossa kerrotaan kenelle kuva näkyy, ja poisto ennen lähetystä. Jos malli ei ota kuvia vastaan, painike on pois käytöstä ja syy näkyy. | |
| 9 Poisto | Yksi yleinen ”Keskustelu ei ole saatavilla”, jossa syyksi annetaan kolme vaihtoehtoa. | (1 ja 2) Todellinen syy ja aika: poistettu, arkistoitu tai omistajan palvelu ei käynnissä. Rivi jää sivupalkkiin syyn kanssa, kunnes käyttäjä poistaa sen, ja katkoksessa näkyy ”Yritä uudelleen”. | |

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt (`web/src/app/MultiplayerOwner.tsx`, `SharedConversation.tsx`,
`components/Multiplayer.tsx`, `text/multiplayer.ts`, kokeilu `multiplayer`
tilassa `landed` tiedostossa `internal/experimental/catalog.json`): ihmisrivi
ja paneeli, Kutsu-ikkuna, täysien oikeuksien vahvistus, takaisinottokortti
prosesseineen, odotuskortti ja kutsukohtainen hyväksyntä, osallistujan nauha,
Jaettu kanssasi omistajan nimellä, muiden kuplat vasemmalla, Habitatin rivit
ja yleinen ”ei saatavilla”. Katalogin teksti kertoo yhä, että keskustelu
käyttää ”sinun malliasi, kiintiötäsi ja yhteyksiäsi”, mikä on ristiriidassa
7.12. päätöksen kanssa.

Tuotanto tarvitsisi:

- **Ruutu 1 / 6 suunta 1**: kevyen, vain liittyneet sisältävän rail-näkymän
  osuuksista (otsikko ja ajon tila; tutkimus
  `issues/multiplayer-conversations-in-rail/research.md`) sekä omistajan
  snapshotiin tiedon `has_joined_members`. Sopimusmuutos alkaa
  `contracts/v1/`:stä.
- **Ruutu 1 suunta 2** (kutsu Sinun vuorosi -osioon): ei uutta hostin tietoa,
  koska kutsun tila on jo osuuslistassa. Muutos koskee vain `railNow`-luokittelua.
- **Ruutu 3**: agentin vastaukselle tieto siitä, kenen vuoro sen aloitti.
  Daemon tuntee sen jo (`shared_facts_linux.go`, `turnModeBy`). Selain ei saa
  päätellä sitä viestien järjestyksestä.
- **Ruutu 4**: muistettu hyväksyntä tutkimuksen mukaan: jäsenyystietueen
  laajennus, tarkistettu ja rajattu toimilista, revisio sekä tarkistus
  jokaisen dispatchin kohdalla. Tämä on valtuutusraja ja tarvitsee oman
  katselmointinsa ennen koodia.
- **Ruutu 6 suunta 2**: uusi katsojakohtainen tieto osallistujan
  vastaushuomiosta. Nykyinen vierassopimus ei sisällä sitä.
- **Ruutu 7**: palvelimen avain ja palvelimen mallivalinnat moninpelille
  (päätös 7.12.). Suunta 1 tarvitsee lisäksi ylläpitäjän sallimien mallien
  listan, suunta 2 vain yhden mallin.
- **Ruutu 8**: `issues/multiplayer-participant-images/design.md`: rajattu
  kuvaosa samaan send-operaatioon ja kuvakyvyn tieto vierastilaan.
- **Ruutu 9**: poistetun jäsenen poistomerkintä syineen ja aikoineen (poisto
  tai arkistointi) sekä vierassivun erottelu vastauksista ”poistettu”,
  ”arkistoitu” ja ”ei tavoitettavissa”. Nyt kaikki kolme tuottavat saman
  vastauksen.

## Myöhemmin tarkistettavat päätökset

- **Valitsimen akseli on koko polku eikä ruutu.** Vaihtoehto olisi ollut
  yhdeksän erillistä valitsinta. Valitsin pidettiin, koska jaettu tarkistus
  vaatii sen ja koska kysymys oli kokonaisuudesta. Sarakkeet näkyvät silti
  kaikki rinnakkain.
- **Ruudussa 5 suunta 1 on tuotanto** (Heti ja Kortti on päätetty 21.11.).
  Uutta ehdotusta ei keksitty pelkän sarakkeen täyttämiseksi.
- **Ruuduissa 8 ja 9 on yksi suunta.** Kuvakaappauksella on yksi suunnitelma.
  Poistossa syyn kertominen on ainoa järkevä suunta, ja vaihtoehto ”pidä
  yleinen viesti” on Nyt-sarake.
- **Ruudun 3 työpöytä näytetään omistajan silmin ja puhelin osallistujan.**
  Näin samasta keskustelusta näkyvät molemmat puolet ilman lisävalintaa.
- **Muistetun hyväksynnän toimet ovat keksittyjä** (jaettujen tiedostojen
  luku, muokkaus kansiossa `sivut/`, `npm test`). Tutkimuksen mukaan oikea
  lista tarkistetaan ennen käyttöönottoa.
- **Suunnan 2 ”Salli aina” kortissa** on tutkimuksen varoituksen vastainen
  (pysyvä lupa piilossa Salli-painikkeen vieressä). Se näytetään, jotta näet
  hinnan, mutta sitä ei suositella.
- **Kuvakaappauksen teksti on ”lähetetään keskustelun malliin”** eikä
  suunnitelman ”omistajan malliin”, koska 7.12. jälkeen malli on palvelimen.
- **Työtilaotsake on yksinkertaistettu.** Päätetty C2a-ulkoasu on kierroksen 5
  suunnassa 1. Tässä näytetään vain painikkeet.

## Kysymyksiä Jarille

1. Kumpi kokonaisuus: **1 · Paikat** (nykyiset osat, aukot korjattuina) vai
   **2 · Ihmiset yhdessä** (yksi paneeli oikeuksille ja ihmisille)? Vai 1
   ja siihen ruutujen 1 ja 3 kohdat suunnasta 2?
2. Osallistujan oma vuoro (ruutu 6): riittääkö, ettei liitytty keskustelu ole
   koskaan osallistujan vuoro (suunta 1, ei uutta hostin tietoa)? Vai
   tehdäänkö katsojakohtainen ”vastaus sinulle” -tieto (suunta 2)?
3. Moninpelin malli (ruutu 7): saako omistaja valita ylläpitäjän sallimista
   malleista, vai kiinnittääkö ylläpitäjä yhden?
4. Mitkä aukot ovat tärkeimpiä? Ehdotettu järjestys: 7 (malli ja
   aloitus, koska omistajan tunnuksen käyttö on ehtojen vastaista), 6
   (sivupalkki), 3 (kenelle vastattiin), 8 (kuvakaappaus), 9 (syy), 4
   (muistettu hyväksyntä tarvitsee ensin valtuutuskatselmoinnin).
