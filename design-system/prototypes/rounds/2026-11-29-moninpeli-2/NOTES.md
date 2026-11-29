# Moninpeli 2: asetukset · 29.11.2026

Issue `multiplayer-own-conversation-kind`. Suunnat, suositus ja kysymykset
Jarille ovat issuen `result.md`:n kohdassa *Kierros 2*. Tämä on viidestä
alueesta ensimmäinen; aloitus, omistajan näkymä, osallistujan näkymä ja
kulmatapaukset ovat omat kierroksensa.

Akseli: **kuinka paljon moninpelistä asetetaan etukäteen Asetuksissa**.

- **1 Avaimissa**: ei omaa asetusta. Tekoäly-osion API-avainrivi saa merkin
  *Käy moninpeleihin*, tilausrivi lauseen *Ei moninpeleihin*, ja malli
  valitaan aloittaessa.
- **2 Malli**: Tekoäly-osioon Oletusmallin alle rivi *Moninpelin malli*,
  valittavana vain API-avainten mallit.
- **3 Oma osio**: Asetuksiin *Moninpeli*-osio: malli, *Kuka voi kutsua
  sinut* ja *Pyyntö, joka tarvitsee työkaluja* (Kysy minulta / Älä koskaan
  salli).

Kaikissa sama: ylläpitäjän AI-avain-osiossa sivuston avaimelle valinta
*Myös moninpeleihin*. Kun sen ottaa pois, henkilön sivu kertoo jokaisessa
suunnassa, ettei ylläpitäjän antama avain käy.

## Rajaus

Kierros kokoaa tuotannon asetusluokat (`s-page`, `s-nav`, `s-card`,
`s-row`, `s-keys`) ja kontrollit (`LetterMark`, `Badge`, `StatusMark`,
`Segmented`, `Checkbox`, `ControlButton`) muuttamattomina; tuotannon osiot
lukevat elävää dataa, joten niitä ei voi upottaa sellaisinaan. Sovelluksen
sivupalkki jää pois. Henkilöt, avainten loppuosat ja päivät ovat
synteettisiä.

Yläpalkki: *Henkilö / Ylläpitäjä*, *Henkilön avaimet* (tilaus ja oma
API-avain, tilaus ja ylläpitäjän antama avain, vain tilaus), Teema, Alusta.
Tila säilyy suuntaa vaihdettaessa. URL:
`?v=1|2|3&view=person|admin&keys=own|site|none&allow=0|1&theme=light|dark`
(muuten teema tulee `initialTheme()`ista).

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-11-29-moninpeli-2
node "$round/build.mjs"   # dist/2026-11-29-moninpeli-2/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-moninpeli-2/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
