# Keskustelujen ja agenttien tilamerkit yhtenä joukkona · kierros 1 · 10.12.2026

Issue `proto-status-marks`. Tilaluettelo, suunnat, kysymykset ja myöhemmin
tarkistettavat päätökset ovat issuen `result.md`:ssä.

Pohja on lupakierroksen (`2026-12-10-lupa-palkissa-1`) valittu suunta 1
Merkki: keltainen kiekko rivin merkin kulmassa (avain = lupa tai
osallistujan pyyntö, kysymysmerkki = agentin kysymys) ja lihava otsikko.
Tuotannon merkki (HabitatMark) kertoo edelleen, mitä agentti tekee; kierros
lisää vain sen, mitä merkki ei kerro: kysymisen lajin ja ihmiset.

Akseli: **miten lisämerkit jakavat tilan, kun useampi on voimassa**.

- **1 Yksi kulma**: yksi kiekko merkin kulmassa, tärkein voittaa (avain ›
  kysymys › kirjoittaa › uudet viestit ihmisiltä › joku paikalla).
- **2 Kaksi paikkaa**: kulma kertoo agentin kysymisen, otsikon edessä oleva
  ihmiskuvake ihmiset (vihreä piste, luku, vihreä …).
- **3 Perheet**: kaikki voimassa olevat lisämerkit samanlaisina kiekkoina
  pinona kulmassa; väri kertoo perheen.

Sivulla rinnakkain: kaikki tilat yksi rivi kutakin (rivin nimi on tila)
leveänä ja kapeana, Ainon ilta (yleisimmät yhdistelmät) leveänä
työtiloineen ja kapeana sekä puhelin valikko auki. Yläpalkin tapahtumat:
*Eero alkaa kirjoittaa*, *Galleria kysyy lupaa* (rivi siirtyy Sinun
vuorosi -osioon), *Ville kirjoittaa retkelle*, *Alusta*. Rivin klikkaus
valitsee sen ja kertoo sen tilan sanoin. 390 px leveänä näkyvät puhelin,
ilta ja luettelo. URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Tuotannon osat: `NowSections` (myös kapeana, `NowDot`), `AgentNavItem`,
`QuietSection`, `WorkspaceNavRow`, `ControlButton`, `Icon` ja puhelimen
valikkomerkin `.ah-navigation-badge`. Kierroksen merkit viedään tuotannon
riveihin (`Decor`, MutationObserver). Kierroksen omia ovat kiekot,
ihmiskuvake tiloineen, selite ja puhelimen yläpalkki. Kaikki on keksittyä
(`text.ts`, `round.tsx`). Ei kehyksiä eikä verkkopyyntöjä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-1 --out <kuvahakemisto>
```
