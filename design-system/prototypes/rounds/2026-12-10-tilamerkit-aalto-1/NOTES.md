# Tilamerkit: Kiertolaiset kasvavat kiertäväksi aalloksi · 10.12.2026

Issue `proto-status-marks`. Suunnat, kysymykset ja myöhemmin tarkistettavat
päätökset ovat issuen `result.md`:ssä.

Pohja on kierros A:n suunta 1 Kiertolaiset: tuotannon kiertävät pisteet
omissa väreissään (työskentelevä korostusvärinen, sinua odottava keltainen
reunuksella). 1–7 workeria ovat pisteitä; 8:sta alkaen ne sulautuvat yhdeksi
merkkiä kiertäväksi aalloksi, ja lisää tulee aina päälle: aallonpituus
kasvaa (12), toinen aalto (16), sen aallonpituus kasvaa (24), kolmas aalto
(32). Prosessit ovat kierros D:n suosituksen mukaan viivoja merkin alla.

Akseli: **mihin uusi aalto tulee.**

- **1 Punos**: samalle radalle, eri tahtiin; aallot punoutuvat.
- **2 Sisäkkäin**: oma rata renkaan sisällä, vastakkain kiertäen.
- **3 Ulospäin**: renkaan ulkopuolelle kaarena yläkautta, ei avaimen
  kulmaan eikä prosessiviivoihin.

Sivulla oletusnäkymässä kaikkien kolmen nauha 0, 1, 2, 3, 5, 7, 8, 12, 16,
24 ja 32 workeria, viisi tilaa (Työskentelee, Uusi vastaus, Worker odottaa
sinua, Luettu ei vastattu, Kysyy lupaa avainkiekolla) ilman prosesseja ja
kahden kanssa rivikoossa 20 px, ja valitun tilan nauha kolminkertaisena.
Kokeile-paneeli muuttaa määriä yksi kerrallaan. Valitsin vaihtaa suunnan,
jolla piirretään leveä palkki, kapea palkki ja puhelin. URL:
`?v=1|2|3&theme=light|dark`.

Tuotannon osat: `HabitatMark`, `agentMark`, `subMarks`, `NowSections` (myös
kapeana), `QuietSection`, `WorkspaceNavRow`, `ControlButton`, `Icon`.
Kierroksen kerros viedään tuotannon riveihin portaalina (`Decor`). Ei
kehyksiä eikä verkkopyyntöjä. Kaikki on keksittyä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-aalto-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-aalto-1 --out <kuvahakemisto>
```
