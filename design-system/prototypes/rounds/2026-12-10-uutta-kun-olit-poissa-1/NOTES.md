# Uutta, kun olit poissa · kierros 1 · 10.12.2026

Issue `proto-new-since-away`. Suunnat, suositus, host-oletukset,
myöhemmin tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Moninpelin vaiheen 8 kierroksen erotin ”Uutta, kun olit poissa” omana
ominaisuutenaan kaikissa keskusteluissa. Erotin on sama kaikissa suunnissa
(ensimmäisen näkemättömän viestin yläpuolella, ei omien viestien kohdalla).
Akseli: **mihin keskustelu avautuu palatessa ja milloin uusi on nähty**.

- **1 · Erottimeen**: avautuu erottimesta; Viimeisimpään · N alempana;
  nähty = käynti; erotin poistuu lähtiessä.
- **2 · Uusimpaan**: avautuu uusimpaan kuten nyt; yläreunan Uutta-painike
  vie erottimeen; nähty = avattu; erotin poistuu kirjoittaessa tai lähtiessä.
- **3 · Lukukohta**: loppuun, jos uusi mahtuu, muuten erottimeen; nähty =
  viestin loppu vierinyt näkyviin; reunaviiva lukemattomilla, erotin laskee,
  Seuraava lukematon; kesken jäänyt jatkuu.

Tarina: Aino lähti klo 13.12, kun kaksi workeria jäi töihin, ja palaa klo
14.25. Sillä välin tuli workerien raportit (`AgentLetter`), agentin
vastauksia ja moninpelissä Eeron viestejä. Sivun kytkimet: Paljon / Vähän
uutta, Moninpeli / Tavallinen, Poistu nyt (uusi raportti tulee, palaat) ja
Alusta paluu. Kirjoittaminen kenttään kuuluu nähty-sääntöön.

Ei iframeja: sivu avautuu yhtenä Habitat-näkymänä. Leveässä ikkunassa
(≥ 1180 px) tuotannon kuori laatikossa ja sen vieressä 390 px:n
keskustelusarake (`ConversationFrame` ilman kuoren puhelinyläpalkkia, koska
tuotannon mediakyselyt katsovat ikkunaa, eivät laatikkoa). Puhelinlevyisessä
ikkunassa kuori on itse puhelinasettelu. Tuotannosta: `AppShell`,
`WorkspaceRail`, `NowSections`, `AccountShelf`, `AgentHeader`,
`ConversationFrame`/`Stream`/`FloatingAction`, `ConversationTimeline`
(myös sen Viimeisimpään-painike suunnassa 2), `UserMessage`,
`AssistantMessage`, `AgentLetter`, `ParticipantMessage`, `Markdown`,
`Composer`, `Button`. Kierroksen omia: erotin, reunaviiva, yläreunan
painike, painikkeiden tekstit ja avautumis-/nähty-logiikka. Kaikki sisältö
keksittyä (`text.ts`). URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-uutta-kun-olit-poissa-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-uutta-kun-olit-poissa-1 --out <kuvahakemisto>
```
