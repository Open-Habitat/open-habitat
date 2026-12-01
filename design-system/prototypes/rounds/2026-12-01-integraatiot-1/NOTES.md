# Integraatiot yhdeksi – kierros 1

Issue `integrations-unification`, suunnitelman §3. Yhteenveto, suositus ja
kysymykset ovat issuen `result.md`:n kohdassa "Kierros 1".

Sivu näyttää kaikki viisi pintaa kerralla: Asetukset › Integraatiot -lista
yhteisellä kortilla, kortin jokainen kirjautumisen tila, agentin vastaus kun
kirjautuminen on päättynyt, yhdistämis-/pääsyn muutos-/uudelleenkirjautumis-
ikkuna ja katkaisuikkuna. Pintojen tilat vaihdetaan otsikon alla olevilla
katkoviivapainikkeilla (arvioinnin kehys, ei tuotetta).

Valitsin vaihtaa yhden akselin: kuinka paljon kortti näyttää levossa ja missä
yhteyden kirjautumisen tila on. Lista seuraa samaa akselia.

- *Otsikossa*: täysi kortti, kirjautumisen tila otsikossa nimen alla,
  palvelut aina näkyvissä, toiminnot ⋯-valikossa (ensisijainen teko otsikossa
  vain tarvittaessa); lisättävät ryhmitelty tiedon lajin mukaan.
- *Rivinä*: täysi kortti, kirjautuminen kortin ensimmäisenä rivinä
  omine tekoineen; Muuta pääsyä, Tarkista ja Katkaise näkyvinä painikkeina,
  puhelimessa valikossa; lisättävät aakkosjärjestyksessä haulla.
- *Tiivis*: yksi rivi per yhteys (nimi, tilasiru, tarvittaessa yksi teko),
  avautuu palveluihin, lisätietoihin ja tekoihin; huomiota vaativat ensin;
  lisättävät pieninä riveinä ryhmittäin.

Ikkunat, keskustelu ja tilasanasto ovat kaikille suunnille samat.
Tuotannon osat sellaisinaan: `ControlButton`, `Icon`, `LetterMark`, `Menu`,
`TextField`, `ConversationTimeline`, `UserMessage`, `AssistantMessage`,
Asetusten kehyksen luokat (`s-page`, `s-nav`, `s-main`) ja `ig-*`-kortti-,
taso- ja ikkunatyylit. Yhteistä korttia ei ole tuotannossa; se on koottu
näistä osista. Kaikki tilit, osoitteet, organisaatiot ja palvelimet ovat
synteettisiä (`.example`).

URL: `?v=` suunta (1–3), `?theme=dark`, `?lang=en`, `?list=full|three|empty|onboarding`,
`?kind=atlassian|iprally|microsoft|imap|gitlab`, `?entry=connect|change|renew`,
`?disc=google|googleFailed|atlassian|imap`.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-01-integraatiot-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-01-integraatiot-1 --out <kuvahakemisto>
```
