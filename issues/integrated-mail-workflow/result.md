# Sähköposti Habitatissa · prototyyppikierros 1

Kierros: `design-system/prototypes/rounds/2026-12-08-sahkoposti-1/`.
Rakennus: `node design-system/prototypes/build-round.mjs rounds/2026-12-08-sahkoposti-1`
→ `design-system/prototypes/dist/2026-12-08-sahkoposti-1/offline.html`.

## Akseli: missä agentti on, kun postia käsitellään

| # | Suunta | Mitä se päättää | Milloin oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Paneeli | Posti on tavallisen keskustelun oikea paneeli (`ViewSplit`); luonnosta ohjataan keskustelun kentästä ja siruista. | Posti on yksi agenttityö muiden joukossa, ja keskustelu kantaa koko session historian. | Puhelimella paneeli peittää keskustelun, joten ohjaus vaatii edestakaista vaihtoa. Lista ja luonnos jakavat kapean paneelin. |
| 2 | Pöytä | Posti on oma sivu: lista, viesti, ja luonnoksella oma ohjausketju, aina muokattava teksti ja elävä esikatselu (Draftmux-henkinen). | Pitkät tai tarkat vastaukset, joissa käsin muokkaus ja ohjeet vuorottelevat. | Jokaisella luonnoksella oma ketju: agentin yhteinen kuva postista pirstoutuu, ja sivu on raskain. |
| 3 | Jono | Agentti lajittelee ja luonnostelee; vastattavat käydään yksi kortti kerrallaan molemmilta tileiltä, keskustelu kortin alla. Tyhjä jono tarjoaa Vastaa myöhemmin -pinon läpikäynnin. | Päivittäinen läpikäynti; vastaa Jarin nykyistä tapaa (viesti kerrallaan: arkistoi / teko / luonnos). | Yksittäisen vanhan viestin etsiminen vaatii Saapuneet-näkymän; pitkä muokkaus jää kortin kokoiseksi. |

Suositus: **3 · Jono**, koska se on sama työtapa, jota Jari nyt käyttää
agentin kanssa, ja pitää yhden päätöksen kerrallaan näkyvissä. Saapuneet-lista
ja tilin vaihto ovat siinä segmentin takana, joten perustoiminnot säilyvät.

Kaikissa suunnissa sama sisältö (kaksi tiliä, 9 viestiä, kaksi valmista
luonnosta) ja samat teot: viestin valinta, luonnoksen uudelleenkirjoitus
ohjeella ("lyhyemmin", "ehdota torstaita"), käsin muokkaus, lähetys
vahvistuksen jälkeen ja viestin poistuminen listalta, arkistointi (peruttava),
Vastaa myöhemmin ja Tallessa.

## Mitä agentti näkee

Jokainen postinäkymän teko (valinta, tilin vaihto, arkistointi, siirto
pinoon, käsin muokkaus, lähetys) näkyy keskustelussa hiljaisena
"Näkymästä agentille" -rivinä, ja kentän yllä oleva "Agentti näkee" -rivi
kertoo tämänhetkisen valinnan. Rivi on sama tieto, jonka agentti saa, eikä
sen tiivistelmä.

## Host-tiedot, joita näkymä olettaa

- Tilit, laatikot ja viestit tulevat postipalvelusta (IMAP/Graph/Gmail)
  käyttäjän omilla tunnuksilla; Habitat ei pidä omaa postivarastoa.
- Vastaa myöhemmin ja Tallessa ovat postipalvelun omia kansioita tai
  tunnisteita, joten ne näkyvät myös tavallisessa sähköpostiohjelmassa.
- Agentin lajittelu (Ihmisiltä / Uutiskirjeet / Kuitit) on agentin päätelmä,
  ja sen voi tallentaa samoin tunnisteina.
- Lähetys tapahtuu postipalvelun kautta lähettäjätililtä, ja lähetetty
  vastaus näkyy palvelun Lähetetyt-kansiossa.

## Kysymykset Jarille

1. Mikä suunta? Jos Jono, pitääkö jonon kattaa molemmat tilit kerralla
   (kuten nyt) vai tili kerrallaan?
