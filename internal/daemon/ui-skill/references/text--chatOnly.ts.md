# text/chatOnly.ts

Generated from web/src/text/chatOnly.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  mark: "Vain keskusteluihin",
  limit:
    "Ei ajastettuihin ajoihin, workereihin eikä automaattisiin otsikoihin, kuvakkeisiin tai tilannekatsauksiin.",
  uses: "Mihin tilaus käy",
  chat: "Keskustelut, joissa itse kirjoitat",
  schedules: "Ei ajastettuihin ajoihin, ei myöskään Aja nyt -toiminnolla",
  workers: "Ei workereihin eikä automaattisiin avustajakierroksiin",
  helpers: "Ei automaattisiin otsikoihin, kuvakkeisiin eikä tilannekatsauksiin",
  next: (model: string) =>
    `${model} vastaa tämän keskustelun seuraavaan viestiin. Oletusmalli, ajastukset ja käynnissä oleva työ eivät muutu.`,
  modelWithMark: (label: string) => `${label} · vain keskusteluihin`,
};

export const chatOnlyText = catalog(fi, {
  mark: "Chat only",
  limit:
    "Not for scheduled runs, workers, or automatic titles, icons, and recaps.",
  uses: "What this plan supports",
  chat: "Conversations you take part in",
  schedules: "No scheduled runs, including Run now",
  workers: "No workers or automatic helper rounds",
  helpers: "No automatic titles, icons, or recaps",
  next: (model) =>
    `${model} will answer the next message in this conversation. Your default, schedules, and work already running stay as they are.`,
  modelWithMark: (label) => `${label} · chat only`,
});

```
