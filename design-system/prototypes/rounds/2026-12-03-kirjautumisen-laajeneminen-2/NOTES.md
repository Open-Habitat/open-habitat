# Kirjautumisen laajeneminen 2 · 3.12.2026

Issue `proto-sign-in-growth`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:ssä.

Jatkaa kierroksen 1 valittua suuntaa **C · Jaettu**: kutsut ja yksittäiset
sallitut henkilöt Asetuksissa, yrityksen kirjautuminen ja koko yritystä
koskeva sääntö palvelimen asetustiedostossa pääkäyttäjänä. Uutta:

- `gateway.passkeys: "administrators" | "everyone"` asetustiedostossa:
  saavatko muutkin kuin ylläpitäjät kirjautua pääsyavaimella yrityksen
  kirjautumisen rinnalla. Ylläpitäjät ja kutsutut ilman yritystiliä
  pitävät pääsyavaimensa aina.
- Ensimmäinen yritystilikirjautuminen kulkee samaa käyttöönottoa kuin
  kutsu ja omistajan asennus: "Onko sinulla jo tili?" (liittäminen
  pääsyavaimella tai uusi tili), tilin nimi samalla varatun nimen
  käsittelyllä ja vapailla vaihtoehdoilla, nimi, ja asetuksella
  "everyone" valinnainen pääsyavain.

Akseli: **asetuksen oletus**.

- **A · Oletus: vain ylläpitäjät** (suositus)
- **B · Oletus: kaikki**

Vasemman kulun alla on kytkin, joka vaihtaa asetusta kummassakin suunnassa.
Vaiheissa, joissa arvot eroavat (kirjautumissivu, lähtijä, yrityksen
palvelun katko), molemmat näkyvät rinnakkain, suunnan oletus ensin.
Kulussa on 7 vaihetta: kutsu, yrityksen kirjautuminen, ketkä pääsevät
sisään, liittäminen, pääsyavaimet yritystilin rinnalla, kun yrityksen
palvelu ei vastaa, nykyiset GitHub-asennukset.

Tuotannosta: `OnboardingFrame.module.css`:n luokat, `Button`, `TextField`,
`ControlButton`, `InlineNotice`, `Surface`, `Icon`, `ServerSection`-osat
(`SectionCard`, `SectionRow`, `SectionSubhead`, `PeopleList`, `PeopleRow`),
`AppShell`, `WorkspaceRail`, `AccountShelf` ja `AccountSettings` osioissa
Käyttäjät ja pääsy ja Tili, kierroksen sisältö portaalina. `/api`-vastaukset
ovat synteettisiä; mitään ei haeta. Nimet, yritys, osoitteet ja tunnisteet
ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-2 --out <kuvahakemisto>
```
