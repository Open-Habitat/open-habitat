# text/defaultModelConsequences.ts

Generated from web/src/text/defaultModelConsequences.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: (model: string) => `Jos ${model} on oletusmalli`,
  lead: "Uudet keskustelut käyttävät tätä mallia, ellei työtilalla ole omaa mallia.",
  schedules: "Ajastuksesi",
  unavailable:
    "Ajastustesi tietoja ei saatu. Jos ajastus perii tämän oletuksen, sen seuraava ajo estyy.",
  loading: "Tarkistetaan ajastuksiasi…",
  none: "Sinulla ei ole ajastuksia.",
  own: (model: string) => `oma malli ${model} · oletuksen vaihto ei vaikuta`,
  workspace: (model: string) =>
    `työtilan malli ${model} · oletuksen vaihto ei vaikuta`,
  next: (time: string) =>
    `jos perii tämän oletuksen, ei käynnisty ${time} vaan keskeytyy`,
  inherited:
    "jos perii tämän oletuksen, ei käynnisty ennen kuin sille valitaan sopiva malli",
  blocked: "odottaa sopivaa mallia",
  already: "jo keskeytetty",
  workers:
    "Uudet workerit ja avustajien kierrokset tarvitsevat taustatyöhön sopivan mallin. Käynnissä oleva työ jatkaa omalla mallillaan.",
  helpers:
    "Tätä mallia ei käytetä automaattisiin otsikoihin, kuvakkeisiin eikä tilannekatsauksiin. Erikseen valittu sopiva tilannekatsausmalli toimii edelleen.",
  open: "Avaa ajastus",
  confirm: "Tee oletukseksi",
  cancel: "Peru",
};

export const defaultModelConsequencesText = catalog(fi, {
  title: (model) => `If ${model} is the default`,
  lead: "New conversations use this model unless the workspace has its own.",
  schedules: "Your schedules",
  unavailable:
    "Could not check your schedules. If a schedule inherits this default, its next run will be blocked.",
  loading: "Checking your schedules…",
  none: "You have no schedules.",
  own: (model) => `own model: ${model} · not affected by this change`,
  workspace: (model) =>
    `workspace model: ${model} · not affected by this change`,
  next: (time) =>
    `if it inherits this default, it will pause instead of running ${time}`,
  inherited:
    "if it inherits this default, it won't run until it has a suitable model",
  blocked: "waiting for a suitable model",
  already: "already paused",
  workers:
    "New workers and helper rounds need a model that supports background work. Work already running keeps its own model.",
  helpers:
    "This model won't generate automatic titles, icons, or recaps. A suitable recap model chosen separately still works.",
  open: "Open schedule",
  confirm: "Make default",
  cancel: "Cancel",
});

```
