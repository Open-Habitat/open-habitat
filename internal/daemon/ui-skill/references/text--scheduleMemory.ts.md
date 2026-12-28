# text/scheduleMemory.ts

Generated from web/src/text/scheduleMemory.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Muistiinpano aiemmasta keskustelusta",
  lead: "Näin agentti muistaa aiemmat asiat. Alkuperäiset viestit ovat yhä keskustelussa.",
  empty: "Muistiinpanossa ei ole rivejä.",
  shortTail: "Alle kolme päivää jäi agentin muistiin sanasta sanaan.",
  noRoom: "Tavalliselle ajolle ei saatu riittävästi tilaa.",
  limit: {
    cost: (_model?: string) =>
      "Muistia rajattiin, jotta vanhat viestit eivät kasvata seuraavien ajojen hintaa liikaa.",
    route_headroom: (model?: string) =>
      model
        ? `Malli ${model} tarvitsee tilaa seuraavalle ajolle.`
        : "Malli tarvitsee tilaa seuraavalle ajolle.",
    run_forecast: (model?: string) =>
      model
        ? `Malliin ${model} jätettiin tilaa aiempien ajojen koon perusteella.`
        : "Seuraavalle ajolle jätettiin tilaa aiempien ajojen koon perusteella.",
  },
  source: (number: number, date?: string) =>
    date ? `Alkuperäinen · ${date}` : `Alkuperäinen kohta ${number}`,
  entryMissing: "Alkuperäistä kohtaa ei voi avata.",
  corrected: "Korjasit",
  correct: "Korjaa",
  remove: "Poista",
  correctPrompt: "Korjaa se, mitä agentti muistaa",
  removePrompt:
    "Poista rivi agentin muistiinpanosta? Alkuperäiset viestit jäävät.",
  save: "Tallenna korjaus",
  cancel: "Peruuta",
  result: {
    saved: "Korjaus tallennettiin.",
    stale:
      "Muistiinpano on muuttunut. Avaa uusin muistiinpano ennen korjaamista.",
    busy: "Agentti on varattu. Yritä uudelleen, kun se on vapaa.",
    failed: "Muistiinpanoa ei voitu muuttaa.",
    uncertain:
      "Muutosta ei voitu vahvistaa. Tarkista muistiinpano ennen uutta yritystä.",
  },
  share:
    "Aiemmat ajastetut raportit tulevat kutsuttujen nähtäviksi. Seuraava ajo alkaa uudessa yksityisessä keskustelussa.",
  ownerModelUnavailable: (model: string) =>
    `Mallia ${model} ei voi käyttää. Viestejäsi ei lähetetty.`,
};

export const scheduleMemoryText = catalog(fi, {
  title: "Note from earlier conversation",
  lead: "This is what the agent remembers. The original messages are still in the conversation.",
  empty: "There are no rows in the note.",
  shortTail:
    "Less than three days were kept word for word in the agent's memory.",
  noRoom: "There wasn't enough room for a typical run.",
  limit: {
    cost: () =>
      "Memory was shortened so old messages don't make later runs too expensive.",
    route_headroom: (model) =>
      model
        ? `${model} needs room for the next run.`
        : "The model needs room for the next run.",
    run_forecast: (model) =>
      model
        ? "Room was left for the next run on " +
          model +
          " based on the size of earlier runs."
        : "Room was left for the next run based on the size of earlier runs.",
  },
  source: (number, date) =>
    date ? `Original · ${date}` : `Original entry ${number}`,
  entryMissing: "The original entry isn't available.",
  corrected: "Corrected by you",
  correct: "Correct",
  remove: "Remove",
  correctPrompt: "Correct what the agent remembers",
  removePrompt:
    "Remove this row from the agent's note? The original messages stay.",
  save: "Save correction",
  cancel: "Cancel",
  result: {
    saved: "Correction saved.",
    stale: "The note changed. Open the latest note before making a correction.",
    busy: "The agent is busy. Try again when it's free.",
    failed: "The note couldn't be changed.",
    uncertain:
      "The change couldn't be confirmed. Check the note before trying again.",
  },
  share:
    "The people you invite will be able to see earlier scheduled reports. The next run starts in a new private conversation.",
  ownerModelUnavailable: (model) =>
    `${model} is unavailable. Your messages weren't sent.`,
});

```
