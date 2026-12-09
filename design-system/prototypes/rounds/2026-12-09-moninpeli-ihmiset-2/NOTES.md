# Moninpeli: ihmiset sirurivillä · 9.12.2026

Issue `proto-multiplayer-views`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:n ensimmäisessä osiossa.

Ihmisten käsittelyn kierroksessa 1 Jari valitsi sirun otsakkeen sijaan ja
pyysi kokeilemaan sitä kirjoituskentän yllä olevalla sirurivillä, jolla
tuotannossa ovat taustatyön merkit (workerit, avustajat, prosessit) sekä
näkymien ja tiedostojen siru, eikä kentän omalla työkalurivillä mallisirun
vieressä. Valikko on kierroksen 1 valikko sellaisenaan.

Akseli: **sirun paikka ja ulkoasu rivillä**.

- **1 Kasvot**: rivin ensimmäinen, kasvopino ja "2 paikalla". Kun rivi
  täyttyy, sanat jäävät pois.
- **2 Merkki**: rivin viimeinen, näkymien ja tiedostojen jälkeen,
  tuotannon `BackgroundStrip`in omassa `assets`-paikassa. Kuvake ja luku kuten
  muissa merkeissä, ei muutu rivin mukana.
- **3 Nimet**: rivin ensimmäinen, kasvot ja muiden etunimet. Tilan loppuessa
  ensin "Ville paikalla", sitten kaksi kasvoa ja "+1".
- **Rinnakkain**: kolme suuntaa puhelimessa: omistajan täysi rivi valikko
  kiinni, sama valikko auki, osallistuja valikko auki.

Yläpalkki: *Omistajan rivillä* (Taustatyötä / Ei muuta), *Agentti*
(työpöytäkehykset; puhelimissa agentti työskentelee aina), Teema, Alusta.
URL: `?v=1|2|3|4&theme=light|dark`.

## Rakenne

Kehykset ovat kierroksen 1 tapaan tuotannon asetteluja oikeassa leveydessä
`<iframe srcdoc>`-kehyksissä (asetus `window.name`issa, valmistuminen
`postMessage`lla). Omistajan rivi on tuotannon `BackgroundStrip`:
`ProcessProvider` lukee kaksi käynnissä olevaa prosessia kierroksen
host-sijaisesta (`/processes`), `SpinoffContext` antaa kaksi työskentelevää
workeria, ja `ConversationAssets` on tuotannon näkymien ja tiedostojen siru.
Osallistujalla ei tuotannossa ole riviä; hänellä siru on `BackgroundStrip`in
`assets`-paikassa yksin.

Suunnat 1 ja 3 asettavat sirun rivin alkuun, johon tuotannon stripissä ei ole
paikkaa, joten kierros kokoaa rivin itse (`.mpc-line`: siru ja strip samalla
rivillä, stripin paneeli koko rivin levyinen). Sirun sanojen karsinta
(`useFit`) mittaa rivin viimeisen merkin oikean reunan ja vähentää sirun
sanoja taso kerrallaan; rivin leveyden tai merkkien muuttuessa se aloittaa
taas täydestä. Yksi kelluva paneeli kerrallaan: stripin paneeli sulkee
ihmisten valikon, ja siru sulkee stripin paneelin.

Tuotannon osat: kierroksen 1 osat sekä `BackgroundStrip`, `ProcessProvider`,
`SpinoffContext` ja `ConversationAssets`. Kierroksen omia: ihmisten siru ja
sen tasot, rivin kokoaminen suunnissa 1 ja 3, valikko (kierroksesta 1),
Moninpeli-merkki ja Habitatin rivit. Ihmiset, työtila, workerit, prosessit,
tiedostot ja viestit ovat keksittyjä (`text.ts`, `round.tsx`). Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-moninpeli-ihmiset-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-moninpeli-ihmiset-2 --out <kuvahakemisto>
```

`check-round` klikkaa vain sivun yläpalkkia. Kehysten sisäiset toiminnot
(stripin paneeli sulkee valikon, siru avaa sen uudelleen, rivin poisto)
kokeiltiin erikseen Playwrightin `frameLocator`illa; tulos ja kuvat ovat
issuen `result.md`:n nimeämässä evidenssihakemistossa.
