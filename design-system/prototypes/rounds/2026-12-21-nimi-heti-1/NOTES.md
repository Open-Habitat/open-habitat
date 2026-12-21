# Keskustelun nimi heti · kierros 1

1. **Ilmoitus**: ilmoitusrivi kertoo kaiken, kuten arkistoinnissa. Hylätyssä vanha nimi palaa, ja ilmoitus säilyttää yrityksen.
2. **Nimen alla**: tieto on nimen omalla paikalla, rivillä ja otsikossa. Hylätyssä vanha nimi palaa, ja yritys jää sen alle.
3. **Nimessä**: uusi nimi jää paikalleen merkittynä. Hylättykin nimi pysyy näkyvissä, ja merkki avaa selityksen.

**Suositus: 2 Nimen alla.** Kysymykset Jarille ovat lopussa.

Issue `snappy-actions-research`. Tutkimuksessa nimikenttä pysyi lukossa
388–503 ms kuormitetulla palvelimella. Tässä Enter vapauttaa sen heti kaikissa
suunnissa, ja nimi vaihtuu samalla otsikkoon ja riville.

**Akseli: missä vahvistamaton tai hylätty nimi näkyy.**

| Suunta | Onnistui | Viipyy yli 2 s | Hylätty | Kumoa | Milloin oikea | Hinta |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Ilmoitus | Ilmoitus 8 s | Sama ilmoitus sanoo, että vahvistus viipyy | Vanha nimi; ilmoitus pysyy, kunnes sen sulkee | Ilmoituksessa | Halutaan yksi paikka kaikille peruttaville teoille, myös kun on jo toisessa keskustelussa | Jokainen nimeäminen tuo ilmoituksen ja siirtää sisältöä. Puhelimen sivupalkki peittää ilmoitusrivin, joten se tarvitsee oman paikan |
| 2 Nimen alla | Vain uusi nimi | Rivi nimen alla | Vanha nimi; yritys, syy ja painikkeet sen alla | Sana ajan paikalla 8 s | Nimeäminen onnistuu lähes aina, ja poikkeama selitetään siellä, missä nimi on | Hylkäys kasvattaa sivupalkin riviä. Puhelimessa se ei näy toisesta keskustelusta, ennen kuin sivupalkin avaa |
| 3 Nimessä | Nimi himmeä, kunnes vahvistuu | Kellomerkki | Uusi nimi jää, katkoviiva ja varoitusmerkki | Kuvake samalla paikalla | Halutaan, ettei mikään liiku ja kirjoitettu nimi jää | Näkyvä nimi ei ole keskustelun oikea nimi, ja muut laitteet näyttävät vanhan. Syy on painalluksen takana |

Suositus on 2, koska nimeämisen tulos on jo näkyvissä itse nimessä.
Arkistoinnissa rivi katoaa, joten ilmoitus on ainoa paikka Kumoalle; täällä
sama ilmoitus toistaisi sen, minkä ihminen juuri kirjoitti. Suunta 3 näyttää
hylkäyksen jälkeen nimen, jota palvelimella ei ole. Suunnan 2 aukko on hylkäys,
joka tulee puhelimessa ihmisen ollessa toisessa keskustelussa (kysymys 2).

## Kaikille yhteistä

- Hylätty yritys säilyy. *Yritä uudelleen* lähettää saman nimen, *Muokkaa*
  avaa kentän yritys valmiina, ja niin tekee myös kynä tai otsikon painallus.
- Myöhäinen hylkäys ei vie kohdistusta.
- Enterin jälkeen kohdistus siirtyy riviltä nimettäessä rivin linkkiin ja
  otsikosta viestikenttään, puhelimessa otsikkoon, jottei näppäimistö aukea.
  Tuotannossa kohdistus katoaa kentän mukana.
- Kumoa toimii jo ennen vahvistusta, ja uusi nimi vanhan perään jää jonoon:
  vain viimeisin lopputulos näytetään.
- Kadonnut vastaus ei ole hylkäys. Nimi pysyy, kunnes tarkistus kertoo
  lopputuloksen. Jos toinen välilehti ehti nimetä, sen nimi voittaa ja oma
  yritys jää talteen (suunnassa 3 oma yritys jää näkyviin merkittynä).

## Sivu

Sivu avautuu hylättyyn tilaan, jossa suunnat eroavat eniten. *Näytä tila*
pysäyttää tilaan ja *Soita* kirjoittaa nimen oikeaan kenttään ja painaa
Enteriä. *Nimeä* vaihtaa otsikon ja rivin välillä. *Kenttä: Nykyinen* näyttää
vertailuksi tuotannon lukitun kentän. Viive ja palvelimen vastaus koskevat myös
omia nimeämisiä. Kehysten yllä on mitattu aika Enteristä kentän vapautumiseen
ja palvelimen vastaukseen; se on tämän simulaation aika, ei tuotannon mittaus.

Tuotannosta ovat `AppShell`, `WorkspaceRail`, `NowSections`, `QuietSection`,
`AgentHeader`, `NameEditor`, `ArchiveNotice`, `PendingNote`, `Composer`,
keskustelun osat ja `MutationLayer` jonoineen, kahden sekunnin rajoineen ja
hylkäyksen teksteineen. Kierroksen omia ovat nimen alle ja viereen tulevat
osat, puhelimen sivupalkin ilmoituspaikka, kohdistuksen siirto ja simuloitu
palvelin. Työpöytä ja puhelin ovat sama sivu kahdessa kehyksessä. Kaikki nimet
ovat keksittyjä.

URL: `?v=1..3&theme=light|dark&place=header|rail`.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Jos 2: näytetäänkö hylkäys lisäksi ilmoitusrivillä, kun nimetty keskustelu
   ei ole näkyvissä? (Suositus: kyllä, vain silloin.)
3. Tarvitaanko Kumoa? Vanhan nimen voi myös kirjoittaa takaisin, mutta se
   pitää muistaa. (Suositus: kyllä, 8 s ajan paikalla.)
4. Saako kohdistus siirtyä otsikosta viestikenttään Enterin jälkeen?
   (Suositus: kyllä työpöydällä, ei puhelimessa.)

## Rakentaminen ja tarkistus

```sh
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-nimi-heti-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-nimi-heti-1 --out <kuvahakemisto>
```

Yhteinen tarkistus painaa vain arviointipalkkia, koska sovellus on kehyksissä.
Kehysten sisäiset painallukset ajettiin erikseen; tulos on issuen
`result.md`:ssä.