2. Saako agentti arkistoida uutiskirjeet ja kuitit itse lajittelun jälkeen,
   vai jäävätkö ne aina Jarin kuitattaviksi (nyt: Arkistoi kaikki -painike)?
3. Riittääkö lähetykselle näkymän sisäinen vahvistus, vai pitääkö lähetyksen
   jälkeen olla hetken peruutusaika ennen kuin viesti oikeasti lähtee?
4. Missä posti asuu railissa: oma Posti-sivu (kuten nyt) vai vain
   keskustelu?

---

# Kierros 2 · käsittelytapa paneelissa

Kierros: `design-system/prototypes/rounds/2026-12-08-sahkoposti-2/`.
Rakennus: `node design-system/prototypes/build-round.mjs rounds/2026-12-08-sahkoposti-2`
→ `design-system/prototypes/dist/2026-12-08-sahkoposti-2/offline.html`.

Kierroksen 1 päätös on kehys: posti on tavallisen keskustelun oikea paneeli,
ja agenttia ohjataan keskustelussa. Paneeli, keskustelu, sisältö ja teot ovat
samat kaikissa suunnissa; vain paneelin sisältö ja sen tapa vaihtuvat. Jokainen
suunta ratkaisee myös puhelimen, koska kierroksen 1 heikkous oli puhelimella
keskustelun peittävä paneeli.

## Akseli: miten posti käydään läpi paneelissa

| # | Suunta | Työpöydällä | Puhelimella | Milloin oikea | Hinta |
| --- | --- | --- | --- | --- | --- |
| 1 | Lista | Saapuneet tileittäin, agentin lajittelu ryhminä. Valittu viesti ja luonnos aukeavat rivin alle, joten lista ja paikka siinä säilyvät. | **Pino.** Paneeli peittää keskustelun kuten tuotannossa, mutta paneelin alalaidassa näkyy agentin viimeisin vastaus ja Ohjaa keskustelussa; keskustelussa on kentän yllä kiinnitetty kortti ohjattavasta viestistä luonnoksineen ja Takaisin postiin. | Posti selataan kuin postiohjelmassa, ja vastattavat valitaan itse. | Puhelimella yhä kaksi näkymää vuorotellen; kiinnitetty kortti vie kentän yltä tilaa. Pitkä viesti venyttää listaa. |
| 2 | Jono | Vastattavat yksi kortti kerrallaan molemmilta tileiltä (luonnokset ensin, tili kortissa). Lista Lista-segmentin takana; tyhjä jono tarjoaa Vastaa myöhemmin -pinon. | **Arkki.** Paneelia ei ole: kortti on arkki keskustelun ja kentän välissä, ja sen voi pienentää yhdeksi riviksi tai avata koko ruutuun. Agentin vastaus, kortti ja kenttä näkyvät yhtä aikaa. | Päivittäinen läpikäynti, Jarin nykyinen tapa (viesti kerrallaan). | Arkki jättää keskustelulle puhelimella vain muutaman rivin. Pitkä muokkaus jää kortin kokoiseksi. |
| 3 | Luonnospöytä | Paneeli on luonnos: vastattavat siruina, viesti tiivistettynä (ydin, alkuperäinen avattavana), aina muokattava teksti ja elävä esikatselu, joka korostaa agentin viimeisimmän muutoksen. Ohjeet tulevat keskustelusta; luonnoksella ei ole omaa ketjua, joten agentti on yksi. Lista Kaikki viestit -segmentin takana. | **Kenttä mukana.** Keskustelun kenttä pysyy luonnoksen alla; Teksti ja Esikatselu vaihtuvat segmentillä, ja agentin selitys lainaa muuttuneen kappaleen korostettuna. Keskustelu-painike näyttää koko ketjun. | Pitkät tai tarkat vastaukset, joissa omat muokkaukset ja ohjeet vuorottelevat. | Paneeli on leveämpi (puolet ruudusta), joten keskustelu kapenee. Uutiskirjeet ja vanhat viestit ovat toisen segmentin takana. |

Suositus: **2 · Jono**, Luonnospöydän muutosmerkinnät Jonon luonnokseen.
Jono on sama tapa, jolla Jari nyt käy postin agentin kanssa läpi, ja se on
ainoa suunta, jossa puhelimella näkyvät yhtä aikaa kortti, agentin vastaus ja
kenttä. Luonnospöydän korostus kertoo ohjeen vaikutuksen ilman, että
luonnosta pitää lukea uudelleen, ja se sopii mihin tahansa suuntaan.

