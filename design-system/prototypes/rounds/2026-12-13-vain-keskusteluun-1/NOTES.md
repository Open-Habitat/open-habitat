# Vain keskusteluihin – kierros 1: ennen valintaa ja valitessa

Issue `interactive-only-model-routes`, osa 3. Päätökset, oletukset, suositus
ja kysymys Jarille ovat issuen `result.md`:ssä.

ADR 0046 päättää, että Kimi Code ja Qwen Token Plan käyvät vain
keskusteluun: ajastettu ajo, worker ja automaattinen apuri tarkistavat
mallin ennen alkua, eikä oletusta perivä ajastus siirry toiselle tilille vaan
keskeytyy. Tämä kierros kysyy ADR:n kaksi ensimmäistä kysymystä: näkeekö
henkilö rajan Asetukset › Tekoäly -sivulla ennen kytkentää ja ymmärtääkö hän,
mitä oletukseksi tekeminen tarkoittaa; ja erottaako mallivalitsin (Yksi lista)
tämän keskustelun vaihdon oletuksen vaihdosta antamatta ymmärtää, että
käynnissä oleva työ pysähtyy.

**Akseli:** kuinka paljon seurauksesta näkymä näyttää ja missä kohdassa.

1. *Merkki*: merkki "Vain keskusteluihin" ja yksi lause siitä, mitä se sulkee
   pois. Oletukseksi tekeminen ei kysy mitään; rivi kertoo jälkikäteen, että
   oletusta perivät ajastukset keskeytyvät.
2. *Seuraukset*: kytkentäikkunassa luettelo, mihin tilaus käy ja mihin ei.
   Ennen kuin siitä tulee oletus, näkymä luettelee henkilön omat ajastukset ja
   sen, mikä jatkaa ja mikä keskeytyy. Valitsimessa Vaihda: Tämä keskustelu /
   Myös oletus.
3. *Taustaoletus*: oletus jaetaan keskustelujen ja taustatyön oletukseksi.
   Vain keskusteluihin käyvä malli ei voi olla taustatyön oletus; kun se on
   keskustelujen oletus, näkymä pyytää taustatyölle mallin.

Kaikissa suunnissa sama merkki ("Vain keskusteluihin") pikavalinnassa,
kytketyllä rivillä, valitsimen reitin otsikossa ja kentän pillerissä; sama
worker käynnissä toisella mallilla; samat tilanteet: ei kytketty, kytketty
mutta ei oletus, oletus kun ajastuksella on oma malli (Aamukatsaus), oletus
kun ajastus perii oletuksen (Päiväraportti). Henkilö, työtila, ajastukset,
avainten loppuosat ja mallien nimet ovat synteettisiä.

Ajastusikkuna, workerin merkki ja agentin viesti ovat myöhempiä kierroksia;
kierros näyttää niistä vain linkin ("Avaa ajastus", "Anna ajastukselle oma
malli", workerin merkki), joka kertoo jatkosta.

URL: `?v=` suunta (1–3), `?s=` tilanne (`ei`, `kytketty`, `oma`, `perii`),
`?w=` näkymä (`tekoaly`, `valitsin`), `?theme=light|dark` (muuten
`initialTheme()`). Tilanne ja näkymä säilyvät suuntaa vaihdettaessa.
Katkoviivainen "Liitä esimerkkiavain" on kierroksen ohjaus.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-13-vain-keskusteluun-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-13-vain-keskusteluun-1 --out <kuvahakemisto>
```

`check.clicks`: Merkki kytkee Kimi Coden, tekee siitä oletuksen ja vaihtaa
keskustelun mallia valitsimessa. Seuraukset avaa kytkentäikkunan, valitsee
valitsimessa Myös oletus (vaikutusluettelo), avaa kytketyn rivin "Mihin käy"
ja tekee Asetuksissa Kimistä oletuksen vahvistuksen kautta. Taustaoletus
avaa Qwenin ikkunan alueineen, valitsee perivässä tilanteessa taustatyön
mallin, palauttaa "Sama kuin keskusteluissa" ja vaihtaa keskustelun mallin.
