# text/workspacePage.ts

Generated from web/src/text/workspacePage.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// A workspace's own page (app/WorkspacePage.tsx): its parts, settings,
// notices, icon writing and conversation rows.
const fi = {
  waitingSection: "Odottaa sinua",
  otherOpen: "Muut avoimet",
  archive: "Arkisto",
  archiveGap: "Osa puuttuu",
  goals: "Esittely ja aiheet",
  changes: "Muutokset",
  gitDetails: "Git-tiedot",
  settings: "Asetukset",
  iconAuto: "automaattinen",
  iconLogo: "repon logo",
  iconImage: "kuva",
  unchanged: ".open-habitat.yaml sanoi jo tämän, joten mitään ei muutettu.",
  written: "Kirjoitettu .open-habitat.yaml-tiedostoon.",
  committed:
    "Kirjoitettu .open-habitat.yaml-tiedostoon ja commitoitu, ei pushattu.",
  iconRestored: "Kuvake palautettu:",
  icon: "Kuvake:",
  suggestionsBack: (detail: string) =>
    `${detail} Ehdotukset saa takaisin kuvakkeesta.`,
  undo: "Kumoa",
  suggestions: "Ehdotukset",
  gitUnknown: "Git-tila ei tiedossa",
  gitUnreadable: "Git-tilaa ei voitu lukea. Näkyvä tila ei ole vahvistettu.",
  directory: "Hakemisto · ei Git-työtilaa",
  iconUnavailable: "Kuvaketta voi vaihtaa, kun työtilan tila on vahvistettu.",
  askModel: "Ehdotuksia mallilta…",
  hidden: "Piilotettu · tiedostot ja keskustelut säilyvät ·",
  hiddenNotice: "Piilotettu",
  hiddenRail:
    "Tiedostot ja keskustelut säilyvät. Löydät sen sivupalkin lopusta, Piilotetut-ryhmästä.",
  repoLogo: "Repon logo",
  close: "Sulje",
  recheckCreation: "Tarkista luonnin tulos",
  refreshDefault: "Päivitä oletusagentin tiedot",
  chooseModel: "Valitse toinen malli",
  modelTitle: "Malli uudelle keskustelulle",
  startWithModel: "Aloita keskustelu valitulla mallilla",
  empty: "Ei avoimia keskusteluja. Aloita uusi keskustelu +:sta.",
  done: (n: number) => `Valmiit · ${n}`,
  // What the icon model is shown.
  seenAll: "nimi, README:n alku, aloitussivu, kielet ja logon polku",
  seenName: "nimi",
  seenReadme: "README:n alku",
  seenStart: "aloitussivu",
  seenLanguages: (languages: string) => `kielet (${languages})`,
  seenLogo: "logon polku",
  languagePercent: (name: string, percent: number) => `${name} ${percent} %`,
};

export const workspacePageText = catalog(fi, {
  waitingSection: "Waiting for you",
  otherOpen: "Other open",
  archive: "Archive",
  archiveGap: "Part missing",
  goals: "Introduction and topics",
  changes: "Changes",
  gitDetails: "Git details",
  settings: "Settings",
  iconAuto: "automatic",
  iconLogo: "repository logo",
  iconImage: "image",
  unchanged: ".open-habitat.yaml already said this, so nothing was changed.",
  written: "Written to .open-habitat.yaml.",
  committed: "Written to .open-habitat.yaml and committed, not pushed.",
  iconRestored: "Icon restored:",
  icon: "Icon:",
  suggestionsBack: (detail) =>
    `${detail} The icon brings the suggestions back.`,
  undo: "Undo",
  suggestions: "Suggestions",
  gitUnknown: "Git state unknown",
  gitUnreadable:
    "The Git state could not be read. The state shown is not confirmed.",
  directory: "Directory · not a Git workspace",
  iconUnavailable:
    "The icon can be changed once the workspace's state is confirmed.",
  askModel: "Suggestions from a model…",
  hidden: "Hidden · files and conversations are kept ·",
  hiddenNotice: "Hidden",
  hiddenRail:
    "Files and conversations are kept. You find it at the end of the sidebar, in the Hidden group.",
  repoLogo: "Repository logo",
  close: "Close",
  recheckCreation: "Check the creation's result",
  refreshDefault: "Refresh the default agent's details",
  chooseModel: "Choose another model",
  modelTitle: "Model for the new conversation",
  startWithModel: "Start the conversation with the chosen model",
  empty: "No open conversations. Start a new conversation with +.",
  done: (n) => `Done · ${n}`,
  seenAll:
    "the name, the start of the README, the start page, the languages and the logo's path",
  seenName: "the name",
  seenReadme: "the start of the README",
  seenStart: "the start page",
  seenLanguages: (languages) => `the languages (${languages})`,
  seenLogo: "the logo's path",
  languagePercent: (name, percent) => `${name} ${percent}%`,
});

```
