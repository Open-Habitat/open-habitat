# Viestisovellukset 2 · 10.12.2026

Issue `proto-messaging-apps`. Akseli, suunnat, suositus, host-oletukset,
myöhemmin tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

WhatsApp ja Signal sähköpostin sovitulla mallilla: tavallinen keskustelu
"Viestien läpikäynti", jonka oikealla paneelissa on kaksi näkymää
(mukautuva lista, jossa rivi on keskustelu, ja yhden chatin luonnosnäkymä).
Agentti ohjaa paneelia postin suosittelemalla tavalla: Kohdistus (teko
rivillä, kohinan teko odottaa sekunnin Peru-painikkeen kanssa, agentti
tarjoaa eikä vaihda näkymää, jos olet muualla), Koosteen ryhmät listan
yläreunassa ja puhelimella arkki. Mitään ei lähde ilman kaksivaiheista
Lähetä… / Lähetä nyt -vahvistusta.

Akseli: **mitä "käsitelty" tarkoittaa sovelluksessa**, eli milloin lähettäjä
näkee lukukuittauksen ja mitä puhelin näyttää.

- **1 · Luettu**: avaaminen paneelissa lukee chatin (kuittaus lähtee);
  agentti merkitsee kohinan luetuksi.
- **2 · Vastattu**: lukeminen on hiljaista; vastaus tai Ei vastausta päättää
  chatin ja lähettää kuittauksen; agentti siirtää kohinan paneelin
  Tiedoksi-ryhmään.
- **3 · Arkistoitu**: lukeminen on hiljaista; käsitelty chat arkistoidaan
  sovelluksessa kuten posti; agentti arkistoi kohinan.

Sivu: (1) kokeiltava Habitat-kehys valitsimen suunnassa, (2) kolme suuntaa
rinnakkain samassa tarinan kohdassa (Habitatin lista, puhelimen WhatsApp,
mitä Mikko näkee), (3) chatin kiinteät erot postiin, (4) kierroksen 1
yhdistäminen, (5) kierroksen 1 tila ja irrotus.

Tila, agentin käsikirjoitettu läpikäynti ja teot ovat `chat.tsx`:ssä samana
kaikille suunnille; suunta vaihtaa vain käsitellyn merkityksen. Sisältö on
`text.ts`:ssä, kaikki keksittyä. Tuotannosta: `AppShell`, `WorkspaceRail`,
`NowSections`, `LinkRow`, `AccountShelf`, `AgentHeader`,
`ConversationFrame`/`Stream`/`Timeline`, `UserMessage`, `AssistantMessage`,
`Markdown`, `Composer`, `ViewSplit`, `ViewHeader`, `ControlButton`, `Icon`,
`LetterMark`, `Surface`, `Callout`, react-arian `Radio`/`Checkbox`
`ig-*`-tyyleillä. Tuotannon kuori on kiinnitetty näkymään, joten kierros
piirtää sen laatikkoon (`.mr-frame`, layout/paint-containment) ja palauttaa
dokumentin vierityksen. URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-viestisovellukset-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-viestisovellukset-2 --out <kuvahakemisto>
```

Läpikäynti kulkee ajastimilla, joten klikkauslistat odottavat sen merkkejä
(`mark-*`, `pending-undo`, `offer-open`) ennen seuraavaa tekoa.
