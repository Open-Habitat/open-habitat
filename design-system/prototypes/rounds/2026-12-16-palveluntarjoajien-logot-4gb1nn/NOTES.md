# Palveluntarjoajien logot · 16.12.2026

Issue `provider-logos-in-model-icons`. Suunnat, brändisääntöjen taulukko,
suositus ja myöhemmin tarkistettavat päätökset ovat sen `result.md`:ssä.

Akseli: **miten palveluntarjoajan oma logo kohtaa Kehyksen kaksi muuta
kerrosta** (tason monikulmio, ajattelun viivan paksuus). Logo tulee
kierroksen *Työtilan toiminnot 3* kuvan paikalle.

- **1 · Kehyksessä**: logo Kehyksen sisällä, kuten kuva nyt.
- **2 · Rinnalla**: logo yksin omassa tilassaan, tyhjä Kehys vieressä.
- **3 · Sanoin**: logo yksin; taso mallin nimessä, ajattelu sanana.

Logon väri (brändi / muste) on sivun kytkin kaikissa suunnissa; oletus on
brändi suunnissa 1 ja 2, muste suunnassa 3. Korkea kontrasti piirtää aina
musteella. Yläpalkki ja Brändisäännöt-taulukko kertovat, minkä omistajan
julkaistuja ehtoja suunta valitulla värillä rikkoo.

Sivu on kaikissa suunnissa sama: kaikkien yhdeksän palveluntarjoajan merkit
(48 / 22 / 16 px, brändi ja muste), taso ja ajattelu erikseen, koot ja
vihreä painike, brändisäännöt, Malli-ruutu jokaisen palveluntarjoajan
mallilla, keskustelun mallisiru ja valitsin reittien otsikoineen,
Asetukset › Tekoäly kaikilla rekisterin reiteillä, Sarake-otsake 1280 ja
390 px:n ikkunassa, ja koko matriisi (malli × ajattelutaso, 40 ja 16 px).

Logotiedostot ja niiden lähteet ja ehdot: `logos/SOURCES.md`. Mallien nimet
Anthropicin ja OpenAI:n ulkopuolella ovat esimerkkejä luettelon muodossa.
Tuotannosta: `WorkspaceStrip`, `WorkspacePathCopy`, `WorkspaceGitLayer`,
`WorkspaceIcon`, `ControlButton`, `Segmented`, `Surface`, `Icon` sekä
mallivalitsimen, mallisirun, asetusten ja otsakkeen CSS. Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark|contrast`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-16-palveluntarjoajien-logot-4gb1nn
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-16-palveluntarjoajien-logot-4gb1nn --out <kuvahakemisto>
```

`check-round.mjs` kattaa vaalean ja tumman teeman; Korkea kontrasti avataan
`?theme=contrast`.
