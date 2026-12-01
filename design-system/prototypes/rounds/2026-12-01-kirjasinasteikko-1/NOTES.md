# Kirjasinasteikko, kierros 1 · 1.12.2026

Issue `design-instructions-quality`. Päätökset ja kysymykset ovat sen
`result.md`:n kohdassa "Kirjasinasteikko, kierros 1".

Yksi suunta tuotantoa vasten: **Meta-kokoon nostettuna**. Jokainen tuotannon
teksti, joka on nyt alle `--ah-size-meta`n (12,5 px), on 12,5 px; uutta
pienempää askelta ei tule.

Sivu piirtää 24 tuotannon näkymää niiden omista Storybook-storyistä (ja
keskustelun palat sekä Git-paneelin sisällön suoraan tuotannon
komponenteista) kahdesti samoilla propseilla: **Nyt** ja **Meta-kokoon
nostettuna**. Oikea kopio on `.kk-raised`-luokan sisällä, ja `build.mjs`:n
tyylitiedosto nostaa siellä jokaisen `scan.mjs`:n löytämän koon metaan.
Lista tehdään rakennettaessa `web/src/**/*.css`:stä (`font-size` ja
`font`-lyhenne, px-arvot alle 12,5 ja `--ah-size-label`) sekä
`--ah-control-inline-font`-tokenista, joten uudelleen rakennettu sivu näyttää
tuotannon sellaisena kuin se silloin on.

Piirron jälkeen sivu parittaa kopiot elementti kerrallaan ja liputtaa nostetun
kopion kohdat, joissa teksti rivittyy useammalle riville, katkeaa tai jää
osin piiloon, ei mahdu piirrettyyn muotoonsa (kirjainmerkit, laskurit) tai
tekee rivistään vähintään 4 px korkeamman. Yläreunan yhteenveto laskee
kohdat, näkyvät kohdat ja rikkoutumat sillä leveydellä, jolla sivu on auki.
Lopussa on taulukko kaikista kohdista tiedostoineen, riveineen ja
valitsimineen.

Valitsin vaihtaa näkymää: **Rinnakkain** (oletus), **Nyt** ja **Nostettu**
(vain toinen kopio samassa paikassa, joten eron näkee vilkuttamalla).
`?theme=light|dark`, `?v=1|2|3`.

Tuotantoa ei muuteta. Kierroksen omat sovitukset: react-aria-ponnahdukset
piirtyvät kumpikin oman kopionsa kehykseen (`UNSAFE_PortalProvider`), sivu
on react-arian "top layer", jotta avoimet modaalit eivät tee muusta sivusta
inerttiä, kohdistus ei vieritä sivua, työtilan kuvakevalitsimen ponnahdus
pidetään auki (`build.mjs` korvaa sen `isOpen={open}` arvolla `true`
latausvaiheessa) ja kiinnitetään liipaisimen alle, ja noVNC-katselin
korvataan tyhjällä moduulilla, koska sitä ei avata.

## Rakentaminen ja tarkistus

```
node design-system/prototypes/rounds/2026-12-01-kirjasinasteikko-1/build.mjs
node design-system/prototypes/rounds/2026-12-01-kirjasinasteikko-1/check.mjs \
  design-system/prototypes/dist/2026-12-01-kirjasinasteikko-1/offline.html <tyhjä-hakemisto>
```

Tarvitsee `web/node_modules`in (`npm ci --prefix web`) ja Playwrightin
Chromiumin. `check.mjs` kirjoittaa kuvat ja `breakages.json`in
tuloshakemistoonsa.
