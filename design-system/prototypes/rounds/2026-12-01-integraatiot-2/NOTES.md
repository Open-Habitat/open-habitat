# Integraatiot yhdeksi – kierros 2

Issue `integrations-unification`, suunnitelman §3. Yhteenveto, suositus ja
kysymykset ovat issuen `result.md`:n kohdassa "Kierros 2".

Kierros piirtää kierroksen 1 valitun suunnan (Otsikossa, huomiota vaativat
omana ryhmänään ensin) tuotannon osista kaikille viidelle pinnalle samoilla
kahdeksalla synteettisellä yhteydellä: Asetukset › Integraatiot -lista
(kahdeksan, kolme, ensimmäinen käynti, käyttöönotto), puhelimen kehykset,
kortin jokainen kirjautumisen tila, tilivalikon piste, agentin vastaus
keskustelussa, yhdistämis-/pääsyn muutos-/uudelleenkirjautumisikkuna
(liitettävä osoite, laitekoodi, lomake) ja katkaisu neljällä lopputuloksella.
Kortin toiminnot avaavat ikkunat oikeina modaaleina; osioiden ikkunat ovat
sivulla ilman taustaa, jotta vaiheet voi käydä läpi. Katkoviivapainikkeet
ovat arvioinnin kehys, eivät tuotetta.

Valitsin vaihtaa vain yhden avoimen yksityiskohdan: miten kortin toiminnot
avautuvat puhelimessa. Työpöytä on kaikissa sama, joten sivu alkaa osiolla
"Suuntien ero rinnakkain": kolme 390 px:n kehystä, yksi kutakin suuntaa
kohti, toiminnot auki ja rivi siitä, mikä eroaa. Valitsimen suunta on
korostettu.

- *Valikko*: sama ⋯-pudotusvalikko kuin työpöydällä.
- *Alalaatikko*: ⋯ avaa tuotannon `Menu sheet` -alalaatikon, jonka
  otsikossa on yhteys ja tila ja toiminnoilla selitteet.
- *Alarivi*: ei ⋯-valikkoa; toiminnot hiljaisena rivinä kortin alareunassa.

Tuotannon osat sellaisinaan: `ControlButton`, `ControlMenuItem`, `Icon`,
`LetterMark`, `Menu` (pudotus ja alalaatikko), `TextField`,
`AccountIdentity`, `ConversationTimeline`, `UserMessage`, `AssistantMessage`,
Asetusten kehyksen luokat (`s-page`, `s-nav`, `s-main`), tilivalikon luokat
(`ah-account-trigger`, `ah-account-menu`, `ah-account-sheet`),
`ah-overlay`/`ah-modal`-ikkunakehys ja `ig-*`-kortti-, taso- ja
ikkunatyylit. Yhteistä korttia ei ole tuotannossa; se on koottu näistä
osista. Kaikki tilit, osoitteet, organisaatiot ja palvelimet ovat
synteettisiä (`.example`).

URL: `?v=` suunta (1–3), `?theme=dark`, `?lang=en`, `?list=full|three|empty|onboarding`,
`?kind=atlassian|iprally|microsoft|imap|gitlab`, `?entry=connect|change|renew`,
`?disc=google|googleFailed|atlassian|imap`, `?acct=ended|expiring|none`.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-01-integraatiot-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-01-integraatiot-2 --out <kuvahakemisto>
```
