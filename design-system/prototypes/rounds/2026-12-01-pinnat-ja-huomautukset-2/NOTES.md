# Pinnat ja huomautukset, kierros 2 · 1.12.2026

Issue `design-instructions-quality`. Päätökset ja kysymykset ovat sen
`result.md`:n kohdassa "Pinnat ja huomautukset, kierros 2".

Kierros 1 näytti laatikot paikkamerkkisisällöllä. Tässä jokainen rivi on
tuotannon komponentti niillä kontrolleilla, joita se oikeasti kantaa
(`ControlButton`, `Segmented`, `NumberStepper`, tilamerkit, Habitatin merkki),
piirrettynä kahdesti samoilla propseilla: **Nyt** sellaisenaan ja **Ehdotus**
laatikko vaihdettuna `Surface`ksi tai `Callout`iksi. Ryhmät ovat kierroksen 1
ryhmät ilman tyhjää tilaa. Lopussa on uusi `--ah-turn-soft` kolmessa teemassa
kontrastilukuineen, jotka sivu laskee tokeneista.

Ehdotus piirretään kolmella tavalla, ja rivi kertoo, mikä niistä on käytössä:

- **Laatikko vaihdettuna paikallaan.** `Unify` merkitsee toisen kopion
  tuotantolaatikon, ja `round.css` korvaa sen pohjan, reunan, kulman, täytteen
  ja varjon `Surface`n arvoilla. Sisältö on tuotannon, koskematta. Huomautus
  saa samalla tavalla `Callout`in laatikon ja merkin (`Callout … paikallaan`);
  huomautus, jolla on jo oma kuvake, pitää sen merkkinään.
- **Ehdotettu komponentti.** Yhteisten huomautusten (`WarningBanner`,
  `InlineNotice`) rinnalla on kierroksen `Callout` samalla tekstillä ja samalla
  tuotannon painikkeella.
- **Tuotannon luokat ja tuotannon kontrollit.** Selityskortti, äänivalitsimen
  ruutu, editorin ja päätteen ilmoitukset, työntekijän pääte ja riskialttiin
  ominaisuuden varoitus kuuluvat komponentteihin, jotka vaativat elävän hostin
  tai avoimen valintaikkunan; niiden laatikko on tuotannon luokilla ja sisällä
  tuotannon kontrollit.

Valitsin vaihtaa näkymää: **Rinnakkain** (oletus), **Nyt** ja **Ehdotus**
(vain toinen kopio täydessä leveydessä). `?theme=light|dark|contrast`,
`?v=1|2|3`. Rivin alla on selaimen mittaama pohja, reuna, kulma ja täyte
token-niminä. Rivit, jotka eivät vielä sovi ehdotukseen, on merkitty.

Tuotantoa ei muuteta. `--ah-turn-soft` on määritelty vain `round.css`:ssä.
`HomeCard` lukee katsauksensa hostilta; sivu vastaa siihen synteettisellä
katsauksella eikä tee pyyntöjä. Pitkät asetusnäkymät on leikattu, koska ne
jatkuvat samanlaisina.

## Rakentaminen ja tarkistus

```
node design-system/prototypes/build-round.mjs rounds/2026-12-01-pinnat-ja-huomautukset-2
node design-system/prototypes/check-round.mjs rounds/2026-12-01-pinnat-ja-huomautukset-2 --out <tyhjä-hakemisto>
```

Tarvitsee `web/node_modules`in (`npm ci --prefix web`) ja Playwrightin
Chromiumin. Sivu kirjoittaa konsoliin virheen, ja tarkistus epäonnistuu, jos
jokin näkymä ei piirry, rivin laatikkoa ei löydy tai `--ah-turn-soft`in
kontrastipari jää alle rajansa.
