# Mallien maailma – kierros 2: oletus vai rajaus

Issue `proto-onboarding-model-world`. Päätökset, oletukset, suositus ja
kysymys Jarille ovat issuen `result.md`:ssä.

Kierros 1 valitsi Maailman: ylläpitäjä asettaa palvelimen sijainnin ja
mallit (kiinalaiset, länsimaiset tai molemmat). Tämä kierros kysyy, onko
valinta vain oletus vai koko palvelimen rajaus.

**Akseli:** kuinka pitkälle palvelimen mallien maailma ulottuu.

1. *Oletus*: maailma rajaa käyttöönoton ja järjestää muun tarjonnan.
   Asetukset › Tekoäly näyttää toisen maailman palvelut taitettuina syyn
   kanssa, ja henkilö voi kytkeä ne; kytketty toimii kaikkialla, myös
   mallivalitsimessa.
2. *Rajaus*: maailma rajaa koko palvelimen. Asetukset › Tekoäly ja
   mallivalitsin eivät tarjoa toista maailmaa. Henkilö näkee, että palvelin
   on rajattu ja että ylläpitäjä päättää siitä. Aiemmin kytketyt jäävät
   hänen tunnuksiinsa merkinnällä "Rajattu", ja hän voi poistaa ne.

Molemmissa suunnissa on samat neljä näkymää: ylläpitäjän Palvelin-sivu
(sijainti, mallit, vaikutus nykyisiin henkilöihin ennen tallennusta),
ylläpitäjän Käyttöönotto › AI-tili (palvelimen asetus on yhteenvetona, ja
linkki vie Palvelin-sivulle), henkilön Asetukset › Tekoäly (Pikavalinnat)
ja henkilön mallivalitsin (Yksi lista). Tallennettu asetus näkyy heti
kaikissa näkymissä. Palvelimet: Manner-Kiina ja kiinalaiset, Eurooppa ja
länsimaiset, Eurooppa ja molemmat. Henkilöt, avainten loppuosat, mallit ja
työtila ovat synteettisiä.

Kimi Code ja Qwen Token Plan puuttuvat, koska rekisterin osan 1
päätöksellä ne ovat vain vuorovaikutteiseen käyttöön eivätkä vielä näy
Asetuksissa.

URL: `?v=` suunta (1–2), `?s=` palvelin (`kiina`, `eurooppa`, `molemmat`),
`?w=` näkymä (`palvelin`, `kayttoonotto`, `tekoaly`, `valitsin`),
`?theme=light|dark` (muuten `initialTheme()`). Palvelin ja näkymä
säilyvät, kun suuntaa vaihdetaan. Palvelimen vaihto ja Alusta palauttavat
tilan. Kirjautumisen katkoviivainen painike on kierroksen ohjaus.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-12-mallien-maailma-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-mallien-maailma-2 --out <kuvahakemisto>
```

`round.tsx`:n `check.clicks` käy läpi kummankin suunnan olennaiset tilat.
Oletuksessa avataan taitto, siitä GLM:n lisäys ja valitsin, ja sen jälkeen
maailma vaihdetaan kiinalaiseksi ja Asetukset avataan uudelleen.
Rajauksessa valitsin näyttää rajatun valinnan, malli vaihdetaan, rajattu
DeepSeek poistetaan, maailmaksi vaihdetaan Molemmat, ja lopuksi avataan
Kiinan palvelimen käyttöönotto.
