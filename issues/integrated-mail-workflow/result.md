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
