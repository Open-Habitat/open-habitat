# Tilamerkit A: vuoro ja workerien luku samassa merkissä · kierros 1 · 10.12.2026

Issue `proto-status-marks`, kierros A. Suunnat, kysymykset ja myöhemmin
tarkistettavat päätökset ovat issuen `result.md`:ssä.

Kolme keltaista vuorotilaa (Uusi vastaus, Worker odottaa sinua, Luettu, ei
vastattu) samassa merkissä käynnissä olevien workerien luvun ja Merkin
avainkiekon kanssa. Akseli: **miten vuoron tila ja luku jakavat merkin**.

- **1 Kiertolaiset**: tuotannon kiertävät pisteet omassa värissään, yli kolme
  luvuksi oikeaan yläkulmaan.
- **2 Luku kulmassa**: ei kiertoa; luku aina merkin yläkulmassa (keltainen
  osa odottaa sinua, korostusvärinen työskentelee).
- **3 Ulkokehä**: piste kutakin workeria kohti merkin ulkopuolella kaarella,
  joka ei osu avaimen kulmaan; kuuteen asti erikseen.

Sivulla: matriisi (tila × 0/1/3/6, ilman avainta ja avaimen kanssa,
rivikoko, kaksinkertainen ja kapean palkin rengas), Ainon ilta leveänä
työtiloineen ja kapeana, puhelin valikko auki sekä kaikki yhdistelmät
oikeina palkkeina. Tapahtumat: *Käännösten worker pysähtyy*, *Galleria
vastaa*, *Luet reittikartan vastauksen*, *Alusta*. URL:
`?v=1|2|3&theme=light|dark`.

Tuotannon osat: `HabitatMark`, `agentMark`, `subMarks`, `NowSections`
(myös kapeana), `AgentNavItem`, `QuietSection`, `WorkspaceNavRow`,
`ControlButton`, `Icon`. Kierroksen omia ovat kulman kiekko, suuntien
2 ja 3 workerimerkit (portaalina tuotannon riveihin), matriisi ja selite.
Ei kehyksiä eikä verkkopyyntöjä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-a-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-a-1 --out <kuvahakemisto>
```
