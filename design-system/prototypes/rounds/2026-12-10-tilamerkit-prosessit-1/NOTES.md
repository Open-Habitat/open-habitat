# Tilamerkit, kierros E: prosessit merkissä, uudelleen · 10.12.2026

Issue `proto-status-marks`, kierros E. Suunnat, kysymykset ja myöhemmin
tarkistettavat päätökset ovat issuen `result.md`:ssä.

Workerit (aliagentit) piirretään kaikissa suunnissa valitulla Kehät-
asteikolla (kierros D, suunta 2) Kiertolaisten väreissä (kierros A, suunta
1). Vain prosessien paikka vaihtuu. Prosessit ovat agentin omia
taustakomentoja, joten ne ovat merkin tilan värisiä; workerit ovat muita
agentteja ja pitävät oman värinsä. Tuotannon ajelehtiva ovi ja erillinen
palvelupiste rivin lopussa ovat pois kaikissa suunnissa.

Akseli: **missä prosessit asuvat suhteessa taloon.**

- **1 Ikkunat**: seinässä, valaistuina ikkunoina vasemman seinän keskeltä
  molempiin suuntiin (enintään kuusi).
- **2 Kehrä**: asukkaan ympärillä ohut kehrä, yksi kaari kutakin prosessia
  kohti; pyörii hitaasti.
- **3 Vartijat**: talon ulkopuolella lyhyitä viivoja, jotka kiertävät
  hitaasti.

Sivulla: kunkin suunnan matriisi 0, 1, 2, 4, 6 prosessia × 0, 1, 8, 24
workeria rivikoossa 20 px ja kolminkertaisena, sekä vuoron tilat
(työskentelee, odottaa taustatyötä, valmis, uusi vastaus, luettu) kolmella
kuormalla. Pääagentin tila ja liike (päällä / pois kuten vähennetty liike)
valitaan yläpalkista. Kokeile-paneeli; valitsin vaihtaa suunnan, jolla
leveä palkki työtilariveineen, kapea palkki ja puhelin piirretään.
URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Tuotannon osat: `HabitatMark`, `agentMark`, `subMarks`, `NowSections`
(myös kapeana), `QuietSection`, `WorkspaceNavRow`, `ControlButton`, `Icon`.
Kierroksen kerros viedään tuotannon riveihin (`Decor`, MutationObserver), ja
tuotannon omat alipisteet jätetään pois (`spinoffCounts` tyhjä). Ikkunoiden
paikat lasketaan tuotannon renkaan polulta pituuden mukaan (`ringPoint`).
Kaikki on keksittyä. Ei kehyksiä eikä verkkopyyntöjä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-prosessit-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-prosessit-1 --out <kuvahakemisto>
```
