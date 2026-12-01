# Katkaisukohdat, kierros 1 · 1.12.2026

Issue `design-instructions-quality`. Suositus ja kysymykset ovat sen
`result.md`:n kohdassa "Katkaisukohdat, kierros 1"; ehdotettu sääntö on
`breakpoints.md`:ssä.

Yksi ehdotus tuotantoa vasten. Sivu piirtää tuotannon komponentit ja tuotannon
CSS:n kiinteän kokoisiin kehyksiin kahdesti: **Nyt** (tuotanto sellaisenaan)
ja **Ehdotus** (800 px on vain kehyksen raja; paneelit, kortit ja laatat
katsovat omaa palstaansa). Yhdessä kohdassa on kolmas kehys, **Vaihtoehto**,
jossa navigaatio on kapeana.

Kehyksessä ei ole iframea, joten ikkunan leveyttä kysyvä sääntö ei itsestään
näkisi kehyksen kokoa:

- `build.mjs` muuttaa latausvaiheessa tuotannon jokaisen kokoa kysyvän
  mediakyselyn kehyksen juuren luokaksi (`:where(.bk-vp.bkq-…)`, ei lisää
  tarkkuutta) ja `vw`/`vh`-yksiköt kehyksen omiksi. Container-kyselyihin ei
  kosketa. `MOVED` nimeää kyselyt, jotka ehdotus siirtää; Ehdotus-kehys
  arvioi ne uudella ehdolla.
- `harness.ts` asettaa luokat kehyksen leveydestä ja korkeudesta ja vastaa
  `window.matchMedia`-, `innerWidth`- ja `innerHeight`-kysymyksiin sen
  kehyksen puolesta, joka piirtyy tai jota käytetään. Pienennetyssä
  kehyksessä `getBoundingClientRect` palauttaa kehyksen omat pikselit, jotta
  tuotannon mittaukset (yläpalkin lyhennys, keskustelun korkeudet, valikoiden
  sijoitus) pitävät.
- `cases.tsx` kokoaa näkymät tuotannon komponenteista ja nimeää, mitä
  kussakin mitataan. Näkymän ja editorin leveyden laskenta on
  `ViewHost.tsx`:n ja `WorkspaceEditor.tsx`:n kaava: Nyt antaa sille ikkunan
  leveyden, Ehdotus jaon oman leveyden.
- `round.css`:n lopussa ovat ehdotuksen omat säännöt (yksi pinta kerrallaan,
  korttialueen container-sääntö, laattojen oma ruudukko).

Sivu mittaa kehykset itse ja merkitsee punaisella kehyksellä ja numerolla
kohdat, jotka eivät täytä mittaansa; luvut päivittyvät, kun kehystä käyttää.
Valitsin vaihtaa näkymää: **Rinnakkain** (oletus, pienennettynä jos pari ei
mahdu), **Nyt** ja **Ehdotus** (yksi puoli täydessä koossa).
`?theme=light|dark`, `?v=1|2|3`.

Mitä ei ole: näkymän sisältö on piirretty paikalleen (tuotannossa eristetty
kehys), hostia ei ole, joten keskustelu, työtilat ja kortit ovat synteettisiä,
ja asetusten lomakerivit, jotka tarvitsevat hostin tietoja, eivät ole mukana.

## Rakentaminen ja tarkistus

```
node design-system/prototypes/rounds/2026-12-01-katkaisukohdat-1/build.mjs
node design-system/prototypes/rounds/2026-12-01-katkaisukohdat-1/check.mjs \
  design-system/prototypes/dist/2026-12-01-katkaisukohdat-1/offline.html <tyhjä-hakemisto>
```

Tarvitsee `web/node_modules`in (`npm ci --prefix web`) ja Playwrightin
Chromiumin.
