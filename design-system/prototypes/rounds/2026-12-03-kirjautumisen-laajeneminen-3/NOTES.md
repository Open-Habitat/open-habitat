# Kirjautumisen laajeneminen 3 · 3.12.2026

Issue `proto-sign-in-growth`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:ssä.

Jatkaa kierroksen 1 valittua suuntaa **C · Jaettu** ja kierroksen 2
päätöstä, että yrityksen ihmiset eivät kirjaudu pääsyavaimella. Kierroksen 2
`gateway.passkeys`-asetus on poistettu kokonaan. Tilalla on sääntö
**yksi ihminen, yksi kirjautumistapa**:

- Tapa valitaan, kun henkilö päästetään sisään: pääkäyttäjän asennuslinkki
  ja kutsu antavat pääsyavaimen (`local:<id>`), yrityksen sääntö tai
  ylläpitäjän erillinen salliminen yritystilin (`oidc:<tiiviste>`).
- Kutsuttu voi itse vaihtaa yritystiliin omista asetuksistaan tai
  ensimmäisellä yritystilikirjautumisella. Vaihto näyttää ensin, mitä
  poistuu ja mitä pysyy, ja poistaa pääsyavaimet vasta vahvistuksessa. Jos
  yrityksen sääntö ei koske henkilöä eikä ylläpitäjä ole sallinut häntä,
  vaihto ei onnistu eikä mitään muuteta.

Akseli: **ovatko ylläpitäjät poikkeus**.

- **A · Ylläpitäjillä varapääsyavain**: yritystilillä kirjautuva ylläpitäjä
  pitää lisäksi pääsyavaimen varatienä (keskustelussa ehdotettu malli).
- **B · Ei poikkeuksia** (suositus): kenelläkään ei ole kahta tapaa.

Kulussa on 7 vaihetta: omistaja, kutsuttu ulkopuolinen, kollega yrityksen
säännöllä, henkilöt ja heidän tapansa, kutsutusta yritystiliin, lähdöt ja
katkot, miksi ristiriitoja ei synny. Suunnat eroavat vaiheissa 4, 6 ja 7.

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
node design-system/prototypes/build-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 2400 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-kirjautumisen-laajeneminen-3 --out <kuvahakemisto>
```
