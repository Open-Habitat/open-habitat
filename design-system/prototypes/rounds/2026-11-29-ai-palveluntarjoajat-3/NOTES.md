# AI-palveluntarjoajat – kierros 3: mallivalitsin

Issue `ai-provider-registry`. Tutkimus on issuen `research.md`:ssä (kohta
"Pi:n tilauskirjautumiset" tälle kierrokselle), päätökset ja kysymykset
`result.md`:n kohdassa "Kierros 3".

Kierros näyttää vain yhden pinnan: uuden keskustelun kentän mallivalitsimen
(tuotannon `ComposerModelPicker` ja sen sisällä `PiModelSelector`). Kaikissa
suunnissa samat: kytketyt reitit Asetukset › Tekoälyn Pikavalinnat-järjestyksessä
ryhmissä Tilaukset ja API-avaimet, alue ja paketti reitin nimen alla,
Manner-Kiinan palvelimella yhdysvaltalainen reitti ryhmänsä lopussa ja
pois käytöstä syyn kanssa, ja tyhjänä Pikavalintojen painikkeet, jotka
avaisivat kyseisen kytkennän asetuksissa (Kiinassa yhdysvaltalaiset
taitettuina). Kimi Code ja SuperGrok ovat tilauksia, koska kiinnitetty Pi
tarjoaa niille tilauskirjautumisen.

**Akseli:** miten reitti ja malli valitaan, kun reittejä on kymmenkunta.
1. *Reitti ensin*: tuotannon painikerivi korvautuu yhdellä
   Palveluntarjoaja-kentällä, joka avaa kytketyt reitit ryhmiteltyinä;
   alla vain valitun reitin mallit.
2. *Yksi lista*: ei reitin valintaa; kaikkien kytkettyjen reittien mallit
   yhdessä listassa reittien otsikoiden alla.
3. *Kaksi palstaa*: leveämpi ikkuna, reitit vasemmalla aina näkyvissä ja
   mallit oikealla; puhelimessa kaksi peräkkäistä näkymää.

Tuotannon palat (`details.md-empty-picker`, `md-pop md-pop-up`, `md-row`,
`ModelChip`, `Segmented`, `LetterMark`, `modelDisplayName`,
`modelDescription`) ovat muuttamattomia. Mallien nimet ovat synteettisiä;
Pi:n tarjoaja-id:t ovat Pi 1.5.2:sta.

URL: `?v=` suunta (1–3), `?s=` tilanne (`muutama`, `monta`, `tyhja`,
`kiina`, `kiina-tyhja`), `?theme=light|dark` (muuten `initialTheme()`).
Valitsin on auki oletuksena; Valitse vie mallin kentän pilleriin ja
pilleri avaa valitsimen uudelleen. Alusta palauttaa tilanteen.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/rounds/2026-11-29-ai-palveluntarjoajat-3/build.mjs
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/rounds/2026-11-29-ai-palveluntarjoajat-3/check.mjs \
  design-system/prototypes/dist/2026-11-29-ai-palveluntarjoajat-3/offline.html <kuvahakemisto>
```

`check.mjs`:n alku kertoo, mitä se tarkistaa. Vierekkäisyys tarkistetaan
avoimen valitsimen sisällä, koska se on kentän päällä; tuotannon
`Segmented`-segmentit ovat yksi kontrolli. `--quick` ajaa vain 1440 vaalean.
