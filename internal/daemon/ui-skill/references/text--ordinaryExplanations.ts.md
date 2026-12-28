# text/ordinaryExplanations.ts

Generated from web/src/text/ordinaryExplanations.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// Explanations met in ordinary use: the box that grows at the pointer, and
// the explanation held to its control. The card's own name and words come
// from text/explainMode.ts; only the words around them live here.
const fi = {
  others: "Selitä muutkin kohdat",
  close: "Sulje",
  closeThis: (name: string) => `Sulje selitys: ${name}`,
  showRest: "Näytä loput",
  said: (name: string, where: string, text: string) =>
    `Selitys avattu. ${name} ${where} ${text} Esc sulkee.`,
};

export const ordinaryExplanationsText = catalog(fi, {
  others: "Explain the other parts too",
  close: "Close",
  closeThis: (name: string) => `Close explanation: ${name}`,
  showRest: "Show the rest",
  said: (name: string, where: string, text: string) =>
    `Explanation opened. ${name} ${where} ${text} Esc closes.`,
});

```
