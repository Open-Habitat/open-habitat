# Luettu toisella koneella · kierros 1

Issue `read-position-across-devices`. Akseli: **mitä auki jäänyt ikkuna tekee,
kun luit pidemmälle muualla**.

Kierros erottaa kaksi asiaa, jotka ovat tänään yksi:

- **Mitä olet lukenut** on sinun, sama joka ikkunassa.
- **Missä ikkuna on** on ikkunan oma.

Jo pelkkä ensimmäisen jakaminen poistaa pahimman: samoja viestejä ei enää
tarjota lukemattomina. Suunnat eroavat vain siinä, mitä ikkunalle tapahtuu.

## Suunnat

| | **1 Siirtyy** | **2 Paikallaan** | **3 Taittuu** |
| --- | --- | --- | --- |
| Kesken jäänyt ikkuna | On valmiiksi uusien alussa, tai lopussa, jos uutta ei ole. | Pysyy. Yksi painike: ”Luit muualla klo 8.52 asti · 2 uutta”. | Pysyy. Muualla luettu on yksi rivi, ja uudet ovat heti sen alla. |
| Painalluksia uusiin | 0 | 1 | 0, jos uudet mahtuvat näkyviin, muuten 1 |
| Vanha kohta | ”Takaisin kohtaan, jossa olit” | Ei katoa | Ei katoa |
| Milloin oikea | Jatkat siitä, mihin viimeksi jäit, koneesta välittämättä | Et halua ikkunan liikkuvan koskaan itse | Haluat nähdä, mitä luit muualla, ja selata sen uudelleen |
| Mitä maksaa käyttäjälle | Ikkuna ei ole siinä, mihin sen jätit | Painallus joka paluulla | Keskustelussa on aukkoja: selaimen sivuhaku ei löydä taitettua, ja teksti ei ole siinä, missä muistat |
| Mitä maksaa toteuttaa | Vähiten: nykyinen avautuminen erottimeen riittää, lisäksi paluupainike | Vähän: nykyisen painikkeen toinen teksti | Eniten: taitosrivit, niiden säilyminen sivutuksessa, haussa ja viestilinkeissä |

## Suositus: 1 · Siirtyy

Toiselle koneelle siirtyessä haluat jatkaa lukemista, ja se kohta on uusien
alku. Suunta 2 on oikea ja turvallinen, mutta pyytää saman painalluksen joka
paluulla. Suunta 3 on hauskin katsoa ja raskain elää: se muuttaa historiaa,
jotta matka lyhenisi, vaikka matkan voi jättää kokonaan pois.

Aiemmin valittu *Paikallaan* jää voimaan siellä, mihin se valittiin: jos olit
**vierittänyt takaisin jo luettuun**, ikkuna ei siirry. Ikkuna siirtyy vain, kun
se oli lukemisesi etureunassa tai lopussa.

## Mitä kussakin hetkessä tapahtuu

- **A auki lopussa päiviä.** ”Loppu” on paikka. Kaikki luettu muualla: A on
  lopussa, eikä mitään tarvitse tehdä. Jotain lukematta: A on niiden alussa.
  Sama kaikissa suunnissa. Tänään auki oleva ikkuna vierisi uusien ohi loppuun;
  nyt se pysähtyy ensimmäisen lukemattoman alkuun.
- **Siirtyykö A itse?** Vain, kun et käytä sitä. Käytössä oleva ikkuna ei
  hyppää. Haitta syntyy, jos katsot kahta näyttöä yhtä aikaa ja luet A:lta
  koskematta siihen, kun vierität B:tä: silloin A liikkuu.
- **Vieritit A:lla ylös.** Paikka pysyy kaikissa. Painike vie uusiin.
- **Ei mitään uutta.** Ei erotinta eikä lukua.
- **Kaksi uutta.** Vain ne lasketaan.
- **Vastaus piteni.** Vain jatko on lukematta, ja erotin on jatkon alussa.
- **Jotain jäi väliin.** Ohitettu pysyy lukemattomana (reunaviiva), mutta ei
  vedä ikkunaa taaksepäin eikä kuulu uusien lukuun. Suunnissa 1 ja 2 erottimessa
  on ”Ohitit 1 ↑”, suunnassa 3 se jää näkyviin taitosten väliin.
- **Palkki.** Merkki vaihtuu luetuksi noin sekunnissa siitä, kun viimeinen
  vastaus on luettu missä tahansa. Rivi ei vaihda paikkaa silmien alla. Sinun
  vuorosi -luku ei pienene, koska se laskee vuorossasi olevat keskustelut, ei
  lukemattomia; luettukin odottaa vastausta. Näin tuote toimii jo yhdellä koneella.
- **Puhelin.** Sama sääntö: viestin loppu ruudulla sekunnin. Pitkä viesti ei siis
  kuittaudu vilkaisusta, lyhyt kuittautuu.
