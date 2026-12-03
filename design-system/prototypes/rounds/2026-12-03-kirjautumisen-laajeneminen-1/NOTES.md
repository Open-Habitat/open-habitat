# Kirjautumisen laajeneminen 1 · 3.12.2026

Issue `proto-sign-in-growth`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:ssä.

Jatkaa ratkaistua paikallista kirjautumista (kierroksen
`2026-12-03-paikallinen-kirjautuminen-2` suunta Linkki ja sen päätökset):
omistaja kirjautuu pääsyavaimella, joka tehtiin pääkäyttäjän
kertakäyttölinkillä. Tämä kierros näyttää, miten palvelin kasvaa
työyhteisöksi ja yritykseksi. Vasemmalla on kulku (6 vaihetta, jokaiseen voi
hypätä), seuraavan askeleen vihje ja *Aloita alusta*:

1. omistaja kutsuu kollegan kertakäyttölinkillä, kollega valitsee tilin
   nimen ja luo pääsyavaimen, omistaja näkee henkilölistan;
2. yrityksen kirjautuminen: Entra ID, Google Workspace, muu OpenID Connect
   (Keycloak) tai GitHub, palvelun oma kirjautumissivu ja uuden työntekijän
   ensimmäinen kirjautuminen;
3. ketkä pääsevät sisään: koko yritys, ryhmä tai listatut henkilöt, ja miten
   se näkyy pääsylistassa (`identities.admission`);
4. liittäminen: pääsyavaimella kirjautuva liittää yritystilin
   olemassa olevaan tiliinsä, ja toisin päin;
5. yrityksen palvelu ei vastaa: muut näkevät ilmoituksen, omistaja
   kirjautuu pääsyavaimella ja korjaa;
6. nykyiset GitHub-asennukset: mikään ei muutu.

Akseli: **missä kirjautumista hallitaan**.

- **A · Päätteessä**: kutsut, kirjautumistapa ja pääsy asetustiedostossa
  pääkäyttäjänä; Asetukset vain näyttävät tilan.
- **B · Selaimessa**: kaikki Asetuksissa; palvelin tallentaa tilan itse.
- **C · Jaettu** (suositus): kutsut ja yksittäiset henkilöt Asetuksissa,
  kirjautumistapa ja koko yritystä koskeva sääntö asetustiedostossa.

Näyttämöllä on vaiheen mukaan simuloitu pääte, Ainon (omistaja) MacBookin,
Eeron (kutsuttu) ja Sannan (yritystilillä tuleva) Windows-koneiden selaimet,
käyttöjärjestelmän pääsyavainikkuna ja yrityksen palvelun oma
kirjautumissivu (neutraali, ei logoja).

Tuotannosta: `OnboardingFrame.module.css`:n luokat, `Button`, `TextField`,
`ControlButton`, `InlineNotice`, `Surface`, `Icon`, `ServerSection`-osat
(`SectionCard`, `SectionRow`, `SectionSubhead`, `PeopleList`, `PeopleRow`),
`AppShell`, `WorkspaceRail`, `AccountShelf` ja `AccountSettings` osioissa
Käyttäjät ja pääsy (tuotannon sisältö piilotettu, kierroksen sisältö
otsikon perään) ja Tili (Kirjautuminen-kortti ensimmäisen kortin perään).
`/api`-vastaukset ovat synteettisiä; mitään ei haeta. Kaikki nimet,
yritys, osoitteet ja tunnisteet ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-1 --out <kuvahakemisto>
```
