# Paikallinen kirjautuminen 3 · 3.12.2026

Issue `proto-local-sign-in`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:ssä.

Jatkaa kierroksen 2 Asetukset › Kirjautuminen -korttia (lista,
uudelleennimeäminen ja poisto; ei lisäyslinkkiä eikä -koodia) ja näyttää
ADR 0041:n säännön: pääsyavaimen lisäys tai poisto vaatii tässä istunnossa
tehdyn pääsyavainvahvistuksen viimeisen 10 minuutin ajalta, eikä
laitelinkillä tullut istunto saa sitä koskaan perittynä. Vasemmalla on
kytkin "Viimeisin vahvistus: 2 min sitten / 3 h sitten" ja viisi tilannetta:
lisäys, toisen laitteen poisto, tämän laitteen poisto (kirjaa ulos),
viimeinen pääsyavain (estetty) ja laitelinkillä kirjautunut selain.
Selaimen ikkunassa voi perua tai simuloida hylätyn vahvistuksen.

Akseli: **missä Habitat kysyy vahvistuksen**.

- **1 · Ikkuna**: Habitatin oma modaali-ikkuna; poistossa "Poistetaanko?"
  -ikkuna saa syylauseen ja painikkeen Vahvista ja poista.
- **2 · Kortissa** (suositus): sama sisältö kortin sisällä sen rivin alla,
  jota se koskee.

Tuotannosta: `OnboardingFrame.module.css`, `Button`, `TextField`,
`ControlButton`, `InlineNotice`, `Surface`, `Icon`, `AppShell`,
`WorkspaceRail`, `NowSections`, `AccountShelf`, `AccountSettings` ja
react-arian `ModalOverlay`/`Modal`/`Dialog` tuotannon `ah-overlay`-,
`ah-modal`- ja `ah-dialog`-luokilla. Kierroksen omat: selainikkuna,
selaimen ja käyttöjärjestelmän pääsyavainikkuna ja Kirjautuminen-kortti.
Kaikki nimet, osoitteet ja ajat ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-3 --out <kuvahakemisto>
```
