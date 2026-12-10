# Uutta, kun olit poissa · kierros 2 · 10.12.2026

Issue `proto-new-since-away`. Suunnat, suositus, oletukset ja kysymykset
ovat sen `result.md`:ssä.

Kierroksen 1 valittu suunta 3 Lukukohta (nähty = viestin loppu näkyvissä
noin sekunnin, reunaviiva, erotin laskee, Seuraava lukematon, kirjoittaminen
kuittaa) sellaisenaan. Tämä kierros koskee vain avointa tapausta: Aino oli
vierittänyt ylös lukemaan vanhaa (sarakkeiden taulukko klo 12.56), kun lähti
klo 13.27, ja sillä välin tuli uutta. Akseli: **mihin keskustelu avautuu ja
miten uudesta alempana kerrotaan**.

- **1 · Paikallaan**: avautuu vanhaan kohtaan; alhaalla ”Uutta alempana ·
  N” vie erottimeen, sen jälkeen Seuraava lukematon.
- **2 · Uuteen**: avautuu kuten Lukukohta (erotin, tai loppu jos uusi
  mahtuu); yläreunan ”Takaisin kohtaan, jota luit · klo 12.56” vie vanhaan
  kohtaan, jonka jälkeen alhaalla on Uutta alempana.
- **3 · Tauon mukaan**: hetken tauko (alle 15 min) kuten 1, pitkä kuten 2;
  vanha kohta merkitty lankaan (”Tässä luit, kun lähdit”) ja erottimessa
  linkki ”Luit ylempänä ↑”.

Sivun kytkimet: Pitkä poissaolo (palaa 14.25, 7 viestiä) / Hetken muualla
(palaa 13.33, 2 viestiä), Poistu tästä kohdasta (muistaa vierityksen, uusi
raportti tulee, palaat) ja Alusta paluu. Kun suunta avataan valitsimesta,
tarina alkaa alusta.

Ei iframeja. Tuotannosta: `AppShell`, `WorkspaceRail`, `NowSections`,
`AccountShelf`, `AgentHeader`, `ConversationFrame`/`Stream`/
`FloatingAction`, `ConversationTimeline`, `UserMessage`,
`AssistantMessage`, `AgentLetter`, `Markdown`, `Composer`, `Button`.
Kierroksen omia: erotin, reunaviiva, lukukohdan merkki, painikkeiden
tekstit ja avautumislogiikka. Sisältö keksittyä (`text.ts`).
URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-uutta-kun-olit-poissa-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-uutta-kun-olit-poissa-2 --out <kuvahakemisto>
```