## Tavat saman paneelin tiloina

Kaikissa suunnissa Lista on paneelin toinen tila (Jonossa Lista, Pöydässä
Kaikki viestit), koska vanhan viestin etsiminen, Tallessa-pino ja agentin
lajittelemat uutiskirjeet ja kuitit tarvitsevat listan, eikä niitä kannata
pakottaa jonoon tai pöytään. Varsinainen valinta on siis paneelin
oletustila. Listasta avattu viesti avautuu kunkin suunnan omaan tapaan
(kortiksi, pöydälle).

## Mitä kierros 2 lisää kierroksen 1 ratkaisuihin

Pysyvät: "Näkymästä agentille" -rivit, "Agentti näkee" -rivi, käsin muokkaus
ilmoitettuna kerran, uudelleenkirjoitus nykyiseen tekstiin, kaksivaiheinen
lähetys, peruttava arkistointi, Vastaa myöhemmin ja Tallessa postipalvelun
kansioina, agentin lajittelu ilman omaa arkistointia, Posti-rivi railissa.

Uutta:

- Agentin viimeisin uudelleenkirjoitus näytetään luonnoksessa: muuttuneet
  kappaleet korostettuina ja agentin selitys luonnoksen yllä (suunta 3).
  Oma muokkaus poistaa korostuksen, koska korostus kertoo vain agentin
  viimeisimmästä muutoksesta.
- Puhelimella paneeli ei peitä ohjausta: joko ohjaus tulee paneeliin
  (suunnan 1 alalaita, suunnan 3 kenttä) tai kortti tulee keskusteluun
  (suunnan 2 arkki).
- Railin Posti-rivi on oletettu avaamaan Postin läpikäynti -keskustelun
  paneeli auki eikä erillistä sivua, koska posti on nyt keskustelun
  paneeli. Prototyypissä keskustelu on jo auki, joten rivi ei tee mitään.

## Host-tiedot, joita näkymä olettaa

Samat kuin kierroksella 1. Lisäksi muutosmerkinnät vaativat luonnoksen
edellisen version ja agentin selityksen. Ne ovat keskustelun tietoa (agentin
vastaus ja sen muokkaama teksti), eivät uusi varasto.

## Kysymykset Jarille

1. Mikä tila on paneelin oletus: Lista, Jono vai Luonnospöytä?
2. Otetaanko muutosmerkinnät käyttöön valitussa suunnassa?
3. Puhelimella: riittääkö arkki, jossa keskustelusta näkyy vain muutama
   rivi, vai tarvitaanko suunnan 1 tapaan erillinen keskustelunäkymä
   kiinnitettyine kortteineen?
4. Avaako railin Posti-rivi aina saman postikeskustelun, vai saako postia
   käsitellä minkä tahansa keskustelun paneelissa?

---

# Kierros 3 · agentin työ kaksinäkymäisessä paneelissa

Kierros: `design-system/prototypes/rounds/2026-12-09-sahkoposti-3/`.
Rakennus: `node design-system/prototypes/build-round.mjs rounds/2026-12-09-sahkoposti-3`
→ `design-system/prototypes/dist/2026-12-09-sahkoposti-3/offline.html`.

Kierroksen 2 päätös on kehys kaikissa suunnissa. Paneelissa on kaksi näkymää.
**Viestilista** on mukautuva joukko, ja sen otsikko kertoo joukon ja kuka sen
rajasi ("Käsittelemättä · viimeiset 12 h", "Agentti rajasi pyynnöstäsi: …";
haku "Liisa Esimerkki, syksy 2026"). Listassa viestin voi avata luettavaksi
rivin alle, mutta ei muokata. **Luonnosnäkymä** on yhden viestin vastaus
ilman muiden viestien selausta. Siinä on aina muokattava teksti, ja agentin
viimeisin muutos on korostettu tekstin alla ja selitetty sen yllä. Lähetys on
kaksivaiheinen. Agentti avaa paneelin ja ohjaa sitä. Jarin teot näkyvät
agentille "Näkymästä agentille" -riveinä, ja kentän yllä on "Agentti näkee".

