# Result: scheduled agent runs

## Kierros 1

Konsepti: [design.md](design.md). Prototyyppi:
`design-system/prototypes/rounds/2026-11-28-ajastetut-ajot-1/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).

**Akseli: missä ajastukset listataan ja missä niitä hoidetaan.**

- **A · Paikka**: sivupalkin yläosassa on oma paikka *Ajastukset*
  Tuotokset-paikan vieressä. Sen sivulla on kaikki ajastukset ja valitun
  ajastuksen tiedot rinnakkain (puhelimessa ensin lista). Paikassa näkyy
  luku vain, kun jokin vaatii huomiota (epäonnistunut ajo). Työtilan sivulla
  on sama lista rajattuna siihen työtilaan.
- **B · Työtila**: paikkaa ei ole. Ajastukset ja niiden tiedot ovat vain
  työtilan sivulla. Epäonnistuneesta ajosta kertoo vain Sinun vuorosi -rivi.

Suositus on A: ajastus toimii puolestasi silloin, kun kukaan ei katso, joten
tarvitaan yksi näkymä kaikesta, mitä ajetaan.

Muu on molemmissa samaa ja tulee suoraan konseptista:

- Jokainen ajo on uusi keskustelu. Ensin tulee Open Habitatin rivi ("aloitti
  ajastetun ajon … ma 30.11. klo 6.00", *Avaa ajastus*) ja sitten ohje.
  Keskustelun nimi on ajastuksen nimi ja päivä. Ajon aikana keskustelu on
  Käynnissä-osiossa. Valmis ajo nousee Sinun vuorosi -osioon, tai valinnan
  mukaan se jää Hiljaisiin, paitsi jos agentti kysyy jotain tai ajo
  epäonnistuu.
- Ajastuksen sivulla ovat *Aja nyt*, *Keskeytä* tai *Jatka* sekä ⋯-valikossa
  *Muokkaa…* ja *Poista…*. Sivu kertoo myös työtilan, mallin, toistuvuuden
  sanoin, aikavyöhykkeen, seuraavan ajon, minne valmis ajo menee ja sen,
  oliko ajastus agentin ehdotus. Ohje näkyy kokonaan, ja ajohistoriassa on
  rivi kustakin ajosta: Valmis, Kysyi sinulta, Epäonnistui, Ohitettu tai
  Myöhässä, ja linkki ajon keskusteluun.
- Jos palvelin oli alhaalla, väliin jääneistä ajoista tehdään yksi
  myöhästynyt ajo, ja muut kirjataan ohitetuiksi. Kun kiintiö on täynnä, ajo
  epäonnistuu eikä sitä yritetä uudelleen. Kolmannen peräkkäisen
  epäonnistumisen jälkeen ajastus keskeytyy itsestään.
- Agentti ei luo ajastusta itse. Se näyttää keskustelussa ehdotuskortin, jossa
  ovat *Luo ajastus*, *Muokkaa…* ja *Ei*. Siksi Vaarallisiin toimintoihin ei
  tarvita kytkintä.

Näkymä olettaa hostilta: ajastusten listan tilatietoineen, kunkin ajon tilan
ja keskustelun tunnisteen, ohitettujen ajojen syyn, ajon keskustelun
merkinnän ajastukseksi (sivupalkin riville ja Open Habitatin riville) sekä
seuraavan ajon ajan laskettuna aikavyöhykkeessä.

Kierroksen omana ohituksena `PLACE_ICONS` saa `schedules`-avaimen. Jos A
valitaan, toteutus lisää `RailPlaceId`:hen paikan ja sivupalkin ajoriville
kellomerkin. Tässä kierroksessa ajon tunnistaa riviltä vain nimestä ja
päivästä.

Päätettäväksi myöhemmin, kun suunta on valittu: missä ajastus on tallessa
(suositus `design.md`:ssä: yksi systemd-käyttäjäajastin kutakin ajastusta
kohden, ja ajastimet ovat koko kirjanpito) ja ylläpitäjän rajat.

Kysymykset Jarille:

1. A vai B: oma *Ajastukset*-paikka sivupalkissa vai vain työtilan sivu?
2. Riittääkö, että agentti voi vain ehdottaa ajastusta kortilla? Vai
   halutaanko myös suora luonti Vaarallisten toimintojen kytkimen takana?
3. Onko uusi keskustelu jokaisella ajolla oikea oletus? Vaihtoehto on yksi
   pysyvä keskustelu, joka herätetään joka kerta.

## Kierros 2

Jarin päätökset 29.11.2026: suunta A (oma *Ajastukset*-paikka), agentti tekee
ajastukset, jokainen ajo on uusi keskustelu, joka voi viitata aiempiin, ja
`open-habitat agent` -komentorivi listaa ajastukset ja ajot. Konsepti on
päivitetty: [design.md](design.md). Prototyyppi:
`design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-2/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).
Tarkistuksen kuvat: `/var/tmp/agent-keep/scheduled-agent-runs/round-2-check/`.

**Akseli: miten Ajastukset-sivu esittää ajastukset ja niiden ajot.**

- **A · Lista ja ajot**: ajastukset listana vasemmalla, valitun ajastuksen
  tiedot ja ajot taulukkona oikealla (kierroksen 1 asettelu).
- **B · Ajonauhat**: jokainen ajastus on kortti, jossa näkyvät viimeisimmät
  ajot nauhana (kukin avaa keskustelunsa) ja seuraava ajo; kortti avautuu
  paikallaan koko tiedoiksi.
