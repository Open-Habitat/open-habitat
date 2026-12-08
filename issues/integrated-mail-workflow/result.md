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
