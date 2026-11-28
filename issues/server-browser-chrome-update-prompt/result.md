# Tulokset

## Toteutus (28.11.2026)

Testattavana. Selainhost vertaa ajossa olevaa Chrome-ohjelmaa
(`/proc/<pid>/exe`) levyllä samassa polussa olevaan tiedostoon. Kun paketti
on vaihtanut tiedoston, host käynnistää uudelleen vain Chromen samassa
näytössä ja profiilissa. Välilehdet palaavat Chromen oman istunnon
palautuksen avulla (`restore_on_startup`), kirjautumiset säilyvät, ja auki
oleva katselin pysyy kiinni näytössä. Uudelleenkäynnistys tehdään:

- kun henkilö avaa näkymän ja agentti on ollut poissa vähintään kaksi
  minuuttia, tai
- kun selainta ei ole käytetty kymmeneen minuuttiin (ei katselijaa, ei
  ohjauksen vaihtoa, ei agenttia).

Se ei tapahdu koskaan, kun henkilö ohjaa, kun agentin komento on kesken tai
kun agentin pyyntö odottaa henkilöä. Uutta tiedostoa odotetaan kaksi
minuuttia, jotta dpkg ehtii vaihtaa kaikki tiedostot.

### Näin kokeilet testikoneella

1. Avaa *Oma selain*, kirjaudu johonkin palveluun ja jätä pari välilehteä
   auki. Sulje näkymä (×).
2. Simuloi päivitys: `sudo apt-get install --reinstall google-chrome-stable`
   (uudelleenasennus kirjoittaa ohjelman uudeksi tiedostoksi kuten
   päivitys).
3. Odota pari minuuttia ja avaa *Oma selain*. Chrome käynnistyy kerran
   uudelleen kuvassa. Välilehdet palaavat, ja palvelu on yhä kirjautunut.
   Henkilön user-unitin `open-habitat-browser` lokissa on
   `browser_relaunch outcome=accepted reason=viewer_opened`.
4. Vaihtoehto: jätä selain käyttämättä yli kymmeneksi minuutiksi
   päivityksen jälkeen. Lokissa on silloin `reason=quiet`.
5. Ohjaa selainta päivityksen jälkeen: uudelleenkäynnistystä ei tule
   ohjauksen aikana.

Todiste: `TestRelaunchDecision` (päätöstaulu), `TestRelaunchReplacesAnUpdatedChromeOnlyWhenNobodyUsesIt`
(oikea prosessi ja tiedoston vaihto), `TestStatusDuringARelaunchAnswersFromTheLastList`
ja natiivina `TestNativeRelaunchKeepsSignInsTabsAndTheDisplay` oikealla
Xvnc:llä ja Chromen kopiolla. Kopio ajettiin `--no-sandbox`-valinnalla, koska
Ubuntun AppArmor antaa hiekkalaatikon vain `/opt/google/chrome`:lle.
Labissa ei ajettu oikeaa apt-päivitystä eikä tarkistettu Chromen omaa
kehotetta tunnin kohdalla.

### Päätökset myöhempää katselmointia varten

- **Chromen omaa kehotetta ei piiloteta valinnalla eikä politiikalla.**
  Ainoa valinta, joka sammuttaa Chromen päivitystunnistuksen
  (`--disable-background-networking`), pysäyttää myös Safe Browsing
  -listojen ja laajennusten päivitykset. Linuxissa ei ole politiikkaa, joka
  sammuttaisi kehotteen (`RelaunchNotification` vain lisää kehotteita), ja
  politiikkahakemistot ovat koko koneen yhteisiä. Chrome ei näytä mitään
  ensimmäisen tunnin aikana sen jälkeen, kun se huomaa uuden version
  (`kDefaultVeryLowThreshold`). Siksi host käynnistää Chromen uudelleen
  sitä ennen. Kehote voi näkyä vain, jos selainta käytetään yhtäjaksoisesti
  yli tunnin päivityksen jälkeen. Vanhempi (conductor) hyväksyi tämän.
- Seuraava avaus sulkemisen jälkeen tarkoittaa sekä selaimen uutta
  käynnistystä (uusi ohjelma tulee silloin itsestään) että näkymän avaamista.
  Näkymän avaaminen käynnistää uudelleen vain, jos agentti on ollut poissa
  kaksi minuuttia, jottei agentin kesken oleva tehtävä katkea.
- Auki oleva katselin lasketaan käytöksi (daemon koskettaa viiden minuutin
  välein), joten hiljainen uudelleenkäynnistys odottaa, kunnes näkymä on
  kiinni.
- Uudelleenkäynnistyksen aikana statuksen luku vastaa viimeisestä
  luettelosta eikä kysy Chromelta mitään, jottei daemon luule selainta
  pysähtyneeksi. Muutospyynnöt ja agentin yhteys odottavat
  uudelleenkäynnistyksen loppuun. Jos uusi Chrome ei käynnisty, host
  pysähtyy, ja seuraava avaus käynnistää selaimen alusta.
- Pyyntö ikkunalle, joka on jo suljettu, poistetaan seuraavassa tuoreessa
  luettelossa, jottei se estä uudelleenkäynnistystä pysyvästi.
- Välilehtien tunnisteet vaihtuvat uudelleenkäynnistyksessä. Agentin
  ohjeessa sanotaan, että tunnisteet otetaan tuoreesta `tabs`- tai
  `status`-luennasta.