- **Palauta lukemattomaksi.** Luetun viestin kulmassa on piste, joka palauttaa
  sen ja sitä uudemmat lukemattomiksi joka ikkunassa. Pidän sitä tekemisen
  arvoisena, koska jaettu lukeminen tekee puhelimen vilkaisusta pysyvän.
- **Kenen lukeminen.** Vain oma. Jaetussa keskustelussa kunkin lukeminen on hänen
  omassa daemonissaan, eikä siitä näytetä muille mitään.
- **Ilman yhteyttä.** Ikkuna laskee omaa lukemistaan ja lähettää sen, kun
  yhteys palaa. Se ei sano asiasta mitään erikseen; tuotteen oma yhteysilmoitus
  riittää.

**Ei ”pisimmälle luettu voittaa”, vaan lukemiset yhdistetään.** Pisin yksin
kuittaisi väliin jääneen. Yhdistäminen antaa saman tuloksen missä järjestyksessä
tahansa, joten kaksi ikkunaa ei voi olla eri mieltä. Vain palauttaminen
lukemattomaksi poistaa lukemista.

## Löytö: tyhjä huone ei saa lukea

Tänään viesti on luettu, kun sen loppu on ollut sekunnin ruudulla, vaikka
kukaan ei olisi koneella. Yhdellä koneella se on pieni virhe. Kun lukeminen on
yhteinen, kotiin auki jäänyt ikkuna kuittaisi viestit työkoneeltakin, etkä
näkisi niitä missään. Siksi jaettuna luetuksi tulee vain, kun ikkunaan on
koskettu (hiiri, näppäin, vieritys, kosketus, avaaminen) viimeisen minuutin
aikana, tai muuten seuraavasta kosketuksesta. Virhe on tahallaan
turvalliseen suuntaan: jos luit koskematta ja lähdit, viesti näkyy vielä uutena.

## Sanat

”Luit muualla” eikä ”toisella koneella”, koska muualla voi olla puhelin eikä
Habitat tunne koneen nimeä. Kellonaika kertoo kohdan paremmin kuin nimi.
”Siirry uusiin · 2” on suunnan 1 painike, kun ikkuna jäi vanhaan.

## Mitä toteutus tarvitsee

Pienin riittävä, ehdotus ADR:ää varten. Mallina on `turn-marks.json`
(`internal/daemon/turn_marks_linux.go`), joka jo pitää yhden merkin keskustelua
kohden niin, että jokainen laite näyttää saman.

- **Tallenne.** Henkilön oman daemonin `~/.config/open-habitat/read-positions.json`
  (0600), keskustelua kohden se, mitä `useNewSinceAway.ts` jo laskee: `checkpoint`
  (kaikki tähän asti luettu), `seen` (sen jälkeen luetut, kun väliin jäi jotain) ja
  laskurit `rev` ja `put_back`. Tavallisesti `seen` on tyhjä: arviolta 100–200 tavua keskustelulta. Rajat kuten
  mallissa: 512 keskustelua ja 128 kt, vanhin väistyy. `seen` enintään 200; sen yli
  vanhimmat aukot katsotaan luetuiksi.
- **Kirjoitus.** Selain kokoaa ja lähettää enintään kerran kahdessa sekunnissa ja
  kun ikkuna piilotetaan. Vieritys ei kirjoita, vain luetuksi
  tullut viesti.
- **Reitti.** `PUT /api/v1/account/read-positions/<keskustelu>`, uusi skeema
  `contracts/v1/read-position.schema.json`. Account-polku siksi, että kutsutun
  lukeminen menee hänen omaan daemoniinsa eikä omistajan.
- **Tapahtuma.** Uusi `read.changed` (`contracts/v1/event.schema.json`,
  `internal/daemon/events_linux.go`), joka kantaa arvon mukanaan kuten
  `workspace.changed`. `turn-marks` käyttää `snapshot.invalidated`-tapahtumaa, mutta
  jokainen luettu viesti hakisi silloin koko tilannekuvan uudelleen jokaiseen
  ikkunaan. Uusi ikkuna saa arvon tilannekuvasta
  (`internal/daemon/snapshot_linux.go`).
- **Yhdistäminen selaimessa.** Vain selain tuntee viestien järjestyksen
  (`advanceProgress`), daemon ei. Kirjoitus kertoo, mihin `rev`:iin se perustuu. Jos
  toinen ikkuna ehti väliin, daemon vastaa nykyisellä arvolla, ja selain yhdistää ja
  yrittää uudelleen.
- **Palautus.** Kasvattaa omaa laskuriaan `put_back`. Ikkuna, jonka lukemiset ovat
  vanhemmalta laskurilta, pudottaa lähettämättömänsä eikä yhdistä niitä. Muuten
  yhteydettä ollut ikkuna lukisi viestin takaisin.
