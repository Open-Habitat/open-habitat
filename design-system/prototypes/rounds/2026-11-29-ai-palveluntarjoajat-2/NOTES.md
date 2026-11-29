# AI-palveluntarjoajat – kierros 2: Asetukset › Tekoäly

Issue `ai-provider-registry`. Tutkimus ja ehtojen tarkistus ovat issuen
`research.md`:ssä, kierroksen päätökset ja kysymykset `result.md`:n kohdassa
"Kierros 2".

Kierros näyttää vain yhden pinnan: Asetukset › Tekoäly ja siitä alkavan
lisäyksen. Mallivalitsin, käyttöönotto ja palvelimen alueen asetus ovat
myöhempiä kierroksia. Jarin päätökset ovat kaikissa suunnissa samat:
ryhmittely maksutavan mukaan (Tilaukset / API-avaimet, coding plan on
"Tilaus avaimella"), kaksi aluetta samoilla rajoilla joka palvelulle, ja
Manner-Kiinan palvelimella yhdysvaltalaiset palvelut taitettuina.
Ehtojen tarkistuksen jälkeen Kimi Code on tilaus avaimella (ei laitekoodia)
ja SuperGrok-tilausta ei tarjota; xAI on vain API-avaimena.

**Akseli:** kuinka paljon tarjonnasta sivu itse näyttää.
1. *Vain kytketyt*: ryhmässä vain kytketyt rivit; Lisää…-painike avaa ryhmän
   vaihtoehdot ikkunaan (tuotannon API-avainten malli).
2. *Koko tarjonta*: jokainen tarjottu reitti on rivi, kytkemättömällä oma
   Kirjaudu… / Lisää avain… (tuotannon tilausrivien malli).
3. *Pikavalinnat*: kytketyt rivit ja muut vaihtoehdot pieninä painikkeina
   ryhmän alla; painike avaa suoraan kytkennän.

Tuotannon palat (asetusrivit ja -kortit, `LetterMark`, `StatusMark`,
`Badge`, `Segmented`, `ModelChip`, dialogin luokat, natiivin
`summary`-elementin nuoli) ovat muuttamattomia. Henkilöt, avainten loppuosat
ja mallien nimet ovat synteettisiä; Pi:n tarjoaja-id:t ovat Pi 1.5.2:sta.

URL: `?v=` suunta (1–3), `?s=` tilanne (`muutama`, `tyhja`, `lisays`,
`kiina`), `?theme=light|dark` (muuten `initialTheme()`). Tilanne säilyy
suuntaa vaihdettaessa. Kirjautumisen katkoviivainen painike on kierroksen
ohjaus; tallennus ja poisto muuttavat sivun tilaa, Alusta palauttaa sen.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/rounds/2026-11-29-ai-palveluntarjoajat-2/build.mjs
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/rounds/2026-11-29-ai-palveluntarjoajat-2/check.mjs \
  design-system/prototypes/dist/2026-11-29-ai-palveluntarjoajat-2/offline.html <kuvahakemisto>
```

`check.mjs`:n alku kertoo, mitä se tarkistaa. Vierekkäisyys ohittaa
tuotannon `Segmented`-segmentit (yksi kontrolli) ja suljetun taiton
piilotetut kontrollit. `--quick` ajaa vain 1440 vaalean.