Tarina on sama kaikissa: "Käydään yön postit läpi" → agentti avaa listan (11
viestiä), arkistoi kuusi kohinaviestiä, luonnostelee kaksi vastausta ja jättää
kolme Jarille syineen → avaa Tuomaksen luonnoksen → "Ehdota torstaita" →
käsin muokkaus → lähetys → paneeli palaa listaan, jossa viestiä ei enää ole →
"Näytä kaikki viestit Liisa Esimerkiltä tänä syksynä" → hakutulos tiloineen
(Saapuneet / Vastattu / Arkistoitu) → yksi painallus takaisin joukkoon
"Käsittelemättä 12 h (n)".

## Akseli: miten agentin työ näkyy paneelissa

| # | Suunta | Työpöydällä | Puhelimella | Milloin oikea | Hinta |
| --- | --- | --- | --- | --- | --- |
| 1 | Suora | Teot tapahtuvat listassa sellaisinaan. Rivi liukuu pois, "Luonnos valmis" tai "Sinulle: syy" ilmestyy, ja paneeli vaihtaa luonnosnäkymään heti, kun agentti haluaa. Keskustelussa on tavallinen kuvaus tehdystä. | **Kenttä mukana.** Auki oleva paneeli vie ketjun paikan. Kenttä, "Agentti näkee" ja agentin viimeisin vastaus kahdella rivillä jäävät alle, ja Keskustelu-painike näyttää ketjun. | Agenttiin luotetaan, ja Jari katsoo vain lopputulosta. | Tekoon ei voi tarttua ennen kuin se on tehty. Peruminen tapahtuu jälkikäteen keskustelussa. Paneeli voi vaihtua kesken Jarin oman lukemisen. |
| 2 | Kohdistus | Agentin rivi on korostettu ("Agentti käsittelee"). Arkistointi odottaa rivillä sekunnin Peru-painikkeen ja kutistuvan palkin kanssa, ja luonnostelu näkyy "Luonnostellaan…"-tekstinä. Agentti vaihtaa näkymää vain, kun Jari on listassa. Jos Jari on itse avannut toisen luonnoksen tai haun, agentti tarjoaa ("Agentti haluaa näyttää luonnoksen… Avaa luonnos / Myöhemmin"). Luonnosnäkymässä listan työ näkyy yhtenä rivinä Perun kera. | **Arkki.** Paneeli on arkki ketjun ja kentän välissä (pienennetty / auki / koko ruutu). Pienennetty arkki näyttää agentin teon ("Arkistoidaan: Pilvipalvelu") ja Perun, joten työtä voi seurata ketjua lukiessa. | Agenttia halutaan seurata ja korjata lennossa, ja Jari tekee paneelissa omaa työtään samaan aikaan. | Läpikäynti on hitaampi (noin sekunti arkistoitavaa kohden), ja suuri erä vaatii katsomista tai luottamusta. Korostus ja palkki ovat liikettä, jota pitää hillitä. |
| 3 | Kooste | Lista pysyy erän ajan ennallaan, himmennettynä ja etenemislaskurin kera, ja päivittyy sitten kerralla: "Agentti arkistoi 6 · luonnosteli 2 · jätti 3 sinulle". Ryhmät avautuvat. Arkistoidut voi palauttaa yksitellen tai kaikki, ja luonnokset voi hylätä. Luonnosnäkymän yläreunassa on erän yhteenveto. | **Kortti.** Keskustelu pysyy. Erä on kortti kentän yllä (eteneminen, sitten yhteenveto ja Näytä lista). Paneeli vie ketjun paikan vasta luonnosnäkymässä tai pyydettäessä. | Isot erät: yksi tarkistus lopussa on helpompi kuin 30 rivin seuraaminen. | Erän aikana ei näe, mitä agentti tekee, eikä mitään voi estää etukäteen. Ryhmät vievät listan yläosan. |

