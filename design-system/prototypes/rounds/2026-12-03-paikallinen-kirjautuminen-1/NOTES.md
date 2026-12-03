# Paikallinen kirjautuminen 1 · 3.12.2026

Issue `proto-local-sign-in`. Suunnat, suositus, kysymykset ja ehdotetut
komennot ovat sen `result.md`:ssä.

Simuloitu, läpikäytävä demo: tuore asennus ilman GitHubia, yksi omistaja.
Vasemmalla on kulku (7 vaihetta, jokaiseen voi hypätä), seuraavan askeleen
vihje ja *Aloita alusta*. Näyttämöllä on vaiheen mukaan simuloitu SSH-pääte,
selainikkuna, selaimen ja käyttöjärjestelmän pääsyavainikkuna sekä
suunnassa 3 puhelin.

Akseli: **miten ensimmäinen selain todistaa saavansa tulla omistajaksi**.

- **1 · Linkki**: kertakäyttölinkki yksin riittää (30 min, kerran, kuluu
  vasta kun pääsyavain on luotu).
- **2 · Koodi**: linkki näyttää koodin, joka kirjoitetaan odottavaan
  päätteeseen; selain ja pääte ovat rinnakkain.
- **3 · Puhelin**: pääte näyttää QR-koodin, puhelimen pääsyavain on
  ensimmäinen, ja tietokone kirjautuu puhelimen kautta, kunnes kone lisätään.

Tuotannosta: `OnboardingFrame.module.css`:n luokat (kierroksen oma reitti),
`Button`, `TextField`, `ControlButton`, `InlineNotice`, `Surface`, `Icon`,
`AppShell`, `WorkspaceRail`, `NowSections`, `AccountShelf` ja
`AccountSettings` osiossa Tili. Kierroksen omat: pääte, selainikkuna,
pääsyavainikkunat, puhelin, asennussivut, kirjautumissivu, virhesivut,
etusivun tervetulo ja Kirjautuminen-kortti, joka viedään portaalilla Tilin
ensimmäisen kortin perään. `/api`-vastaukset ovat synteettisiä; mitään ei
haeta. Kaikki nimet, osoitteet ja ajat ovat keksittyjä. Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 600 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-1 --out <kuvahakemisto>
```
