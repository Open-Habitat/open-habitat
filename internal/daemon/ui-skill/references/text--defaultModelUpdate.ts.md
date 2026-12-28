# text/defaultModelUpdate.ts

Generated from web/src/text/defaultModelUpdate.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  offer: (model: string) =>
    `${model} on saatavilla. Nykyinen oletusmallisi ei muutu, ellet vaihda sitä.`,
  moved: (from: string, to: string) =>
    `Habitatin asettama oletusmalli vaihtui: ${from} → ${to}. Ajattelutaso pysyi ennallaan.`,
  accept: "Vaihda oletusmalli",
  undo: "Palauta aiempi malli",
  dismiss: "Sulje ilmoitus",
  retry: "Valintaa ei voitu vahvistaa. Yritä uudelleen.",
};

export const defaultModelUpdateText = catalog(fi, {
  offer: (model) =>
    `${model} is available. Your default model stays the same unless you switch.`,
  moved: (from, to) =>
    `Habitat updated the default it set: ${from} → ${to}. Your thinking level stayed the same.`,
  accept: "Switch default model",
  undo: "Restore previous model",
  dismiss: "Dismiss notice",
  retry: "Could not confirm your choice. Try again.",
});

```
