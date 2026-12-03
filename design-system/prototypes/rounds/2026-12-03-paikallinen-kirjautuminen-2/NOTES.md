# Paikallinen kirjautuminen 2 · 3.12.2026

Issue `proto-local-sign-in`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:ssä.

Jatkaa kierroksen 1 suuntaa 1 (Linkki), joka on päätetty: asennus tulostaa
kertakäyttölinkin, omistaja valitsee Linux-tilin nimen (SSH-käyttäjä
ehdotettuna, törmäys ja sen korjaus näkyvissä), antaa nimensä ja luo
pääsyavaimen; palautus on `sudo open-habitat host sign-in-link`. Tämä
kierros käy läpi laitteiden ja avainten lisäämisen: varalaite heti
käyttöönotossa, etusivun muistutus, puhelin, toinen tietokone,
turva-avain, synkronoidut pääsyavaimet ja Asetukset › Kirjautuminen.
Vasemmalla on kulku (10 vaihetta, jokaiseen voi hypätä), seuraavan askeleen
vihje ja *Aloita alusta*.

Akseli: **miten uusi laite lisätään**.

- **1 · Lisäyslinkki**: kirjautunut laite näyttää QR-koodin ja 10 minuutin
  kertakäyttölinkin; uusi laite avaa sen ja luo oman pääsyavaimen.
- **2 · Puhelimella** (suositus): uusi laite kirjautuu selaimen omalla
  toisen laitteen kirjautumisella (QR, puhelimen pääsyavain, Bluetooth) ja
  tallentaa sitten oman avaimen; Habitat ei tee omaa lisäyssalaisuutta.
- **3 · Koodi**: kirjautunut laite näyttää 6-numeroisen koodin (5 min,
  5 yritystä), joka kirjoitetaan uuden laitteen kirjautumissivulle.

Näyttämöllä on vaiheen mukaan simuloitu pääte, MacBookin selain,
Windows-työpöytäkoneen selain, selaimen ja käyttöjärjestelmän
pääsyavainikkunat sekä Android-puhelin (kamera, oma vahvistusikkuna,
selain). MacBookin pääsyavain on iCloud-avainnipussa, joten puhelin on
tarkoituksella Android: muuten se olisi jo valmiiksi mukana.

Tuotannosta: `OnboardingFrame.module.css`:n luokat, `Button`, `TextField`,
`ControlButton`, `InlineNotice`, `Surface`, `Icon`, `AppShell`,
`WorkspaceRail`, `NowSections`, `AccountShelf` ja `AccountSettings` osiossa
Tili. Kierroksen omat: pääte, selainikkunat, pääsyavainikkunat, puhelin,
asennus- ja varalaitesivut, lisäyspaneeli, uuden laitteen sivut,
virhesivut, etusivu ja Kirjautuminen-kortti, joka viedään portaalilla Tilin
ensimmäisen kortin perään ja vieritetään näkyviin. `/api`-vastaukset ovat
synteettisiä; mitään ei haeta. Kaikki nimet, osoitteet ja ajat ovat
keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-2 --out <kuvahakemisto>
```