- **C · Aikajana**: ensin ajot, tulevat ja tehdyt, kaikista ajastuksista
  yhdellä janalla; ajastuksen siru rajaa janan ja näyttää sen tiedot.

Suositus on B: yhdellä silmäyksellä näkee, mitä kukin ajastus on tehnyt ja
tekee seuraavaksi, ja agentin luoma uusi ajastus erottuu omana korttinaan.
A on tutuin. C on paras, kun ajastuksia on paljon, mutta yksittäisen
ajastuksen hallinta jää janan alle.

Kaikissa sama:

- Lomaketta ei ole. Agentti luo ajastuksen, ja luontikeskustelussa sen
  vastauksen alla on Open Habitatin rivi: "Agentti loi ajastuksen
  *Rikkinäiset linkit*: kuukauden 1. päivä klo 8.00 työtilassa `kotisivu`.
  Ensimmäinen ajo ti 1.12. klo 8.00." sekä *Avaa ajastus*, *Keskeytä* ja
  *Poista…*.
- Agentin luoma ajastus on *Uusi*, kunnes henkilö avaa sen, ja se näkyy
  Ajastukset-paikan luvussa epäonnistuneen ajon tavoin. Hyväksyntää ei
  tarvita, ja ajastus ajetaan ajallaan, vaikka sitä ei olisi avattu.
- Ajastuksen tiedoissa lukee, missä keskustelussa agentti loi sen
  (linkkinä) ja mikä sitä viimeksi muutti. Henkilöllä on *Aja nyt*,
  *Keskeytä* / *Jatka* ja *Poista…*; ohjeen ja aikataulun muutos tehdään
  *Muuta keskustelussa*, joka avaa luontikeskustelun luonnoksella
  "Muutetaan ajastusta *README-tarkistus* (`sch_readme`): ".
- Ajon ensimmäinen rivi kertoo ajon numeron ja edellisen ajon linkkinä
  ("Edellinen ajo: ma 23.11., valmis"), ja agentin vastaus voi verrata
  siihen.

Näkymä olettaa hostilta: `agent schedule list` -näkymän (tila, seuraava
ajo, `new`, `created_by`/`changed_by` keskustelun tunnisteella ja nimellä,
viimeisimmän ajon tila), `agent schedule-run list` -näkymän (numero,
ajastettu ja todellinen alkuaika, tila, syy, keskustelun tunniste), tiedon
ajon keskustelun ajastuksesta ja edellisestä ajosta (rivin ja sivupalkin
merkintään) sekä luonti- ja muutosrivit keskusteluun. Kierroksen omana
ohituksena `PLACE_ICONS` saa `schedules`-avaimen; toteutus lisää
`RailPlaceId`:hen paikan.

Kysymykset Jarille:

1. A, B vai C Ajastukset-sivun asetteluksi?
2. Riittääkö näkyvyys (luontirivi, *Uusi*-merkki ja paikan luku) ilman
   Vaarallisten toimintojen kytkintä? Perustelu alla ja `design.md`:ssä.
3. Säilytys: `schedules.json` ja yhteinen ajastin kuten herätyksillä (nyt
   suositus) vai systemd-ajastin kutakin ajastusta kohden (kierroksen 1
   suositus)? Tämä on arkkitehtuuripäätös ennen toteutusta.

## Decisions for later review

- **Agent creation is an ordinary capability, no Vaaralliset toiminnot
  switch.** Alternatives: a switch "Agentti saa luoda toistuvia ajoja"; the
  round-1 proposal card. Why: Pi already runs as the person with a shell and
  can write `crontab` or systemd user timers, so the switch would close only
  Habitat's visible route and push agents to invisible ones. Visibility
  (creation line, *Uusi* until opened, place count, origin on every run) and
  the administrator's site switch and per-person maximum carry the
  protection instead.
- **No create or edit form; changes go through an agent.** Alternatives:
  keep round 1's form for editing. Why: Jari's "agents make them"; one
  writer keeps one shape of schedule. The person keeps buttons for what
  must work without asking anyone: pause/resume, run now, delete.
- **Any of the person's agents may change or delete any of their
  schedules**, each change recorded with the conversation. Alternative:
  only the creating conversation (like wakes, `--current`). Why: the
  schedule is the person's, and "stop the README check" should work from
  wherever they are.
- **CLI shape** `agent schedule create|list|show|update|delete|due` and
  `agent schedule-run list|create`, with `--every/--on/--time/--zone`
  instead of free cron. Alternatives: `pause`/`resume` verbs, systemd
  `OnCalendar` strings. Why: canon's CRUD verbs (`update --state`) and what
  the UI can say in words is what can be made.
- **A run's continuity is one pointer**: the preamble gives the previous
  run's conversation id; more is read on demand with `schedule-run list
  --current` and `history list`. Alternative: inject the previous reply.
  Why: bounded context and cost; the prompt decides when comparison is
  needed.
- **Run descriptions come from the conversation's native title and recap**;
  Habitat stores no run summary. Why: no second history store.
- **Storage recommendation changed to `schedules.json` + the wake timer**,
  pending Jari's decision. Why: the run index and the *new* marker need a
  file anyway, and wakes already chose this shape.
- **Per-person limits**: 20 active schedules, daily as the finest cadence in
  the CLI vocabulary (round 1 allowed hourly in principle). Why: the
  vocabulary has no hourly form, and the UI can describe every schedule in
  words.