Suositus: **2 · Kohdistus, ja Koosteen ryhmät erän lopputulokseksi listan
yläreunaan.** Kohdistus on ainoa suunta, jossa agentin tekoon voi tarttua
ennen kuin se tapahtuu, ja ainoa, joka ei vie paneelia kesken Jarin oman
työn. Molemmat ovat juuri sitä seurattavuutta, jota kierroksen 2 päätös
pyysi. Sekunnin odotus on pieni hinta yön postille (kymmenkunta viestiä).
Kun erä kasvaa, Koosteen "arkistoi 6 · luonnosteli 2" -rivi ryhmineen
kertoo lopputuloksen yhdellä silmäyksellä, ja ryhmän voi palauttaa kerralla.
Puhelimella arkki on myös ainoa ratkaisu, jossa agentin teko ja sen Peru
näkyvät, vaikka Jari lukee ketjua.

## Mitä kierros 3 lisää aiempiin ratkaisuihin

Pysyvät: "Näkymästä agentille" -rivit ja "Agentti näkee", käsin muokkaus
ilmoitettuna kerran, uudelleenkirjoitus nykyiseen tekstiin, kaksivaiheinen
lähetys ja muutosmerkinnät (kierroksen 2 Luonnospöydästä).

Uutta:

- Muutosmerkintä on nyt itse muokattavassa tekstissä: korostus piirretään
  tekstikentän alle samaan kohtaan. Erillistä esikatselua ei tarvita, ja oma
  muokkaus poistaa korostuksen.
- Listan otsikko on joukon nimi, rajaajan selitys ja laskuri ("4 / 11"), ja
  hausta pääsee takaisin yhdellä painalluksella.
- Lähetyksen jälkeen paneeli palaa siihen listaan, josta luonnos avattiin.
- Tilin vaihto sekä Vastaa myöhemmin- ja Tallessa-välilehdet poistuivat
  paneelista, koska lista on nyt keskustelussa pyydetty joukko. Pino on yksi
  joukko muiden joukossa ("näytä vastaa myöhemmin").

## Host-tiedot, joita näkymä olettaa

Samat kuin aiemmin (postipalvelu omilla tunnuksilla, ei Habitatin
postivarastoa). Lisäksi:

- Joukko "käsittelemättä 12 h" on postilaatikon kysely (saapuneet aikaleiman
  jälkeen molemmilta tileiltä). Haku on palvelun haku lähettäjällä ja
  aikavälillä kaikista kansioista, ja se palauttaa viestin kansion
  (tilatunnistetta varten).
- Agentin merkinnät ("Luonnos valmis", "Sinulle: syy") ja sen nykyinen teko
  ovat agentin työkalukutsuja keskustelussa. Paneeli näyttää ne, eikä niille
  tarvita omaa varastoa. Kohdistuksen Peru vaatii, että arkistointi on
  työkalukutsu, jonka näkymä voi perua ennen kuin se suoritetaan.
- Luonnos voidaan tallentaa palvelun Luonnokset-kansioon, jolloin se näkyy myös
  muissa postiohjelmissa.

## Kysymykset Jarille

1. Mikä suunta? Jos Kohdistus, otetaanko Koosteen ryhmät erän lopputulokseksi?
2. Saako agentti arkistoida kohinan (uutiskirjeet, mainokset, kuitit) itse,
   kun pyydät läpikäyntiä? Kierroksella 1 se ei saanut. Tässä kierroksessa saa
   pyynnöstä, ja teon voi perua.
3. Kohdistuksen sääntö: riittääkö "agentti vaihtaa näkymää vain, kun olet
   listassa", vai pitäisikö agentin aina vain tarjota eikä koskaan vaihtaa?
4. Onko sekunnin peruutusaika rivillä sopiva, vai pitäisikö agentin toimia
   nopeasti ja peruminen tapahtua jälkikäteen (kuten Koosteessa)?
5. Puhelimella: arkki (Kohdistus), kenttä mukana (Suora) vai kortti
   (Kooste)?

Kuvat (gitin ulkopuolella, PNG): check-round-kaappaukset kaikista suunnista,
molemmista teemoista ja kummastakin leveydestä sekä erilliset kaappaukset
Kohdistuksen tarjouksesta, pienennetyn arkin Perusta, käsin muokkauksesta ja
hausta. Ne ovat worker-hostin hakemistossa
`/var/tmp/agent-keep/integrated-mail-workflow-round-3/`.
