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
  other: "Valitse muu malli",
  sendChoice: "Lähetä valinta",
  cancel: "Peruuta",
  launchArgs: (model: string, key: string) =>
    `Valitse Pi-profiili, joka ei määrää mallia, ja anna \`--model-fallback ${model}\` sekä \`--idempotency-key ${key}\`.`,
  selected: (model: string) => `Valitsit mallin ${model}.`,
  noModel:
    "Työagenteille ei ole käytettävissä mallia. Yhdistä asetuksissa malli, joka tukee taustatyötä.",
  catalogUnavailable:
    "Työagenttien malleja ei voitu tarkistaa. Tarkista yhteydet asetuksissa.",
  settings: "Tekoälyasetukset",
  retryReply: (run: string, model: string) =>
    `Käytä mallia ${model} vain työagentin ${run} estyneeseen tehtävään. Tee uusi Taskfleet-käynnistyspyyntö ja käytä uutta idempotenssiavainta; vanha avain palauttaa aiemman eston. Älä muuta oletuksia.`,
  newWorkerReply: (run: string, round: number, model: string) =>
    `Pyydä uutta työagenttia tekemään avustajan ${run} estyneen kierroksen ${round} tehtävä mallilla ${model}. Käytä uudessa Taskfleet-käynnistyspyynnössä uutta idempotenssiavainta. Älä muuta avustajaa tai oletuksia.`,
  seeRefusal: "Katso syy keskustelussa",
};

export const workerRefusalText = catalog(fi, {
  create: (title) => `Worker didn't start: ${title}`,
  resume: (title, round) => `Round ${round} didn't start for ${title}`,
  chatOnly: (model) =>
    `${model} is for chat only. Work already running keeps its own models.`,
  helperBlocked: (model) =>
    `${model} is for chat only. This helper can't continue on this plan. Its previous report is still available.`,
  other: "Choose another model",
  sendChoice: "Send choice",
  cancel: "Cancel",
  launchArgs: (model, key) =>
    `Use a Pi profile that doesn't pin a model and pass \`--model-fallback ${model}\` and \`--idempotency-key ${key}\`.`,
  selected: (model) => `You chose ${model}.`,
  noModel:
    "No model is available for workers. Connect a model that supports background work in Settings.",
  catalogUnavailable:
    "Couldn't check which models can run workers. Check your connections in Settings.",
  settings: "AI settings",
  retryReply: (run, model) =>
    `Use ${model} only for the blocked task of worker ${run}. Make a new Taskfleet launch request with a new idempotency key; the old key returns the previous refusal. Don't change any defaults.`,
  newWorkerReply: (run, round, model) =>
    `Ask a new worker to do helper ${run}'s blocked round ${round} task using ${model}. Use a new idempotency key for the new Taskfleet launch request. Don't change the helper or any defaults.`,
  seeRefusal: "See why in the conversation",
});

```