- **Kosketus.** `web/src/app/activeDevice.ts` seuraa jo ikkunan syötettä; sama
  tieto riittää selaimessa, eikä daemonin tarvitse tietää siitä.
- **Selaimen nykyiset tallenteet.** `sessionStorage`n lukukohta
  (`useReadingPosition.ts`) jää: se on ikkunan paikka. `useNewSinceAway.ts`:n
  `nah:since-away:*` poistuu. `replySeen.ts` (`oh.replies.seen.*`) poistuu, koska
  vastaus on luettu, kun sen viesti on. Mitään ei siirretä: ensimmäisellä avauksella
  keskustelu katsotaan luetuksi loppuun, kuten uusi välilehti tekee nyt.
- **Suunta 1 lisäksi:** ikkunan tila lopussa / etureunassa / takana, siirtymä vain
  käyttämättömänä ja paluupainike.

Ennen toteutusta tarvitaan ADR, koska daemon alkaa säilyttää uutta tietoa ihmisestä.

## Jarin päätettävä

1. **Suunta.** Suositus 1 · Siirtyy.
2. **Saako daemon tallentaa, mitä olet lukenut?** Ilman sitä mikään suunta ei
   toimi. Suositus: kyllä, yllä olevassa pienimmässä muodossa.
3. **Palauta lukemattomaksi mukaan heti?** Suositus: kyllä.

Päätin itse, muutettavissa: minuutin kosketusraja; ohitettu ei vedä taaksepäin;
taitos vähintään kahdesta viestistä eikä koskaan viimeisestä.

## Mitä kierros ei näytä

- Kosketukseksi lasketaan sivulla vieritys, painallus ja näppäin, ei hiiren
  liikettä, jotta osoittimen kuljetus ikkunoiden yli ei lue mitään.
- Siirtyvä ikkuna liukuu sivulla noin 0,3 s, jotta sen näkee. Tuotteessa se
  siirtyy kerralla, koska kukaan ei katso.
- Taitos säilyy käynnin ajan; seuraavalla avauksella luettu on tavallista
  historiaa. Käynnin loppumista ei simuloida.
- Palkissa vain ylin rivi avautuu. Otsake, palkki, viestit, kenttä ja painikkeet
  ovat tuotannon komponentteja; `.rp-`-alkuiset ovat kierroksen omia. Tuotannon
  mediakyselyihin vastataan ikkunan omalla leveydellä (`width.ts`).

## Mihin ikkuna päätyy

`check-view.mjs` tarkistaa nämä jokaisella leveydellä (A, viimeinen vaihe):

| Hetki | 1 | 2 | 3 |
| --- | --- | --- | --- |
| `kesken`, `katsoessa`, `piteni`, `valiin` | uusien alku | viesti 7.47 ylimpänä | viesti 7.47 ylimpänä |
| `eiuutta` | loppu | 7.47 | 7.47 |
| `yhteys` | uusien alku | viesti 8.05 | viesti 8.05 |
| `ylhaalla` | majojen taulukko | sama | sama |
| `loppuun` | loppu | loppu | loppu |
| `uutena`, `puhelin` | uusien alku | sama | sama |

Uusien alku on erotin ikkunan yläreunassa (8 px, paluupainikkeen alla 56 px), tai
loppu, jos uudet mahtuvat kerralla näkyviin.

## Videota varten

- Osoite: `?v=1|2|3&at=<hetki>&step=<0…>&theme=light|dark&win=A|B` (`win` vain
  kapealla sivulla).
- Kutsu: `round.show({v, at, step, theme, win})` asettaa tilan heti ja ilman
  liikettä. `round.next()` soittaa seuraavan vaiheen liikkeineen nykyisen päälle.
  `round.moments` luettelee hetket ja vaiheet, `round.state()` kertoo, mitä on
  luettu ja missä ikkunat ovat.
- Hetket: `kesken`, `loppuun`, `uutena`, `eiuutta`, `ylhaalla`, `katsoessa`,
  `piteni`, `valiin`, `palkki`, `puhelin`, `yhteys`.
- Lukeminen käsin: vieritä `.rp-win[data-win="B"] .ah-conversation-stream` ja pidä
  viestin loppu näkyvissä yli sekunti.
- Paras yksittäinen kohta: `show({v, at: "kesken", step: 0})`, sitten `next()`
  kahdesti, jokaisessa suunnassa.

## Rakentaminen ja tarkistus

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-26-luettu-toisella-koneella-1
node design-system/prototypes/check-round.mjs rounds/2026-12-26-luettu-toisella-koneella-1 --out <kuvat>
node design-system/prototypes/rounds/2026-12-26-luettu-toisella-koneella-1/check-view.mjs \
  design-system/prototypes/dist/2026-12-26-luettu-toisella-koneella-1/offline.html <kuvat> light 900 1
```
