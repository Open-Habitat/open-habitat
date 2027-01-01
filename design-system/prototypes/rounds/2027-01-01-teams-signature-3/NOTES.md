# Teams · Agentin allekirjoitus

**Suosittelen Kytkintä.** Näen heti, tuleeko allekirjoitus mukaan. Voin jättää sen pois menettämättä omia sanojani.

1. **Kenttä** riittää yksin. Tyhjennys poistaa myös tekstin, joten se pitää kirjoittaa uudelleen.
2. **Kytkin** piilottaa tekstin ja säilyttää sen. Nähdäkseni sanat uudestaan minun pitää ottaa allekirjoitus käyttöön.
3. **Esimerkki** näyttää, mihin kirjoitan. Teksti säilyy, mutta esimerkin ja oman tekstin raja pitää huomata.

Vaihda sanat ja paina **Seuraava viesti**. Kortissa on vain lähtevä viesti. Etsi asetus tilivalikosta haulla *allekirjoitus* tai kopioimalla allekirjoituksen sanat. **Aina mukana** jättää poistotavan pois. Tyhjäksi jätettyyn kenttään palaa edellinen teksti, paitsi suunnassa 1, kun poistaminen on sallittu.

Toteutus tarvitsee haettavan Teams-sivun, Microsoft-tilin tekstin, käyttövalinnan ja tiedon siitä, saako allekirjoituksen jättää pois. Muutokset tallentuvat ilman painiketta. Lähettäjä liittää tekstin kerran ennen luvan pyyntöä ja lähettää vain hyväksytyn sisällön. Pelkkä vaatimus tekstistä ei takaa mainintaa agentista.

## Video ja tarkistus

`node design-system/prototypes/build-round.mjs rounds/2027-01-01-teams-signature-3` tuottaa `design-system/prototypes/dist/2027-01-01-teams-signature-3/offline.html`. Avaa esimerkiksi `?v=2&at=multi&view=card`. Suuntaa voi vaihtaa näppäimillä 1–3. Sivun muut asetukset ovat hakemiston otteita, eivät tuotteen toimintoja.

```js
await page.setViewportSize({ width: 900, height: 800 });
await page.evaluate(() => window.teams.show({
  v: 2, at: 'multi', view: 'settings', theme: 'dark', focus: true
}));
```

Leveys on selaimen (390 × 844, muut 760/900/1280/1920 × 800). `show` aloittaa alusta: `v` 1–3, `at` first/multi/off/required, `view` settings/search/card, `theme` light/dark. Valinnaiset `saved` (myös rivinvaihdot), `enabled`, `required`, `query`, `focus`, `technical` ja `decision` (allow/deny/stop). `teams.state()` antaa myös viestin `content`. Jatka samasta tilasta painamalla `#next` tai `#settings`. Koeajo: `node design-system/prototypes/rounds/2027-01-01-teams-signature-3/check-view.mjs <offline.html> <kuvahakemisto>`.
