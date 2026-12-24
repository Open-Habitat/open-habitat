# text/workerRefusal.ts

Generated from web/src/text/workerRefusal.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  create: (title: string) => `Työagentti ei käynnistynyt: ${title}`,
  resume: (title: string, round: number) =>
    `Avustajan ${title} kierros ${round} ei käynnistynyt`,
  chatOnly: (model: string) =>
    `${model} käy vain keskusteluihin. Käynnissä oleva työ jatkuu omilla malleillaan.`,
  helperBlocked: (model: string) =>
    `${model} käy vain keskusteluihin. Tämä avustaja ei voi jatkaa tällä tilauksella. Aiempi raportti säilyy.`,
  retry: (model: string) => `Vastaa: käytä mallia ${model}`,
  newWorker: (model: string) => `Vastaa: uusi työagentti mallilla ${model}`,
  retryReply: (run: string, model: string) =>
    `Käytä mallia ${model} vain työagentin ${run} estyneeseen tehtävään. Älä muuta oletuksia.`,
  newWorkerReply: (run: string, round: number, model: string) =>
    `Pyydä uutta työagenttia tekemään avustajan ${run} estyneen kierroksen ${round} tehtävä mallilla ${model}. Älä muuta avustajaa tai oletuksia.`,
  seeRefusal: "Katso syy keskustelussa",
};

export const workerRefusalText = catalog(fi, {
  create: (title) => `Worker didn't start: ${title}`,
  resume: (title, round) => `Round ${round} didn't start for ${title}`,
  chatOnly: (model) =>
    `${model} is for chat only. Work already running keeps its own models.`,
  helperBlocked: (model) =>
    `${model} is for chat only. This helper can't continue on this plan. Its previous report is still available.`,
  retry: (model) => `Reply: use ${model}`,
  newWorker: (model) => `Reply: new worker using ${model}`,
  retryReply: (run, model) =>
    `Use ${model} only for the blocked task of worker ${run}. Don't change any defaults.`,
  newWorkerReply: (run, round, model) =>
    `Ask a new worker to do helper ${run}'s blocked round ${round} task using ${model}. Don't change the helper or any defaults.`,
  seeRefusal: "See why in the conversation",
});

```
