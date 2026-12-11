# Tilamerkit: Sisäkkäin, energia kasvaa määrän mukana · 10.12.2026

Issue `proto-status-marks`. Suunnat, kysymykset ja myöhemmin tarkistettavat
päätökset ovat issuen `result.md`:ssä.

Pohja on aaltokierroksen valittu suunta 2 Sisäkkäin: 1–7 workeria ovat
tuotannon kiertäviä pisteitä, 8:sta ne sulautuvat aalloksi pisteiden
radalle, 16:sta toinen aalto kiertää renkaan vieressä vastakkaiseen
suuntaan, ja kolmas asukkaan ympärillä. Korjaus: määrän kasvaessa
aallonpituus lyhenee (harjoja tulee lisää) joka askeleella. 7 → 8 on
jatkuva: aalto syntyy ohuena lankana, jossa on harja kutakin workeria
kohti, ja pisteet ratsastavat harjoilla helminä, jotka sulavat aaltoon
16:een mennessä.

Akseli: **mikä muu kuin harjojen määrä kantaa energiaa.**

- **1 Harjat**: vain harjat; korkeus ja tahti pysyvät.
- **2 Harjat ja korkeus**: harjat ja niiden korkeus.
- **3 Harjat, vauhti ja sisärata**: harjat, kierron nopeus ja kolmas rata
  jo 24:llä.

Arvot ovat `round.tsx`:n `TABLES`-taulukossa askelille 8, 10, 12, 16, 20,
24 ja 32. Sivu tarkistaa latautuessaan, että jokainen sarja nousee eikä
mikään askel ole näkymätön; virhe menee konsoliin, joten `check-round`
hylkää sivun.

Sivulla oletusnäkymässä kunkin suunnan yksi rivi, ja kaikkien kolmen
nauha 0, 1, 3, 5, 7, 8, 10, 12, 16, 20, 24 ja 32 workeria viidessä tilassa
ilman prosesseja ja kahden kanssa (20 px), valitun tilan nauha
kolminkertaisena ja energiataulukko. Sivu liikuttaa vain yhtä näytettä:
kaikki nauhojen, vertailun ja palkkien merkit piirretään tuotannon
vähennetyn liikkeen muodossa, ja yläpalkin elävä näyte (120 px ja sen 20 px
rivikopio) liikkuu valitulla suunnalla, tilalla ja määrällä. Näyte
valitaan klikkaamalla nauhan merkkiä tai nuolinäppäimillä nauhan sisällä;
siinä on suunta-, workeri-, odottavat- ja prosessivalitsimet sekä
Askella itsestään 3 → 32. Näyte pysähtyy, kun se ei ole näkyvissä. Kymmenet
yhtä aikaa kiertävät merkit tekivät sivusta nykivän. Liike pois -painike
pysäyttää näytteenkin. URL: `?v=1|2|3&theme=light|dark`.

Tuotannon osat: `HabitatMark`, `agentMark`, `subMarks`, `NowSections` (myös
kapeana), `QuietSection`, `WorkspaceNavRow`, `ControlButton`, `Icon`.
Ei kehyksiä eikä verkkopyyntöjä. Kaikki on keksittyä. Vain suomeksi.

## Rakentaminen ja tarkistus

Tästä hakemistosta (`design-system/prototypes`), kun `web/node_modules`
on asennettu lukkotiedostosta.

```sh
node build-round.mjs rounds/2026-12-10-tilamerkit-aalto-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node check-round.mjs rounds/2026-12-10-tilamerkit-aalto-2 --out <kuvahakemisto>
```
