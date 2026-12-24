# text/readingWithoutAI.ts

Generated from web/src/text/readingWithoutAI.ts; do not edit.

```tsx
import { catalog, formatNumber } from "../i18n";

// For a person who has signed in but has no AI account yet: what was shared
// with them opens without one, and onboarding is for talking with an agent.
const fi = {
  sharedOne: (owner: string, title: string) =>
    `${owner} jakoi sinulle: ${title}`,
  sharedMany: (count: number) =>
    `Sinulle on jaettu ${formatNumber(count)} tuotosta`,
  offer:
    "Sinulle jaetut tuotokset aukeavat ilman käyttöönottoa. Sitä tarvitset, kun haluat keskustella agentin kanssa.",
  openOne: "Avaa jaettu tuotos",
  openMany: "Näytä jaetut",
  openPlace: "Avaa Tuotokset",
  purpose: "Käyttöönottoa tarvitset, kun haluat keskustella agentin kanssa.",
  start: "Siirry käyttöönottoon",
};

export const readingWithoutAIText = catalog(fi, {
  sharedOne: (owner: string, title: string) =>
    `${owner} shared this with you: ${title}`,
  sharedMany: (count: number) =>
    `${formatNumber(count)} outputs have been shared with you`,
  offer:
    "You can open what’s shared with you without setting anything up. You need setup to talk with an agent.",
  openOne: "Open shared output",
  openMany: "Show what’s shared",
  openPlace: "Open Outputs",
  purpose: "You need setup to talk with an agent.",
  start: "Go to setup",
});

```
