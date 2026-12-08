# Sähköposti 1 · 8.12.2026

Issue `integrated-mail-workflow`. Akseli, suunnat, host-oletukset ja
kysymykset ovat sen `result.md`:ssä.

Akseli: **missä agentti on, kun postia käsitellään**.

- **1 · Paneeli**: tavallinen keskustelu on postiagentti; Saapuneet ja
  valitun viestin luonnos aukeavat tuotannon `ViewSplit`-paneeliin.
  Luonnosta ohjataan keskustelun kentästä ja sen yläpuolen siruista.
- **2 · Pöytä**: posti on pääalue (lista, viesti, luonnos). Luonnos on aina
  muokattava teksti, sen alla oma pieni ohjausketju ja vieressä elävä
  esikatselu siitä, miten viesti lähtee.
- **3 · Jono**: vastattavat ihmisten viestit molemmilta tileiltä yksi kortti
  kerrallaan (ydin, luonnos, arkistoi / muokkaa / lähetä / myöhemmin);
  keskustelu kortin alla. Tyhjentyneen jonon jälkeen Vastaa myöhemmin -pinon
  voi käydä läpi samalla tavalla. Saapuneet-näkymä on segmentin takana.

Kaikissa sama sisältö (`text.ts`), sama tila ja teot (`mail.tsx`): tilin
vaihto, laatikot Saapuneet / Vastaa myöhemmin / Tallessa, agentin lajittelu
(Ihmisiltä, Uutiskirjeet, Kuitit), arkistointi peruttavana, luonnoksen
uudelleenkirjoitus ohjeella ("lyhyemmin", "ehdota torstaita"; muutos tehdään
nykyiseen tekstiin, joten käsin tehdyt muokkaukset säilyvät), käsin muokkaus,
lähetys vahvistuksen jälkeen ja viestin poistuminen listalta. "Agentti näkee"
-rivi kertoo, mitä agentti tietää näkymästä, ja jokainen teko näkyy
keskustelussa "Näkymästä agentille" -rivinä.

Tuotannosta: `AppShell`, `WorkspaceRail`, `NowSections`, `LinkRow`,
`AccountShelf`, `AgentHeader`, `ConversationFrame`/`Stream`/`Timeline`,
`UserMessage`, `AssistantMessage`, `Markdown`, `Composer`, `ViewSplit`,
`ViewHeader`, `ControlButton`, `Segmented`, `Icon`. Kierroksen omat:
postilista, viesti, luonnos, esikatselu, näkyvyysrivit ja ilmoitus.
Ihmiset, osoitteet ja viestit ovat keksittyjä; mitään ei lähetetä.
Vain suomeksi. URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-sahkoposti-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-sahkoposti-1 --out <kuvahakemisto>
```
