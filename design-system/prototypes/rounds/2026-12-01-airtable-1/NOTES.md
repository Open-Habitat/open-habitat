# Airtable-integraatio – kierros 1

Issue `airtable-integration`. Yhteenveto, suositus ja kysymykset ovat
issuen `result.md`:n kohdassa "Kierros 1".

Sivu näyttää kaikki kuusi suunnitelman §8:n pintaa kerralla suunnitelman
suositusten mukaan: virallinen MCP ja OAuth, Vain luku oletuksena,
tietokannat valitaan Airtablessa, jokainen kirjoitus kysyy luvan ja
taustatyöntekijä palauttaa ehdotuksen. Kunkin pinnan tilat vaihdetaan sen
otsikon alla olevilla katkoviivapainikkeilla (arvioinnin kehys, ei tuotetta).

Valitsin vaihtaa vain kaksi suunnitelman avoimeksi jättämää elementtiä yhdellä
akselilla, kuinka paljon totuudesta kirjoitetaan auki:

- *Rinnakkain*: kortti näyttää pyydetyt ja Airtablen myöntämät oikeudet
  rinnakkain; usean tietueen kysymys on taulukko tietueista ja kentistä.
- *Poikkeus*: kortti näyttää vain agentin tason ja huomautuksen vain, kun
  myöntö poikkeaa; kysymys on yhteenveto, kolme esimerkkiä ja Näytä kaikki.
- *Kyvyt*: kortti listaa kolme kykyä tiloineen; kysymys ryhmittelee
  tietueet muutoksittain.

Elementit ovat toisistaan riippumattomia. Tuotannon osat sellaisinaan:
`GrantLimits`, `AgentWarning`, `LetterMark`, `ProviderMark`, `ControlButton`,
`TextField`, `ig-*`-tyylit, `PermissionQuestion`, `PermissionLine`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage` ja Explain-kortin
tyylit. Usean tietueen esikatselu viedään tuotannon kysymykseen portaalilla
seurauslauseen alle, koska tuotannossa ei ole sille paikkaa. Kaikki nimet,
tunnisteet ja tietueet ovat synteettisiä.

URL: `?v=` suunta (1–3), `?theme=dark`, `?lang=en`, sekä pintojen alkutilat
`?card=none|read|two|wider|unknown`, `?conn=…`, `?bases=…`, `?rec=…`,
`?conv=…` (arvot `round.tsx`:n `*_STATES`-listoissa).

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-01-airtable-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 550 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-01-airtable-1 --out <kuvahakemisto>
```
