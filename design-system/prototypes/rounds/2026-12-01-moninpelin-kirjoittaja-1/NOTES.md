# Moninpelin kirjoittaja 1 · 1.12.2026

Issue `replace-remaining-production-side-stripes`. Suunnat, suositus ja
kysymykset Jarille ovat issuen `result.md`:n kohdassa *Kierros 1*.

Akseli: **mikä kantaa moninpeliviestin kirjoittajan: kasvo, nimirivi vai
kuplan väri**. Yksikään suunta ei käytä sivuraitaa.

- **1 Kasvot**: muiden viestit vasemmalla, kirjoittajan värirenkainen
  avatar kuplan vieressä ja nimi kuplan ylärivillä. Saman ihmisen
  peräkkäiset viestit ovat yhden avatarin alla (jatkoviestin nimi jää
  ruudunlukijalle). Omat viestit oikealla tuotannon UserMessagena.
- **2 Nimirivi**: kaikki ihmisten viestit samassa palstassa, omat mukaan
  lukien. Kuplan yläpuolella nimirivi, jonka alussa kirjoittajan värinen
  piste. Ei ryhmittelyä.
- **3 Sävy**: muiden kuplissa kirjoittajan väri pehmeänä taustana ja koko
  reunan 1 px:n viivana, nimi kuplan ylärivillä. Omat oikealla neutraaleina.

## Rajaus

Tuotannon osat: `AppShell`, `WorkspaceRail`, `AgentNavItem`,
`WorkspaceNavRow`, `AccountShelf`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`,
`ConversationLine`, `PersonAvatar`, `personHue`, `Composer`, `ModelChip`
ja vertailussa `ParticipantMessage` sekä `SharedViewer`. Kierroksen omia
ovat ihmisten viestien kolme piirtäjää, ihmisrivi (tuotannon luokin),
moninpelin merkki ja Habitatin omat rivit (aloitus, kutsu ja kutsusta
kieltäytyminen, joille tuotannossa ei ole rivilajia). Henkilöt, työtila ja
tekstit ovat synteettisiä.

Yläpalkki: *Kenen silmin* (Aino omistajana tai Ville osallistujana),
Teema ja *Näytä nykyinen tuotanto*, joka piirtää samat viestit tuotannon
raidallisena `ParticipantMessage`na vertailuksi. URL:
`?v=1|2|3&as=aino|ville&theme=light|dark&now=1`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-12-01-moninpelin-kirjoittaja-1
node "$round/build.mjs"   # dist/2026-12-01-moninpelin-kirjoittaja-1/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-12-01-moninpelin-kirjoittaja-1/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
