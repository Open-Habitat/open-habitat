# Microsoft-tilin kortti tiiviiksi – kierros 4

Issue `m365-person-restricts-agent`. Yhteenveto, suositus ja kysymykset ovat
issuen `result.md`:n kohdassa "Kierros 4".

Kierros 3 valitsi rajausikkunan sisällöksi *Nipuittain*; se on tässä
ikkunana muuttamattomana. Tämä kierros lyhentää itse tuotannon
`AccountCard`-korttia (Asetukset › Integraatiot). Akseli: kuinka paljon
kortista jää näkyviin, kun kaikki toimii.

- *Tilarivi*: tuotannon otsikko painikkeineen, sitten yksi tilarivi koko
  tilille ja yksi Agentin käyttö -rivi; palvelurivit Palvelut-linkistä.
- *Merkit*: palvelut yhtenä merkkirivinä tilamerkein; merkki avaa palvelun
  tiedot rivin alle; Agentti ja Oikeudet ovat merkkejä samalla rivillä.
- *Otsikkorivi*: koko kortti on otsikkorivi; tila ja Agentti ovat sen
  painikkeita, Vaihda taso, Tarkista, Poista ja palvelut …-valikossa.

Ongelma näkyy palvelukohtaisesti kaikissa (yläpalkin Tila). Kortti on
kierroksen oma kooste tuotannon palasista (`ProviderMark`, `accountLevel`,
`serviceName`, `ControlButton`, `Menu`, tuotannon tekstit ja `ig-*`-tyylit);
tuotannon `AccountCard` näkyy vertailuksi valinnalla *Nykyinen kortti alle*.
Nimet, osoitteet ja organisaatio ovat synteettisiä.

URL: `?v=` suunta (1–3), `?theme=dark`, `?level=full|nosend|drafts|read`,
`?problem=calendar`, `?compare=1`, `?open=1` avaa rajausikkunan.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/rounds/2026-11-29-microsoft-agentin-rajaus-4/build.mjs
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 400 \
  node design-system/prototypes/rounds/2026-11-29-microsoft-agentin-rajaus-4/check.mjs \
  design-system/prototypes/dist/2026-11-29-microsoft-agentin-rajaus-4/offline.html <kuvahakemisto>
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
