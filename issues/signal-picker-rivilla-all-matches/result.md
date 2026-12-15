# Tulos: Signalin keskustelujen valinta

Asetukset › Tiedot agenteille › Signal. Haku löytää nimen, Signal-profiilinimen
ja vähintään kolmen numeron osan. Samannimisten rivien lisätiedoissa näkyvät
tiedossa olevat erottavat tiedot. Valintamerkeissä ja tallennetussa kortissa
samannimiset erottaa numeron lopusta, jos numero on tiedossa.

Haun tai aikarajauksen aikana voit valita senhetkiset osumat kerralla, poistaa
poikkeukset ja kumota viimeisimmän kerralla tehdyn valinnan. Rajauksen ulkopuolelle
jääneet valinnat säilyvät. Keskustelut, joiden viestiaikaa ei ole havaittu,
saavat oman rajauksen. Uudet osumat eivät tule mukaan itsestään. Valinnat
vaikuttavat agentin oikeuksiin vasta tallennettaessa.

## Automaattikokeet

Kohdennettu selainajo läpäisi kaikki 10 viestisovellusten testiä. Mukana olivat
sama valintapolku 1440 ja 390 pikselin leveydellä, samannimisten valintamerkit,
valinnan säilyminen nimisynkronoinnissa ja tarkistus siitä, ettei agentin oikeus
muutu ennen tallennusta. Webin lint, tyyppitarkistus ja yksikkö- sekä
komponenttitestit, Go-testit (`internal/secrets`, `internal/gateway`,
`internal/daemon`) ja rajapintasopimusten tarkistus menivät läpi. Selitystilan
kortit tarkistettiin synteettisellä tilillä suomeksi ja englanniksi 1440 ja
390 pikselin leveydellä. Kuvat ja katselmoinnin arvio ovat koneella hakemistossa
`/var/tmp/agent-keep/signal-picker-rivilla-all-matches/`.

Koodikatselmointi ja riippumaton varmistus eivät löytäneet muutosta
käyttöoikeuksien myöntämiseen. Katselmoinnissa korjattiin kolme tapausta:
samat numeron loput, vanhentuneen valinnan tallennus ja erottavan ryhmänimen
puuttuminen, kun samannimisillä on myös sama profiilinimi.

## Vielä kokeiltava oikealla puhelimella

Käytä linkitettyä Signal-testitiliä. Valitse pelkkänä numerona näkyvä keskustelu
ja lisää samalle numerolle nimi puhelimessa valintaikkunan ollessa auki.
Tarkista, että rivi saa nimen ja kertoo aiemman numeron, valintamerkki päivittyy
ja valinta säilyy. Tarkista myös, että kaksi samannimistä keskustelua voi
erottaa rivillä ja tallennetussa kortissa.

Rajaa sitten keskustelut havaittuun viestiaikaan ja valitse osumat. Lähetä
linkitetylle testitilille viesti toiselta testitililtä, jonka keskustelu on jo
listassa mutta ei näy rajauksessa. Tarkista, että uusi osuma näkyy mutta jää valitsematta ja
ettei agentin oikeus muutu ennen tallennusta. Synkronointi oikealta
puhelimelta on vielä varmistamatta; automaattikokeet käyttävät synteettistä
Signal-tiliä.
